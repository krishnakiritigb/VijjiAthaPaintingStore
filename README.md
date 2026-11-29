# Paintings store

A painting storefront that reads its catalogue from **Google Drive** and takes payment with **Stripe**.

- Drop an image into the Drive images folder. The **file name is the product name**.
- Add rows for it in a Google Sheet (one row per finish and size, with price and stock).
- The site updates itself within a few minutes. No redeploy.
- Customers can send a **custom request** with a description and a reference image. It lands in your sheet.

Built with Next.js 15 (App Router), TypeScript, Stripe Checkout. Currencies: CAD and USD. Shipping: Canada and US.

---

## 1. Run it on your computer (2 minutes)

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. With no Google settings it shows **demo paintings**, so you can click around right away. The cart works; checkout needs Stripe keys (step 3).

Other commands: `npm run build`, `npm start` (production mode), `npm run typecheck`.

---

## 2. Connect Google Drive and the sheet

### a) Create a service account (a robot login the site uses)
1. Go to https://console.cloud.google.com and create a project (any name).
2. Enable **Google Drive API** and **Google Sheets API** (APIs and Services, Library).
3. IAM and Admin, Service Accounts, create one. Open it, Keys, Add key, JSON. A `.json` file downloads.
4. Paste the **entire contents** of that file into `GOOGLE_SERVICE_ACCOUNT_JSON` in `.env.local` (one line is fine, or base64-encode it).

### b) Images folder
1. Create a Drive folder, for example `Paintings`. Put the images in it.
2. Share it with the service account's email (looks like `name@project.iam.gserviceaccount.com`) as **Viewer**.
3. The folder id is the last part of its URL. Put it in `GOOGLE_DRIVE_IMAGES_FOLDER_ID`.

Image names: `Harbour at Dusk.jpg` becomes the product **Harbour at Dusk**. Matching in the sheet ignores case, spacing and punctuation. Use JPG or PNG under about 15 MB.

### c) Products sheet
1. Create a Google Sheet. Import `docs/products-template.csv` to get the columns.
2. Share it with the service account as **Editor** (Editor is needed so the site can lower stock after a sale and save custom requests).
3. The sheet id is in its URL (`/spreadsheets/d/<ID>/edit`). Put it in `GOOGLE_SHEET_ID`.
4. Keep the products on the **first tab**, or set `GOOGLE_SHEET_TAB`.

| Column | Meaning |
|---|---|
| **Product** | Must match the image file name (without the extension) |
| Description | Shown on the product page. Taken from the first row that has one |
| **Medium** | The finish, for example `Original canvas`, `Canvas print`, `Photo print` |
| **Size** | For example `24 x 36 in` |
| **Price CAD** / Price USD | Dollars. If you fill only one, the other is converted with `FX_USD_PER_CAD` |
| Stock | Blank = made to order (unlimited). `1` = one-of-one original. `0` or `sold` = sold out |
| Year, Series | Optional |
| Active | Put `FALSE` to hide a row without deleting it |

To add a painting: upload the image, then add one row per finish and size. A product appears once it has an image **and** at least one valid row. Problems (a row with no matching image, an image with no rows) are printed in the server log, not shown to customers.

New products show first (sorted by upload date). Changes appear within `CATALOG_CACHE_SECONDS` (default 5 minutes). To refresh instantly, call `POST /api/revalidate` with header `x-revalidate-secret: <REVALIDATE_SECRET>`. Optional Apps Script for the sheet (Extensions, Apps Script; add an installable "On edit" trigger):

```js
function onEdit() {
  UrlFetchApp.fetch('https://YOUR-SITE/api/revalidate', {
    method: 'post',
    headers: { 'x-revalidate-secret': 'YOUR_SECRET' },
  });
}
```

---

## 3. Stripe

1. Create a Stripe account. In the dashboard, copy the **secret key** (use the `sk_test_...` test key first) into `STRIPE_SECRET_KEY`.
2. **Webhook** (marks sold originals as sold in the sheet and refreshes the site):
   - Locally: install the Stripe CLI, then `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. Copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET`.
   - On the live site: Developers, Webhooks, add `https://YOUR-SITE/api/webhooks/stripe`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy its signing secret.
3. Test card: `4242 4242 4242 4242`, any future date, any CVC.
4. Turn on customer receipts: Settings, Emails, "Successful payments".
5. Sales tax: enable **Stripe Tax** in the dashboard, then set `STRIPE_AUTOMATIC_TAX=true`.
6. Shipping is a flat rate per order, set in `.env` (`SHIPPING_CA_CAD`, and so on, in cents). Edit `lib/config.ts` for delivery estimates.

Prices are always read from your sheet **on the server** when checkout starts, so a customer cannot change a price from their browser. Checkout also refuses sold-out or over-stock items.

---

## 4. Custom requests (`/custom`)

Customers describe what they want and can attach one reference image. Photos are shrunk in the browser, then re-checked and stripped of location data on the server.

Each request:
- becomes a row in the **Requests** tab of your sheet (created automatically, columns include name, email, description, status);
- stores the image in `GOOGLE_DRIVE_REQUESTS_FOLDER_ID` and puts the link in the row;
- optionally emails you with the image attached (`RESEND_API_KEY`, `NOTIFY_EMAIL`).

**Important:** a service account has no storage of its own, so Drive will only accept the uploads if the requests folder is inside a **Shared Drive** (Google Workspace), with the service account added as a Content manager. On a personal Google account, skip the folder setting and use the email option (the image is attached to the email) or ask me to switch the upload to an OAuth login.

---

## 5. Deploy (Vercel)

1. Push this folder to GitHub and import it at https://vercel.com.
2. Add every variable from `.env.example` in Project Settings, Environment Variables. Set `NEXT_PUBLIC_SITE_URL` to your real domain (Stripe needs it to show the painting images and to return customers to your site).
3. Deploy, then add the live webhook URL in Stripe (step 3.2) and switch to live Stripe keys when ready.

The site picks CAD or USD from the visitor's country on first visit, and remembers the toggle.

---

## Project map

```
app/                 pages and API routes
  page.tsx           gallery
  painting/[slug]    product page with finish and size picker
  cart, checkout/    cart and thank-you page
  custom, about      custom request form, about page (edit the copy)
  api/checkout       creates the Stripe session (server-side pricing)
  api/webhooks/stripe  lowers stock after payment
  api/requests       custom request form handler
  api/image/[id]     serves Drive images resized and cached (only ids in your folder)
  api/revalidate     instant refresh
components/          cart, buttons, form
lib/google.ts        Drive and Sheets access
lib/build-catalog.ts joins image names to sheet rows
lib/mock.ts          demo data (used until Google is configured)
lib/config.ts        shipping rates, cache time, currency
app/globals.css      all styling (colours and fonts at the top)
```

## Notes

- Not exercised against live services here: Google Drive/Sheets, Stripe payments and the webhook, and Resend email. Everything else (pages, pricing rules, stock checks, form validation, image proxy) was run in demo mode. Do a test purchase with the Stripe test key before going live.
- `npm audit` may list moderate issues in build-time tooling bundled with Next and the Google client. None are in code that handles customer input.
- Each sheet row is one purchasable option. Its id is built from product, medium and size, so renaming any of those in the sheet makes it a new item (carts holding the old one will be told it is unavailable).
