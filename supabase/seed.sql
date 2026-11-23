-- SAMPLE DATA - DEVELOPMENT/PREVIEW ONLY. Not the real S.Rosette catalogue.
-- Do not run against production. Add real products in the admin panel instead.

insert into public.collections (id, name, slug, description, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'Pressed Florals', 'pressed-florals', 'Layered botanical collage details.', 1),
  ('c0000000-0000-4000-8000-000000000002', 'Pearls & Charms', 'pearls-and-charms', 'Pearl and antique-gold embellishment.', 2),
  ('c0000000-0000-4000-8000-000000000003', 'Paper & Ephemera', 'paper-ephemera', 'Journal pages, tickets and keepsake scraps.', 3)
on conflict (id) do nothing;

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000001','Butter Meadow Case','butter-meadow-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',89900,null,'c0000000-0000-4000-8000-000000000001',array['sample','floral'],true,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000001','/placeholders/sample-1.svg','Butter Meadow Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000001');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000001','iPhone 14','SR-01-IPHONE14',4) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000001','iPhone 15','SR-01-IPHONE15',5) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000001','Samsung S23','SR-01-SAMSUNGS23',6) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000001','Samsung S24','SR-01-SAMSUNGS24',3) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000001';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000002','Pearl Garden Case','pearl-garden-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',99900,null,'c0000000-0000-4000-8000-000000000002',array['sample','pearl'],true,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000002','/placeholders/sample-2.svg','Pearl Garden Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000002');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000002','iPhone 14','SR-02-IPHONE14',5) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000002','iPhone 15','SR-02-IPHONE15',6) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000002','Samsung S23','SR-02-SAMSUNGS23',3) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000002','Samsung S24','SR-02-SAMSUNGS24',4) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000002';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000003','Antique Charm Case','antique-charm-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',109900,124900,'c0000000-0000-4000-8000-000000000002',array['sample','pearl'],true,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000003','/placeholders/sample-3.svg','Antique Charm Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000003');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000003','iPhone 14','SR-03-IPHONE14',6) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000003','iPhone 15','SR-03-IPHONE15',3) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000003','Samsung S23','SR-03-SAMSUNGS23',4) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000003','Samsung S24','SR-03-SAMSUNGS24',5) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000003';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000004','Journal Page Case','journal-page-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',84900,null,'c0000000-0000-4000-8000-000000000003',array['sample','paper'],true,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000004','/placeholders/sample-4.svg','Journal Page Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000004');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000004','iPhone 14','SR-04-IPHONE14',3) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000004','iPhone 15','SR-04-IPHONE15',4) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000004','Samsung S23','SR-04-SAMSUNGS23',5) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000004','Samsung S24','SR-04-SAMSUNGS24',0) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000004';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000005','Sage Blossom Case','sage-blossom-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',94900,null,'c0000000-0000-4000-8000-000000000001',array['sample','floral'],false,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000005','/placeholders/sample-1.svg','Sage Blossom Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000005');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000005','iPhone 14','SR-05-IPHONE14',4) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000005','iPhone 15','SR-05-IPHONE15',5) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000005','Samsung S23','SR-05-SAMSUNGS23',0) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000005','Samsung S24','SR-05-SAMSUNGS24',3) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000005';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000006','Ticket Stub Case','ticket-stub-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',89900,null,'c0000000-0000-4000-8000-000000000003',array['sample','paper'],false,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000006','/placeholders/sample-4.svg','Ticket Stub Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000006');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000006','iPhone 14','SR-06-IPHONE14',5) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000006','iPhone 15','SR-06-IPHONE15',0) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000006','Samsung S23','SR-06-SAMSUNGS23',3) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000006','Samsung S24','SR-06-SAMSUNGS24',4) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000006';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000007','Dried Bloom Case','dried-bloom-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',104900,119900,'c0000000-0000-4000-8000-000000000001',array['sample','floral'],true,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000007','/placeholders/sample-2.svg','Dried Bloom Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000007');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000007','iPhone 14','SR-07-IPHONE14',0) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000007','iPhone 15','SR-07-IPHONE15',3) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000007','Samsung S23','SR-07-SAMSUNGS23',4) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000007','Samsung S24','SR-07-SAMSUNGS24',5) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000007';

insert into public.products (id,name,slug,short_description,description,price,compare_at_price,collection_id,tags,is_featured,is_published)
values ('a0000000-0000-4000-8000-000000000008','Little Pearls Case','little-pearls-case','Sample product - replace with real details.','Sample listing: a scrapbook-style case with layered details. Replace this text with the real product description, materials and care information.',79900,null,'c0000000-0000-4000-8000-000000000002',array['sample','pearl'],false,false) on conflict (id) do nothing;
insert into public.product_images (product_id,storage_path,alt_text,is_primary) select 'a0000000-0000-4000-8000-000000000008','/placeholders/sample-3.svg','Little Pearls Case (sample illustration)',true where not exists (select 1 from public.product_images where product_id='a0000000-0000-4000-8000-000000000008');
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000008','iPhone 14','SR-08-IPHONE14',3) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000008','iPhone 15','SR-08-IPHONE15',4) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000008','Samsung S23','SR-08-SAMSUNGS23',5) on conflict do nothing;
insert into public.product_variants (product_id,phone_model,sku,stock_quantity) values ('a0000000-0000-4000-8000-000000000008','Samsung S24','SR-08-SAMSUNGS24',6) on conflict do nothing;
update public.products set is_published=true where id='a0000000-0000-4000-8000-000000000008';

