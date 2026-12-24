# Handcrafted Phone Case Store

Ecommerce MVP for handmade phone cases. Next.js (App Router) · TypeScript · Tailwind v4 · Supabase (Postgres, Auth, Storage) · manual UPI + Cash on Delivery payments (no payment gateway).

> **Status:** code-complete MVP, **not yet run against a real Supabase project** (no credentials were available). See [Verification](#verification) for exactly what has and hasn't been tested. Remaining client inputs: [`docs/CLIENT_INPUTS.md`](docs/CLIENT_INPUTS.md).

## Quick start (demo mode, no accounts needed)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without Supabase the storefront runs on labelled demo data (`src/lib/demo-data.ts`). Browsing, filters, product pages and cart work; **checkout and admin need Supabase** (checkout returns "store not configured").

## Full setup

1. **Supabase project** → run the SQL in `supabase/migrations/` in order (or `supabase db push`). Optional demo products: `supabase/seed.sql` (**dev only, never production**).
2. **Env vars** (`.env.local` locally, Vercel project settings in production): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`. Secrets are server-only; never commit `.env*`.
3. **Create the admin** (public sign-up must stay disabled: Supabase → Auth → Providers → Email → turn off *Allow new users to sign up*):
   - Supabase → Auth → Users → *Add user* (email + strong password, auto-confirm).
   - SQL editor: `insert into public.profiles(id, role) values ('<that user id>', 'admin');`
4. Sign in at `/admin`.

## Payments (manual UPI + COD)

No gateway is used. Full details, migration steps and the file list are in [`docs/PAYMENTS.md`](docs/PAYMENTS.md).

1. Run all migrations (`20261129000005_manual_payments.sql` replaces the old Razorpay schema; `20261201000006_image_colours.sql` adds the optional colour tag on product images; `20261204000007_site_content.sql` adds editable website content). Apply `20261223000008_product_editor.sql` before using the one-page product form or deleting products. It adds the video bucket, storage policies and transactional product creation.
2. Admin → **Settings** → enter your UPI ID + business name, optionally upload your QR, add instructions, and switch **UPI** on. **COD** can be switched on/off there too. UPI stays off until configured.
3. Customers choose UPI or COD at checkout. For UPI they pay by QR/UPI link, then enter the UTR (and optionally a screenshot). The order stays **unpaid** until you open Admin → **Payments** and approve it after checking your bank/UPI app.

## How payments stay safe

- Browser sends only variant IDs + quantities. Server re-prices from the DB (`src/lib/pricing`), and `create_order()` re-verifies prices under row lock.
- Stock is reserved atomically at order creation. UPI orders with no reference after 2 hours release their stock (opportunistically + daily cron). Once a reference is submitted the stock stays held until you approve or reject.
- A UPI payment becomes **paid** only when an admin approves it (`admin_verify_payment`). The confirmation page never says "paid" before that; it says "submitted for verification".
- One payment per order (unique), one live UTR per payment (unique index), so double submits and reused UTRs are rejected.
- Screenshots: JPEG/PNG/WebP checked by file contents, ≤5 MB, stored in a **private** bucket; admins see 5-minute signed links.
- Order and payment status are kept consistent by database triggers, and every admin action writes an audit entry.
- Double-click/retry safety: client idempotency key → unique `orders.checkout_key`.

## Scripts

`npm run dev | build | start | lint | typecheck | test`

## Deploy (Vercel)

Import the repo, set env vars, deploy. `vercel.json` schedules the stock-release cron (daily; Hobby plan limit). Add your domain, then `NEXT_PUBLIC_SITE_URL`.

## Verification

Run on this codebase: `tsc`, `eslint`, `next build`, and **automated tests**:

| Area | Tests |
|---|---|
| Pricing, checkout validation, admin validation, signatures | unit |
| Order creation, idempotency, oversell, tamper, UPI submit/approve/reject, COD, refunds, expiry | real Postgres (PGlite) running the actual migrations |
| RLS / privilege checks (anon, non-admin, admin), admin order functions, DB constraints | real Postgres (PGlite) |

Also checked on a production build: anonymous `/admin/*` redirects, cron endpoint locked, no secrets in the client bundle. Safety rules were mutation-tested (removing the UTR uniqueness, status-sync or verification guards makes tests fail).

## Known limitations

- **Not tested against real Supabase.** PGlite validates SQL logic/RLS but is single-connection, so true concurrent lock contention is untested. API route handlers and server actions are not integration-tested; walk through the 14 acceptance scenarios in `docs/PAYMENTS.md` on a real project before going live.
- **UPI verification is manual**: there is no automatic bank confirmation, so the owner must check each credit. Orphaned screenshots (uploaded but never linked) are possible in rare failure cases.
- COD "collected" and "paid" are the same state.
- No end-to-end browser tests; layouts not yet checked on real devices or with Lighthouse/axe.
- Product images are demo placeholders; no real photography/brand assets.
- Rate limiting is DB-backed per IP (10 checkouts / 10 min). Add Vercel/Cloudflare protection for real abuse.
- COD PIN-code restrictions, courier/tracking, notifications (email/SMS/WhatsApp), customer accounts, coupons: out of MVP scope.
- Product preview before publish is by publish/unpublish (no draft preview route).
- Cron is daily on Hobby; the opportunistic release in `create_order` covers the gap.
- Backups/export: use Supabase backups; document the schedule for the client.
