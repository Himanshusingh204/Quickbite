# Jhatpat Bites

![Jhatpat Bites](docs/images/banner.jpg)

Full-stack restaurant website, QR dine-in ordering system, Executive SaaS Owner/Admin Dashboard & ERP, Flutter mobile app, and Tauri 2 desktop POS scaffold — built for **Jhatpat Bites** (Sardarpura, Jodhpur) and ready to adapt for any restaurant in India or worldwide.

Open source under the [MIT licence](LICENSE).

## Screenshots

Demo data.

| Home | Menu |
|---|---|
| ![Home](docs/images/home-desktop.jpg) | ![Menu](docs/images/menu-desktop.jpg) |
| **Dish** | **Contact** |
| ![Dish](docs/images/dish-desktop.jpg) | ![Contact](docs/images/contact-desktop.jpg) |
| **Dashboard** | **Kitchen board** |
| ![Overview](docs/images/dashboard-overview.jpg) | ![Orders](docs/images/dashboard-orders.jpg) |
| ![Insights](docs/images/dashboard-insights.jpg) | ![Prep planner](docs/images/dashboard-prep.jpg) |
| ![Download page](docs/images/download-desktop.jpg) | |

<p>
<img src="docs/images/home-mobile.jpg" width="19%" alt="Home on a phone">
<img src="docs/images/menu-mobile.jpg" width="19%" alt="Menu on a phone">
<img src="docs/images/dish-mobile.jpg" width="19%" alt="Dish on a phone">
<img src="docs/images/order-mobile.jpg" width="19%" alt="Table ordering on a phone">
<img src="docs/images/contact-mobile.jpg" width="19%" alt="Contact on a phone">
</p>

## Highlights

- **Order from the table**: scan, choose, **View cart**, send, follow the food, and keep a receipt. Without a code, guests pick **Order food** or **Book a table**.
- **Phone testing on your own Wi-Fi** over `https` (`npm run cert`), with QR codes that point at an address a phone can open.
- **Prep planner**: likely plates for tomorrow from the same weekday in past weeks, with a shopping list from your recipes and stock.
- **Coupons**, **QR and printing** (printed menu, counter poster, table cards) and your own shop name and logo throughout.

### Public Website (React 19 + Vite 7 PWA)
- Animated **Hero Carousel**, interactive **Dish Detail** page (multi-photo lightbox, spice/preference chips, prep time, calories, dietary tags, Dish QR code), **Command Palette** (`Ctrl+K`), privacy-first click-to-load map (`MapEmbed`), **404 page**, **Light & Dark themes**, and **Download / Install** page (`/download`): install from the browser on any device, or download a desktop shortcut.
- SEO, GEO & Accessibility ready: OpenGraph/Twitter tags, JSON-LD `Restaurant` schema, dynamic `/sitemap.xml`, `public/llms.txt`, `public/robots.txt`, `public/.well-known/security.txt`, skip links, and English/Hindi i18n helper.

