# REST API

Base path `/api`. Bodies are JSON. Staff routes need the session cookie and the listed permission.

| Method | Path | Permission |
|---|---|---|
| GET | `/api/admin/audit` | audit |
| GET | `/api/admin/audit/verify` | audit |
| GET | `/api/admin/automation` | settings |
| POST | `/api/admin/automation/run` | settings |
| GET | `/api/admin/backup` | backup |
| GET | `/api/admin/bookings` | bookings |
| DELETE | `/api/admin/bookings/:id` | bookings |
| PATCH | `/api/admin/bookings/:id` | bookings |
| GET | `/api/admin/calls` | orders |
| PATCH | `/api/admin/calls/:id` | orders |
| GET | `/api/admin/coupons` | finance |
| POST | `/api/admin/coupons` | finance |
| DELETE | `/api/admin/coupons/:id` | finance |
| PATCH | `/api/admin/coupons/:id` | finance |
| GET | `/api/admin/credit-notes` | finance |
| GET | `/api/admin/customers` | bookings |
| PUT | `/api/admin/customers/note` | bookings |
| GET | `/api/admin/employees` | finance |
| POST | `/api/admin/employees` | finance |
| DELETE | `/api/admin/employees/:id` | finance |
| POST | `/api/admin/employees/:id/pay` | finance |
| GET | `/api/admin/events` | orders |
| GET | `/api/admin/expenses` | finance |
| POST | `/api/admin/expenses` | finance |
| DELETE | `/api/admin/expenses/:id` | finance |
| GET | `/api/admin/export` | backup |
| GET | `/api/admin/gst` | finance |
| POST | `/api/admin/import` | backup |
| POST | `/api/admin/import-rows` | backup |
| GET | `/api/admin/insights` | finance |
| GET | `/api/admin/inventory` | stock |
| POST | `/api/admin/inventory` | stock |
| DELETE | `/api/admin/inventory/:id` | stock |
| PATCH | `/api/admin/inventory/:id` | stock |
| GET | `/api/admin/messages` | bookings |
| DELETE | `/api/admin/messages/:id` | bookings |
| PATCH | `/api/admin/messages/:id` | bookings |
| GET | `/api/admin/order-summary` | finance |
| GET | `/api/admin/orders` | orders |
| POST | `/api/admin/orders` | orders |
| PATCH | `/api/admin/orders/:id` | orders |
| POST | `/api/admin/orders/:id/credit-note` | finance |
| PATCH | `/api/admin/orders/:id/customer` | orders |
| PATCH | `/api/admin/orders/:id/discount` | finance |
| POST | `/api/admin/orders/:id/invoice` | orders |
| GET | `/api/admin/orders/:id/payments` | orders |
| POST | `/api/admin/orders/:id/payments` | orders |
| PATCH | `/api/admin/orders/:id/review` | settings |
| GET | `/api/admin/photos` | menu:availability |
| GET | `/api/admin/prep` | stock |
| GET | `/api/admin/purchases` | finance |
| POST | `/api/admin/purchases` | finance |
| DELETE | `/api/admin/purchases/:id` | finance |
| GET | `/api/admin/recipes` | stock |
| PUT | `/api/admin/recipes/:dishId` | stock |
| GET | `/api/admin/report` | finance |
| GET | `/api/admin/reviews` | settings |
| GET | `/api/admin/sales` | finance |
| DELETE | `/api/admin/sales/:day` | finance |
| PUT | `/api/admin/sales/:day` | finance |
| GET | `/api/admin/shifts` | finance |
| POST | `/api/admin/shifts/close` | finance |
| POST | `/api/admin/shifts/open` | finance |
| GET | `/api/admin/stock-movements` | stock |
| GET | `/api/admin/suppliers` | finance |
| POST | `/api/admin/suppliers` | finance |
| DELETE | `/api/admin/suppliers/:id` | finance |
| GET | `/api/admin/system` | backup |
| POST | `/api/admin/system/backup` | backup |
| DELETE | `/api/admin/system/errors` | backup |
| GET | `/api/admin/tables` | orders |
| POST | `/api/admin/tables` | settings |
| DELETE | `/api/admin/tables/:id` | settings |
| POST | `/api/admin/tables/:id/renew` | settings |
| POST | `/api/admin/upload` | menu:write |
| GET | `/api/admin/users` | users |
| POST | `/api/admin/users` | users |
| DELETE | `/api/admin/users/:id` | users |
| PATCH | `/api/admin/users/:id` | users |
| GET | `/api/admin/wastage` | stock |
| POST | `/api/admin/wastage` | stock |
| DELETE | `/api/admin/wastage/:id` | stock |
| POST | `/api/auth/2fa/disable` | signed in |
| POST | `/api/auth/2fa/enable` | signed in |
| POST | `/api/auth/2fa/setup` | signed in |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/logout` | public |
| GET | `/api/auth/me` | public |
| PUT | `/api/auth/password` | signed in |
| GET | `/api/auth/sessions` | signed in |
| POST | `/api/auth/sessions/revoke-others` | signed in |
| POST | `/api/client-errors` | public |
| POST | `/api/contact` | public |
| POST | `/api/coupons/check` | public |
| GET | `/api/downloads` | public |
| GET | `/api/health` | public |
| GET | `/api/live` | public |
| GET | `/api/menu` | public |
| POST | `/api/menu` | menu:write |
| DELETE | `/api/menu/:id` | menu:write |
| GET | `/api/menu/:id` | public |
| PATCH | `/api/menu/:id/availability` | menu:availability |
| POST | `/api/orders` | public |
| GET | `/api/orders/:code` | public |
| POST | `/api/orders/:code/cancel` | public |
| POST | `/api/orders/:code/pay` | public |
| POST | `/api/orders/:code/pay/verify` | public |
| POST | `/api/orders/:code/review` | public |
| POST | `/api/payments/webhook` | public |
| GET | `/api/qr` | public |
| POST | `/api/reservations` | public |
| GET | `/api/reviews` | public |
| GET | `/api/settings` | public |
| PUT | `/api/settings` | settings |
| GET | `/api/tables/:token` | public |
| POST | `/api/tables/:token/call` | public |
| GET | `/api/tables/:token/orders` | public |
| GET | `/api/tables/public` | public |
| GET | `/sitemap.xml`, `/robots.txt`, `/llms.txt` | public |

## Roles

| Permission | Owner | Manager | Staff |
|---|---|---|---|
| orders, menu:availability, bookings, stock | Yes | Yes | Yes |
| menu:write, finance, settings | Yes | Yes | No |
| users, audit, backup | Yes | No | No |

## Status codes

400 invalid input, 401 not signed in, 403 role or origin refused, 404 not found, 409 conflict, 415 not JSON, 429 too many requests.

## Notes

- "public" means no sign-in. Table and order routes need the secret code from the QR card or from the order itself.
- `GET /api/tables/:token/orders` returns what was ordered at a table in this sitting, without order codes or phone numbers.
- `GET /api/qr?path=/menu` returns a QR image for a page of this site, using an address a phone can open.
