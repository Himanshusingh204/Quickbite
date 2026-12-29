# Changelog

All notable updates to **Jhatpat Bites** are documented in this file.

## Unreleased

### Ordering, phones and dark theme
- Table page: add items, **View cart**, send, follow each round, pay, receipt. **View cart** on every page.
- Without a table code, `/order` offers **Order food** or **Book a table**, with step bar, field hints and checks.
- "How to order" rebuilt as two clear paths. Download page rebuilt around downloads that work (menu QR, printable menu, dashboard shortcut).
- Dark theme repaired on the website and dashboard, and remembered after a reload.
- Phones on the same Wi-Fi: `https` with `npm run cert`; QR codes no longer say `localhost`; production build fixed when `.env` says `NODE_ENV=development`.
- Dashboard: sales trend, payment mix, top dishes, recent orders and table floor.
- `robots.txt` names the sitemap; pages set a canonical address; two development packages updated.

## Unreleased — Pro Owner Dashboard, ERP Suite, Branding & Cross-Platform Upgrade

### Owner Dashboard & Dish Studio (`src/admin/`)
- **Full Dashboard Redesign**: Executive SaaS layout with frosted glassmorphism, soft neumorphism, `Plus Jakarta Sans` typography, Light & Dark theme toggle, grouped sidebar, sticky topbar with Notification Bell popover, and global Toast notification system (`src/admin/toast.jsx`).
- **Dish Manager & 2-Column Dish Studio** (`src/admin/DishManager.jsx`):
  - Grid/Table toggle, clickable KPI filter strip, single-row search/filter/sort toolbar, bulk actions, and CSV export.
  - Drag-and-drop **JPG/PNG/WebP image upload** (`POST /api/admin/upload` with magic-byte validation, max 4 MB), **47-photo built-in library picker** (`GET /api/admin/photos`), and multi-photo gallery (up to 6 total photos).
  - Camera quick-upload button on every dish card jumping straight to the highlighted photo uploader.
  - New persisted dish options: **SKU / item code**, **Prep time (mins)**, **Calories (kcal)**, **GST slab override** (`-1` default, `0`, `5`, `12`, `18`), and dietary/marketing **tags** (`Bestseller`, `Chef Special`, `Jain`, `Vegan`, `Gluten-Free`, `New`) displayed live in Dish Studio preview and public `Dish.jsx`.
- **Site Settings & Account Security** (`src/admin/SettingsForm.jsx`):
  - Brand **logo** & **hero banner** image uploads reusing `/api/admin/upload` (`Logo.jsx` renders custom `logo_url`).
  - Added **currency**, **place of supply**, **invoice prefix**, **service charge %**, **packaging fee**, **receipt footer note**, **default prep time**, **table capacity**, and **LAN-only thermal printer IP/port** (RFC-1918 IPv4 guard).
  - Added **Active logged-in devices** panel under **My account** wired to `GET /api/auth/sessions` and `POST /api/auth/sessions/revoke-others`.
- **Back Office ERP** (`src/admin/BackOffice.jsx`, `lib/erp-db.mjs`):
  - Added **Coupons / Promo Codes** tab (`GET/POST/PATCH/DELETE /api/admin/coupons`, `POST /api/coupons/check`), auto code generator, bulk delete, search, active toggle, usage counter, and POS coupon application inside `NewOrder.jsx`.
  - Added **Wastage / Spoilage Log** tab (`GET/POST/DELETE /api/admin/wastage`) with atomic inventory deduction, `stock_movements` logging, monthly loss summary, and undo reversal.
  - Added **Quick Reorder** button on low-stock rows jumping directly to **Purchases** pre-filled with that ingredient.
  - Added **Credit notes** & **Net collected** summary to **Bills & GST**.
  - Added **Recipes / BOM** auto-deduction, **Cash-drawer shifts** (open / blind close), and **Suppliers** directory with search, terms filter, bulk delete, and mobile labels.
