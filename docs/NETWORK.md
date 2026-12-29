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

A phone on the same Wi-Fi: run `npm run build`, `npm run cert` and start the server, then open `https://<computer-ip>:3443`.

- With a certificate present the server also listens on `HTTPS_PORT` (3443) and forwards page requests on the computer's address from 3001 to it. `http://localhost:3001` is unchanged.
- QR codes and the sitemap use the computer's address when `SITE_URL` is `localhost` or empty.
- The certificate is self-signed: browsers warn, and will not install the app from that address.
- Windows: allow the ports from the local network only (PowerShell as administrator):
  `New-NetFirewallRule -DisplayName "Restaurant menu phone" -Direction Inbound -Protocol TCP -LocalPort 3001,3443 -Action Allow -Profile Any -RemoteAddress LocalSubnet`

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
