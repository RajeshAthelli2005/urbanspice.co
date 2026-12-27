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
2. For a new Supabase project, copy and run [`supabase/setup.sql`](./supabase/setup.sql). It creates the `public.menu_items` and `public.orders` tables, enables row level security, and seeds only the 48 menu entries and prices currently present in `src/data/menuData.ts`. Review those existing prices before running the setup. Do not rerun setup on the live project.
3. Run the Phase 2 migration described below to install the current pickup-order function.
4. In Supabase **Project Settings > API**, copy the Project URL and the public publishable/anon key.
5. For local development, copy `.env.example` to `.env` and set:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

The publishable/anon key is used by the browser and is not a secret. Never use or expose the `service_role` key in frontend code, `.env` files used by Vite, or GitHub Pages variables. Row level security keeps order records private; the database function calculates prices from the menu table and accepts no client-supplied item prices.

For GitHub Pages, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as repository **Variables** under Settings > Secrets and variables > Actions. The deployment workflow passes them into the public build. Once configured, the site loads its menu from Supabase and offers **Place pickup order online** (saved to Supabase) and **Continue on WhatsApp instead** (opens a prefilled message).

Submitted orders can be reviewed in Supabase **Table Editor > public.orders**. The database stores customer contact details, fulfillment choice, item/price snapshots, and the server-calculated subtotal. This checkout does not collect payment details.

### Phase 2: pickup orders and repeat-order protection

In Supabase **SQL Editor**, create a new query, copy the complete [`supabase/phase2_pickup_orders.sql`](./supabase/phase2_pickup_orders.sql) file into it, and run it. This safely replaces the order function and adds a phone/time lookup index; it does not drop tables, alter menu data, or rewrite existing orders.

The online checkout accepts pickup orders only and requires a name plus exactly 10 digits. Delivery remains available through WhatsApp. The database checks that every requested menu item is available, calculates its price and subtotal from `public.menu_items`, and stores that snapshot. It also allows at most one new order per phone number every 60 seconds. Retries using the same request ID return the already-created order rather than creating another one. These protections use the existing public RPC and RLS setup; do not put a `service_role` key in the website.

### Testing Phase 2

1. Deploy the site after running the SQL migration. Refresh it and add an available menu item to the cart.
2. Try **Place pickup order online** with a name and a phone value that is not exactly 10 digits. The order should be rejected without creating a row.
3. Use a valid 10-digit phone number and submit one pickup order. This creates a real row in `public.orders`; confirm its item snapshot and subtotal there.
4. Before 60 seconds pass, make a separate order with the same phone number. The database should reject it with a wait message and create no second row. A retry of the original request itself is idempotent.
5. Select **Delivery** and confirm the online button is disabled while WhatsApp remains available. WhatsApp checkout does not create an `orders` row.

### Testing the menu and cart

1. Run `npm run dev` and open the local Vite URL on a phone or narrow browser viewport.
2. Confirm menu items and prices match `public.menu_items` in Supabase. Search and filter categories, add an item, and check that plus/minus quantity controls update the cart subtotal.
3. Select **Continue on WhatsApp instead** to verify the prefilled order message opens. You do not need to send the message; this path does not insert a row into `orders`.
4. To test the online path, select **Place pickup order online** using your own details. This creates a real order row; confirm it appears in Supabase **Table Editor > public.orders**. No payment is collected.

### Phase 3: staff dashboard

After Phase 2 is installed, open Supabase **SQL Editor**, create a new query, paste the complete [`supabase/phase3_staff_orders.sql`](./supabase/phase3_staff_orders.sql) file, and run it. The migration creates a private staff allow-list, staff-only order functions and RLS policies, status-transition checks, menu availability permissions, and the Realtime publication for orders. It does not expose the `orders` table to visitors and does not use a service-role key.

If your Supabase Data API restricts which functions are exposed, allow these functions for RPC: `is_approved_staff`, `staff_list_orders`, and `staff_update_order_status`. Keep the `orders` table unexposed. `menu_items` remains exposed for the customer menu and the staff sold-out switch.

