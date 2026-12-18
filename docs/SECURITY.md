# Security — Food Menu

This file lists what is protected, how, and what you must do on the server. Tick the owner checklist before going live.

## How the admin login works
- Password is checked against a hash (`scrypt`, built into Node). The plain password is never stored.
- Create the hash: `npm run hash-password -- "your-password"` (at least 12 characters). Put the printed value in `ADMIN_PASSWORD_HASH`.
- Login: `POST /api/auth/login` returns an `HttpOnly` cookie `fm_session`. The browser cannot read it with JavaScript.
- Sessions last `SESSION_HOURS` (default 8). They are kept in server memory, so a restart logs everyone out.
- Logout: `POST /api/auth/logout` deletes the session.
- Login is limited to 5 tries per 15 minutes per IP.

## Controls in place
| Area | Control | Where |
|---|---|---|
| Authentication | Password hash, session cookie, expiry, logout | `server.js`, `scripts/password.mjs` |
| Write protection | All menu writes need a valid session | `requireAdmin` |
| CSRF | Cookie is `SameSite=None; Secure` in production, so non-JSON requests and unlisted origins are refused | `requireTrustedOrigin` |
| CORS | Allow-list from `FRONTEND_URL`, credentials only for listed origins | `server.js` |
| Headers (API) | `helmet`: strict CSP for JSON, no `X-Powered-By`, frame-ancestors none | `server.js` |
| Headers (site) | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy | `public/_headers` (Netlify) |
| Input validation | Length, enum, integer price, URL scheme, id format; phone, date (real, not past, India time zone) and time (HH:MM) formats on enquiries; body limit 100 kB | `validateItem`, `PHONE_RE`, `isRealDate`, `TIME_RE`, `express.json` |
| Rate limits | Login 5/15 min; enquiry forms 5/hour; all other `/api` routes 300/15 min per IP (health exempt) | `express-rate-limit` |
| Bot filter | Hidden honeypot field `website` on both forms | `Contact.jsx`, enquiry routes |
| Data safety | Atomic writes (temp file then rename) | `writeDB` |
| Errors | No stack traces returned; unknown API routes return 404 JSON | error handler |
| Dependencies | `npm audit --omit=dev`: 0 vulnerabilities (nodemailer upgraded to 10.6.1) | `package.json` |
| Secrets | `.env` and `.env.local` git-ignored; `.env.example` has no real values | `.gitignore` |
| Enquiry log | Local log file, git-ignored | `data/` |

## Known limits (accepted for now)
- Sessions are in memory. Multiple server instances would not share sessions. Fine for one instance.
- Login rate limit is per process memory; resets on restart.
- Only one admin account (the owner).
- No 2FA. Use a long, unique password.
- `style-src 'unsafe-inline'` in the site CSP is needed by React inline styles.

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
1. Change the admin password in **Site settings** (or reset it as in `docs/RUNBOOK.md`). A password change does not end other sessions. They expire within 8 hours, or restart the API to end them now (sessions are kept in memory).
2. Rotate SMTP credentials at the provider.
3. Check `data/messages.log` and `db.json` for unexpected changes.
