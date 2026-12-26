# PLAN — Neel Chulha: production-ready restaurant site

> Historical plan from November 2026. Ordering, roles and reservations in the database were added later. For the current design see [ARCHITECTURE.md](ARCHITECTURE.md).

## Completion status (2026-11-23)
- Phase 1 (stop the bleeding): done.
- Phase 2 (security): done. `docs/SECURITY.md`.
- Phase 3 (data layer): done. SQLite, filters, availability, settings.
- Phase 4 (admin dashboard): done. Login gate, overview, dish manager (add, edit, delete, sold-out and popular toggles), site settings. Browser check confirms the wrong-password refusal. The logged-in dashboard check in `tests/e2e.mjs` needs `E2E_PASSWORD` and was not run.
- Phase 5 (quality): done except Lighthouse. Backend tests (17, `npm test`), component tests (`npm run test:ui`, 3), browser checks (`npm run test:e2e`, 11), axe accessibility check (`npm run test:a11y`, no serious or critical issues on public pages), lint, build, and CI. Not run: Lighthouse score (needs a Chrome run on a deployed URL). Sitemap script exists (`npm run sitemap`, needs `SITE_URL`).
- Phase 6 (optional features): skipped. Most items conflict with owner decisions (online ordering, payments) or need a number, API key, or consent (WhatsApp, Google reviews, analytics).
- Phase 7 (deployment): config-ready. `render.yaml`, `netlify.toml`, `public/_headers`, `docs/RUNBOOK.md`, `npm run backup`. Not deployed; needs hosting accounts and a persistent disk.
- Phase 8 (placeholders and copy): done. Placeholders in place; dish copy plain and marked for owner review.
- Phase 9 (references): done from two web search passes, snippets only. `docs/REFERENCES.md`. Projects were not opened or verified.

Companion to `docs/AI_CONTEXT.md` (read that first). This plan is ordered by risk. Each phase lists the goal, the concrete tasks, and the acceptance check that proves it is done. Tasks are written so an AI session can pick one up without re-reading the whole codebase.

Status legend: `[ ]` todo · `[~]` in progress · `[x]` done.

---

## 0. Scope and assumptions (decide before coding)

| Question | Default I am planning for | Change if… |
|---|---|---|
| Hosting | Frontend on Vercel/Netlify, backend on Render (already used) with a **persistent database** | You want a single VPS |
| Database | SQLite (`better-sqlite3`) for now; Postgres-ready schema | You need multi-instance scaling |
| Admin access | Single admin login with hashed password + HTTP-only session cookie | You want Google login |
| Orders | Phase 1 is **menu + reservations + contact messages**. Online ordering/cart is Phase 6 (optional) | You need payments |
| Language | English UI; INR currency | You need Hindi UI |

Assumptions are reversible. Phases 1–3 are needed in every case.

### Owner decisions (confirmed 2026-11-23) — these override the table above

| Topic | Decision |
|---|---|
| Admin | The owner is the only admin. The project is **open source**, so no secrets or personal data may be committed; admin is created by a setup script that reads env vars. |
| Phone number | Shown **masked** on the public site (e.g. `+91 *** *** 7890`). The real number lives only in the private config, not in the repo. |
| Images | Use **placeholders** now (category SVGs, §Phase 8). Real photos are added later by the owner, from a non-copyright source (e.g. Unsplash/Pexels licence) and must match the dish title. I cannot browse and download images for you, so this is an owner task. |
| Orders | **No online ordering.** Customers order in person or by phone. |
| Reservations | Customer fills a short form; the **details are emailed to the owner** (no database needed). Booking is confirmed by phone call. |
| Contact form | Same as reservations: sends to the owner's email. No message inbox in the dashboard. |
| Domain | **None for now.** Use the free default hosting URLs (frontend on Netlify/Vercel, backend on Render). |
| Dish descriptions | Rewritten in plain, factual language and marked `needs owner review` in `site.json` until confirmed. |

### Scope changes that follow from the decisions
- Phase 3: drop the `reservations` and `contact_messages` tables and inbox routes. Replace with `POST /api/reservations` and `POST /api/contact`, each sending an email to the owner (SMTP or a transactional email API, key in env). Keep rate limiting and validation.
- Phase 4: the dashboard becomes **Menu manager + Site content + Settings** only. Reservations and messages inboxes are removed.
- Phase 7: no custom domain; add a note that a domain can be attached later.
- Open source: add `LICENSE` (MIT suggested — confirm before publishing), `CONTRIBUTING.md`, `.env.example` for both sides, and a `README` with setup steps. Check git history for any personal data before the first public push.

