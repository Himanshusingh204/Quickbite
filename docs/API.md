# REST API

Base path `/api`. Bodies are JSON. Staff routes need the session cookie and the listed permission.

| Method | Path | Permission |
|---|---|---|
| POST | `/api/auth/login` | public |
| PUT | `/api/auth/password` | signed in |
| POST | `/api/auth/logout` | signed in |
| GET | `/api/auth/me` | signed in |
| GET | `/api/admin/users` | users |
| POST | `/api/admin/users` | users |
| PATCH | `/api/admin/users/:id` | users |
| DELETE | `/api/admin/users/:id` | users |
| GET | `/api/admin/audit` | audit |
| GET | `/api/admin/bookings` | bookings |
| PATCH | `/api/admin/bookings/:id` | bookings |
| DELETE | `/api/admin/bookings/:id` | bookings |
| GET | `/api/admin/messages` | bookings |
| PATCH | `/api/admin/messages/:id` | bookings |
| DELETE | `/api/admin/messages/:id` | bookings |
| GET | `/api/menu` | public |
| GET | `/api/menu/:id` | public |
| POST | `/api/menu` | menu:write |
| PATCH | `/api/menu/:id/availability` | menu:availability |
| DELETE | `/api/menu/:id` | menu:write |
| POST | `/api/contact` | public |
| POST | `/api/reservations` | public |
| GET | `/api/tables/:token` | public |
| POST | `/api/orders` | public |
| POST | `/api/admin/orders` | orders |
| GET | `/api/orders/:code` | public |
| POST | `/api/orders/:code/review` | public |
| GET | `/api/reviews` | public |
| PATCH | `/api/admin/orders/:id/review` | settings |
| GET | `/sitemap.xml` | public |
| GET | `/api/admin/orders` | orders |
| PATCH | `/api/admin/orders/:id` | orders |
| GET | `/api/admin/order-summary` | finance |
| GET | `/api/admin/tables` | orders |
| POST | `/api/admin/tables` | settings |
| POST | `/api/admin/tables/:id/renew` | settings |
| DELETE | `/api/admin/tables/:id` | settings |
| GET | `/api/settings` | public |
| PUT | `/api/settings` | settings |
| GET | `/api/admin/inventory` | stock |
| POST | `/api/admin/inventory` | stock |
| PATCH | `/api/admin/inventory/:id` | stock |
| DELETE | `/api/admin/inventory/:id` | stock |
| GET | `/api/admin/expenses` | finance |
| POST | `/api/admin/expenses` | finance |
| DELETE | `/api/admin/expenses/:id` | finance |
| GET | `/api/admin/sales` | finance |
| PUT | `/api/admin/sales/:day` | finance |
| DELETE | `/api/admin/sales/:day` | finance |
| GET | `/api/admin/report` | finance |
| GET | `/api/admin/backup` | backup |
| GET | `/api/health` | public |

## Roles

| Permission | Owner | Manager | Staff |
|---|---|---|---|
| orders, menu:availability, bookings, stock | Yes | Yes | Yes |
| menu:write, finance, settings | Yes | Yes | No |
| users, audit, backup | Yes | No | No |

## Status codes

400 invalid input, 401 not signed in, 403 role or origin refused, 404 not found, 409 conflict, 415 not JSON, 429 too many requests.
