# Runbook

## Deploy (first time)
1. **API on Render:** New > Blueprint, pick this repo (uses `render.yaml`). Fill the `sync: false` values: `FRONTEND_URL`, `ADMIN_PASSWORD_HASH`, `OWNER_EMAIL`, SMTP settings. Make sure the disk is attached at `/var/data`.
2. **Website on Netlify:** New site from Git, pick this repo (uses `netlify.toml`). Set environment variable `VITE_API_URL` to `https://<your-api>.onrender.com/api`. Optional: `VITE_PHONE_TEL` for the tap-to-call link.
3. Set `FRONTEND_URL` on Render to the Netlify address, then redeploy the API.
4. Log in at `#admin` on the website. Check the menu and settings.
5. Send a test reservation from the contact page. Confirm the email arrives (or check `/var/data/messages.log`).

## Every release
- CI (`.github/workflows/ci.yml`) must be green: lint, tests, build, audit.
- Deploys happen on push to the main branch (Render and Netlify default).
- Run `npm run test:e2e` locally with the site and API running (see `tests/e2e.mjs`).

## Roll back
- Render and Netlify both keep previous deploys: open the service, pick an earlier deploy, click Rollback.
- Data is not touched by a code rollback. The menu lives in the database on the disk.

## Backup and restore
- Backup: on the API host run `node scripts/backup-db.mjs`. Copy the file off the server (download it, or send it to storage). Do this weekly at least.
- Restore: stop the API, replace `DATABASE_PATH` with the backup file, start the API.
- Test one restore once before you need it.

## Change the admin password
1. Log in, open **Site settings**, and use **Change admin password** (current password, then the new one twice, at least 12 characters). The new hash is stored in the database, so no restart is needed.
2. If you forgot the password, run `npm run hash-password -- "new-password"` on your computer and replace `ADMIN_PASSWORD_HASH` on the host (Render), then restart. The stored hash from step 1 takes priority over `ADMIN_PASSWORD_HASH`, so if you changed it in the dashboard before, reset that stored value first (see the note below).
3. Note: the database keeps the dashboard-set hash. To reset it, delete the `admin_password_hash` row from the `settings` table, or restore a backup from before the change.

## Common problems
- **Menu will not load:** check `VITE_API_URL` on Netlify, and `FRONTEND_URL` on Render. Browsers block requests from any other address.
- **Admin says "not set up":** `ADMIN_PASSWORD_HASH` is empty on the API.
- **Login keeps failing:** wait 15 minutes after 5 wrong tries (rate limit).
- **Emails do not arrive:** check `data/messages.log` first. Enquiries are logged even if email fails.