### My own decisions on the remaining items
- Phone and address come from `site.json` (masked phone value committed; real one set via env for the owner only).
- Hero stats and testimonials are removed until real data exists.
- Placeholder SVGs are generated locally, so the site has zero external image requests by default.

---

## Phase 1 — Stop the bleeding (safety and correctness, 1–2 days)

**Status (2026-11-23): implemented and checked.**
- Done: admin token on writes (1.1, temporary until Phase 2 login), CORS allow-list (1.2), README rewritten (1.3), `VITE_API_URL` with local default (1.4), contact and reservation forms sent to the owner (1.5), loading and error states with retry (1.6), navbar scroll on every page (1.7), masked phone and no invented stats or testimonials (1.8), ESLint fixed with `npm run lint` (1.9), brand unified as "Neel Chulha" (1.10).
- Also done (from later phases): placeholder SVGs for every category, plain dish descriptions for owner review, MIT `LICENSE`, `.env.example`, sold-out state, mobile nav fix, 404 view, atomic DB writes, and input validation.
- Checked: `npm run lint` passes, `npm run build` passes, and API tests cover 401, 400 validation, image URL rules, 404, honeypot, rate limit, and CORS origin.
- Email: **temp email decision:** the owner asked for a temporary email for now. I have no way to create an email account, so `.env.example` and the local `.env` use the placeholder `owner@example.com`. Replace `OWNER_EMAIL` and the SMTP values before going live. Until SMTP is set, every enquiry is only written to `data/messages.log`.
- Owner-confirmed: hours, address, and MIT licence (2026-11-23).

Goal: the public site cannot be vandalised, and the repo is no longer broken.

1. **Lock down the write API.**
   - Require an admin session on `POST /api/menu` and `DELETE /api/menu/:id`.
   - Acceptance: an unauthenticated `curl -X DELETE` returns `401`.
2. **Restrict CORS.** Replace `'*'` with an allow-list from env `FRONTEND_URL` (comma-separated). Fail startup if unset in production.
3. **Remove conflict markers from `README.md`** and rewrite it (see Phase 7).
4. **Make the API URL configurable.** In `AppStore.jsx`, use `import.meta.env.VITE_API_URL` with a local default of `http://localhost:3001/api`. Add `.env.example` for both sides. Acceptance: `npm run dev` with no env reads from local `db.json`; production build reads from the env var.
5. **Make the contact form real.** Add `POST /api/contact` that validates and stores the message (see Phase 3). Show an error state on failure, not only on success.
6. **Show backend errors.** Render `error` from `AppStore` in a banner on the Menu and Home pages, with a retry button. Use `loading` to show skeleton cards.
7. **Fix the navbar scroll class.** Move the scroll listener from `Home.jsx` into `Navbar.jsx` (or `App.jsx`) so it works on every page.
8. **Stop invented claims.** Replace hero stats and testimonials with values loaded from config (`src/content/site.json`), and mark them as placeholders until the owner supplies real ones. Remove "Avg Rating 4.8★" and "10+ Years" unless the owner confirms them.
9. **Fix the lint setup.** Make `eslint.config.js` load, add `"lint": "eslint ."` to `package.json`, and add `eslint-plugin-react-hooks`.
10. **Fix package name and brand.** One brand name across `package.json`, `index.html`, `Navbar`, `Footer`, and `document.title`.

Done when: `npm run build` and `npm run lint` pass, and the checks in items 1 and 4 pass.

---

## Phase 2 — Security hardening (2–3 days)

**Status (2026-11-23): implemented and tested.** Password login with a session cookie replaces the temporary token. Helmet, rate limits, CSRF guard, CORS allow-list, and `public/_headers` are in place. `npm audit --omit=dev` reports 0 vulnerabilities. The full control list and the owner checklist are in `docs/SECURITY.md`. Tests run: 401 without login, wrong password refused, 429 after 6 logins, 403 for an unlisted origin, 415 for non-JSON writes, logout ends the session, and security headers present.
Not done here (deferred): zod (manual validation used instead), a login screen (Phase 4), and a shared session store (only needed with several server instances).

Goal: meet a reasonable OWASP baseline for a small public site with one admin.

