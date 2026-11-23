-- Trusted business logic. Everything that moves stock or money lives here so it
-- runs in one transaction with row locks.
--
-- Stock policy (documented per spec 7.6):
--   * Stock is RESERVED (decremented) atomically when an order is created, for
--     both online and COD orders.
--   * An unpaid online order expires after 30 minutes: it is cancelled and its
--     stock is returned.
--   * A late payment on an expired order revives it if stock is still available;
--     otherwise the order is flagged needs_review so the owner can refund.
--   * Cancelling an order that has not shipped returns its stock.
--
-- Error convention: functions raise exceptions whose MESSAGE is a stable code
-- (e.g. 'insufficient_stock') and whose DETAIL carries context (variant id...).

-- ------------------------------------------------------------------ helpers
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  )
$$;

create or replace function public._order_summary(o public.orders, p_existing boolean)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', o.id,
    'order_number', o.order_number,
    'public_token', o.public_token,
    'total_amount', o.total_amount,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'order_status', o.order_status,
    'razorpay_order_id', o.razorpay_order_id,
    'existing', p_existing
  )
$$;

-- Cancel an order and (if it was reserved and not yet shipped) return its stock.
create or replace function public._cancel_and_restock(p_order uuid, p_actor uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then
    raise exception 'order_not_found';
  end if;
  if o.order_status = 'cancelled' then
    return;
  end if;

  if o.stock_deducted and o.order_status in ('pending', 'confirmed', 'processing') then
    update public.product_variants pv
       set stock_quantity = pv.stock_quantity + oi.quantity
      from public.order_items oi
     where oi.order_id = o.id and oi.variant_id = pv.id;
  end if;

  update public.orders
     set order_status = 'cancelled',
         stock_deducted = false,
         cancel_reason = p_reason
   where id = o.id;

  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, p_actor, 'cancelled', jsonb_build_object('reason', p_reason, 'previous_status', o.order_status));
end $$;

