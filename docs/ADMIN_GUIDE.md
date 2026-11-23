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
