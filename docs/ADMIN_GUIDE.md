# Admin guide (store owner)

Sign in at `/admin`.

**Add a product:** Products → New product → fill details → *Create draft*. Then upload images (first becomes primary), add a variant per phone model with stock, tick **Published**, Save. A product can't be published without a primary image.

**Stock:** Products → open product → change a variant's stock → Update. Set **Active** off to hide a variant.

**Orders:** Orders → search/filter → open one. Move it through confirmed → processing → shipped → delivered. Cancelling returns reserved stock.
- **Online orders** can't be fulfilled until Razorpay confirms payment. You can't mark them paid by hand.
- **COD orders:** press *Record COD cash collected* once the cash is received.
- **Refunds:** issue them in the Razorpay Dashboard; the order updates automatically.
- A red ⚠ means the order **needs review** (e.g. customer paid twice). Read the message, act in Razorpay, then *Mark as reviewed*.

**Reserved stock:** stock is held when an order is placed. Unpaid online orders release their stock after 30 minutes.

---

# What the owner can change, and how

| I want to change… | Where | Needs a developer? |
|---|---|---|
| Products, prices, photos, phone models, stock, featured, publish/hide | **Admin → Products** | No |
| Collections (names, order, show/hide) | **Admin → Collections** | No |
| Order status, COD cash received, notes | **Admin → Orders** | No |
| Refunds | Razorpay Dashboard | No |
| Homepage heading/intro text, brand story, contact details | `src/lib/site.ts` | **Yes** |
| Shipping fee, free-shipping amount, COD on/off and fee | `src/lib/site.ts` | **Yes** |
| Policy pages (shipping, returns, privacy, terms), FAQ, About | `src/app/(store)/<page>/page.tsx` | **Yes** |
| Colours and fonts | `src/app/globals.css` | **Yes** |
| Logo | Header/footer components | **Yes** |

Changes made by a developer go live when the code is redeployed (a few minutes on Vercel). Admin changes appear on the storefront within about 5 minutes.

**Sample products:** the 8 products shown now are placeholders. Once Supabase is connected, delete or archive them in Admin → Products and add the real ones.