create or replace function public._release_expired(p_minutes integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id from public.orders
     where payment_method = 'razorpay'
       and payment_status in ('pending', 'failed')
       and order_status = 'pending'
       and stock_deducted
       and created_at < now() - make_interval(mins => p_minutes)
     for update skip locked
  loop
    perform public._cancel_and_restock(r.id, null, 'payment_window_expired');
    n := n + 1;
  end loop;
  return n;
end $$;

-- ------------------------------------------------------------ create_order
-- The caller (server) supplies the prices it computed. They are RE-VERIFIED here
-- under row lock against the database, so a stale or tampered price is rejected.
create or replace function public.create_order(
  p_checkout_key text,
  p_payment_method text,
  p_customer jsonb,
  p_address jsonb,
  p_lines jsonb,
  p_shipping integer,
  p_cod_fee integer
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  l record;
  v record;
  eff_price integer;
  subtotal integer := 0;
  cust_id uuid;
begin
  if p_payment_method not in ('razorpay', 'cod') then
    raise exception 'invalid_payment_method';
  end if;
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
    if o.payment_method <> p_payment_method then
      raise exception 'checkout_key_conflict';
    end if;
    return public._order_summary(o, true);
  end if;

  perform public._release_expired(30);

  -- Pass 1: lock each variant (in id order, to avoid deadlocks), verify, reserve.
  for l in
    select (e ->> 'variant_id')::uuid as variant_id,
           sum((e ->> 'quantity')::integer)::integer as quantity,
           max((e ->> 'unit_price')::integer)::integer as unit_price
      from jsonb_array_elements(p_lines) e
     group by 1
     order by 1
  loop
    if l.quantity < 1 or l.quantity > 10 then
      raise exception 'invalid_quantity' using detail = l.variant_id::text;
    end if;

    select pv.stock_quantity, pv.is_active, pv.price_override, p.price, p.is_published
      into v
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
     where pv.id = l.variant_id
       for update of pv;

    if not found then
      raise exception 'variant_not_found' using detail = l.variant_id::text;
    end if;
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

    update public.product_variants
       set stock_quantity = stock_quantity - l.quantity
     where id = l.variant_id;

    subtotal := subtotal + eff_price * l.quantity;
  end loop;

  insert into public.customers(name, phone, email)
  values (p_customer ->> 'name', p_customer ->> 'phone', nullif(p_customer ->> 'email', ''))
  on conflict (phone) do update
     set name = excluded.name,
         email = coalesce(excluded.email, public.customers.email)
  returning id into cust_id;

  insert into public.orders(
    checkout_key, customer_id,
    ship_name, ship_phone, ship_email,
    ship_address_line1, ship_address_line2, ship_landmark,
    ship_city, ship_state, ship_pin_code,
    subtotal_amount, shipping_amount, cod_fee_amount, discount_amount, total_amount,
    payment_method, payment_status, order_status, stock_deducted
  ) values (
    p_checkout_key, cust_id,
    p_customer ->> 'name', p_customer ->> 'phone', nullif(p_customer ->> 'email', ''),
    p_address ->> 'line1', nullif(p_address ->> 'line2', ''), nullif(p_address ->> 'landmark', ''),
    p_address ->> 'city', p_address ->> 'state', p_address ->> 'pin',
    subtotal, p_shipping, p_cod_fee, 0, subtotal + p_shipping + p_cod_fee,
    p_payment_method, 'pending', 'pending', true
  ) returning * into o;

  -- Pass 2: item snapshots (variants are already locked by this transaction).
  insert into public.order_items(
    order_id, product_id, product_name_snapshot, variant_id,
    variant_name_snapshot, sku_snapshot, unit_price, quantity, line_total
  )
  select o.id, p.id, p.name, pv.id,
         pv.phone_model || coalesce(' / ' || pv.colour, ''),
         pv.sku,
         coalesce(pv.price_override, p.price),
         g.quantity,
         coalesce(pv.price_override, p.price) * g.quantity
    from (
      select (e ->> 'variant_id')::uuid as variant_id,
             sum((e ->> 'quantity')::integer)::integer as quantity
        from jsonb_array_elements(p_lines) e
       group by 1
    ) g
    join public.product_variants pv on pv.id = g.variant_id
    join public.products p on p.id = pv.product_id;

  insert into public.order_audit(order_id, action, details)
  values (o.id, 'created', jsonb_build_object('payment_method', p_payment_method, 'total', o.total_amount));

  return public._order_summary(o, false);
end $$;

-- ---------------------------------------------------------- Razorpay linking
create or replace function public.attach_razorpay_order(p_order_id uuid, p_razorpay_order_id text)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.payment_method <> 'razorpay' then raise exception 'not_an_online_order'; end if;
  if o.razorpay_order_id is not null and o.razorpay_order_id <> p_razorpay_order_id then
    raise exception 'razorpay_order_already_attached';
  end if;
  update public.orders set razorpay_order_id = p_razorpay_order_id where id = p_order_id;
end $$;

-- Used when creating the Razorpay order fails after the internal order exists.
create or replace function public.cancel_order_system(p_order_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public._cancel_and_restock(p_order_id, null, p_reason);
end $$;

-- --------------------------------------------------------- payment recording
-- Both the browser verify route and the webhook call this. It is idempotent:
-- replays, duplicate deliveries and out-of-order arrival never double-apply.
create or replace function public.record_payment_captured(
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_amount integer,
  p_event_id text,
  p_event_type text,
  p_summary jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  it record;
  st integer;
  can_revive boolean := true;
  inserted integer;
begin
  select * into o from public.orders where razorpay_order_id = p_razorpay_order_id for update;
  if not found then
    insert into public.payment_events(provider, provider_event_id, event_type, payload_summary)
    values ('razorpay', p_event_id, p_event_type, p_summary || jsonb_build_object('note', 'order_not_found'))
    on conflict (provider, provider_event_id) do nothing;
    return jsonb_build_object('status', 'order_not_found');
  end if;

  insert into public.payment_events(order_id, provider, provider_event_id, event_type, payload_summary)
  values (o.id, 'razorpay', p_event_id, p_event_type, p_summary)
  on conflict (provider, provider_event_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('status', 'duplicate_event', 'order_number', o.order_number);
  end if;

  if o.payment_status = 'captured' then
    if o.razorpay_payment_id = p_razorpay_payment_id then
      return jsonb_build_object('status', 'already_captured', 'order_number', o.order_number);
    end if;
    -- A second, different payment for an already-paid order: customer paid twice.
    update public.orders set needs_review = true, review_reason = 'duplicate_payment' where id = o.id;
    insert into public.order_audit(order_id, action, details)
    values (o.id, 'duplicate_payment', jsonb_build_object('payment_id', p_razorpay_payment_id));
    return jsonb_build_object('status', 'duplicate_payment', 'order_number', o.order_number);
  end if;

  if p_amount <> o.total_amount then
    update public.orders set needs_review = true, review_reason = 'amount_mismatch' where id = o.id;
    insert into public.order_audit(order_id, action, details)
    values (o.id, 'amount_mismatch', jsonb_build_object('paid', p_amount, 'expected', o.total_amount));
    return jsonb_build_object('status', 'amount_mismatch', 'order_number', o.order_number);
  end if;

  if o.order_status = 'cancelled' then
    -- Paid after the order was cancelled. Revive only if it expired (not an
    -- admin cancellation) and the stock can be re-reserved.
    if o.cancel_reason = 'payment_window_expired' then
      for it in
        select variant_id, quantity from public.order_items
         where order_id = o.id and variant_id is not null
         order by variant_id
      loop
        select stock_quantity into st from public.product_variants where id = it.variant_id for update;
        if st is null or st < it.quantity then
          can_revive := false;
          exit;
        end if;
      end loop;
    else
      can_revive := false;
    end if;

    if can_revive then
      update public.product_variants pv
         set stock_quantity = pv.stock_quantity - oi.quantity
        from public.order_items oi
       where oi.order_id = o.id and oi.variant_id = pv.id;
      update public.orders
         set payment_status = 'captured', razorpay_payment_id = p_razorpay_payment_id,
             order_status = 'confirmed', stock_deducted = true, cancel_reason = null
       where id = o.id;
      insert into public.order_audit(order_id, action, details)
      values (o.id, 'revived_after_late_payment', jsonb_build_object('payment_id', p_razorpay_payment_id));
      return jsonb_build_object('status', 'captured_revived', 'order_number', o.order_number);
    end if;

    update public.orders
       set payment_status = 'captured', razorpay_payment_id = p_razorpay_payment_id,
           needs_review = true, review_reason = 'paid_on_cancelled_order'
     where id = o.id;
    insert into public.order_audit(order_id, action, details)
    values (o.id, 'paid_on_cancelled_order', jsonb_build_object('payment_id', p_razorpay_payment_id));
    return jsonb_build_object('status', 'paid_on_cancelled_order', 'order_number', o.order_number);
  end if;

  update public.orders
     set payment_status = 'captured',
         razorpay_payment_id = p_razorpay_payment_id,
         order_status = case when order_status = 'pending' then 'confirmed' else order_status end
   where id = o.id;
  insert into public.order_audit(order_id, action, details)
  values (o.id, 'payment_captured', jsonb_build_object('payment_id', p_razorpay_payment_id));
  return jsonb_build_object('status', 'captured', 'order_number', o.order_number);
end $$;

create or replace function public.record_payment_failed(
  p_razorpay_order_id text,
  p_event_id text,
  p_event_type text,
  p_summary jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  inserted integer;
begin
  select * into o from public.orders where razorpay_order_id = p_razorpay_order_id for update;
  if not found then
    return jsonb_build_object('status', 'order_not_found');
  end if;

  insert into public.payment_events(order_id, provider, provider_event_id, event_type, payload_summary)
  values (o.id, 'razorpay', p_event_id, p_event_type, p_summary)
  on conflict (provider, provider_event_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('status', 'duplicate_event');
  end if;

  -- A failed attempt never overrides a captured payment (the customer may retry
  -- inside the same Razorpay order and then succeed).
  if o.payment_status in ('pending', 'failed') then
    update public.orders set payment_status = 'failed' where id = o.id;
  end if;
  return jsonb_build_object('status', 'failed_recorded', 'order_number', o.order_number);
end $$;

create or replace function public.record_payment_refunded(
  p_razorpay_payment_id text,
  p_amount integer,
  p_event_id text,
  p_event_type text,
  p_summary jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  inserted integer;
begin
  select * into o from public.orders where razorpay_payment_id = p_razorpay_payment_id for update;
  if not found then
    return jsonb_build_object('status', 'order_not_found');
  end if;

  insert into public.payment_events(order_id, provider, provider_event_id, event_type, payload_summary)
  values (o.id, 'razorpay', p_event_id, p_event_type, p_summary)
  on conflict (provider, provider_event_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('status', 'duplicate_event');
  end if;

  if p_amount >= o.total_amount then
    update public.orders set payment_status = 'refunded' where id = o.id;
    insert into public.order_audit(order_id, action, details)
    values (o.id, 'refunded', jsonb_build_object('amount', p_amount));
    return jsonb_build_object('status', 'refunded', 'order_number', o.order_number);
  end if;

  -- Partial refund: keep payment captured, but tell the owner.
  update public.orders set needs_review = true, review_reason = 'partial_refund' where id = o.id;
  insert into public.order_audit(order_id, action, details)
  values (o.id, 'partial_refund', jsonb_build_object('amount', p_amount));
  return jsonb_build_object('status', 'partial_refund', 'order_number', o.order_number);
end $$;

-- ------------------------------------------------------------- housekeeping
create or replace function public.release_expired_reservations(p_minutes integer default 30)
returns integer language sql security definer set search_path = public as $$
  select public._release_expired(p_minutes)
$$;

create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  w timestamptz;
  c integer;
begin
  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits(key, window_start, count)
  values (p_key, w, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into c;
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return c <= p_limit;
end $$;

-- ---------------------------------------------------------- admin operations
-- These authorise INSIDE the database (is_admin()), so they are safe to call
-- with the signed-in admin's own session — no service-role key involved.
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') then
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

  -- An online order cannot be fulfilled until the gateway has confirmed payment.
  if o.payment_method = 'razorpay' and o.payment_status <> 'captured' and p_status <> 'pending' then
    raise exception 'payment_not_captured';
  end if;
  if o.payment_status = 'refunded' then
    raise exception 'order_refunded';
  end if;

  update public.orders set order_status = p_status where id = o.id;
  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, auth.uid(), 'status_changed', jsonb_build_object('from', o.order_status, 'to', p_status));
end $$;

create or replace function public.admin_record_cod_collection(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.payment_method <> 'cod' then raise exception 'not_a_cod_order'; end if;
  if o.order_status = 'cancelled' then raise exception 'order_cancelled'; end if;
  if o.payment_status <> 'pending' then raise exception 'cod_already_recorded'; end if;

  update public.orders
     set payment_status = 'captured', cod_collected_at = now(), cod_collected_by = auth.uid()
   where id = o.id;
  insert into public.order_audit(order_id, actor_id, action, details)
  values (o.id, auth.uid(), 'cod_collected', jsonb_build_object('amount', o.total_amount));
end $$;

create or replace function public.admin_set_order_note(p_order_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.orders set admin_note = nullif(btrim(p_note), '') where id = p_order_id;
  if not found then raise exception 'order_not_found'; end if;
  insert into public.order_audit(order_id, actor_id, action)
  values (p_order_id, auth.uid(), 'note_updated');
end $$;

create or replace function public.admin_clear_review(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.orders set needs_review = false where id = p_order_id;
  insert into public.order_audit(order_id, actor_id, action)
  values (p_order_id, auth.uid(), 'review_cleared');
end $$;

create or replace function public.admin_set_primary_image(p_image_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select product_id into pid from public.product_images where id = p_image_id;
  if pid is null then raise exception 'image_not_found'; end if;
  update public.product_images set is_primary = (id = p_image_id) where product_id = pid;
end $$;

-- ---------------------------------------------------------------- privileges
-- Functions are executable by PUBLIC by default in Postgres: revoke explicitly.
revoke all on function public._order_summary(public.orders, boolean) from public, anon, authenticated;
revoke all on function public._cancel_and_restock(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public._release_expired(integer) from public, anon, authenticated;

-- Server-only (service role): checkout, payments, housekeeping.
revoke all on function public.create_order(text, text, jsonb, jsonb, jsonb, integer, integer) from public, anon, authenticated;
revoke all on function public.attach_razorpay_order(uuid, text) from public, anon, authenticated;
revoke all on function public.cancel_order_system(uuid, text) from public, anon, authenticated;
revoke all on function public.record_payment_captured(text, text, integer, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.record_payment_failed(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.record_payment_refunded(text, integer, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.release_expired_reservations(integer) from public, anon, authenticated;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.create_order(text, text, jsonb, jsonb, jsonb, integer, integer) to service_role;
grant execute on function public.attach_razorpay_order(uuid, text) to service_role;
grant execute on function public.cancel_order_system(uuid, text) to service_role;
grant execute on function public.record_payment_captured(text, text, integer, text, text, jsonb) to service_role;
grant execute on function public.record_payment_failed(text, text, text, jsonb) to service_role;
grant execute on function public.record_payment_refunded(text, integer, text, text, jsonb) to service_role;
grant execute on function public.release_expired_reservations(integer) to service_role;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- Admin functions: callable by signed-in users, but each checks is_admin().
revoke all on function public.admin_set_order_status(uuid, text) from public, anon;
revoke all on function public.admin_record_cod_collection(uuid) from public, anon;
revoke all on function public.admin_set_order_note(uuid, text) from public, anon;
revoke all on function public.admin_clear_review(uuid) from public, anon;
revoke all on function public.admin_set_primary_image(uuid) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text) to authenticated;
grant execute on function public.admin_record_cod_collection(uuid) to authenticated;
grant execute on function public.admin_set_order_note(uuid, text) to authenticated;
grant execute on function public.admin_clear_review(uuid) to authenticated;
grant execute on function public.admin_set_primary_image(uuid) to authenticated;

-- is_admin() is referenced by RLS policies, so every role that queries needs it.
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;
