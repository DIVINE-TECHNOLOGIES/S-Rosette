# Payments: manual UPI + Cash on Delivery

No payment gateway is integrated. Customers pay by UPI (QR / UPI app) and submit the UTR, or choose COD. The owner verifies manually.

## Flow
**UPI:** checkout → `POST /api/orders` (order + `payments` row, status `pending`, stock reserved) → confirmation page shows QR (exact amount, order no. as note), UPI ID and a form → `POST /api/payments/upi/submit` (UTR + optional screenshot) → status `submitted` → admin approves (`paid`) or rejects with a reason (`rejected`, customer may resubmit).
**COD:** checkout → order + payment `pending` → admin marks shipped, then *Mark COD collected* (`paid`).

The site never says a UPI payment is complete until an admin approves it.

## Migration
1. Back up the database.
2. Run `supabase/migrations/20261129000005_manual_payments.sql` (after migrations 1–4). It drops the Razorpay functions/columns and `payment_events`, converts `orders` constraints (payment methods `upi`/`cod`, payment statuses `pending/submitted/paid/rejected/refunded`, order status `placed` replaces `pending`), and creates `payments`, `payment_settings`, RLS and the private `payment-screenshots` bucket.
3. Existing Razorpay test orders are not converted. Clear test data first, or review them by hand.
4. Admin → Settings: enter UPI ID + business name, switch UPI on.

## Environment variables
Required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`.
**Removed:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `MOCK_PAYMENTS`.

## Endpoints
| Endpoint | Who | Purpose |
|---|---|---|
| `POST /api/orders` | customer | create order (UPI or COD) |
| `POST /api/payments/upi/submit` | customer (order no. + token) | submit UTR / screenshot |
| `POST /api/admin/payments/:id/verify` | admin | approve UPI payment |
| `POST /api/admin/payments/:id/reject` | admin | reject with reason |
| `PATCH /api/admin/orders/:id/payment-status` | admin | COD collected / refunded |
The admin screens call the same database functions directly through server actions.

## Adding a gateway later
Implement `PaymentProvider` in `src/lib/payments/provider.ts`, register it, extend `PaymentMethod` and the DB CHECKs, and have its verified webhook call a SQL function like `admin_verify_payment`. Checkout and order pages already talk only to the provider interface.

## Modified / new files
- **DB:** `supabase/migrations/20261129000005_manual_payments.sql`
- **Lib/services:** `src/lib/payments/{upi,image,qr,provider}.ts`, `src/services/{payments,payment-settings,orders}.ts`, `src/lib/admin/api-auth.ts`, `src/lib/validation/checkout.ts`, `src/lib/site.ts`, `src/types/index.ts`
- **API:** `src/app/api/orders`, `api/payments/upi/submit`, `api/admin/payments/[id]/{verify,reject}`, `api/admin/orders/[id]/payment-status`, `api/cron/release-stock`
- **Storefront:** `components/checkout/{CheckoutForm,UpiPaymentPanel}.tsx`, `app/(store)/checkout/page.tsx`, `app/(store)/order/success/page.tsx`
- **Admin:** `app/admin/actions.ts`, `components/admin/PaymentActions.tsx`, `app/admin/(panel)/{payments,settings,orders,page,layout}`
- **Removed:** all Razorpay code, webhook and mock-payment routes.
- **Tests:** `tests/db/*`, `tests/upi.test.ts`, plus updated pricing/validation tests.

## Acceptance checklist (run on a real project)
UPI/COD visible at checkout; UPI disabled when off or unconfigured; QR shows exact amount; UTR required (8–30 letters/digits); screenshot optional, images only ≤5 MB; submit → "submitted, awaiting verification"; duplicate submit/UTR rejected; admin approve → paid; admin reject → customer can resubmit; COD order created as pending, then collected; UPI order can't ship before approval; customers can't read other orders or screenshots; non-admins can't call admin endpoints; refresh/double-click never creates a second order.

## UI refresh (Dec 2026)
Storefront restyled after the client's reference (Daily Objects): condensed uppercase nav/titles, round collection shortcuts, Filters/Sort pills, flat gray product tiles, green accent. New: colour swatches on product cards, hover photo swap, Quick view popup (`ProductCard.tsx`, `QuickView.tsx`, `lib/product-colours.ts`, `lib/colours.ts`). New migration `20261201000006_image_colours.sql` (adds `product_images.colour`). Payments and admin logic are unchanged.

## Scrapbook styling (Dec 2026)
Brand palette (warm paper, cocoa, sage, butter, dusty rose), handwritten accents (Caveat), polaroid-style product tiles with washi tape, dashed collection rings and stitched borders, hand-drawn flower/sprig/squiggle doodles (`src/components/ui/Doodles.tsx`). Styles live in `src/app/globals.css` (tokens, `.polaroid`, `.tape`, `.hand`, `.stamp`). Tilt/hover motion is disabled for `prefers-reduced-motion`.

## Editable website content (Dec 2026)
New migration `20261204000007_site_content.sql` (single-row `site_content` table, admin-only, public pages read it on the server). Admin → Site content edits announcement bar, homepage text/banner, story and contact details. Brand logo is auto-detected from `public/logo/`.
