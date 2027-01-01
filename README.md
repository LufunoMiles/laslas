# LASLAS 24

A neighbourhood storefront with a basket, checkout, inventory, and sales reporting.

## Architecture

| Layer | Implementation |
| --- | --- |
| Frontend | Three HTML pages, shared responsive CSS, and vanilla JavaScript. |
| Backend | Node.js 20.12+ and Express 5. The API validates Supabase access tokens and passes the caller's credentials to PostgreSQL. |
| Database | Supabase PostgreSQL with SQL migrations and row-level security. Checkout calculates prices in PostgreSQL and records the order and inventory changes in one transaction. |
| Authentication | Supabase Auth handles email/password sign-up, sign-in, invitations, and password recovery. A private database table grants admin access. |
| File imports | Multer handles uploads. SheetJS reads CSV and XLSX. |
| Images | The product editor accepts public HTTPS URLs from Cloudflare R2 or Supabase Storage. |
| Hosting | Vercel serves the static frontend and runs Express for API requests. |
| Tooling | npm and the Node.js built-in test runner. |

Customers can browse as guests. Checkout uses a passwordless email sign-in link and creates an account automatically for new customers; the basket is kept while they verify their email. When the catalogue is empty, customers can request products and admins can review those requests in the dashboard. Admins can set product specials with optional start and end times; checkout validates the active price in PostgreSQL. Customers can choose collection or delivery, and admins set the delivery fee in the dashboard. Orders record the customer's payment method, fulfillment choice, delivery address, and fee.

## Set up Supabase

For local development with Docker running, use `supabase start` from the repository root. The checked-in CLI config enables the store migration and local Auth callbacks. Use the local API URL and publishable key in your ignored `.env` file. A new catalogue starts empty. Use **Add product** in the admin dashboard to populate it.

For a hosted Supabase project, use the steps below.

1. Create a Supabase project and apply every SQL file in `supabase/migrations/` in timestamp order with your migration workflow. The public catalogue migration enables guest browsing; the product requests migration stores customer requests for admin review; the specials migration adds scheduled sale pricing; the delivery and order RPC migrations add fulfillment options, the admin-managed fee, and corrected order permission handling. Apply all migrations before deploying code that uses delivery settings.
2. Enable email authentication. Set **Site URL** to your deployed origin. Add `http://localhost:3000/auth.html**` and `http://127.0.0.1:3000/auth.html**` to local Auth redirect URLs; for a hosted project, allow `https://your-domain.example/auth.html**` so Supabase can return the sign-in link to the checkout flow. Configure a custom SMTP provider in Supabase Auth so passwordless sign-in links arrive reliably.
3. Create and confirm the first account. Run the SQL below as the project owner with that user's UUID from the Supabase Auth dashboard. Invitation recipients start as regular customers.

The account `Uchedd21002@gmail.com` receives admin access automatically after email confirmation. The local migration configures the same email for local development.

```sql
insert into private.admins (user_id) values ('<user-uuid>');
```

[Supabase Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Supabase Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Run locally

```powershell
Copy-Item .env.example .env
npm ci
npm start
```

Fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env` before opening [http://localhost:3000](http://localhost:3000). Set `SUPABASE_SECRET_KEY` and `APP_ORIGIN` to enable admin invitations. The secret belongs in the server environment.

Open [http://localhost:3000/admin.html](http://localhost:3000/admin.html) directly for the admin dashboard. On Vercel, use `/admin.html` on the deployed domain. The dashboard requires a signed-in account with admin access.

```powershell
npm test
npm run build
```

The build copies the frontend and browser SDK to `public/` for hosting. Shared inventory and orders are loaded from Supabase. The browser saves each user's basket, browsing filters, and unfinished checkout details on that device so they can resume after a reload or sign-in. Data from the earlier browser-only demo stays in that browser.

## Admin imports and images

Import a CSV or XLSX from the admin page. Use columns `name`, `category`, `price`, and `stock`, with optional `icon` and `image_url`. Each import accepts up to 500 products and 2 MiB. An invalid row rejects the whole import.

For images, upload catalogue files to your Cloudflare R2 or Supabase Storage bucket and paste the public HTTPS URL into **Product image URL**. Products use their configured icon when an image is absent or fails to load. [Cloudflare R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/) · [Supabase Storage public assets](https://supabase.com/docs/guides/storage/serving/downloads)

## Deploy to Vercel

Import the repository into a Vercel project. The checked-in `vercel.json` selects Express and builds the public assets. Add the server environment variables from `.env.example` and set `APP_ORIGIN` to the deployed site origin. Add the deployed Auth redirect URL to Supabase before testing account emails. [Express on Vercel](https://vercel.com/docs/frameworks/backend/express)

## Project layout

- `index.html`, `admin.html`, `auth.html` contain the storefront, dashboard, and account screens.
- `assets/` contains shared styles, images, and frontend JavaScript.
- `app.js` defines the Express application. `start.js` starts the local server.
- `server/` contains validation and spreadsheet handling.
- `supabase/` contains the SQL migration and local CLI configuration.
- `test/` contains input validation and API tests.