### Owner Dashboard & Restaurant ERP (`/admin`)
- Redesigned with **frosted glassmorphism + soft neumorphism**, `Plus Jakarta Sans` typography, Light & Dark theme toggle, **Notification Bell**, global **Toast alerts**, and accessible **in-app confirmation/form modals** (no raw browser alerts/prompts).
- **Dish Studio**: Grid/Table views, real **JPG/PNG/WebP drag-and-drop image upload** (magic-byte verified, max 4 MB), **47-photo built-in library picker**, multi-photo gallery (up to 6 photos), live Menu Card preview, **SKU / item code**, **Prep time (mins)**, **Calories (kcal)**, **GST slab override**, dietary/highlight **tags** (`Bestseller`, `Chef Special`, `Jain`, `Vegan`, `Gluten-Free`, `New`), bulk actions, and CSV export.
- **Kitchen Board (KDS) & Table QR**: Real-time SSE sync, sound alerts, auto-print KOT, **live ticking order aging badges** (`<10m` emerald, `10–19m` amber, `≥20m` pulsing rose), active ticket search filter, split payments (`order_payments`), B2B GSTIN invoices (Rule-46, SAC `996331`, amount in words), gapless invoice & credit note numbering, and printable QR tent cards.
- **Back Office ERP**: Stock ledger with **quick reorder**, **Wastage / Spoilage log** (auto-deducts stock + reversible undo), **Recipes / BOM** (idempotent auto-deduction on paid orders), **Suppliers** directory, **Purchases**, **Expenses**, **Daily sales**, **Cash-drawer shifts** (open / blind close), **Reports**, **Bills & GST** (with credit notes net), **Day end Z-report**, and **Staff pay**.
- **Site Settings**: Brand **logo & hero banner upload**, multi-currency (`INR`, `USD`, `GBP`, `EUR`, `AED`, `SAR`, `CAD`, `AUD`), place of supply, invoice prefix, custom receipt footer and default prep time, grouped into simple sections.
- **Guest CRM & Security**: Privacy-first customer directory with VIP/repeat badges and persisted owner notes, **Active logged-in devices** with one-click sign-out of other sessions, **Two-factor sign-in (TOTP)**, **Role-based access control** (`owner`, `manager`, `staff`), and **SHA-256 hash-chained audit log** with tamper verification.

### Mobile & Desktop Apps
- **Flutter Mobile App (`flutter_app/`)**: Animated startup splash with Jharokha logo, smooth tab transitions, hero carousel, menu, search, and ordering wired to the same backend API.
- **Tauri 2 Desktop App (`desktop/`)**: Native Windows/macOS/Linux wrapper with system tray icon/menu and RFC-1918 LAN-only SSRF-guarded ESC/POS thermal printing & cash drawer kick. Includes GitHub Actions CI build workflow (`.github/workflows/desktop-build.yml`).

## Documentation

| Topic | Document |
|---|---|
| Release notes & Pro Suite upgrades | [Changelog](docs/CHANGELOG.md) |
| Using the site and dashboard | [User guide](docs/USER_GUIDE.md) |
| System design and architecture | [Architecture](docs/ARCHITECTURE.md) |
| Technology | [Tech stack](docs/TECH_STACK.md) |
| Screens | [Wireframes](docs/WIREFRAMES.md) |
| Data flow, sequences, states | [Data flow](docs/DATA_FLOW.md) |
| Use cases, modules, site map | [UML](docs/UML.md) |
| Data model | [Database](docs/DATABASE.md) |
| Endpoints and roles | [API](docs/API.md) |
| Network and deployment | [Networking](docs/NETWORK.md) |
| Security | [Security](docs/SECURITY.md) |
| Testing, operations | [Testing](docs/TESTING.md), [Runbook](docs/RUNBOOK.md) |

## Roles

| Capability | Owner | Manager | Staff |
|---|---|---|---|
| Sold-out switch, live orders, table requests, messages, stock, wastage, recipes | Yes | Yes | Yes |
| Add/edit/delete dishes, photo upload, coupons, settings, suppliers, shifts, GST, reports | Yes | Yes | No |
| Team accounts, activity log, audit verification, database backup/import/export | Yes | No | No |

## Project layout

| Path | Contents |
|---|---|
| `src/`, `public/`, `index.html` | Public website, PWA, Jharokha brand assets, and React Owner Dashboard |
| `server.js`, `lib/` | Express 5 API (`/api/*` & `/api/v1/*`), SQLite modules (`menu-db`, `order-db`, `erp-db`, `auth-db`, `ops`, `billing`, `security`) |
| `flutter_app/` | Flutter customer mobile app (Android / iOS) |
| `desktop/` | Tauri 2 desktop POS scaffold (Windows / macOS / Linux) |
| `deploy/` | Stage 2/3 scaling assets (`docker-compose.yml`, `postgres-schema.sql`) |
| `.github/workflows/` | Automated desktop build workflow (`desktop-build.yml`) |
| `tests/`, `scripts/` | Node unit/API tests, Vitest UI tests, Playwright E2E scripts, sitemap & password helpers |
| `docs/` | Guides, diagrams, security docs, and changelog |

## Quick start (local)

