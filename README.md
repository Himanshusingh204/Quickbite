# Neel Chulha

![Neel Chulha](docs/images/banner.jpg)

Website, QR table ordering and staff dashboard for a small restaurant in Sardarpura, Jodhpur. Guests browse the menu, request a table, send a message, or order from their table and pay at the counter. Online payment is optional (Razorpay); there is no delivery.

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

<p>
<img src="docs/images/home-mobile.jpg" width="19%" alt="Home on a phone">
<img src="docs/images/menu-mobile.jpg" width="19%" alt="Menu on a phone">
<img src="docs/images/dish-mobile.jpg" width="19%" alt="Dish on a phone">
<img src="docs/images/order-mobile.jpg" width="19%" alt="Table ordering on a phone">
<img src="docs/images/contact-mobile.jpg" width="19%" alt="Contact on a phone">
</p>

## Documentation

| Topic | Document |
|---|---|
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

## Features

- Pages: home, menu, dish, table ordering, gallery, about, contact, printable menu, questions, allergens, group dining, privacy, cookies, terms, cancellations, accessibility, photo credits
- Order from the table by QR code, with live status, bills and kitchen tickets
- Guest reviews, only from paid orders
- Menu search and filters (cuisine, diet, heat, price, saved), a designed print menu with photos, sold-out marking
- Table requests and messages, saved in the database and emailed to the owner
- Staff dashboard with three roles (owner, manager, staff), overview charts, bookings, messages, dishes, stock, expenses, sales, reports, site settings, team accounts, activity log and database backup
- Installable web app; the menu pages keep working offline after one visit

## Roles

| Can do | Owner | Manager | Staff |
|---|---|---|---|
| Sold-out switch, table requests, messages, stock | Yes | Yes | Yes |
| Add, edit and delete dishes; site settings; expenses, sales, reports | Yes | Yes | No |
| Team accounts, activity log, database backup | Yes | No | No |

The first start creates the account `owner` with your admin password. Add other people under **Team**.

## Tech stack

- **Web**: React 19, Vite 7, plain CSS (installable PWA)
- **Mobile app**: Flutter in [`flutter_app/`](flutter_app/)
- **Backend**: Express 5, SQLite (built into Node 22.13+), Nodemailer for email
- **Database**: Embedded SQLite — no database server required

## Project layout

| Folder | Contents |
|---|---|
| `src/`, `public/`, `index.html` | Website and dashboard |
| `server.js`, `lib/` | API and database |
| `flutter_app/` | Customer mobile app |
| `tests/`, `scripts/` | Tests and helper scripts |
| `docs/` | Guides and design documents |

## Quick start (local)

You need Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env              # set ADMIN_PASSWORD_HASH (npm run hash-password) and SMTP if you have it
npm run start:backend             # API on http://localhost:3001
npm run dev                       # website on http://localhost:5173
```

On Windows you can also double-click `start-backend.bat` and `start.bat`.

The frontend reads `VITE_API_URL`. If you leave it empty, it uses `http://localhost:3001/api`.

## Configuration

All settings are in `.env.example`, with a comment on each. Key points:

| Variable | Purpose |
|---|---|
| `ADMIN_PASSWORD_HASH` | First `owner` password. Create with `npm run hash-password -- "your-password"`. Without it, admin is disabled. |
| `FRONTEND_URL` | Comma-separated list of website addresses allowed to call the API. |
| `OWNER_EMAIL`, `SMTP_*` | Where reservation and contact emails go. If SMTP is not set, enquiries are only logged to `data/messages.log`. |
| `VITE_API_URL` | Backend address used by the website build. |
| `VITE_PHONE_TEL` | The real phone number for the tap-to-call link. The number shown on the page is masked. |

Never commit `.env` or `.env.local`.

## Editing the menu

Menu data is stored in SQLite (`data/menu.sqlite`). On first start, dishes are imported once from `db.json`. Change dishes in the dashboard under **Dishes**. Each dish looks like this:

```json
{
  "id": "paneer-tikka",
  "name": "Classic Paneer Tikka",
  "category": "snacks",
  "price": 320,
  "description": "Paneer cubes marinated in yogurt and spices, grilled in the tandoor.",
  "image": "/photos/paneer-tikka.jpg",
  "popular": true,
  "available": true
}
```

Allowed categories: `fast-food`, `snacks`, `main-course`, `chinese`, `south-indian`, `desserts`, `drinks`.

To add real photos, put the file in `public/` (for example `public/photos/paneer-tikka.jpg`) and set `image` to `/photos/paneer-tikka.jpg`. Image URLs must be `https://` or a `/placeholders/…` path.

## API

See [docs/API.md](docs/API.md).

## Mobile app

The customer app is in [`flutter_app/`](flutter_app/). It uses the same server as the website. See [`flutter_app/README.md`](flutter_app/README.md) to run and publish it.

An older Expo app (`mobile/`) and a Capacitor setup (`capacitor.config.json`) are still in the repository and are no longer developed.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the website in development mode |
| `npm run start:backend` | Start the API |
| `npm run build` | Build the website into `dist/` |
| `npm run preview` | Serve the built website locally |
| `npm run lint` | Check the code with ESLint |
| `npm test` | Run backend unit & API tests |
| `npm run cap:sync` | Build `dist/` and sync with Capacitor native projects |

## Deployment

One Node service serves both the website and the API: `npm ci --include=dev && npm run build && npm run start:backend` with `NODE_ENV=production` and HTTPS. `render.yaml` does this. You can still host `dist/` separately (see `netlify.toml`); then set `VITE_API_URL` and `FRONTEND_URL`.

## Contributing

Issues and pull requests are welcome. Keep changes small, run `npm run lint` and `npm run build` before opening a pull request, and do not commit real phone numbers, email addresses, or tokens.
