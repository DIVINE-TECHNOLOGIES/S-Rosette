-- Manual UPI + Cash on Delivery. Replaces the earlier gateway (Razorpay) design.
-- No third-party payment gateway is used. UPI payments are verified BY HAND by the
-- store owner against their bank/UPI app; a submitted UTR or screenshot is never
-- treated as proof of payment.
--
-- Source of truth: public.payments. orders.payment_status is a mirror kept in sync
-- by a trigger (and guarded against drifting), so the two can never disagree.

-- ------------------------------------------------ 1. remove gateway functions
drop function if exists public.record_payment_captured(text, text, integer, text, text, jsonb);
drop function if exists public.record_payment_failed(text, text, text, jsonb);
drop function if exists public.record_payment_refunded(text, integer, text, text, jsonb);
drop function if exists public.attach_razorpay_order(uuid, text);
drop function if exists public.cancel_order_system(uuid, text);
drop function if exists public.admin_record_cod_collection(uuid);
drop function if exists public.release_expired_reservations(integer);

-- ------------------------------------------------------------- 2. orders
alter table public.orders
  drop column if exists razorpay_order_id,
  drop column if exists razorpay_payment_id,
  drop column if exists cod_collected_at,
  drop column if exists cod_collected_by;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.orders'::regclass and contype = 'c'
       and (pg_get_constraintdef(oid) ilike '%payment_method%'
         or pg_get_constraintdef(oid) ilike '%payment_status%'
         or pg_get_constraintdef(oid) ilike '%order_status%')
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
end $$;

update public.orders set payment_method = 'upi' where payment_method = 'razorpay';
update public.orders set payment_status = case payment_status
    when 'captured' then 'paid' when 'authorized' then 'submitted'
    when 'failed' then 'rejected' when 'not_applicable' then 'pending'
    else payment_status end;
update public.orders set order_status = 'placed' where order_status = 'pending';

alter table public.orders
  add constraint orders_payment_method_check check (payment_method in ('upi', 'cod')),
  add constraint orders_payment_status_check
    check (payment_status in ('pending', 'submitted', 'paid', 'rejected', 'refunded')),
  add constraint orders_order_status_check
    check (order_status in ('placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  alter column order_status set default 'placed';

drop table if exists public.payment_events;

-- ------------------------------------------------------------ 3. payments
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  -- One payment record per order: duplicate submissions can never create more.
  order_id uuid not null unique references public.orders(id) on delete cascade,
  payment_method text not null check (payment_method in ('upi', 'cod')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'submitted', 'paid', 'rejected', 'refunded')),
  -- Integer paise (same convention as the rest of the schema; avoids float error).
  amount integer not null check (amount >= 0),
  transaction_reference text
    check (transaction_reference is null or transaction_reference ~ '^[A-Z0-9]{8,30}$'),
  -- Path inside the PRIVATE 'payment-screenshots' bucket (never a public URL).
  payment_screenshot_path text,
  rejection_reason text,
  submitted_at timestamptz,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_status_idx on public.payments(payment_status, payment_method);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- The same UTR cannot be claimed by two different live payments.
create unique index payments_reference_uidx
  on public.payments (transaction_reference)
  where transaction_reference is not null and payment_status in ('submitted', 'paid');

insert into public.payments (order_id, payment_method, payment_status, amount)
select id, payment_method, payment_status, total_amount from public.orders
on conflict (order_id) do nothing;

create or replace function public.sync_order_payment_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.orders set payment_status = new.payment_status
   where id = new.order_id and payment_status is distinct from new.payment_status;
  return null;
end $$;
create trigger payments_sync_order after insert or update of payment_status on public.payments
  for each row execute function public.sync_order_payment_status();

create or replace function public.guard_order_payment_status()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.payments
     where order_id = new.id and payment_status = new.payment_status
  ) then
    raise exception 'payment_status_out_of_sync';
  end if;
  return new;
end $$;
create trigger orders_payment_status_guard before update of payment_status on public.orders
  for each row execute function public.guard_order_payment_status();