- **Kitchen Board (KDS), Billing & CRM** (`src/admin/Orders.jsx`, `src/admin/System.jsx`, `src/admin/ConfirmModal.jsx`):
  - Added live ticking **order aging badges** (`emerald <10m`, `amber 10–19m`, pulsing `rose ≥20m`) and active ticket search filter.
  - Replaced browser `window.confirm` / `window.prompt` calls across Dishes, Orders, Bills (B2B/GSTIN, Split Pay, Credit Note), Tables, and CRM with accessible frosted-glass `ConfirmModal` / `FormModal`.
  - Upgraded **Customers CRM** with KPI summary cards, VIP/repeat badges, and persisted owner notes (`PUT /api/admin/customers/note`).
  - Fixed printable QR tent card labels (`Table 1` instead of `Table Table 1`) and header logo aspect ratio.

### Public Website, Brand & SEO/GEO
- New **Jharokha brand logo suite** (`public/brand/mark.png`, `logo.png`, `logo-on-dark.png`, `app-icon-1024.png`, favicons/PWA icons).
- Hero image **carousel**, interactive **Dish Detail** page with lightbox zoom & customization chips, **`Ctrl+K` Command Palette**, minimal **Footer**, trimmed **Navbar** (`MORE` menu reduced to 4 focused links), **`404` page**, **`RouteErrorBoundary`**, and **Download / Install** page (`/download` & `/install`).
- Added privacy-first click-to-load **`MapEmbed.jsx`** (no eager third-party Google Maps scripts).
- Added SEO/GEO assets: OpenGraph/Twitter tags, JSON-LD `Restaurant` schema, `public/llms.txt`, `public/.well-known/security.txt`, updated `public/robots.txt`, and `scripts/make-sitemap.mjs`.

### Backend, Billing & Security
- GST Rule-46 compliance in `lib/billing.mjs` & `lib/order-db.mjs`: SAC `996331`, GSTIN validation, `amountInWords`, atomic gapless `invoice_series`, `credit_notes`, and split `order_payments`.
- Security hardening in `lib/security.mjs`, `lib/auth-db.mjs`, and `server.js`: sensitive log redaction, SSRF guards, SHA-256 hash-chained audit log verification (`GET /api/admin/audit/verify`), magic-byte upload verification, `/uploads` sandbox headers (`nosniff`, `CSP: default-src 'none'`), and `/api/v1/*` alias.
- Added `deploy/docker-compose.yml` and `deploy/postgres-schema.sql` for future multi-outlet PostgreSQL/Redis scaling.

### Mobile & Desktop Apps
- **Flutter (`flutter_app/`)**: Added animated startup splash (`AppBootstrap` / `_SplashView`) with glowing Jharokha logo, smooth tab transitions (`FadeTransition` + `SlideTransition`), and hero carousel.
- **Tauri 2 (`desktop/`)**: Added `capabilities/default.json`, system tray icon/menu, `get_app_info` command, RFC-1918 LAN-only ESC/POS print/drawer guards, and `.github/workflows/desktop-build.yml`.

### Automation Engine & Smart Helpers
- Added configurable automation rules in `SETTINGS_DEFAULTS` (`auto_sync_sales`, `auto_soldout_zero_stock`, `auto_expire_coupons`, `auto_reset_soldout`) with a **Smart automation** 2×2 toggle grid in `SettingsForm.jsx` and live status pill (`3/4 automations ON`) in `Overview.jsx`.
- Built server-side `runAutomations()` (`POST /api/admin/automation/run`, `GET /api/admin/automation`) running on startup and hourly: daily backup, auto-syncing paid orders into `sales_days`, auto-pausing expired coupons, auto-pruning expired sessions, optional auto-sold-out for zero-stock recipe dishes, and opening-time menu reset.
- Added **Automation center** card in `System.jsx` with last-run metrics and one-click **Run automations now**.
- Added smart helpers: auto-calculated restock quantity when clicking **Reorder** on low-stock items (`Stock` → `Purchases`), **Auto SKU** generator & default prep time pre-fill in Dish Studio, and one-click **WhatsApp confirmation** link on table booking rows (`Inbox.jsx`).

### Tests
- Added `tests/owner-pro.test.mjs`, `tests/phase2.test.mjs`, `tests/security-helpers.test.mjs`, and `tests/seo-geo-a11y.test.mjs`.
- Verified: **58 / 58** Node tests passing, **8 / 8** Vitest UI tests passing, **0** ESLint errors, clean Vite production build, and Playwright visual/responsive audit passing with **0** console errors.
