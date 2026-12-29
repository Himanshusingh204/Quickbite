# Data flow

## Level 0

```mermaid
flowchart LR
  G([Guest]) -- request, message, order, rating --> S((Restaurant system))
  S -- menu, order status --> G
  T([Staff]) -- status changes, menu edits, accounts --> S
  S -- orders, requests, reports --> T
  S -- email --> O([Owner inbox])
```

## Level 1

```mermaid
flowchart TB
  G([Guest]) --> P1[1 Show menu]
  G --> P2[2 Take requests]
  G --> P3[3 Take orders]
  T([Staff]) --> P4[4 Manage]
  P1 --- D1[(Menu and settings)]
  P2 --> D2[(Bookings and messages)]
  P2 --> Mail[Email and log]
  P3 --> D3[(Orders and tables)]
  D1 --> P3
  P4 --> D1
  P4 --> D2
  P4 --> D3
  P4 --> D4[(Stock, expenses, sales)]
  P4 --> D5[(Users and audit)]
```

## Table order

```mermaid
sequenceDiagram
  participant G as Guest phone
  participant S as Server
  participant K as Kitchen screen
  G->>S: Scan QR, GET /api/tables/{token}
  S-->>G: Table name
  G->>S: POST /api/orders (dish ids and quantities)
  S->>S: Take prices from the menu
  S-->>G: Order code and total
  K->>S: Poll /api/admin/orders every 10 s
  K->>S: PATCH status preparing, ready, served
  G->>S: Poll /api/orders/{code}
  K->>S: PATCH status paid (cash or digital)
  G->>S: POST rating
```

## Sign in

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  participant D as Database
  B->>S: POST /api/auth/login
  S->>D: Find user, check lock, verify scrypt hash
  S->>D: Store SHA-256 of a random token
  S-->>B: HttpOnly cookie
  B->>S: Staff request with cookie
  S->>D: Look up session and role
  S-->>B: Data, or 401 or 403
```

## Order states

```mermaid
stateDiagram-v2
  [*] --> new
  new --> preparing
  preparing --> ready
  ready --> served
  served --> paid
  new --> cancelled
  preparing --> cancelled
  ready --> cancelled
  served --> cancelled
  paid --> [*]
  cancelled --> [*]
```

This is the flow the dashboard offers. The API accepts any known status from permitted staff; only owner or manager can change a paid order.

## Table request states

`new` to `confirmed` to `seated`, or `cancelled`.

## Progress at the table
The table page polls `GET /api/tables/{code}/orders` every 15 seconds and shows each round, the bill and, once paid, the receipt.
