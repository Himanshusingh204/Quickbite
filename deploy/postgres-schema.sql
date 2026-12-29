-- Jhatpat Bites — Stage 2/3 Multi-Branch PostgreSQL Schema (Privacy-First + GST/Global Ready)
-- Designed for multi-outlet scaling with strict tenant isolation (branch_id / Row-Level Security).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS branches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'INR',
  timezone        TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  gstin           TEXT NOT NULL DEFAULT '',
  fssai           TEXT NOT NULL DEFAULT '',
  place_of_supply TEXT NOT NULL DEFAULT '',
  address         TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id          TEXT PRIMARY KEY,
  branch_id   UUID REFERENCES branches(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  price_minor BIGINT NOT NULL CHECK (price_minor >= 0),
  hsn_code    TEXT NOT NULL DEFAULT '996331',
  gst_rate    NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  veg         BOOLEAN NOT NULL DEFAULT TRUE,
  spice       SMALLINT NOT NULL DEFAULT 1,
  available   BOOLEAN NOT NULL DEFAULT TRUE,
  version     INT NOT NULL DEFAULT 1,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoice_series (
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  fy        TEXT NOT NULL,
  doc_type  TEXT NOT NULL, -- 'INV' or 'CN'
  last_no   INT NOT NULL DEFAULT 0,
  PRIMARY KEY (branch_id, fy, doc_type)
);

CREATE TABLE IF NOT EXISTS orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id       UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  code            TEXT NOT NULL UNIQUE,
  table_name      TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'new',
  source          TEXT NOT NULL DEFAULT 'restaurant',
  client_key      TEXT UNIQUE,
  subtotal_minor  BIGINT NOT NULL DEFAULT 0,
  discount_minor  BIGINT NOT NULL DEFAULT 0,
  tax_minor       BIGINT NOT NULL DEFAULT 0,
  total_minor     BIGINT NOT NULL DEFAULT 0,
  invoice_no      TEXT UNIQUE,
  invoice_day     DATE,
  customer_name   TEXT NOT NULL DEFAULT '',
  customer_gstin  TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id     TEXT NOT NULL,
  name_snapshot    TEXT NOT NULL,
  unit_price_minor BIGINT NOT NULL,
  qty              INT NOT NULL CHECK (qty > 0),
  gst_rate         NUMERIC(5,2) NOT NULL DEFAULT 5.00
);

CREATE TABLE IF NOT EXISTS order_payments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method       TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  gateway_ref  TEXT UNIQUE,
  paid_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS credit_notes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID NOT NULL REFERENCES orders(id),
  note_no      TEXT NOT NULL UNIQUE,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  reason       TEXT NOT NULL DEFAULT '',
  issued_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS consent_records (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_hash   TEXT NOT NULL,
  purpose        TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  granted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  branch_id  UUID REFERENCES branches(id),
  at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor      TEXT NOT NULL,
  action     TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  prev_hash  TEXT NOT NULL,
  row_hash   TEXT NOT NULL
);

-- Enable Row-Level Security (RLS) for strict multi-tenant branch isolation
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_orders_branch_status ON orders(branch_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_invoice_day ON orders(branch_id, invoice_day);
