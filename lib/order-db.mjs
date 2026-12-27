/**
 * order-db.mjs — dine-in ordering: tables with secret QR tokens, orders and their status.
 * Prices are always taken from the menu on the server; the browser only sends dish ids and quantities.
 */
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';
import { bill, financialYear } from './billing.mjs';

export const ORDER_STATUSES = ['new', 'preparing', 'ready', 'served', 'paid', 'cancelled'];
export const PAY_METHODS = ['cash', 'digital'];

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS dining_tables (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    name  TEXT NOT NULL UNIQUE,
    token TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS orders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    code       TEXT NOT NULL UNIQUE,
    table_name TEXT NOT NULL,
    items      TEXT NOT NULL,
    total      INTEGER NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    status     TEXT NOT NULL DEFAULT 'new',
    method     TEXT NOT NULL DEFAULT '',
    at         TEXT NOT NULL,
    paid_day   TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_orders_paid ON orders(paid_day);
`;

const secret = () => crypto.randomBytes(12).toString('base64url');
const row = o => o && { ...o, items: JSON.parse(o.items) };

export function openOrderDB(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);

  const cols = db.prepare('PRAGMA table_info(orders)').all().map(c => c.name);
  if (!cols.includes('rating')) db.exec("ALTER TABLE orders ADD COLUMN rating INTEGER NOT NULL DEFAULT 0; ALTER TABLE orders ADD COLUMN review TEXT NOT NULL DEFAULT ''; ALTER TABLE orders ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0");

  // Billing columns, added in place to older databases
  if (!cols.includes('invoice_no')) db.exec(`ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN tax_rate INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE orders ADD COLUMN source TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN invoice_no TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN invoice_day TEXT NOT NULL DEFAULT ''`);

  // QR ordering: a repeat send returns the first order, and a cancelled order can say why
  if (!cols.includes('client_key')) db.exec(`ALTER TABLE orders ADD COLUMN client_key TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN cancel_reason TEXT NOT NULL DEFAULT ''`);
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_key ON orders(client_key) WHERE client_key <> ''");

  if (!cols.includes('paid_ref')) db.exec(`ALTER TABLE orders ADD COLUMN paid_ref TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN paid_amount INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE orders ADD COLUMN rzp_order TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN rzp_amount INTEGER NOT NULL DEFAULT 0`);

  // The guest's mobile number, held only until the order is paid or cancelled
  if (!cols.includes('phone')) db.exec("ALTER TABLE orders ADD COLUMN phone TEXT NOT NULL DEFAULT ''");

  const amounts = o => bill({ items: o.items, discount: o.discount, rate: o.tax_rate, inclusive: Boolean(o.tax_inclusive) });
  /** Gives the order its bill number once; numbers run without gaps inside each financial year. */
  function invoice(id, day) {
    const o = one('SELECT invoice_no FROM orders WHERE id = ?', id);
    if (!o || o.invoice_no) return;
    const prefix = `${financialYear(day)}/`;
    const last = one('SELECT MAX(CAST(substr(invoice_no, 7) AS INTEGER)) AS n FROM orders WHERE invoice_no LIKE ?', `${prefix}%`).n || 0;
    run('UPDATE orders SET invoice_no = ?, invoice_day = ? WHERE id = ?', prefix + String(last + 1).padStart(5, '0'), day, id);
  }

  return {
    invoice,
    amounts,
    setDiscount(id, discount) {
      const o = row(one('SELECT * FROM orders WHERE id = ?', id));
      const next = { ...o, discount };
      run('UPDATE orders SET discount = ?, total = ? WHERE id = ?', discount, amounts(next).total, id);
    },
    /** Every numbered bill between two days, oldest first, with its tax worked out. */
    invoices: (from, to) => all("SELECT * FROM orders WHERE invoice_no <> '' AND invoice_day BETWEEN ? AND ? ORDER BY invoice_day, invoice_no", from, to)
      .map(row).map(o => ({ ...o, ...amounts(o) })),
    rate: (id, rating, review) => run("UPDATE orders SET rating = ?, review = ? WHERE id = ? AND status = 'paid' AND rating = 0", rating, review, id).changes > 0,
    hideReview: (id, hidden) => run('UPDATE orders SET hidden = ? WHERE id = ? AND rating > 0', hidden ? 1 : 0, id).changes > 0,
    publicReviews: () => all("SELECT id, rating, review, paid_day AS day FROM orders WHERE rating > 0 AND hidden = 0 AND review <> '' ORDER BY id DESC LIMIT 9"),
    tables: () => all('SELECT * FROM dining_tables ORDER BY id'),
    tableByToken: token => one('SELECT * FROM dining_tables WHERE token = ?', token),
    tableByName: name => one('SELECT * FROM dining_tables WHERE name = ?', name),
    addTable: name => Number(run('INSERT INTO dining_tables (name, token) VALUES (?, ?)', name, secret()).lastInsertRowid),
    /** A new token makes the old printed QR code stop working. */
    renewTable: id => run('UPDATE dining_tables SET token = ? WHERE id = ?', secret(), id).changes > 0,
    removeTable: id => run('DELETE FROM dining_tables WHERE id = ?', id).changes > 0,

    addOrder({ table, items, note, rate = 0, inclusive = true, source = '', key = '', phone = '' }) {
      const code = secret();
      const { total } = bill({ items, rate, inclusive });
      const id = Number(run('INSERT INTO orders (code, table_name, items, total, note, at, tax_rate, tax_inclusive, source, client_key, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        code, table, JSON.stringify(items), total, note, new Date().toISOString(), rate, inclusive ? 1 : 0, source, key, phone).lastInsertRowid);
      return { id, code, total };
    },
    byKey: key => one('SELECT id, code, total FROM orders WHERE client_key = ?', key),
    /** A guest may only take back an order the kitchen has not started. */
    guestCancel: id => run("UPDATE orders SET status = 'cancelled', cancel_reason = 'Cancelled by you', phone = '' WHERE id = ? AND status = 'new' AND paid_ref = ''", id).changes > 0,
    setReason: (id, reason) => run('UPDATE orders SET cancel_reason = ? WHERE id = ?', reason, id),
    setPaymentOrder: (id, rzpOrder, amount) => run('UPDATE orders SET rzp_order = ?, rzp_amount = ? WHERE id = ?', rzpOrder, amount, id),
    /** Records an online payment once. Returns the order, or undefined when unknown. */
    markPaidOnline(rzpOrder, paymentId) {
      run("UPDATE orders SET paid_ref = ?, paid_amount = rzp_amount WHERE rzp_order = ? AND rzp_order <> '' AND paid_ref = ''", paymentId, rzpOrder);
      return row(one("SELECT * FROM orders WHERE rzp_order = ? AND rzp_order <> ''", rzpOrder));
    },
    ratings: () => all('SELECT id, table_name, rating, review, hidden, paid_day AS day FROM orders WHERE rating > 0 ORDER BY id DESC LIMIT 300'),

    /** How trade went between two days, with the same number of days before for comparison. */
    insights(from, to) {
      const span = Math.round((Date.parse(to) - Date.parse(from)) / 86400_000) + 1;
      const back = day => new Date(Date.parse(day) - span * 86400_000).toISOString().slice(0, 10);
      const paid = (a, b) => all("SELECT items, total, at, paid_day, source FROM orders WHERE status = 'paid' AND paid_day BETWEEN ? AND ?", a, b).map(row);
      const totals = list => {
        const sales = list.reduce((s, o) => s + o.total, 0);
        return { orders: list.length, sales, average: list.length ? Math.round(sales / list.length) : 0 };
      };
      const rows = paid(from, to);
      const weekdays = Array.from({ length: 7 }, () => 0), hours = Array.from({ length: 24 }, () => 0);
      const sold = {};
      for (const o of rows) {
        weekdays[new Date(o.paid_day).getUTCDay()] += o.total;
        hours[new Date(Date.parse(o.at) + 5.5 * 3600_000).getUTCHours()]++; // India time
        for (const i of o.items) sold[i.id] = (sold[i.id] || 0) + i.qty;
      }
      return { now: totals(rows), before: totals(paid(back(from), back(to))), weekdays, hours, sold };
    },
    openCount: table => one("SELECT COUNT(*) AS n FROM orders WHERE table_name = ? AND status IN ('new','preparing','ready')", table).n,
    /** Orders from one number that the kitchen has not started yet. */
    waitingFor: phone => one("SELECT COUNT(*) AS n FROM orders WHERE phone = ? AND status = 'new'", phone).n,
    byCode: code => row(one('SELECT * FROM orders WHERE code = ?', code)),
    byId: id => row(one('SELECT * FROM orders WHERE id = ?', id)),
    /** Everything still in progress, plus the latest finished orders. */
    list: () => all(`SELECT * FROM orders WHERE status NOT IN ('paid','cancelled')
                     UNION ALL SELECT * FROM (SELECT * FROM orders WHERE status IN ('paid','cancelled') ORDER BY id DESC LIMIT 100)
                     ORDER BY id DESC`).map(row),
    setStatus(id, status, method, day) {
      return run(`UPDATE orders SET status = ?, method = ?, paid_day = ?,
        phone = CASE WHEN ? IN ('paid','cancelled') THEN '' ELSE phone END WHERE id = ?`,
        status, status === 'paid' ? method : '', status === 'paid' ? day : '', status, id).changes > 0;
    },

    /** Paid orders between two days: totals by payment method and the best-selling dishes. */
    summary(from, to) {
      const rows = all("SELECT * FROM orders WHERE status = 'paid' AND paid_day BETWEEN ? AND ?", from, to).map(row);
      const dishes = new Map();
      let cash = 0, digital = 0, discount = 0, tax = 0;
      const channels = { restaurant: 0, zomato: 0, swiggy: 0 };
      for (const o of rows) {
        discount += o.discount;
        tax += amounts(o).tax;
        channels[o.source || 'restaurant'] += o.total;
        if (o.method === 'cash') cash += o.total; else digital += o.total;
        for (const i of o.items) {
          const d = dishes.get(i.id) || { name: i.name, qty: 0, total: 0 };
          d.qty += i.qty;
          d.total += i.qty * i.price;
          dishes.set(i.id, d);
        }
      }
      return { orders: rows.length, cash, digital, total: cash + digital, discount, tax: Math.round(tax * 100) / 100, channels, top: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 10) };
    },
    close: () => db.close(),
  };
}
