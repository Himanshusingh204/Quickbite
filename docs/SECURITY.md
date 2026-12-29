# Security

This file lists what is protected, how, and what you must do on the server. Tick the owner checklist before going live.

## Sign-in and roles
- Accounts are in the database with `scrypt` password hashes (12 characters minimum).
- Sessions are random tokens in an `HttpOnly` cookie; only their SHA-256 hash is stored. They last `SESSION_HOURS`.
- Five wrong passwords per IP, or eight per account, lock sign-in for 15 minutes.
- Every staff route checks the role's permission on the server (`lib/auth-db.mjs`). Refused attempts and all changes are logged.
- Disabling, deleting, demoting or resetting an account ends its sessions.

## Other controls
Public reads (menu, settings, reviews) have their own higher rate limit, so one restaurant Wi-Fi is not locked out. See `docs/NETWORK.md`.

CSRF guard (JSON content type and trusted origin), CORS allow-list, Content-Security-Policy and security headers, parameterised SQL, input validation, rate limits, honeypot on public forms, no stack traces in responses.

## Limits
No website can be promised to be unbreakable. Not included: encryption of the database file at rest (use an encrypted disk), and an outside penetration test. Rate limits are per server process.

## Owner checklist before going live
- [ ] `ADMIN_PASSWORD_HASH` set with a strong password (12+ characters, unique)
- [ ] `NODE_ENV=production` on the API host
- [ ] `FRONTEND_URL` set to the exact website address(es), no trailing slash
- [ ] `SESSION_HOURS` chosen (8 is a reasonable default)
- [ ] `OWNER_EMAIL` and SMTP values are real (not `owner@example.com`)
- [ ] `VITE_API_URL` points to the HTTPS API address
- [ ] API is served over HTTPS (Render provides this)
- [ ] `npm audit --omit=dev` shows no high or critical issues
- [ ] `data/messages.log` is on a persistent disk and is backed up
- [ ] `DATABASE_PATH` (SQLite file) is on a persistent disk
- [ ] Password is stored in a password manager, not in the repo or chat

## If something leaks
1. Change the password under **My account**, or run `npm run reset-password` (see `docs/RUNBOOK.md`). Resetting or disabling an account ends its sessions.
2. Rotate SMTP credentials at the provider.
3. Check the dashboard activity log, `data/messages.log` and the menu for unexpected changes.

## Added 2026-12-26
- Optional two-factor sign-in (authenticator app). A code works once. `npm run reset-password` also turns it off.
- Online payment amounts come from the database; both the checkout answer and the webhook are signature-checked.
- The data export holds guests' phone numbers and table QR codes: keep it private. It has no passwords.

## Local check, 2026-12-29
Run against a temporary copy of the data:

| Tried | Result |
|---|---|
| Dashboard data without signing in, or with a made-up cookie | Refused (401) |
| SQL text in table code, order code, username | Refused; no effect on the database |
| SQL text in a booking name | Stored as plain text; table unchanged |
| Reading the database, TLS key or files outside `downloads/` | Not found |
| Repeated wrong passwords | Blocked after five (429) |
| Very large or broken request, request from another website | Refused (413, 400, 403) |

This is a basic check, not a penetration test.