-- ------------------------------------------------------ 4. payment settings
create table public.payment_settings (
  id boolean primary key default true check (id),   -- single-row table
  upi_id text check (upi_id is null or upi_id ~ '^[a-zA-Z0-9._-]{2,255}@[a-zA-Z][a-zA-Z0-9]{1,63}$'),
  business_name text check (business_name is null or length(business_name) <= 100),
  qr_image_path text,
  instructions text check (instructions is null or length(instructions) <= 1000),
  upi_enabled boolean not null default false,
  cod_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check (not upi_enabled or (upi_id is not null and business_name is not null))
);
create trigger payment_settings_updated_at before update on public.payment_settings
  for each row execute function public.set_updated_at();
insert into public.payment_settings default values;

-- ----------------------------------------------------------- 5. RLS + grants
alter table public.payments enable row level security;
alter table public.payment_settings enable row level security;
revoke all on public.payments, public.payment_settings from anon, authenticated;
grant select on public.payments to authenticated;
grant select, update on public.payment_settings to authenticated;

create policy payments_admin_read on public.payments
  for select to authenticated using (public.is_admin());
create policy payment_settings_admin_read on public.payment_settings
  for select to authenticated using (public.is_admin());
create policy payment_settings_admin_update on public.payment_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- No anon access at all: customers receive payment instructions through the
-- server, and only with the unguessable order token.

-- Private bucket for payment screenshots. No storage policies on purpose: only the
-- server (service role) can write, and admins view via short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-screenshots', 'payment-screenshots', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ------------------------------------------------------------- 6. functions
create or replace function public._order_summary(o public.orders, p_existing boolean)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', o.id, 'order_number', o.order_number, 'public_token', o.public_token,
    'total_amount', o.total_amount, 'payment_method', o.payment_method,
    'payment_status', o.payment_status, 'order_status', o.order_status,
    'existing', p_existing)
$$;

-- Cancel + return reserved stock. If money may already have changed hands, flag it.
create or replace function public._cancel_and_restock(p_order uuid, p_actor uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.order_status = 'cancelled' then return; end if;

  if o.stock_deducted and o.order_status in ('placed', 'confirmed', 'processing') then
    update public.product_variants pv set stock_quantity = pv.stock_quantity + oi.quantity
      from public.order_items oi where oi.order_id = o.id and oi.variant_id = pv.id;
  end if;

  update public.orders
     set order_status = 'cancelled', stock_deducted = false, cancel_reason = p_reason,
         needs_review = needs_review or o.payment_status in ('submitted', 'paid'),
         review_reason = case when o.payment_status in ('submitted', 'paid')
                              then 'cancelled_with_payment' else review_reason end
   where id = o.id;

  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, p_actor, 'cancelled',
          jsonb_build_object('reason', p_reason, 'previous_status', o.order_status));
end $$;

-- Unpaid UPI orders (customer never submitted a reference) release their stock.
-- Submitted orders are never auto-expired: the owner may still be verifying.
create or replace function public._release_expired(p_minutes integer)
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in
    select id from public.orders
     where payment_method = 'upi' and payment_status = 'pending'
       and order_status = 'placed' and stock_deducted
       and created_at < now() - make_interval(mins => p_minutes)
     for update skip locked
  loop
    perform public._cancel_and_restock(r.id, null, 'payment_window_expired');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.release_expired_reservations(p_minutes integer default 120)
returns integer language sql security definer set search_path = public as $$
  select public._release_expired(p_minutes)
$$;