Backend
1. **Auth.** Admin user stored in env or DB with a bcrypt/argon2 hash. Login route `POST /api/auth/login` sets an `HttpOnly; Secure; SameSite=Strict` cookie. Logout route clears it. Session expires after 8 hours.
2. **Validation.** Use `zod` schemas for every route body. Reject unknown fields. Limits: name ≤ 80 chars, description ≤ 400, price 0–100000 integer, category from the enum in `constants.js`, image must be an `https://` URL or a relative `/placeholders/…` path.
3. **Body limits.** `express.json({ limit: '100kb' })`.
4. **Headers.** Add `helmet`. Set a CSP in production that allows only self, Google Fonts, the maps iframe host, and the image hosts you use.
5. **Rate limiting.** `express-rate-limit` on `/api/auth/*` (5 per 15 min per IP) and on `/api/contact` (5 per hour per IP).
6. **Honeypot + basic bot check** on the contact and reservation forms (hidden field). Optional: Cloudflare Turnstile later.
7. **Safe writes.** Replace `writeFileSync` with an atomic write (write to temp file, then `rename`), or move to SQLite (Phase 3).
8. **Errors.** Global error handler returns `{ error: "message" }` with no stack trace in production. Log with timestamps.
9. **Dependency hygiene.** Run `npm audit`; fix or document each high/critical item. Add Dependabot or `npm audit` in CI.
10. **Secrets.** `.env` stays git-ignored. Add `.env.example`. Never commit the admin password.
11. **Trust proxy.** Set `app.set('trust proxy', 1)` behind Render so rate limits use the real client IP.

Frontend
12. **No secrets in the bundle.** Only `VITE_*` public values.
13. **Link safety.** Keep `rel="noopener noreferrer"` on external links (already present on the maps link; check every new link).
14. **Image URLs.** Admin-entered image URLs must pass the zod URL check (Phase 2.2). Render images with `referrerPolicy="no-referrer"` where needed.
15. **Contact form.** Client-side validation, and a server-side error shown to the user.

Acceptance: a checklist in `docs/SECURITY.md` is ticked; `curl` tests for 401, 413 (body too big), 429 (rate limit), and invalid-body 400 all pass; `npm audit --omit=dev` shows no high/critical items.

---

## Phase 3 — Data layer and missing backend features (2–3 days)

**Status (2026-11-23): done and tested.** Menu now lives in SQLite (`data/menu.sqlite`, built into Node 22.13+, no native build). `db.json` is imported once when the database is empty. Routes added: `GET /api/menu` with `category`, `q`, `popular`, `available` filters (cached 60 s), `GET /api/menu/:id`, `PATCH /api/menu/:id/availability`. Search text is matched literally. Dropped per owner decision: reservation and message tables and inbox routes (enquiries go by email, logged to `data/messages.log`). Stable ids: new dishes get a random suffix. Stale `seed.cjs` removed. Tests: filters, literal search, sold-out, update vs create, delete and 404, SQL-looking input stored as text.

1. **Move storage to SQLite** (`better-sqlite3`). Tables: `menu_items`, `contact_messages`, `reservations`, `admin_users`, `sessions`.
   - Migration script from `db.json` → SQLite (one-time). Keep `db.json` as a seed file.
2. **Stable IDs.** Generate with `nanoid` on create; keep the slug only as a display/URL helper, unique-suffixed on collision.
3. **Routes** (all JSON):
   - `GET /api/menu?category=&q=&popular=` (public, cached 60s)
   - `GET /api/menu/:id` (public)
   - `POST /api/menu`, `PUT /api/menu/:id`, `DELETE /api/menu/:id` (admin)
   - `PATCH /api/menu/:id/availability` (admin: toggle sold-out)
   - `POST /api/contact` (public, validated, rate-limited)
   - `POST /api/reservations` (public: name, phone, date, time, guests, note)
   - `GET /api/admin/contact`, `GET /api/admin/reservations`, `PATCH …/status` (admin)
   - `GET /api/health` (for Render health check)
4. **Availability.** Add `available: boolean` to menu items. Unavailable items show a "Sold out today" badge and are excluded from "Popular".
5. **Reservation status flow.** `new → confirmed → done | cancelled`.

Acceptance: `npm run seed` recreates the DB; all routes covered by a small integration test (Phase 5).

---

## Phase 4 — Admin dashboard (3–5 days)

The dashboard is the largest missing feature. Route it as `#admin` and protect it with the login from Phase 2. Lazy-load it so the public bundle does not grow.

