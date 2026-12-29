# Runbook

## Run on your computer
`npm install`, `npm run build`, `npm run start:backend`, then open http://localhost:3001. Dashboard: `/admin`.

## Test on a phone
`npm run build`, `npm run cert`, start the server, open the `https` address it prints. See `docs/NETWORK.md`.

## Deploy
1. Render: New > Blueprint, pick this repo (`render.yaml`). It serves both the website and the API.
2. Set `FRONTEND_URL` and `SITE_URL` to the site's address, plus `ADMIN_PASSWORD_HASH` (`npm run hash-password -- "..."`), `OWNER_EMAIL` and SMTP settings.
3. Sign in at `/admin` as `owner`. Check settings, dishes and allergens.
4. Add tables and print QR cards only after `SITE_URL` is correct.
5. Send a test table request and a test order.

Netlify (`netlify.toml`) is optional for hosting the website alone; then also set `VITE_API_URL`.

## Every release
Run `npm run lint`, `npm test`, `npm run test:ui`, `npm run build`, `npm run test:flows`.

## Backup and restore
- Weekly: dashboard, My account, download backup (or `npm run backup` on the host). Keep a copy elsewhere.
- Restore: stop the server, replace the database file (`DATABASE_PATH`) with the backup, start it.

## Forgotten password
`npm run reset-password -- owner "new-password-of-12-or-more"`

## Common problems
- **Menu will not load:** check the server is running and `FRONTEND_URL` if the website is hosted separately.
- **Login locked:** wait 15 minutes.
- **No emails:** requests are still saved in the dashboard. Check SMTP settings.
- **QR code does not open:** it was printed with the wrong `SITE_URL`, or a new code was made. Print again.
