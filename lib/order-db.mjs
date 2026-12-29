/**
 * order-db.mjs — dine-in ordering: tables with secret QR tokens, orders and their status.
 * Prices are always taken from the menu on the server; the browser only sends dish ids and quantities.
 */
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';
import { bill, financialYear, formatInvoiceNo } from './billing.mjs';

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

  // B2B / GST Rule-46 customer metadata & Place of Supply
  if (!cols.includes('customer_gstin')) db.exec(`ALTER TABLE orders ADD COLUMN customer_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN customer_gstin TEXT NOT NULL DEFAULT '';
    ALTER TABLE orders ADD COLUMN place_of_supply TEXT NOT NULL DEFAULT ''`);

  // Atomic gapless serial numbering for invoices (INV) and credit notes (CN) per financial year
  db.exec(`CREATE TABLE IF NOT EXISTS invoice_series (
    fy       TEXT NOT NULL,
    doc_type TEXT NOT NULL,
    last_no  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (fy, doc_type)
  );
  CREATE TABLE IF NOT EXISTS credit_notes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   INTEGER NOT NULL,
    invoice_no TEXT NOT NULL,
    note_no    TEXT NOT NULL UNIQUE,
    note_day   TEXT NOT NULL,
    amount     INTEGER NOT NULL,
    reason     TEXT NOT NULL DEFAULT '',
    at         TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_credit_notes_order ON credit_notes(order_id);
  CREATE INDEX IF NOT EXISTS idx_credit_notes_day ON credit_notes(note_day);
  CREATE TABLE IF NOT EXISTS order_payments (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    method   TEXT NOT NULL,
    amount   INTEGER NOT NULL,
    ref      TEXT NOT NULL DEFAULT '',
    at       TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_order_payments_order ON order_payments(order_id);`);

  function nextSerial(fy, docType) {
    let existing = one('SELECT last_no FROM invoice_series WHERE fy = ? AND doc_type = ?', fy, docType);
    if (!existing) {
      let seed = 0;
      if (docType === 'INV') {
        const prefix = `${fy}/`;
        seed = one('SELECT MAX(CAST(substr(invoice_no, ?) AS INTEGER)) AS n FROM orders WHERE invoice_no LIKE ?', prefix.length + 1, `${prefix}%`).n || 0;
      } else if (docType === 'CN') {
        const prefix = `CN/${fy}/`;
        seed = one('SELECT MAX(CAST(substr(note_no, ?) AS INTEGER)) AS n FROM credit_notes WHERE note_no LIKE ?', prefix.length + 1, `${prefix}%`).n || 0;
      }
      run('INSERT OR IGNORE INTO invoice_series (fy, doc_type, last_no) VALUES (?, ?, ?)', fy, docType, seed);
    }
    run('UPDATE invoice_series SET last_no = last_no + 1 WHERE fy = ? AND doc_type = ?', fy, docType);
    return one('SELECT last_no FROM invoice_series WHERE fy = ? AND doc_type = ?', fy, docType).last_no;
  }

  const amounts = o => bill({ items: o.items, discount: o.discount, rate: o.tax_rate, inclusive: Boolean(o.tax_inclusive) });
  /** Gives the order its bill number once; numbers run atomically without gaps inside each financial year. */
  function invoice(id, day) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const o = one('SELECT invoice_no FROM orders WHERE id = ?', id);
      if (!o || o.invoice_no) { db.exec('COMMIT'); return; }
      const fy = financialYear(day);
      const seq = nextSerial(fy, 'INV');
      run('UPDATE orders SET invoice_no = ?, invoice_day = ? WHERE id = ?', formatInvoiceNo(fy, seq), day, id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return {
    invoice,
    amounts,
    setCustomer(id, { customer_name = '', customer_gstin = '', place_of_supply = '' }) {
      return run('UPDATE orders SET customer_name = ?, customer_gstin = ?, place_of_supply = ? WHERE id = ?',
        String(customer_name).trim().slice(0, 120),
        String(customer_gstin).trim().toUpperCase().slice(0, 15),
        String(place_of_supply).trim().slice(0, 60),
        id).changes > 0;
    },
    creditNotesFor: orderId => all('SELECT * FROM credit_notes WHERE order_id = ? ORDER BY id DESC', orderId),
    creditNotes: (from, to) => all('SELECT * FROM credit_notes WHERE note_day BETWEEN ? AND ? ORDER BY note_day DESC, id DESC', from, to),
    // ── Split payments (1 order -> N payments) ──────────
    paymentsFor: orderId => all('SELECT * FROM order_payments WHERE order_id = ? ORDER BY id ASC', orderId),
    addPayment(orderId, { method, amount, ref = '', day }) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const o = one('SELECT id, total, status FROM orders WHERE id = ?', orderId);
        if (!o || o.status === 'cancelled') { db.exec('ROLLBACK'); return { error: 'Cannot record payment for this order.' }; }
        const paidSoFar = one('SELECT COALESCE(SUM(amount), 0) AS s FROM order_payments WHERE order_id = ?', orderId).s;
        const remaining = o.total - paidSoFar;
        if (!PAY_METHODS.includes(method)) { db.exec('ROLLBACK'); return { error: 'Method must be cash or digital.' }; }
        if (!Number.isInteger(amount) || amount <= 0 || amount > remaining) {
          db.exec('ROLLBACK');
          return { error: remaining > 0 ? `Payment must be a whole rupee from 1 to ${remaining}.` : 'Order is already fully paid.' };
        }
        const at = new Date().toISOString();
        const res = run('INSERT INTO order_payments (order_id, method, amount, ref, at) VALUES (?, ?, ?, ?, ?)',
          orderId, method, amount, String(ref).trim().slice(0, 80), at);
        const totalPaid = paidSoFar + amount;
        const settled = totalPaid >= o.total;
        if (settled && o.status !== 'paid') {
          const allPay = all('SELECT DISTINCT method FROM order_payments WHERE order_id = ?', orderId);
          const finalMethod = allPay.length === 1 ? allPay[0].method : 'digital';
          run("UPDATE orders SET status = 'paid', method = ?, paid_day = ?, phone = '' WHERE id = ?", finalMethod, day, orderId);
        }
        db.exec('COMMIT');
        return {
          id: Number(res.lastInsertRowid),
          order_id: orderId,
          method,
          amount,
          totalPaid,
          remaining: Math.max(0, o.total - totalPaid),
          settled,
        };
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    /** Issues a sequential Credit Note linked to an issued invoice (never alters/deletes the invoice). */
    issueCreditNote(orderId, { amount, reason = '', day }) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const o = one('SELECT id, invoice_no, total FROM orders WHERE id = ?', orderId);
        if (!o || !o.invoice_no) { db.exec('ROLLBACK'); return { error: 'Invoice must be issued before creating a credit note.' }; }
        const credited = one('SELECT COALESCE(SUM(amount), 0) AS s FROM credit_notes WHERE order_id = ?', orderId).s;
        const max = o.total - credited;
        if (!Number.isInteger(amount) || amount <= 0 || amount > max) {
          db.exec('ROLLBACK');
          return { error: `Credit note amount must be a whole rupee from 1 to ${max}.` };
        }
        const fy = financialYear(day);
        const noteNo = formatInvoiceNo(fy, nextSerial(fy, 'CN'), 'CN');
        const res = run('INSERT INTO credit_notes (order_id, invoice_no, note_no, note_day, amount, reason, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          orderId, o.invoice_no, noteNo, day, amount, String(reason).trim().slice(0, 200), new Date().toISOString());
        db.exec('COMMIT');
        return { id: Number(res.lastInsertRowid), note_no: noteNo, order_id: orderId, invoice_no: o.invoice_no, note_day: day, amount, reason: String(reason).trim().slice(0, 200) };
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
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
    /** Likely plates per dish for a day: the average of the same weekday in the last four weeks that had sales. */
    forecast(day) {
      const days = [1, 2, 3, 4].map(w => new Date(Date.parse(day) - w * 7 * 86400_000).toISOString().slice(0, 10));
      const rows = all("SELECT items, paid_day FROM orders WHERE status = 'paid' AND paid_day IN (?, ?, ?, ?)", ...days);
      const weeks = new Set(rows.map(o => o.paid_day)).size;
      const sold = new Map();
      for (const o of rows.map(row)) {
        for (const i of o.items) sold.set(i.id, { id: i.id, name: i.name, qty: (sold.get(i.id)?.qty || 0) + i.qty });
      }
      const dishes = [...sold.values()].map(d => ({ id: d.id, name: d.name, portions: Math.round((d.qty / weeks) * 10) / 10 })).sort((a, b) => b.portions - a.portions);
      return { day, weeks, dishes };
    },
    insights(from, to) {
      const span = Math.round((Date.parse(to) - Date.parse(from)) / 86400_000) + 1;
      const back = day => new Date(Date.parse(day) - span * 86400_000).toISOString().slice(0, 10);
      const paid = (a, b) => all("SELECT items, total, at, paid_day, source, method, paid_ref FROM orders WHERE status = 'paid' AND paid_day BETWEEN ? AND ?", a, b).map(row);
      const totals = list => {
        const sales = list.reduce((s, o) => s + o.total, 0);
        return { orders: list.length, sales, average: list.length ? Math.round(sales / list.length) : 0 };
      };
      const rows = paid(from, to);
      const weekdays = Array.from({ length: 7 }, () => 0), hours = Array.from({ length: 24 }, () => 0);
      const sold = {}, items = {};
      const methods = { cash: 0, card: 0, online: 0 };
      const daily = Array.from({ length: span }, (_, n) => ({ day: new Date(Date.parse(from) + n * 86400_000).toISOString().slice(0, 10), sales: 0, orders: 0 }));
      const heat = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
      for (const o of rows) {
        const local = new Date(Date.parse(o.at) + 5.5 * 3600_000); // India time
        heat[local.getUTCDay()][local.getUTCHours()]++;
        const d = daily[Math.round((Date.parse(o.paid_day) - Date.parse(from)) / 86400_000)];
        if (d) { d.sales += o.total; d.orders++; }
        methods[o.paid_ref ? 'online' : o.method === 'cash' ? 'cash' : 'card'] += o.total;
        for (const i of o.items) {
          const it = items[i.id] ||= { name: i.name, qty: 0, sales: 0 };
          it.qty += i.qty;
          it.sales += i.qty * i.price; // the price on the order, not today's menu price
        }
        weekdays[new Date(o.paid_day).getUTCDay()] += o.total;
        hours[new Date(Date.parse(o.at) + 5.5 * 3600_000).getUTCHours()]++; // India time
        for (const i of o.items) sold[i.id] = (sold[i.id] || 0) + i.qty;
      }
      return { from, to, now: totals(rows), before: totals(paid(back(from), back(to))), weekdays, hours, sold, items, methods, daily, heat };
    },
    /** A table's unpaid orders from the last 12 hours, plus the ones this guest has already seen (so paid ones stay on the receipt). */
    visit: (table, seen, since) => all(`SELECT * FROM orders WHERE table_name = ? AND at >= ?
      AND (status IN ('new','preparing','ready','served') OR id IN (SELECT value FROM json_each(?))) ORDER BY id`, table, since, JSON.stringify(seen))
      .map(row).map(o => ({ ...o, ...amounts(o), total: o.total })),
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