Requires **Node.js 22.13+** (uses built-in `node:sqlite`).

```bash
npm install
cp .env.example .env              # configure ADMIN_PASSWORD_HASH via: npm run hash-password
npm run start:backend             # API on http://localhost:3001 (also serves built dist/)
npm run dev                       # Vite dev server on http://localhost:5173
```

### Try it on your phone (same Wi-Fi)

```bash
npm run build
npm run cert              # once, and again if the computer's IP address changes
npm run start:backend     # prints the https address to open on the phone
```

The certificate is made on your computer, so the phone warns "not private" the first time, and **Install app** stays off on that address. Windows Firewall must allow ports 3001 and 3443 from the local network. For real customers, host the site online.

On Windows you can also double-click `scripts/start-backend.bat` and `scripts/start-frontend.bat`.

### Key Environment Variables

See `.env.example` for the full annotated list. Never commit `.env` or `.env.local`.

| Variable | Purpose |
|---|---|
| `DATABASE_PATH` | SQLite database file path (default `./data/menu.sqlite`) |
| `ADMIN_PASSWORD_HASH` | First `owner` password hash (`npm run hash-password -- "your-password"`) |
| `FRONTEND_URL` | Comma-separated allowed CORS origins |
| `SITE_URL` | Canonical public URL for QR codes & `/sitemap.xml` |
| `OWNER_EMAIL`, `SMTP_*` | Optional email notifications (enquiries always saved in SQLite) |
| `RAZORPAY_*` | Optional online payments (with HMAC webhook verification) |
| `VITE_API_URL`, `VITE_PHONE_TEL` | Build-time API base and click-to-call phone link |

## Security Controls

- Salted password hashing (`scrypt`), per-account lockout, IP rate limiting, HTTP-only SameSite cookies, and optional TOTP two-factor sign-in.
- Hash-chained tamper-evident audit log (`GET /api/admin/audit/verify`).
- Strict CORS origin allowlist, JSON CSRF guard, Helmet CSP/headers, sensitive-value log redaction (`lib/security.mjs`).
- Upload security: magic-byte verification (JPEG/PNG/WebP), 4 MB limit, random UUID filenames, `/uploads` served with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'`.
- SSRF protection on external links and RFC-1918 LAN-only guard on thermal printer IPs (both backend settings validation and Tauri Rust IPC).
- API versioning alias (`/api/v1/*` → `/api/*`).

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite frontend dev server |
| `npm run start:backend` | Start Express API + static built site server |
| `npm run build` | Build production bundle into `dist/` |
| `npm run cert` | Make the certificate for `https` on the local network |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run backend unit, billing, security, SEO/GEO & API tests |
| `npm run test:ui` | Run Vitest component & logic tests |
| `npm run test:flows` | Click through ordering, forms and settings in a real browser |
| `npm run test:e2e` | Run Playwright browser E2E suite |

## Deployment

- **Single Node server**: `npm ci --include=dev && npm run build && npm run start:backend` with `NODE_ENV=production` behind HTTPS (`render.yaml` included).
- **Multi-outlet scaling**: See `deploy/docker-compose.yml` and `deploy/postgres-schema.sql` for PostgreSQL/Redis readiness.
- **Desktop installers**: Trigger `.github/workflows/desktop-build.yml` on GitHub Actions to compile `.msi`, `.dmg`, and `.AppImage` binaries (requires Rust locally to build on your own machine).

## Backup Note Before Deleting Locally

Runtime files are intentionally excluded from Git via `.gitignore` so secrets and customer records are never pushed to GitHub:
- `.env` (your local configuration & password hash)
- `data/` (`menu.sqlite`: menu, orders, bookings, accounts; `uploads/`: your photos; `backups/`; `messages.log`; `tls/`)
- `downloads/` installers you added, `flutter_app/build/` app builds

If you want to keep your live database, uploaded dish photos, or `.env` settings, back them up privately before removing your local folder.

## Contributing

Issues and pull requests are welcome. Run `npm run lint`, `npm test`, `npm run test:ui`, and `npm run build` before submitting a PR, and never commit real credentials, phone numbers, or database files.
