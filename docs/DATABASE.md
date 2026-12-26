# Database design

One SQLite file (`DATABASE_PATH`). Tables are created on start; new columns are added in place.

```mermaid
erDiagram
  users ||--o{ sessions : has
  users {
    int id PK
    text username
    text name
    text role
    text hash "scrypt"
    int active
    int failed
    int locked_until
  }
  sessions {
    text token_hash PK "SHA-256"
    int user_id FK
    int expires
  }
  audit {
    int id PK
    text at
    text actor
    text action
    text detail
  }
  bookings {
    int id PK
    text name
    text phone
    text day
    text time
    int guests
    text note
    text status
  }
  messages {
    int id PK
    text name
    text phone
    text message
    int handled
  }
  menu_items {
    text id PK
    text name
    text category
    int price "rupees"
    text description
    text image
    int popular
    int available
  }
  settings {
    text key PK
    text value
  }
  dining_tables {
    int id PK
    text name
    text token "secret in QR code"
  }
  orders {
    int id PK
    text code "secret for the guest"
    text table_name
    text items "JSON with prices at order time"
    int total
    text status
    text method
    text paid_day
    int rating
    text review
    int hidden
  }
  inventory_items {
    int id PK
    text name
    text unit
    real quantity
    real reorder_level
  }
  expenses {
    int id PK
    text day
    text category
    int amount
  }
  sales_days {
    text day PK
    int cash
    int digital
    int covers
  }
```

Orders keep a copy of each dish name and price, so old bills do not change when the menu does. For the same reason `orders` has no foreign key to `menu_items` or `dining_tables`.

## Added 2026-12-26
- Tables: `errors`, `service_calls`, `employees`.
- `orders`: `client_key`, `cancel_reason`, `paid_ref`, `paid_amount`, `rzp_order`, `rzp_amount`.
- `bookings.email`; `users.totp`, `totp_pending`, `totp_step`.
- Old databases gain the columns on start.
