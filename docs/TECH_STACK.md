# Technology stack

| Layer | Technology | Used for |
|---|---|---|
| Language | JavaScript (ES modules), JSX, Dart | Web, server, mobile |
| UI | React 19 | Website and dashboard |
| Build | Vite 7 | Bundling and code splitting |
| Styling | Plain CSS with custom properties, grid, flexbox | Responsive layout and motion |
| Icons and fonts | react-icons (Phosphor), Rozha One, Plus Jakarta Sans (self-hosted) | Visual identity |
| Server | Node.js 22.13+, Express 5 | REST API and static files |
| Database | SQLite (`node:sqlite`) | All data |
| Security | helmet, cors, express-rate-limit, scrypt | Headers, origins, limits, passwords |
| Email | Nodemailer | Requests and messages to the owner |
| QR codes | qrcode | Table cards |
| Images | sharp | Resizing photos |
| Offline | Service worker, web app manifest | Installable site (needs trusted HTTPS or localhost) |
| Mobile | Flutter (`flutter_app/`) | Android, iOS, web app |
| Quality | ESLint, Node test runner, Vitest, Playwright, axe | Checks and tests |
| CI | GitHub Actions | Lint, tests, build, audit |
| Hosting | Render blueprint; Netlify optional | Deployment |