Screens
1. **Login.** Email/username + password. Error states. Redirect after login.
2. **Overview.** Cards: total dishes, dishes marked popular, sold-out count, new messages, new reservations today. A simple bar chart of dishes per category (use `dataviz` guidance when building it).
3. **Menu manager.** Table with search, category filter, sort by price/name. Row actions: edit, duplicate, toggle popular, toggle available, delete (with confirm). Bulk toggle.
4. **Dish editor.** Form: name, category (select), price (₹, integer), description (char counter), image (URL input + preview + "use placeholder" button), popular, available. Inline validation mirroring the zod schema.
5. **Reservations inbox.** List with status tabs (New / Confirmed / Done / Cancelled). Change status. Filter by date.
6. **Messages inbox.** List of contact messages, mark as read, reply via `mailto:` link.
7. **Site content.** Edit hero text, hours, phone, address, testimonials (stored in DB or `site.json`). This removes the need for code changes for routine edits.
8. **Settings.** Change admin password. Log out.

Non-functional
- Mobile-friendly tables (stack on small screens).
- Keyboard accessible; visible focus; labels on every input.
- Optimistic updates with rollback on error.

Acceptance: an admin can add, edit, hide, and delete a dish without touching code, and the public menu reflects the change after a refresh.

---

## Phase 5 — Quality: tests, accessibility, performance (2–3 days)

1. **Unit tests** (Vitest + React Testing Library): `MenuCard` renders price and badges; `Menu` search and category filter; `Contact` form validation; `AppStore` error state.
2. **API tests** (Vitest + supertest): auth required on write routes; validation rejects bad input; rate limit kicks in; atomic DB write.
3. **E2E smoke** (Playwright): home loads, menu search works, contact submit shows success, admin login blocks bad password.
4. **Accessibility:** run axe on each page. Fix contrast (muted `#888` on `#0D0D0D` is borderline — check), add `alt` text from the dish name, `aria-current` on the active nav link, skip-to-content link.
5. **Performance:** lazy-load the Contact map iframe with a placeholder (currently `loading="lazy"` only); serve images at 800px wide with `srcset` or via the image CDN; remove the unused font family (one font stack); target Lighthouse ≥ 90 on mobile.
6. **SEO:** per-page `<title>` and meta description; Open Graph tags; `Restaurant` JSON-LD (name, address, phone, hours, menu link); `robots.txt`; `sitemap.xml`.
7. **404 page** for unknown hashes.

Acceptance: `npm test` and `npm run e2e` pass in CI; Lighthouse mobile ≥ 90 on Performance, Accessibility, Best Practices, SEO.

---

## Phase 6 — Features the restaurant will probably want (optional, pick later)

- Online ordering / cart with a pickup-time slot (needs payment decision first).
- Table booking calendar with capacity rules.
- WhatsApp "Order on WhatsApp" button per dish (simple `wa.me` link, no backend).
- Google Reviews feed (needs Places API key).
- Multi-language toggle (English / Hindi).
- Print-friendly menu PDF export.
- Analytics: privacy-friendly (Plausible or GA4 with consent).

Do not start this phase until Phases 1–5 are accepted.

---

## Phase 7 — Deployment readiness (1–2 days)

