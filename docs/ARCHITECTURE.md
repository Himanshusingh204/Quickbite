# Architecture and system design

## Requirements

| Type | Requirement |
|---|---|
| Functional | Show the menu; take table requests and messages; order from a table by QR; run the kitchen board, billing and back office |
| Users | Guest, staff, manager, owner |
| Scale | One restaurant: tens of guests at once, a few staff |
| Security | Server-side prices and permissions, hashed passwords, audit log |
| Running cost | One small server, no separate database server |
| Devices | Phones first; tablets and desktops supported |

## System context

```mermaid
flowchart LR
  Guest([Guest]) --> Site[Neel Chulha]
  Staff([Staff, manager, owner]) --> Site
  Site --> Mail[SMTP provider]
  Guest -. map and directions .-> Maps[Google Maps]
  App([Flutter app]) --> Site
```

## Containers

```mermaid
flowchart TB
  subgraph Client
    SPA[React single-page app]
    SW[Service worker]
    Flutter[Flutter app]
  end
  subgraph Server[One Node.js process]
    API[Express REST API]
    Static[Static files from dist/ and photos]
  end
  DB[(SQLite file, WAL mode)]
  Log[(Enquiry log)]
  SPA --> API
  SPA --> Static
  SW --- SPA
  Flutter --> API
  API --> DB
  API --> Log
  API --> SMTP[SMTP]
```

## Components

```mermaid
flowchart LR
  subgraph Web[src/]
    Router[lib/router] --> Pages[pages/]
    Pages --> Parts[components/]
    Store[store/] --> Pages
    Admin[admin/ loaded on demand]
  end
  subgraph Back[server]
    MW[Headers, CORS, CSRF guard, rate limits] --> Routes[server.js routes]
    Routes --> Auth[auth-db]
    Routes --> Menu[menu-db]
    Routes --> Order[order-db]
    Routes --> ERP[erp-db]
  end
  Store --> MW
  Admin --> MW
```

## Design decisions

| Decision | Why | Trade-off |
|---|---|---|
| One service for API and website | One deploy, same-origin cookies | Website and API scale together |
| SQLite built into Node | No database server, one file to back up | One server instance only |
| Own 50-line router | No routing library to download | No nested routes |
| Plain CSS | No build plugins, small output | Naming discipline is manual |
| Pay at the counter | No card data ever touches the system | No online payment |
| Lazy-loaded pages and dashboard | Smaller first download | A short wait on first visit to a page |
| 10-second polling for orders | Simple and reliable on restaurant Wi-Fi | Not instant |

## Performance

- Pages other than home and menu download when first opened.
- Cards use 560px copies of photos (`public/photos/thumbs/`).
- Gzip compression; hashed assets cached for a year, photos for a week, menu data for a minute.

## Limits and how to grow

SQLite and in-memory rate limits assume one server. For several branches or instances: move to PostgreSQL, keep rate limits in Redis, replace polling with server-sent events, and put photos on a CDN.
