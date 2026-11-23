# Client inputs still required

The site runs on clearly labelled **demo data** and **"pending" pages**. Nothing below has been invented.

| # | Needed from client | Where it goes |
|---|---|---|
| 1 | Brand name + logo | `src/lib/site.ts` (`name`), header/footer |
| 2 | Approve hero + brand copy | `src/lib/site.ts` |
| 3 | Products: photos, names, descriptions, prices, collections | Admin → Products |
| 4 | Compatible phone models, per-model stock/SKU/price | Admin → product → Variants |
| 5 | Shipping charge + free-shipping threshold | `src/lib/site.ts` → `shipping` |
| 6 | COD: on/off, fee, order limit, PIN restrictions, confirmation process | `src/lib/site.ts` → `cod` (PIN restrictions not built yet) |
| 7 | Shipping, returns/refunds, privacy, terms, FAQ text | `src/app/(store)/*/page.tsx` (replace `PendingContent`) |
| 8 | Email, phone/WhatsApp, Instagram | `src/lib/site.ts` → `contact` |
| 9 | Razorpay account (client-owned), KYC, bank, Test then Live keys | Vercel env vars (never chat) |
| 10 | Domain + hosting/Supabase account ownership | Handover |
| 11 | Confirm guest checkout only, and no automated email/SMS | Built as guest checkout; notifications excluded |