create or replace function public.create_order(
  p_checkout_key text, p_payment_method text, p_customer jsonb, p_address jsonb,
  p_lines jsonb, p_shipping integer, p_cod_fee integer
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  s public.payment_settings%rowtype;
  l record; v record;
  eff_price integer; subtotal integer := 0; cust_id uuid;
begin
  if p_payment_method not in ('upi', 'cod') then raise exception 'invalid_payment_method'; end if;
  if p_shipping < 0 or p_cod_fee < 0 or (p_payment_method <> 'cod' and p_cod_fee <> 0) then
    raise exception 'invalid_amount';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'empty_cart';
  end if;
  if p_checkout_key is null or length(p_checkout_key) < 16 then
    raise exception 'invalid_checkout_key';
  end if;

  -- Serialise identical requests so a double-click can never create two orders.
  perform pg_advisory_xact_lock(hashtext('checkout:' || p_checkout_key));

  select * into o from public.orders where checkout_key = p_checkout_key;
  if found then
    if o.payment_method <> p_payment_method then raise exception 'checkout_key_conflict'; end if;
    return public._order_summary(o, true);
  end if;

  select * into s from public.payment_settings where id;
  if (p_payment_method = 'upi' and not coalesce(s.upi_enabled, false))
     or (p_payment_method = 'cod' and not coalesce(s.cod_enabled, false)) then
    raise exception 'payment_method_disabled';
  end if;

  perform public._release_expired(120);

  -- Lock each variant (id order avoids deadlocks), re-verify price, reserve stock.
  for l in
    select (e ->> 'variant_id')::uuid as variant_id,
           sum((e ->> 'quantity')::integer)::integer as quantity,
           max((e ->> 'unit_price')::integer)::integer as unit_price
      from jsonb_array_elements(p_lines) e group by 1 order by 1
  loop
    if l.quantity < 1 or l.quantity > 10 then
      raise exception 'invalid_quantity' using detail = l.variant_id::text;
    end if;

    select pv.stock_quantity, pv.is_active, pv.price_override, p.price, p.is_published
      into v
      from public.product_variants pv join public.products p on p.id = pv.product_id
     where pv.id = l.variant_id for update of pv;

    if not found then raise exception 'variant_not_found' using detail = l.variant_id::text; end if;
    if not v.is_active or not v.is_published then
      raise exception 'variant_unavailable' using detail = l.variant_id::text;
    end if;

    eff_price := coalesce(v.price_override, v.price);
    if eff_price <> l.unit_price then
      raise exception 'price_changed' using detail = l.variant_id::text;
    end if;
    if v.stock_quantity < l.quantity then
      raise exception 'insufficient_stock'
        using detail = l.variant_id::text || ':' || v.stock_quantity::text;
    end if;

    update public.product_variants set stock_quantity = stock_quantity - l.quantity
     where id = l.variant_id;
    subtotal := subtotal + eff_price * l.quantity;
  end loop;

  insert into public.customers(name, phone, email)
  values (p_customer ->> 'name', p_customer ->> 'phone', nullif(p_customer ->> 'email', ''))
  on conflict (phone) do update
     set name = excluded.name, email = coalesce(excluded.email, public.customers.email)
  returning id into cust_id;

  insert into public.orders(
    checkout_key, customer_id, ship_name, ship_phone, ship_email,
    ship_address_line1, ship_address_line2, ship_landmark, ship_city, ship_state, ship_pin_code,
    subtotal_amount, shipping_amount, cod_fee_amount, discount_amount, total_amount,
    payment_method, payment_status, order_status, stock_deducted
  ) values (
    p_checkout_key, cust_id, p_customer ->> 'name', p_customer ->> 'phone',
    nullif(p_customer ->> 'email', ''),
    p_address ->> 'line1', nullif(p_address ->> 'line2', ''), nullif(p_address ->> 'landmark', ''),
    p_address ->> 'city', p_address ->> 'state', p_address ->> 'pin',
    subtotal, p_shipping, p_cod_fee, 0, subtotal + p_shipping + p_cod_fee,
    p_payment_method, 'pending', 'placed', true
  ) returning * into o;

  -- Payment record starts UNPAID for both methods (COD is never paid on placement).
  insert into public.payments(order_id, payment_method, payment_status, amount)
  values (o.id, p_payment_method, 'pending', o.total_amount);

  insert into public.order_items(
    order_id, product_id, product_name_snapshot, variant_id,
    variant_name_snapshot, sku_snapshot, unit_price, quantity, line_total)
  select o.id, p.id, p.name, pv.id, pv.phone_model || coalesce(' / ' || pv.colour, ''),
         pv.sku, coalesce(pv.price_override, p.price), g.quantity,
         coalesce(pv.price_override, p.price) * g.quantity
    from (
      select (e ->> 'variant_id')::uuid as variant_id,
             sum((e ->> 'quantity')::integer)::integer as quantity
        from jsonb_array_elements(p_lines) e group by 1
    ) g
    join public.product_variants pv on pv.id = g.variant_id
    join public.products p on p.id = pv.product_id;

  insert into public.order_audit(order_id, action, details)
  values (o.id, 'created',
          jsonb_build_object('payment_method', p_payment_method, 'total', o.total_amount));

  return public._order_summary(o, false);
end $$;

-- Customer submits their UTR (server-only; guest access is by order number + token).
-- Lock order: orders first, then payments (same everywhere, so no deadlocks).
create or replace function public.submit_upi_payment(
  p_order_number text, p_token text, p_reference text, p_screenshot_path text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  pay public.payments%rowtype;
  ref text := upper(btrim(coalesce(p_reference, '')));
begin
  select * into o from public.orders
   where order_number = p_order_number and public_token = p_token for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.payment_method <> 'upi' then raise exception 'not_a_upi_order'; end if;
  if o.order_status = 'cancelled' then raise exception 'order_cancelled'; end if;

  select * into pay from public.payments where order_id = o.id for update;
  if pay.payment_status in ('paid', 'refunded') then raise exception 'already_paid'; end if;
  if ref !~ '^[A-Z0-9]{8,30}$' then raise exception 'invalid_reference'; end if;

  if pay.payment_status = 'submitted' then
    -- Same reference again = harmless retry. A different one = don't silently overwrite.
    if pay.transaction_reference = ref then
      return jsonb_build_object('status', 'already_submitted', 'order_number', o.order_number,
                                'previous_screenshot_path', p_screenshot_path);
    end if;
    raise exception 'payment_under_review';
  end if;

  begin
    update public.payments
       set payment_status = 'submitted', transaction_reference = ref,
           payment_screenshot_path = p_screenshot_path, rejection_reason = null,
           submitted_at = now(), verified_by = null, verified_at = null
     where id = pay.id;
  exception when unique_violation then
    raise exception 'reference_already_used';
  end;

  insert into public.order_audit(order_id, action, details)
  values (o.id, 'payment_submitted',
          jsonb_build_object('reference', ref, 'has_screenshot', p_screenshot_path is not null));

  return jsonb_build_object('status', 'submitted', 'order_number', o.order_number,
                            'previous_screenshot_path', pay.payment_screenshot_path);
end $$;

-- ---------------------------------------------------------- admin operations
-- Authorised inside the database via is_admin(); safe with the admin's own session.
create or replace function public.admin_verify_payment(p_payment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; pay public.payments%rowtype; oid uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select order_id into oid from public.payments where id = p_payment_id;
  if oid is null then raise exception 'payment_not_found'; end if;

  select * into o from public.orders where id = oid for update;
  select * into pay from public.payments where id = p_payment_id for update;

  if pay.payment_method <> 'upi' then raise exception 'not_a_upi_payment'; end if;
  if pay.payment_status = 'paid' then raise exception 'already_verified'; end if;
  if pay.payment_status <> 'submitted' then raise exception 'payment_not_submitted'; end if;
  if o.order_status = 'cancelled' then raise exception 'order_cancelled'; end if;

  update public.payments
     set payment_status = 'paid', verified_by = auth.uid(), verified_at = now(),
         rejection_reason = null
   where id = pay.id;
  update public.orders
     set order_status = case when order_status = 'placed' then 'confirmed' else order_status end
   where id = o.id;

  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, auth.uid(), 'payment_verified',
          jsonb_build_object('amount', pay.amount, 'reference', pay.transaction_reference));
end $$;

create or replace function public.admin_reject_payment(p_payment_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare pay public.payments%rowtype; oid uuid; reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(reason) < 3 or length(reason) > 500 then raise exception 'reason_required'; end if;
  select order_id into oid from public.payments where id = p_payment_id;
  if oid is null then raise exception 'payment_not_found'; end if;

  perform 1 from public.orders where id = oid for update;
  select * into pay from public.payments where id = p_payment_id for update;

  if pay.payment_status = 'paid' then raise exception 'already_verified'; end if;
  if pay.payment_status <> 'submitted' then raise exception 'payment_not_submitted'; end if;

  update public.payments
     set payment_status = 'rejected', rejection_reason = reason,
         verified_by = auth.uid(), verified_at = now()
   where id = pay.id;
  insert into public.order_audit(order_id, actor_id, action, details)
  values (oid, auth.uid(), 'payment_rejected',
          jsonb_build_object('reason', reason, 'reference', pay.transaction_reference));
end $$;

-- COD: admin records that the cash was actually collected (order must be dispatched).
create or replace function public.admin_mark_cod_paid(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; pay public.payments%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  select * into pay from public.payments where order_id = o.id for update;

  if o.payment_method <> 'cod' then raise exception 'not_a_cod_order'; end if;
  if o.order_status = 'cancelled' then raise exception 'order_cancelled'; end if;
  if pay.payment_status = 'paid' then raise exception 'already_paid'; end if;
  if pay.payment_status <> 'pending' then raise exception 'payment_not_pending'; end if;
  if o.order_status not in ('shipped', 'delivered') then raise exception 'cod_not_shipped'; end if;

  update public.payments set payment_status = 'paid', verified_by = auth.uid(), verified_at = now()
   where id = pay.id;
  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, auth.uid(), 'cod_collected', jsonb_build_object('amount', pay.amount));
end $$;

-- Refunds are made outside the site (bank/UPI app); this records that it happened.
create or replace function public.admin_mark_refunded(p_payment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare pay public.payments%rowtype; oid uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select order_id into oid from public.payments where id = p_payment_id;
  if oid is null then raise exception 'payment_not_found'; end if;
  perform 1 from public.orders where id = oid for update;
  select * into pay from public.payments where id = p_payment_id for update;

  if pay.payment_status = 'refunded' then raise exception 'already_refunded'; end if;
  if pay.payment_status <> 'paid' then raise exception 'payment_not_paid'; end if;

  update public.payments set payment_status = 'refunded' where id = pay.id;
  update public.orders set needs_review = false
   where id = oid and review_reason = 'cancelled_with_payment';
  insert into public.order_audit(order_id, actor_id, action, details)
  values (oid, auth.uid(), 'payment_refunded', jsonb_build_object('amount', pay.amount));
end $$;

create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; pay public.payments%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') then
    raise exception 'invalid_status';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.order_status = 'cancelled' then raise exception 'order_cancelled'; end if;
  if p_status = o.order_status then return; end if;

  if p_status = 'cancelled' then
    perform public._cancel_and_restock(o.id, auth.uid(), 'admin_cancelled');
    return;
  end if;

  select * into pay from public.payments where order_id = o.id;
  if pay.payment_status = 'refunded' then raise exception 'order_refunded'; end if;
  -- A UPI order can't be fulfilled until the owner has verified the payment.
  if o.payment_method = 'upi' and pay.payment_status <> 'paid' and p_status <> 'placed' then
    raise exception 'payment_not_verified';
  end if;

  update public.orders set order_status = p_status where id = o.id;
  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, auth.uid(), 'status_changed',
          jsonb_build_object('from', o.order_status, 'to', p_status));
end $$;

-- --------------------------------------------------------------- privileges
revoke all on function public._order_summary(public.orders, boolean) from public, anon, authenticated;
revoke all on function public._cancel_and_restock(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public._release_expired(integer) from public, anon, authenticated;
revoke all on function public.sync_order_payment_status() from public, anon, authenticated;
revoke all on function public.release_expired_reservations(integer) from public, anon, authenticated;
revoke all on function public.create_order(text, text, jsonb, jsonb, jsonb, integer, integer) from public, anon, authenticated;
revoke all on function public.submit_upi_payment(text, text, text, text) from public, anon, authenticated;
grant execute on function public.release_expired_reservations(integer) to service_role;
grant execute on function public.create_order(text, text, jsonb, jsonb, jsonb, integer, integer) to service_role;
grant execute on function public.submit_upi_payment(text, text, text, text) to service_role;

revoke all on function public.admin_verify_payment(uuid) from public, anon;
revoke all on function public.admin_reject_payment(uuid, text) from public, anon;
revoke all on function public.admin_mark_cod_paid(uuid) from public, anon;
revoke all on function public.admin_mark_refunded(uuid) from public, anon;
revoke all on function public.admin_set_order_status(uuid, text) from public, anon;
grant execute on function public.admin_verify_payment(uuid) to authenticated;
grant execute on function public.admin_reject_payment(uuid, text) to authenticated;
grant execute on function public.admin_mark_cod_paid(uuid) to authenticated;
grant execute on function public.admin_mark_refunded(uuid) to authenticated;
grant execute on function public.admin_set_order_status(uuid, text) to authenticated;
