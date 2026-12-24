alter table public.products add column video_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-videos','product-videos',true,31457280,array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "admin product video management" on storage.objects
  for all to authenticated using (bucket_id = 'product-videos' and public.is_admin())
  with check (bucket_id = 'product-videos' and public.is_admin());
-- Storage removal also requires SELECT.
create policy "admin product image access" on storage.objects
  for select to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- One transaction, including the final publish check. Retain caller RLS.
create function public.create_full_product(details jsonb, photos jsonb, models text[], colours text[], stock integer)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  pid uuid;
begin
  if not public.is_admin() then raise exception 'admin_required'; end if;
  if coalesce(cardinality(models),0) = 0 or coalesce(jsonb_array_length(photos),0) = 0 then
    raise exception 'missing_options';
  end if;
  if exists (
    select from jsonb_array_elements(photos) f where not exists (
      select from storage.objects where bucket_id = 'product-images' and name = f->>'path'
    )
  ) or (details->>'video_path' is not null and not exists (
    select from storage.objects where bucket_id = 'product-videos' and name = details->>'video_path'
  )) then raise exception 'missing_upload'; end if;

  insert into public.products(name,slug,description,price,compare_at_price,collection_id,video_path)
    values (details->>'name',details->>'slug',details->>'description',(details->>'price')::integer,
      (details->>'compare_at_price')::integer,(details->>'collection_id')::uuid,details->>'video_path')
    returning id into pid;

  insert into public.product_images(product_id,storage_path,colour,sort_order,is_primary)
    select pid,f->>'path',f->>'colour',idx-1,idx=1
    from jsonb_array_elements(photos) with ordinality as photo(f,idx);

  insert into public.product_variants(product_id,phone_model,colour,stock_quantity)
    select pid,m,c,stock from unnest(models) m
    left join unnest(colours) c on true;

  if (details->>'is_published')::boolean then
    update public.products set is_published = true where id = pid;
  end if;
  return pid;
end $$;
revoke all on function public.create_full_product(jsonb,jsonb,text[],text[],integer) from public,anon;
grant execute on function public.create_full_product(jsonb,jsonb,text[],text[],integer) to authenticated;
