-- DEMO SEED DATA — DEVELOPMENT ONLY.
--
-- Placeholder collections/products so the storefront can be exercised before real
-- data exists. NOT the client's catalogue. DO NOT run this against production.
-- Replace by adding real products in the admin dashboard.
--
-- Images use a site-relative placeholder (/placeholders/case.svg).

insert into public.collections (id, name, slug, description, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'Demo Collection One', 'demo-collection-one', 'Placeholder collection for development.', 1),
  ('c0000000-0000-4000-8000-000000000002', 'Demo Collection Two', 'demo-collection-two', 'Placeholder collection for development.', 2)
on conflict (id) do nothing;

do $$
declare
  n integer;
  pid uuid;
  models text[] := array['iPhone 14', 'iPhone 15', 'Samsung S23', 'Samsung S24'];
  m text;
  i integer;
begin
  for n in 1..12 loop
    pid := ('a0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
    continue when exists (select 1 from public.products where id = pid);

    insert into public.products (id, name, slug, short_description, description, price,
                                 compare_at_price, collection_id, tags, is_featured, is_published)
    values (pid, 'Demo Case ' || lpad(n::text, 2, '0'), 'demo-case-' || lpad(n::text, 2, '0'),
            'Demo product — replace with real catalogue data.',
            'Placeholder demo content used during development.',
            (399 + (n % 5) * 100) * 100,
            case when n % 4 = 0 then (399 + (n % 5) * 100) * 100 + 10000 end,
            ('c0000000-0000-4000-8000-00000000000' || (1 + n % 2))::uuid,
            array['demo'], n <= 4, false);

    insert into public.product_images (product_id, storage_path, alt_text, is_primary)
    values (pid, '/placeholders/case.svg', 'Placeholder image', true);

    i := 0;
    foreach m in array models loop
      insert into public.product_variants (product_id, phone_model, sku, stock_quantity)
      values (pid, m, 'DEMO-' || lpad(n::text, 2, '0') || '-' || upper(replace(m, ' ', '')),
              case when (n + i) % 5 = 0 then 0 else 3 + ((n + i) % 4) end);
      i := i + 1;
    end loop;

    -- Publish last: the publish trigger requires a primary image to exist.
    update public.products set is_published = true where id = pid;
  end loop;
end $$;
