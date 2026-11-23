-- Row Level Security. Defence in depth: table privileges AND policies.
--
--   * Public (anon):   read published products / active collections only.
--   * Admin:           full access to catalogue; read-only access to orders etc.
--                      (order changes go through the admin_* functions).
--   * Nobody but the server (service role) writes orders, customers or payments.

alter table public.profiles         enable row level security;
alter table public.collections      enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.customers        enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.payment_events   enable row level security;
alter table public.order_audit      enable row level security;
alter table public.rate_limits      enable row level security;

-- Start from nothing, then grant only what is needed.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.collections, public.products,
                public.product_images, public.product_variants
  to anon, authenticated;
grant insert, update, delete on public.collections, public.products,
                public.product_images, public.product_variants
  to authenticated;
grant select on public.profiles to authenticated;
grant select on public.customers, public.orders, public.order_items,
                public.payment_events, public.order_audit
  to authenticated;
-- rate_limits: no grants at all (only the definer function touches it).

-- ---------------------------------------------------------------- profiles
create policy profiles_read_own on public.profiles
  for select to authenticated using (id = auth.uid());
-- No insert/update/delete policies: roles are provisioned out-of-band only.

-- ------------------------------------------------------------- collections
create policy collections_public_read on public.collections
  for select to anon, authenticated using (is_active);
create policy collections_admin_all on public.collections
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- products
create policy products_public_read on public.products
  for select to anon, authenticated using (is_published and not is_archived);
create policy products_admin_all on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy product_images_public_read on public.product_images
  for select to anon, authenticated using (
    exists (select 1 from public.products p
             where p.id = product_images.product_id and p.is_published and not p.is_archived)
  );
create policy product_images_admin_all on public.product_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy product_variants_public_read on public.product_variants
  for select to anon, authenticated using (
    is_active and exists (select 1 from public.products p
             where p.id = product_variants.product_id and p.is_published and not p.is_archived)
  );
create policy product_variants_admin_all on public.product_variants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------- private commerce data (admin read)
create policy customers_admin_read on public.customers
  for select to authenticated using (public.is_admin());
create policy orders_admin_read on public.orders
  for select to authenticated using (public.is_admin());
create policy order_items_admin_read on public.order_items
  for select to authenticated using (public.is_admin());
create policy payment_events_admin_read on public.payment_events
  for select to authenticated using (public.is_admin());
create policy order_audit_admin_read on public.order_audit
  for select to authenticated using (public.is_admin());
