# UrbanSpice.co

Production-oriented restaurant website for UrbanSpice.co, built with React, Vite, TypeScript, Tailwind CSS and Framer Motion.

## Installation

```bash
npm install
```

## Local development

```bash
npm run dev
```

Open the local URL printed by Vite.

## Production build

```bash
npm run build
npm run preview
```

## Supabase online ordering

1. In the Supabase project used by UrbanSpice, open **SQL Editor** and create a new query.
2. Copy and run the complete [`supabase/setup.sql`](./supabase/setup.sql) file. It creates the `public.menu_items` and `public.orders` tables, enables row level security, and installs the `place_order` function. It also inserts only the 48 menu entries and prices currently present in `src/data/menuData.ts`; it does not add new products or prices. Review those existing prices before running the setup.
3. In Supabase **Project Settings > API**, copy the Project URL and the public publishable/anon key.
4. For local development, copy `.env.example` to `.env` and set:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

The publishable/anon key is used by the browser and is not a secret. Never use or expose the `service_role` key in frontend code, `.env` files used by Vite, or GitHub Pages variables. Row level security keeps order records private; the database function calculates prices from the menu table and accepts no client-supplied item prices.

For GitHub Pages, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as repository **Variables** under Settings > Secrets and variables > Actions. The deployment workflow passes them into the public build. Once configured, the site loads its menu from Supabase and offers both **Place order online** (saved to Supabase) and **Continue on WhatsApp instead** (opens a prefilled message).

Submitted orders can be reviewed in Supabase **Table Editor > public.orders**. The database stores customer contact details, fulfillment choice, item/price snapshots, and the server-calculated subtotal. This checkout does not collect payment details.

### Testing the menu and cart

1. Run `npm run dev` and open the local Vite URL on a phone or narrow browser viewport.
2. Confirm menu items and prices match `public.menu_items` in Supabase. Search and filter categories, add an item, and check that plus/minus quantity controls update the cart subtotal.
3. Select **Continue on WhatsApp instead** to verify the prefilled order message opens. You do not need to send the message; this path does not insert a row into `orders`.
4. To test the online path, select **Place order online** using your own details. This creates a real order row; confirm it appears in Supabase **Table Editor > public.orders**. No payment is collected.

## WhatsApp and business configuration

The WhatsApp number is used for the site's contact links and the WhatsApp checkout option. Set it in international format without `+`, spaces or dashes:

```env
VITE_WHATSAPP_NUMBER=919652858649
```

The QR landing page and restaurant contact details can also be configured with `VITE_RESTAURANT_ADDRESS`, `VITE_RESTAURANT_MAP_URL`, `VITE_RESTAURANT_PHONE`, `VITE_RESTAURANT_EMAIL`, and `VITE_RESTAURANT_OPENING_HOURS`. Social URLs use `VITE_INSTAGRAM_URL`, `VITE_FACEBOOK_URL`, and `VITE_YOUTUBE_URL`. Blank optional values are shown as placeholders or omitted; add only confirmed business information. For GitHub Pages, set these as repository **Variables** under Settings > Secrets and variables > Actions; the deployment workflow passes them into the build.

The QR image always encodes `https://rajeshathelli2005.github.io/urbanspice.co/`, independent of these settings. Use the QR page's **A4 poster** and **A6 table stand** print buttons for print layouts.

## Deployment

### Vercel

1. Import the repository in Vercel.
2. Framework preset: Vite.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Add `VITE_WHATSAPP_NUMBER`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in Project Settings > Environment Variables.
6. Configure `www.urbanspice.co` or `urbanspice.co` in Domains after DNS/domain verification.

### Netlify

1. Import the repository.
2. Build command: `npm run build`.
3. Publish directory: `dist`.
4. Add `VITE_WHATSAPP_NUMBER`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in Site Configuration > Environment Variables.
5. Configure the custom domain in Domain Management.

### GitHub Pages

1. In repository Settings > Pages, set the build and deployment source to **GitHub Actions**.
2. Push to `main`; `.github/workflows/deploy-pages.yml` builds the site with the repository path and publishes `dist`.
3. The site is available at `https://rajeshathelli2005.github.io/urbanspice.co/`.
4. The dedicated QR page is available at `https://rajeshathelli2005.github.io/urbanspice.co/qr-code`. Its downloadable high-resolution QR code always points to the main homepage, regardless of menu or design changes.

The GitHub Pages build also publishes the app shell as `404.html`, allowing direct visits to the QR page to load through the client-side router.

## Domain and DNS

The domain is not claimed or connected by this project. Verify ownership and registration with the domain registrar, then point DNS as instructed by Vercel or Netlify. Use the canonical production domain consistently in the SEO metadata, sitemap and robots file.

## Business details still required

- Opening hours
- Final restaurant food photography
- Facebook, YouTube and any additional verified social profile URLs
- Google Business Profile integration details
- Canonical domain confirmation
