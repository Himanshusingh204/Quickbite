# Food Menu

A restaurant menu website for a small restaurant in Sardarpura, Jodhpur. Customers browse the menu, search dishes, see opening hours and location, and send a reservation request or a message. Both go by email to the owner. There is no online ordering.

Open source under the [MIT licence](LICENSE).

## Features

- Menu with category filter, search, and "Sold out today" marking
- Popular dishes on the home page
- Contact page with a map, a tap-to-call link, and two forms: table reservation request and general message
- Reservation and message details emailed to the owner (also logged locally, so nothing is lost)
- Placeholder images for every dish until real photos are added
- Admin editing of the menu through a password login with a session cookie
- Vegetarian mark and spice level on every dish, with a "Vegetarian only" filter and a print or save-as-PDF button
- Today's special on the home page (picked in the dashboard)
- "Open now" / "Closed" badge from the opening and closing times (India time)
- Optional WhatsApp chat button and review link on the contact page
- Sold-out dishes come back automatically at opening time each day
- Installable web app (add to home screen on Android or iPhone) that keeps the menu available offline after one visit
- Owner back office in the dashboard: stock with low-stock alerts, expenses, daily sales, and profit reports by month
- Download a full database backup from the dashboard
- Change the admin password from the dashboard (needs the current password)

## Tech stack

- Frontend: React 19, Vite 7, plain CSS
- Backend: Express 5, SQLite (built into Node 22.13+), Nodemailer for email
- No database server required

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
| `ADMIN_PASSWORD_HASH` | Admin login. Create with `npm run hash-password -- "your-password"`. Without it, admin is disabled. |
| `FRONTEND_URL` | Comma-separated list of website addresses allowed to call the API. |
| `OWNER_EMAIL`, `SMTP_*` | Where reservation and contact emails go. If SMTP is not set, enquiries are only logged to `data/messages.log`. |
| `VITE_API_URL` | Backend address used by the website build. |
| `VITE_PHONE_TEL` | The real phone number for the tap-to-call link. The number shown on the page is masked. |

Never commit `.env` or `.env.local`.

## Editing the menu

Menu data is stored in SQLite (`data/menu.sqlite`). On first start, dishes are imported once from `db.json`. Use the admin API (or the admin screen, when built) to change dishes. Each dish looks like this:

```json
{
  "id": "paneer-tikka",
  "name": "Classic Paneer Tikka",
  "category": "snacks",
  "price": 320,
  "description": "Paneer cubes marinated in yogurt and spices, grilled in the tandoor.",
  "image": "/placeholders/snacks.svg",
  "popular": true,
  "available": true
}
```

Allowed categories: `fast-food`, `snacks`, `main-course`, `chinese`, `south-indian`, `desserts`, `drinks`.

To add real photos, put the file in `public/` (for example `public/photos/paneer-tikka.jpg`) and set `image` to `/photos/paneer-tikka.jpg`. Image URLs must be `https://` or a `/placeholders/…` path.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/menu` | No | List dishes. Optional: `category`, `q`, `popular=1`, `available=1` |
| GET | `/api/menu/:id` | No | One dish |
| PATCH | `/api/menu/:id/availability` | Admin login | Mark sold out or back in stock |
| POST | `/api/menu` | Admin login | Create or update a dish |
| DELETE | `/api/menu/:id` | Admin login | Delete a dish |
| POST | `/api/auth/login` | No (rate-limited) | Admin login |
| POST | `/api/contact` | No (rate-limited) | Send a message to the owner |
| POST | `/api/reservations` | No (rate-limited) | Send a reservation request to the owner |
| GET | `/api/health` | No | Health check |

Admin uses `POST /api/auth/login` with `{"password"}`, which sets an HTTP-only session cookie. See `docs/SECURITY.md`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the website in development mode |
| `npm run start:backend` | Start the API |
| `npm run build` | Build the website into `dist/` |
| `npm run preview` | Serve the built website locally |
| `npm run lint` | Check the code with ESLint |

## Deployment

The website and the API are deployed separately.

1. **API** (for example Render): deploy this repository, set the environment variables from `.env.example`, and set `DATABASE_PATH` to a persistent disk path. Health check: `/api/health`.
2. **Website** (for example Netlify or Vercel): set `VITE_API_URL` to the API's public address, run `npm run build`, and publish the `dist/` folder.
3. Set `FRONTEND_URL` on the API to the website's public address.

A custom domain is not required. Hosting providers give free addresses.

## Contributing

Issues and pull requests are welcome. Keep changes small, run `npm run lint` and `npm run build` before opening a pull request, and do not commit real phone numbers, email addresses, or tokens.
