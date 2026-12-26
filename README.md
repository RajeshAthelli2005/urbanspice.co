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

## WhatsApp configuration

Copy `.env.example` to `.env` and set the owner's WhatsApp number in international format without `+`, spaces or dashes:

```env
VITE_WHATSAPP_NUMBER=919652858649
```

The checkout will remain safely disabled until this value is configured.

## Deployment

### Vercel

1. Import the repository in Vercel.
2. Framework preset: Vite.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Add `VITE_WHATSAPP_NUMBER` in Project Settings > Environment Variables.
6. Configure `www.urbanspice.co` or `urbanspice.co` in Domains after DNS/domain verification.

### Netlify

1. Import the repository.
2. Build command: `npm run build`.
3. Publish directory: `dist`.
4. Add `VITE_WHATSAPP_NUMBER` in Site Configuration > Environment Variables.
5. Configure the custom domain in Domain Management.

### GitHub Pages

1. In repository Settings > Pages, set the build and deployment source to **GitHub Actions**.
2. Push to `main`; `.github/workflows/deploy-pages.yml` builds the site with the repository path and publishes `dist`.
3. The site is available at `https://rajeshathelli2005.github.io/urbanspice.co/`.

## Domain and DNS

The domain is not claimed or connected by this project. Verify ownership and registration with the domain registrar, then point DNS as instructed by Vercel or Netlify. Use the canonical production domain consistently in the SEO metadata, sitemap and robots file.

## Business details still required

- Opening hours
- Final restaurant food photography
- Facebook, YouTube and any additional verified social profile URLs
- Google Business Profile integration details
- Canonical domain confirmation
