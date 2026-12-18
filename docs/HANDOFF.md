# Handoff

Read this first. It says what the project is, where things are, what is verified, and what is still open. For file-level detail read `docs/AI_CONTEXT.md`.

## What it is
A restaurant website for Food Menu, Sardarpura, Jodhpur. Public pages: home, menu, dish, about, contact, privacy. The owner has a password-protected dashboard (`#admin`) for the menu, site settings, a back office (stock, expenses, daily sales, reports), and a database backup download. The site installs to a phone home screen and keeps the menu offline after one visit.

## How to run
1. `npm install`
2. Copy `.env.example` to `.env`. The local `.env` already has an admin password hash (see "Admin password" below).
3. Terminal 1: `npm run start:backend` (API on port 3001).
4. Terminal 2: `npm run dev` (site on port 5173).

## Where things are
- `server.js`: all API routes, validation, sessions, rate limits.
- `lib/menu-db.mjs`: dishes and site settings (SQLite). Adds columns automatically on upgrade.
- `lib/erp-db.mjs`: stock, expenses, daily sales, reports (same database file).
- `src/App.jsx`: hash routing and page titles and descriptions.
- `src/pages/`: Home, Menu, Dish, About, Contact, Privacy.
- `src/admin/`: dashboard. `BackOffice.jsx` is the ERP; `SettingsForm.jsx` holds settings, password change and backup.
- `src/styles.css`: all styles. The layout fixes for the fixed header and the phone dish rows are at the end of the file.
- `public/sw.js`, `public/manifest.webmanifest`: installable app and offline cache.

## Admin password
- The local `.env` has a generated password. Change it in Site settings, then keep the new one in a password manager.
- The stored hash in the database takes priority over `ADMIN_PASSWORD_HASH` once changed in the dashboard.

## Verified
- Backend tests: `npm test` (21).
- Component tests: `npm run test:ui` (8).
- Browser checks: `E2E_PASSWORD=... node tests/e2e.mjs` (19). Needs the site and API running.
- Accessibility scan: `npm run test:a11y`. No serious or critical issues.
- Lighthouse on the home page (production build): Performance 99, Accessibility 97, Best Practices 96, SEO 100. Rerun with `node node_modules/lighthouse/cli/index.js <url>` against `npm run preview` after changes.
- Button audit: every public button and link, and each dashboard tab, clicked without a page error. Three Dishes buttons were rechecked by hand and work.

## Known issues and decisions
- The dish veg and spice values are defaults (vegetarian, spice level 1). The owner should set them.
- Dish photos are placeholders. Real photos need licence-free images that match each dish.
- The sitemap needs the real domain: `SITE_URL=https://... npm run sitemap`.
- The app is installable on phones. A store app would need developer accounts and a separate build.
- Login is limited to 5 attempts per 15 minutes per IP. Sessions are kept in memory, so a restart signs everyone out.
- The ERP profit figure is sales minus recorded expenses. It does not include tax or stock cost.
- Nothing is committed to git.
- A temporary copy of the database may exist at `D:\upgrade-test.sqlite`. Delete it when convenient.

## Next steps
See `docs/NEXT.md`.
