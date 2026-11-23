-- Handcrafted Phone Case Store — core schema.
-- All money is integer paise. UUID primary keys. RLS is enabled in a later migration.

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
-- One row per admin user. Provisioned manually (see README); never self-serve.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------- collections
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger collections_updated_at before update on public.collections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text,
  description text,
  price integer not null check (price > 0 and price <= 100000000),
  compare_at_price integer check (compare_at_price is null or compare_at_price > 0),
  collection_id uuid references public.collections(id) on delete set null,
  tags text[] not null default '{}',
  is_featured boolean not null default false,
  is_published boolean not null default false,
  -- Archived products are never deleted (orders keep their history).
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not (is_archived and is_published))
);
create index products_collection_idx on public.products(collection_id);
create index products_published_idx on public.products(is_published, is_featured);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  -- Storage object path, or a site-relative path starting with "/" (demo data).
  storage_path text not null check (btrim(storage_path) <> ''),
  alt_text text,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images(product_id, sort_order);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  phone_model text not null check (btrim(phone_model) <> ''),
  colour text,
  sku text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  -- Paise. Null inherits the product price.
  price_override integer check (price_override is null or (price_override > 0 and price_override <= 100000000)),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index product_variants_sku_uidx on public.product_variants(sku) where sku is not null;
create unique index product_variants_option_uidx
  on public.product_variants(product_id, phone_model, coalesce(colour, ''));
create index product_variants_product_idx on public.product_variants(product_id);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

-- Do not publish a product without a name, a price and a primary image.
create or replace function public.enforce_publish_requirements()
returns trigger language plpgsql as $$
begin
  if new.is_published then
    if not exists (
      select 1 from public.product_images
      where product_id = new.id and is_primary
    ) then
      raise exception 'publish_requires_primary_image';
    end if;
  end if;
  return new;
end $$;
create trigger products_publish_check before insert or update on public.products
  for each row execute function public.enforce_publish_requirements();

-- A published product must always keep a primary image.
create or replace function public.protect_primary_image()
returns trigger language plpgsql as $$
begin
  if old.is_primary and exists (
    select 1 from public.products p where p.id = old.product_id and p.is_published
  ) then
    raise exception 'cannot_delete_primary_image_of_published_product';
  end if;
  return old;
end $$;
create trigger product_images_protect before delete on public.product_images
  for each row execute function public.protect_primary_image();

-- --------------------------------------------------------------- customers
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------ orders
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    default ('ORD-' || lpad(nextval('public.order_number_seq')::text, 6, '0')),
  -- Unguessable token: lets a guest view their own confirmation page.
  public_token text not null unique
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  -- Client-generated idempotency key: a retry/double-click never makes two orders.
  checkout_key text not null unique,
  customer_id uuid references public.customers(id) on delete set null,

  -- Address snapshot: later customer edits never alter historic orders.
  ship_name text not null,
  ship_phone text not null,
  ship_email text,
  ship_address_line1 text not null,
  ship_address_line2 text,
  ship_landmark text,
  ship_city text not null,
  ship_state text not null,
  ship_pin_code text not null check (ship_pin_code ~ '^[1-9][0-9]{5}$'),

  subtotal_amount integer not null check (subtotal_amount >= 0),
  shipping_amount integer not null default 0 check (shipping_amount >= 0),
  cod_fee_amount integer not null default 0 check (cod_fee_amount >= 0),
  discount_amount integer not null default 0 check (discount_amount >= 0),
  total_amount integer not null check (total_amount >= 0),
  check (total_amount = subtotal_amount + shipping_amount + cod_fee_amount - discount_amount),

  payment_method text not null check (payment_method in ('razorpay', 'cod')),
  -- Payment status and fulfilment status are deliberately separate fields.
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'authorized', 'captured', 'failed', 'refunded', 'not_applicable')),
  order_status text not null default 'pending'
    check (order_status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),

  razorpay_order_id text unique,
  razorpay_payment_id text unique,

  stock_deducted boolean not null default false,
  cancel_reason text,
  -- Raised when money and records disagree (amount mismatch, double payment...).
  needs_review boolean not null default false,
  review_reason text,
  admin_note text,
  cod_collected_at timestamptz,
  cod_collected_by uuid,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_created_idx on public.orders(created_at desc);
create index orders_status_idx on public.orders(order_status);
create index orders_payment_status_idx on public.orders(payment_status);
create index orders_phone_idx on public.orders(ship_phone);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name_snapshot text not null,
  variant_id uuid references public.product_variants(id) on delete set null,
  variant_name_snapshot text not null,
  sku_snapshot text,
  unit_price integer not null check (unit_price > 0),
  quantity integer not null check (quantity > 0),
  line_total integer not null,
  check (line_total = unit_price * quantity)
);
create index order_items_order_idx on public.order_items(order_id);

-- ---------------------------------------------------------- payment_events
-- Provider events, de-duplicated by (provider, provider_event_id): this is what
-- makes webhook and callback processing idempotent and auditable.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  payload_summary jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);
create index payment_events_order_idx on public.payment_events(order_id);

-- ------------------------------------------------------------- order_audit
create table public.order_audit (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index order_audit_order_idx on public.order_audit(order_id, created_at);

-- ------------------------------------------------------------- rate_limits
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);
