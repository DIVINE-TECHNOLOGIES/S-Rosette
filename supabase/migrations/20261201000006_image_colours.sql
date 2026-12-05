-- Optional colour tag on product images, so the storefront can show the right photo
-- when a customer picks a colour swatch on a product card. Matches variants.colour by name.
alter table public.product_images
  add column if not exists colour text
  check (colour is null or length(btrim(colour)) between 1 and 40);
