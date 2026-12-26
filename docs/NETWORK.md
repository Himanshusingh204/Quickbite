# Networking and deployment

## Topology

```mermaid
flowchart LR
  Phone[Guest phone] -- HTTPS 443 --> Edge[Host TLS proxy]
  Desk[Staff device] -- HTTPS 443 --> Edge
  Edge -- HTTP --> Node[Node server, PORT 3001]
  Node --> Disk[(Persistent disk: SQLite, log)]
  Node -- SMTP 587 --> Mail[Mail provider]
  Phone -- HTTPS --> Google[Google Maps embed]
```

## Local development

| Process | Address |
|---|---|
| API and built site | `http://localhost:3001` |
| Vite dev server | `http://localhost:5173` |

A phone on the same Wi-Fi can use `http://<computer-ip>:3001` after `npm run build`.

## Request path

compression, security headers, CORS allow-list, JSON body limit (100 kB), CSRF guard, rate limit, permission check, handler.

## Rate limits per IP address, 15 minutes

| Traffic | Limit |
|---|---|
| Menu, settings, reviews | 3000 |
| Order status polling | 1500 |
| Other API | 300 |
| Wrong passwords | 5 |
| Public forms | 5 per hour |
| Guest orders and ratings | 20 per 10 minutes |

Menu reads have a high limit because guests on restaurant Wi-Fi share one address.

## Headers and caching

Content-Security-Policy, frame blocking and related headers come from helmet. Hashed assets: one year. Photos: seven days. Menu and settings: 60 seconds. Staff responses: never stored.

## Delivery

```mermaid
flowchart LR
  Push[git push] --> CI[GitHub Actions: lint, test, build, audit]
  Push --> Host[Render: install, build, start]
  Host --> Health[/api/health/]
```

Set `SITE_URL` to the final address before printing QR cards.
