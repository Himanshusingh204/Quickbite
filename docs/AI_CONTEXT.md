# AI_CONTEXT: Jhatpat Bites

Read this first, then `HANDOFF.md`. Last updated 2026-12-29.

## What it is
One restaurant (Sardarpura, Jodhpur): public website, table ordering by QR (pay at counter), staff dashboard.

## Stack
React 19 + Vite 7, own path router, plain CSS, `react-icons`. Express 5 + `node:sqlite`. One Node service serves the API and `dist/`.

## Where things are
| Path | Owns |
|---|---|
| `server.js` | All routes, security headers, rate limits, static site, live sitemap |
| `lib/menu-db.mjs` | Dishes and settings |
| `lib/auth-db.mjs` | Users, roles, sessions, audit, bookings, messages |
| `lib/order-db.mjs` | Tables, orders, reviews |
| `lib/erp-db.mjs` | Stock, expenses, sales, reports |
| `src/App.jsx` | Page list and titles |
| `src/pages/`, `src/components/` | Public site |
| `src/admin/` | Dashboard, loaded only for staff |
| `src/store/` | Menu, settings, cart, saved dishes |
| `tests/` | `api.test.mjs`, `ui/`, `e2e.mjs`, `flows.mjs` |

Design documents: `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `DATA_FLOW.md`, `NETWORK.md`.

## Rules worth knowing
- New photos in `public/photos/` need a 560px copy in `public/photos/thumbs/`; without one the full photo is used.
- The server sets order prices; never trust the browser's.
- Addresses in QR codes come from `siteBase()` in `server.js`; never build them from the browser's address.
- Field rules shown in the browser live in `src/lib/validate.js`; the server checks everything again.
- Fixed pop-ups and bottom bars sit inside `<main>`, so do not leave a `transform` on it (animation fill must be `backwards`).
- Every admin route uses `requirePermission(...)`. Roles: owner, manager, staff.
- Writes need `Content-Type: application/json` and a same-site or allowed origin.
