# AI_CONTEXT — Food Menu

Read this first. Open source files only when you are about to edit them. Last verified: 2026-11-23 (after Phase 1 work).

## 1. What this project is
A single-restaurant website (Sardarpura, Jodhpur). Public pages: home, menu (search + category filter), contact (map, hours, tap-to-call, two forms). The forms email the owner. There is no online ordering. The owner is the only admin. The repo is open source (MIT).

## 2. Stack
- Frontend: React 19, Vite 7, plain CSS (`src/styles.css`), hash routing (`#menu`, `#contact`, default home), React Context for menu state.
- Backend: Express 5 (`server.js`), `cors`, `helmet`, `express-rate-limit`, `dotenv`, `nodemailer`. Storage: SQLite via built-in `node:sqlite` (Node 22.13+), file `DATABASE_PATH`.
- Lint: ESLint 9 flat config (`eslint.config.js`), `npm run lint`.
- Scripts: `dev`, `build`, `preview`, `start:backend`, `lint`. Windows: `start.bat`, `start-backend.bat`.
- No tests yet (Phase 5).

## 3. File map
| File | Owns |
|---|---|
| `src/main.jsx` | Mounts React, `<AppProvider>`, imports CSS |
| `src/App.jsx` | Routing by hash, page switch, 404 view, `document.title` |
| `src/store/AppStore.jsx` | `AppProvider`, `useApp()`: `menu`, `loading`, `error`, `retry`, `upsertMenuItem(item, token)`, `deleteMenuItem(id, token)`. Exports `API_URL` (from `VITE_API_URL`, default `http://localhost:3001/api`) |
| `src/constants.js` | `categories`, `catEmoji`, `RESTAURANT_INFO` (phone masked, `tel` from `VITE_PHONE_TEL`, address, maps, hours), `placeholderFor(category)`, `PLACEHOLDER_IMAGE` |
| `src/pages/Home.jsx` | Hero, why-us strip, popular dishes (category filter, max 6, loading/error), about section (placeholder image) |
| `src/pages/Menu.jsx` | Search (name + description), category tabs, count, loading/error/empty states |
| `src/pages/Contact.jsx` | Info, masked phone, maps link, map iframe, `ReservationForm` and `MessageForm` (POST to `/api/reservations` and `/api/contact`, honeypot field `website`) |
| `src/components/Navbar.jsx` | Brand, links with `aria-current`, "Book a Table", `scrolled` class on every page |
| `src/components/Footer.jsx` | Footer links, year |
| `src/components/MenuCard.jsx` | Dish card: image with placeholder fallback, Popular, "Sold out today", price |
| `src/styles.css` | Dark theme via `:root` variables; notices, skeleton, forms, responsive rules (mobile nav is visible) |
| `server.js` | Express API (see §4). Config from env (see `.env.example`) |
| `lib/menu-db.mjs` | SQLite menu storage (`node:sqlite`): list with filters, get, save (upsert), setAvailable, remove. Seeds from `db.json` once |
| `db.json` | Seed data only (31 dishes). Imported once into SQLite when the DB is empty |
| `public/placeholders/*.svg` | Category placeholders + `dish-default.svg` + `about.svg` |
| `docs/PLAN.md` | Phased plan with status |
| `.env.example` | All env vars with comments |
| `LICENSE` | MIT |
| `data/messages.log` | Enquiry log (git-ignored) |

## 4. API
- `GET /api/menu?category=&q=&popular=1&available=1` — public, cache 60 s. `GET /api/menu/:id` — public.
- `PATCH /api/menu/:id/availability` — admin, body `{available: bool}`.
- `POST /api/menu` — admin, creates or updates by `id`. Body validated: name ≤80, category from enum, integer price 0–100000, description ≤400, image is `https://` or `/placeholders/<name>.svg`, optional `popular`, `available`.
- `DELETE /api/menu/:id` — admin. 404 if missing.
- `POST /api/contact` — public, rate-limited 5/hour/IP. Fields: name, phone, message, honeypot `website`.
- `POST /api/reservations` — public, same limit. Fields: name, phone, date, time, guests (1–50), note (≤300).
- `GET /api/health` — `{ok:true}`.
- Auth routes: `POST /api/auth/login` `{password}` → sets `fm_session` cookie (HttpOnly). `POST /api/auth/logout`. `GET /api/auth/me` → `{admin}`. Password is checked against `ADMIN_PASSWORD_HASH` (scrypt; helper `scripts/password.mjs`, create with `npm run hash-password -- "pw"`). Sessions are in memory. If the hash is unset, admin routes return 503.
- Non-GET requests must send `Content-Type: application/json` and an allowed Origin (CSRF guard). Frontend store sends `credentials: "include"`.
- Security details: `docs/SECURITY.md`. Site headers: `public/_headers`.
- CORS: only origins in `FRONTEND_URL` (comma list, default `http://localhost:5173`).
- Enquiries: always appended to `LOG_PATH`; emailed to `OWNER_EMAIL` only when `SMTP_HOST` is set.

## 5. Data flow
1. `AppProvider` → `GET ${API_URL}/menu` → `menu`, or `error` (shown with retry on Home and Menu).
2. Home and Menu filter `menu` with `useMemo`. Sold-out items are excluded from Popular.
3. Admin UI does not exist yet. The store's `upsertMenuItem` and `deleteMenuItem` take the token as an argument.

## 6. Known open items
- Dish order: popular first, then name (A–Z).
- No admin dashboard (Phase 4).
- No login screen in the UI yet (Phase 4 dashboard). Login is API-only for now.
- Fonts loaded twice (`index.html` and `styles.css`); dead `.hero-bg-img` CSS rule (Phase 5).
- No tests, no SEO tags beyond title and description (Phase 5).
- Dish descriptions are plain placeholders awaiting owner review.
- `README` now correct; old `API_URL` note removed.

## 7. Conventions
- Colours come from CSS variables. Do not hard-code new hex values in components.
- Use `constants.js` for restaurant info and categories.
- Form inputs have `<label htmlFor>`; buttons that toggle have `aria-pressed`.
- Keep Unsplash and other external images out of the site. Use placeholders.

## 8. Verified 2026-11-23
- `npm run lint`: passes.
- `npm run build`: passes.
- API test: 401 without token, 400 on bad input, 404 on missing item, 429 on the 6th form submission, honeypot returns 200 without logging, CORS blocks unlisted origins.

## 9. Token-saving rules
- Read this file, then `docs/PLAN.md` for the phase you are on.
- Grep for a symbol before opening a file. Do not re-read `styles.css` or `db.json` in full.
- After each change, update §3, §4 or §6 here.