1. **Environment matrix**
   | Var | Where | Example |
   |---|---|---|
   | `VITE_API_URL` | frontend build | `https://api.example.com/api` |
   | `FRONTEND_URL` | backend | `https://example.com` (comma list) |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` | backend | (never committed) |
   | `DATABASE_PATH` | backend | `/var/data/menu.db` |
   | `PORT` | backend | provided by host |
2. **Frontend hosting.** Build with `npm run build`; deploy `dist/` to Vercel/Netlify. Add SPA fallback rewrite (`/* → /index.html`) if routing moves to the History API later.
3. **Backend hosting.** Render web service. Attach a **persistent disk** at `/var/data` (free tier has no persistent disk; upgrade or move the DB). Health check `/api/health`. Node 20+ pinned in `engines`.
4. **CI** (GitHub Actions): install → lint → test → build → `npm audit --omit=dev`. Deploy on `main` only.
5. **Backups.** Nightly SQLite backup (`sqlite3 .backup`) to object storage; test one restore.
6. **Monitoring.** Uptime check on `/api/health`; error log alerts.
7. **Runbook** in `docs/RUNBOOK.md`: how to deploy, roll back, rotate the admin password, restore a backup.
8. **Domain & HTTPS.** Custom domain, HTTPS only, HSTS, redirect `http → https`.
9. **Release checklist** (`docs/RELEASE.md`) — copy the engineering:deploy-checklist items.

Acceptance: a fresh clone deploys to a staging URL with a single documented command set, and the runbook was followed once end-to-end.

---

## Phase 8 — Placeholders and humanised content

### Placeholder images (no generated images available)
- Create `public/placeholders/` with one SVG per category (`fast-food.svg`, `snacks.svg`, `main-course.svg`, `chinese.svg`, `south-indian.svg`, `desserts.svg`, `drinks.svg`) plus `hero.svg`, `about.svg`, and `dish-default.svg`. Each is a simple flat illustration or a solid-colour tile with the category emoji — small, no external request.
- `MenuCard` and the dashboard use `onError` on `<img>` to swap in the category placeholder. Use `item.image || placeholderFor(item.category)` as the source.
- Keep Unsplash URLs only as optional content; the site must look correct with no external images.
- Replace the hero and about images with the placeholder SVG until real photos are supplied. Add a `TODO` in `site.json` so the owner knows what to upload.

### Humanised copy and code
- Replace marketing jargon ("Artisanal", "Hits Different", "Premium Fast Food Showcase", "Food Tech aesthetic") with plain, specific language written for this restaurant.
- Replace invented testimonials and stats (see Phase 1.8) with an empty state or placeholders labelled as such.
- Write dish descriptions from what the kitchen actually makes. Ask the owner to confirm ingredients (e.g., "San Marzano tomatoes", "Alphonso mango") before publishing.
- Code comments: keep the file header comments (they help AI and humans), but remove over-decorated comments ("── HERO ──" banners are fine; remove marketing words from comments). Use plain names (`menuItems`, not `featuredCards`).
- Make the Home hero say what the place is and how to order or visit, in one sentence.

Acceptance: a reader who has never seen the code can explain what the site is for after reading the home page once; no invented facts remain on the public site.

---

## Phase 9 — Reference research (to be done before Phase 4 and Phase 8)

This plan was written from the codebase only. I did **not** yet study external references. Before finalising UI and dashboard decisions, collect 3–5 references and note what to borrow:

- Restaurant-site patterns: a well-built single-restaurant site (menu, hours, map, reservation). Note the nav, menu grid, and CTA placement.
- Admin dashboards for menu management (e.g., open-source restaurant admin or headless-CMS menu templates). Note table layout and the dish editor.
- Express + SQLite starter repos that use `helmet`, `zod`, and cookie sessions. Note the auth middleware pattern.
- The repo's own history: `git log` on `Himanshusingh204/restaurant-menu` for abandoned features.

Output of this phase: a short list in `docs/REFERENCES.md` with the URL, what it does well, and what I will copy or avoid.

---

## Token-saving workflow for AI sessions

1. Start every session by reading `docs/AI_CONTEXT.md` only. It contains the file map, data shapes, known problems, and run steps.
2. Open `docs/PLAN.md` at the phase you are working on. Do not read the whole plan for each task.
3. Work one phase at a time. Keep a small task list in the session, not in new docs.
4. Read a source file only right before editing it. Use `grep -n "symbol" src -r` to find the location first.
5. Never re-read `db.json`, `styles.css`, or `seed.cjs` in full; use targeted `grep` or `node -e` queries.
6. After each phase, update the status markers in this file and the matching rows in `AI_CONTEXT.md` §3 and §6. That keeps the next session cheap.
7. Keep outputs short: report changed files and the acceptance result, not the full diff.

---

## Order of work (summary)

1. Phase 1 — stop the bleeding (safe to do immediately)
2. Phase 2 — security
3. Phase 3 — database and missing backend routes
4. Phase 8 (placeholders part only) — so the site looks right with no images
5. Phase 4 — admin dashboard
6. Phase 5 — tests, accessibility, SEO
7. Phase 7 — deployment
8. Phase 9 — references (run in parallel with 4–5)
9. Phase 6 — optional features, only on request

## Open questions for the owner (only what remains)
1. Confirm the hours and address (`Daily · 10:00 AM – 11:00 PM`, Sardarpura, Jodhpur) are correct.
2. Confirm the email address that should receive reservation and contact emails.
3. Confirm the open-source licence (MIT suggested).

Everything else is decided above.
