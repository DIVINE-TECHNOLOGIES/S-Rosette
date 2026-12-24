# Admin guide (store owner)

Sign in at `/admin`.

**Add a product** under Products → Add product.

1. Enter a name, optional description and collection. Enter the selling price in rupees. Add a higher old price to show it crossed out.
2. Choose photos, putting the cover first. You can include one video up to 30 MB. MP4 is recommended.
3. If there are colours, add each name and an optional matching photo. You need at least one photo overall.
4. Search for a company or model. Expand a company to tick models or select all visible matches. For an unlisted phone, type its full name and press Add.
5. Set stock per combination. Two colours and three models with five pieces each give 30 pieces total. Check the total before saving.
6. Leave **Show on the website right away** checked to publish, or uncheck it for a draft. Press the save button once and keep the page open until you see the product list.

**Remove a product** with Delete on the product list. Confirm its name carefully. This permanently removes its variants and media while preserving past order details. To hide it temporarily, open it and choose Archive product.

**Colours on product cards:** the form creates a variant for every selected phone and colour. Shoppers then see colour dots on the product tile. To show the right photo for a colour, upload it and type the same colour name in the image's *Colour* box. The first two photos of a colour are used for the tile and its hover preview. Common names (Black, Sage, Blush, Sky, Navy…) get matching dots automatically; for any other name add a hex code, like `Dusty Rose #c9a0a0`.

**Quick view:** hovering a product tile shows a *Quick view* button (always visible on phones) where shoppers can pick colour and phone model and add to cart without leaving the page.

**Stock:** Products → open product → change a variant's stock → Update. Set **Active** off to hide a variant.

**Orders:** Orders → search/filter → open one. Move it through confirmed → processing → shipped → delivered. Cancelling returns reserved stock.
- **UPI orders** can't be shipped until you approve the payment. Go to **Payments**, filter *submitted*, compare the UTR and amount with your bank/UPI app, then **Approve**. If it doesn't match, **Reject** with a reason; the customer can resubmit.
- **COD orders:** mark the order *shipped*, then press *Mark COD collected* when the cash is received.
- **Refunds:** return the money yourself (bank/UPI), then press *Mark as refunded*.
- A red ⚠ means the order **needs review**. Read the message, act, then *Mark as reviewed*.

**Payment settings:** Admin → **Settings** → UPI ID, business name, QR image, instructions, and the UPI / COD on-off switches. Changes apply to checkout immediately.

**Reserved stock:** stock is held when an order is placed. UPI orders with no payment reference after 2 hours release their stock.

---

# What the owner can change, and how

| I want to change… | Where | Needs a developer? |
|---|---|---|
| Products, prices, photos, phone models, stock, featured, publish/hide | **Admin → Products** | No |
| Collections (names, order, show/hide) | **Admin → Collections** | No |
| Order status, notes | **Admin → Orders** | No |
| Approve/reject UPI payments, COD cash received, refunds | **Admin → Payments** | No |
| UPI ID, QR, payment instructions, UPI/COD on-off | **Admin → Settings** | No |
| Homepage heading/intro text, brand story, contact details | `src/lib/site.ts` | **Yes** |
| Shipping fee, free-shipping amount, COD fee | `src/lib/site.ts` | **Yes** |
| Policy pages (shipping, returns, privacy, terms), FAQ, About | `src/app/(store)/<page>/page.tsx` | **Yes** |
| Colours and fonts | `src/app/globals.css` | **Yes** |
| Logo | Header/footer components | **Yes** |

Changes made by a developer go live when the code is redeployed (a few minutes on Vercel). Admin changes appear on the storefront within about 5 minutes.

**Sample products:** the 8 products shown now are placeholders. Once Supabase is connected, delete or archive them in Admin → Products and add the real ones.

## Website content and logo
- **Admin → Site content**: announcement bar, homepage heading/text/banner image, brand line, "Our story" page text and contact details. Saves go live immediately.
- **Logo in the header/footer:** put your logo (PNG, SVG or WebP, ideally with a transparent background, about 400 px wide) in `public/logo/`, e.g. `public/logo/logo.png`, then restart the site. It replaces the "S.Rosette" text automatically. Keep the wide homepage banner named `s_rosette_website_banner.png` (it is ignored for the logo). If the folder has no logo file, the text name is shown.
- Browser-tab icon: replace `src/app/favicon.ico`.
