# Handcrafted Phone Case Store

Ecommerce MVP for handmade phone cases. Next.js (App Router) · TypeScript · Tailwind v4 · Supabase (Postgres, Auth, Storage) · Razorpay Standard Checkout + COD.

> **Status:** code-complete MVP, **not yet run against a real Supabase project or Razorpay Test Mode** (no credentials were available). See [Verification](#verification) for exactly what has and hasn't been tested. Remaining client inputs: [`docs/CLIENT_INPUTS.md`](docs/CLIENT_INPUTS.md).

## Quick start (demo mode, no accounts needed)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without Supabase the storefront runs on labelled demo data (`src/lib/demo-data.ts`). Browsing, filters, product pages and cart work; **checkout and admin need Supabase** (checkout returns "store not configured").

## Full setup

1. **Supabase project** → run the SQL in `supabase/migrations/` in order (or `supabase db push`). Optional demo products: `supabase/seed.sql` (**dev only, never production**).
2. **Env vars** (`.env.local` locally, Vercel project settings in production): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`. Secrets are server-only; never commit `.env*`.
3. **Create the admin** (public sign-up must stay disabled: Supabase → Auth → Providers → Email → turn off *Allow new users to sign up*):
   - Supabase → Auth → Users → *Add user* (email + strong password, auto-confirm).
   - SQL editor: `insert into public.profiles(id, role) values ('<that user id>', 'admin');`
4. Sign in at `/admin`.

## Razorpay

Client creates and owns the account (KYC, settlement bank). Use **Test Mode** keys first.

1. Put test keys in env vars.
2. Dashboard → Webhooks → add `https://<domain>/api/webhooks/razorpay`, set a secret (= `RAZORPAY_WEBHOOK_SECRET`), enable `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`.
3. Run the test list in spec §7.7 (success, failure, closed modal, refresh, duplicate callback/webhook, tampered cart, out-of-stock). Local webhooks need a tunnel (e.g. ngrok).
4. Before live: client completes activation, swap in live keys + live webhook secret, make a small real transaction, confirm it in Dashboard and admin.

**Dev mock payments:** `MOCK_PAYMENTS=true` marks an online order paid without Razorpay so the UI can be exercised. It is hard-disabled in production builds and whenever real keys exist. It is **not** a payment integration.

## How payments stay safe

- Browser sends only variant IDs + quantities. Server re-prices from the DB (`src/lib/pricing`), and `create_order()` re-verifies prices under row lock.
- Stock is reserved atomically at order creation (online + COD). Unpaid online orders expire after 30 min and release stock (opportunistically + daily cron). A late payment revives the order if stock remains, otherwise it is flagged **needs review** for refund.
- `/api/payments/verify` checks the HMAC signature, then fetches the payment from Razorpay and requires `captured` with matching order. The webhook verifies the **raw body** signature. Both call one idempotent DB function (`payment_events` de-duplicates), so replays/out-of-order delivery can't double-apply.
- Amount mismatch, duplicate payment, paid-on-cancelled and partial refunds are never auto-resolved; they raise a review flag.
- The confirmation page says "paid" only when the DB shows `captured`. COD is never labelled an online capture; the admin records collection with an audit entry.
- Double-click/retry safety: client idempotency key → unique `orders.checkout_key`.

## Scripts

`npm run dev | build | start | lint | typecheck | test`

## Deploy (Vercel)

Import the repo, set env vars, deploy. `vercel.json` schedules the stock-release cron (daily; Hobby plan limit). Set the webhook URL in Razorpay. Add your domain, then `NEXT_PUBLIC_SITE_URL`.

## Verification

Run on this codebase: `tsc`, `eslint`, `next build`, and **103 automated tests**:

| Area | Tests |
|---|---|
| Pricing, checkout validation, admin validation, signatures | unit |
| Order creation, idempotency, oversell, tamper, payments lifecycle, expiry/revive, refunds | real Postgres (PGlite) running the actual migrations |
| RLS / privilege checks (anon, non-admin, admin), admin order functions, DB constraints | real Postgres (PGlite) |

Also checked on a production build: anonymous `/admin/*` redirects, bad/missing/edited-body webhook signatures → 400, mock + cron endpoints locked, no secrets in the client bundle. Safety rules were mutation-tested (removing the amount check, price check, or webhook de-dup makes tests fail).

## Known limitations

- **Not tested against real Supabase or Razorpay.** PGlite validates SQL logic/RLS but is single-connection, so true concurrent lock contention is untested. API route handlers (`create-order`, `verify`, webhook DB path) and server actions are not integration-tested. Do the Test Mode checklist before going live.
- No end-to-end browser tests; layouts not yet checked on real devices or with Lighthouse/axe.
- Product images are demo placeholders; no real photography/brand assets.
- Rate limiting is DB-backed per IP (10 checkouts / 10 min). Add Vercel/Cloudflare protection for real abuse.
- COD PIN-code restrictions, courier/tracking, notifications (email/SMS/WhatsApp), customer accounts, coupons: out of MVP scope.
- Product preview before publish is by publish/unpublish (no draft preview route).
- Cron is daily on Hobby; the opportunistic release in `create_order` covers the gap.
- Backups/export: use Supabase backups; document the schedule for the client.