#### Create and approve a staff account

For less account-spam risk, disable public sign-ups in Supabase **Authentication** settings; create staff users from the dashboard instead.

1. In Supabase, open **Authentication > Users > Add user**. Create the staff member with their email and a password; mark the email confirmed if prompted.
2. Copy that user's **UID** from the Users list.
3. In **SQL Editor**, run this query after replacing the placeholder with the copied UID:

```sql
insert into public.staff_members (user_id)
values ('PASTE-STAFF-USER-UID-HERE'::uuid)
on conflict (user_id) do nothing;
```

4. Open `https://rajeshathelli2005.github.io/urbanspice.co/staff` and sign in with that account. Only users listed in `public.staff_members` are approved. To revoke access, delete that user's row from `public.staff_members`.

The staff page shows the latest 100 orders, listens for new orders live, and offers **Accept → Preparing → Ready → Completed**, or **Reject** for a new order. Click **Enable sound** once in the staff page; browsers require a user gesture before playing alerts. The menu availability switch marks an item sold out or available.

#### Verify visitor access and test

Run this read-only query in Supabase SQL Editor. All three result columns should be `true`:

```sql
select
  not has_table_privilege('anon', 'public.orders', 'SELECT') as visitor_select_revoked,
  (
    select relrowsecurity
    from pg_catalog.pg_class
    where oid = 'public.orders'::regclass
  ) as orders_rls_enabled,
  not exists (
    select 1
    from pg_catalog.pg_policies as p
    where p.schemaname = 'public'
      and p.tablename = 'orders'
      and p.cmd in ('SELECT', 'ALL')
      and exists (
        select 1
        from pg_catalog.unnest(p.roles) as granted_role(role_name)
        where granted_role.role_name::text in ('anon', 'public')
      )
  ) as no_visitor_read_policy;
```

Then open `/staff` in a private/incognito window without signing in; it should show only the sign-in form, not orders. For an additional authorization check, sign in with an Auth user that is **not** in `staff_members`; the page must deny access. To test live sound and status changes, keep an approved staff session open, enable sound, and submit a real pickup order from the customer site. That creates an actual row in `public.orders`. To test sold out, switch an item off and refresh the customer menu; it should no longer be listed or accepted in a new order.

### Phase 4: kitchen order tickets and notes

After the Phase 2 order function and Phase 3 staff setup are installed, run the complete [`supabase/phase4_kot_notes.sql`](./supabase/phase4_kot_notes.sql) migration in Supabase **SQL Editor**. It adds a unique, sequential order number and an optional 500-character notes field, backfills existing orders without deleting order data, and updates the order RPC to save notes. The existing RPC signature remains available for older site versions. No menu items or prices are changed.

The cart's optional **Notes for the kitchen** field is saved with online pickup orders and included in WhatsApp messages. In `/staff`, choose **Print KOT** on an order to see the 80 mm preview, then choose **Print KOT** in the preview to open the browser's print dialog. Select an 80 mm receipt roll in the print settings; the ticket includes the order number, time, customer, item quantities, and notes.

#### Test Phase 4

1. Run the migration above, then deploy the updated frontend. Confirm the migration finishes successfully before deploying.
2. Sign in to `/staff` with an approved account. Submit a clearly labeled test pickup order with an available menu item and a short kitchen note. This creates a real order and may alert staff, so coordinate the test with the team or use a non-production Supabase project.
3. In Supabase **Table Editor > public.orders**, verify the new row has an `order_number`, the note in `notes`, and the expected item/quantity snapshot.
4. In the staff dashboard, verify the order card shows the kitchen note. Choose **Print KOT** and confirm the preview shows the order number, local time, customer name, item names and quantities, and note. Choose **Print KOT** again and verify the browser print preview uses an 80 mm page.
5. Submit an order without notes to verify the order still succeeds and the printed ticket shows `None` under notes. Use WhatsApp ordering to verify a supplied note appears in the prefilled message; WhatsApp remains separate and does not create a database order.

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
