/**
 * order-db.mjs — dine-in ordering: tables with secret QR tokens, orders and their status.
 * Prices are always taken from the menu on the server; the browser only sends dish ids and quantities.
 */
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';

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

  return {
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

    addOrder({ table, items, note }) {
      const code = secret();
      const total = items.reduce((s, i) => s + i.price * i.qty, 0);
      const id = Number(run('INSERT INTO orders (code, table_name, items, total, note, at) VALUES (?, ?, ?, ?, ?, ?)',
        code, table, JSON.stringify(items), total, note, new Date().toISOString()).lastInsertRowid);
      return { id, code, total };
    },
    openCount: table => one("SELECT COUNT(*) AS n FROM orders WHERE table_name = ? AND status IN ('new','preparing','ready')", table).n,
    byCode: code => row(one('SELECT * FROM orders WHERE code = ?', code)),
    byId: id => row(one('SELECT * FROM orders WHERE id = ?', id)),
    /** Everything still in progress, plus the latest finished orders. */
    list: () => all(`SELECT * FROM orders WHERE status NOT IN ('paid','cancelled')
                     UNION ALL SELECT * FROM (SELECT * FROM orders WHERE status IN ('paid','cancelled') ORDER BY id DESC LIMIT 100)
                     ORDER BY id DESC`).map(row),
    setStatus(id, status, method, day) {
      return run('UPDATE orders SET status = ?, method = ?, paid_day = ? WHERE id = ?',
        status, status === 'paid' ? method : '', status === 'paid' ? day : '', id).changes > 0;
    },

    /** Paid orders between two days: totals by payment method and the best-selling dishes. */
    summary(from, to) {
      const rows = all("SELECT * FROM orders WHERE status = 'paid' AND paid_day BETWEEN ? AND ?", from, to).map(row);
      const dishes = new Map();
      let cash = 0, digital = 0;
      for (const o of rows) {
        if (o.method === 'cash') cash += o.total; else digital += o.total;
        for (const i of o.items) {
          const d = dishes.get(i.id) || { name: i.name, qty: 0, total: 0 };
          d.qty += i.qty;
          d.total += i.qty * i.price;
          dishes.set(i.id, d);
        }
      }
      return { orders: rows.length, cash, digital, total: cash + digital, top: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 10) };
    },
    close: () => db.close(),
  };
}
