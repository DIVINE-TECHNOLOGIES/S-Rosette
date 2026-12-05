-- Owner-editable website content (homepage text/banner, announcement bar, story, contact).
-- One row only. The storefront reads it on the server; only admins can change it.
create table if not exists public.site_content (
  id boolean primary key default true check (id),
  announcement_text    text check (announcement_text is null or length(announcement_text) <= 160),
  announcement_enabled boolean not null default false,
  hero_heading   text check (hero_heading is null or length(hero_heading) <= 120),
  hero_support   text check (hero_support is null or length(hero_support) <= 300),
  hero_cta       text check (hero_cta is null or length(hero_cta) <= 40),
  hero_image_path text,
  brand_story    text check (brand_story is null or length(brand_story) <= 600),
  about_text     text check (about_text is null or length(about_text) <= 4000),
  contact_email    text check (contact_email is null or length(contact_email) <= 254),
  contact_phone    text check (contact_phone is null or length(contact_phone) <= 30),
  contact_whatsapp text check (contact_whatsapp is null or length(contact_whatsapp) <= 30),
  contact_instagram text check (contact_instagram is null or length(contact_instagram) <= 100),
  updated_at timestamptz not null default now()
);
insert into public.site_content (id) values (true) on conflict do nothing;

alter table public.site_content enable row level security;
-- Supabase grants anon/authenticated access to new tables by default: remove it first.
revoke all on public.site_content from anon, authenticated;
grant select, update on public.site_content to authenticated;

create policy site_content_admin_read on public.site_content
  for select to authenticated using (public.is_admin());
create policy site_content_admin_update on public.site_content
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.site_content_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger site_content_touch before update on public.site_content
  for each row execute function public.site_content_touch();
