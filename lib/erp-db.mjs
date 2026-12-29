/**
 * erp-db.mjs — owner's back office in the same SQLite file: stock, expenses, daily sales, reports.
 * Amounts are whole rupees. Days are YYYY-MM-DD (India time, chosen by the caller).
 */
import { DatabaseSync } from 'node:sqlite';

export const EXPENSE_CATEGORIES = ['rent', 'salary', 'ingredients', 'utilities', 'marketing', 'gas', 'repairs', 'other'];

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS inventory_items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    unit          TEXT NOT NULL,
    quantity      REAL NOT NULL DEFAULT 0,
    reorder_level REAL NOT NULL DEFAULT 0,
    updated_at    TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS expenses (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    day      TEXT NOT NULL,
    category TEXT NOT NULL,
    amount   INTEGER NOT NULL,
    note     TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_expenses_day ON expenses(day);
  CREATE TABLE IF NOT EXISTS purchases (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    day        TEXT NOT NULL,
    supplier   TEXT NOT NULL,
    item_id    INTEGER NOT NULL,
    item       TEXT NOT NULL,
    quantity   REAL NOT NULL,
    unit       TEXT NOT NULL,
    amount     INTEGER NOT NULL,
    expense_id INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sales_days (
    day     TEXT PRIMARY KEY,
    cash    INTEGER NOT NULL DEFAULT 0,
    digital INTEGER NOT NULL DEFAULT 0,
    covers  INTEGER NOT NULL DEFAULT 0,
    note    TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS recipe_lines (
    dish_id         TEXT NOT NULL,
    item_id         INTEGER NOT NULL,
    qty_per_serving REAL NOT NULL,
    PRIMARY KEY (dish_id, item_id)
  );
  CREATE TABLE IF NOT EXISTS stock_movements (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id   INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    delta     REAL NOT NULL,
    reason    TEXT NOT NULL,
    ref_type  TEXT NOT NULL DEFAULT '',
    ref_id    TEXT NOT NULL DEFAULT '',
    at        TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_movements_idem ON stock_movements(ref_type, ref_id, item_id) WHERE ref_type <> '' AND ref_id <> '';
  CREATE TABLE IF NOT EXISTS shifts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    opened_by     TEXT NOT NULL,
    opened_at     TEXT NOT NULL,
    opening_cash  INTEGER NOT NULL DEFAULT 0,
    closed_by     TEXT NOT NULL DEFAULT '',
    closed_at     TEXT NOT NULL DEFAULT '',
    expected_cash INTEGER NOT NULL DEFAULT 0,
    counted_cash  INTEGER NOT NULL DEFAULT 0,
    variance      INTEGER NOT NULL DEFAULT 0,
    note          TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'open'
  );
  CREATE TABLE IF NOT EXISTS suppliers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    phone       TEXT NOT NULL DEFAULT '',
    gstin       TEXT NOT NULL DEFAULT '',
    email       TEXT NOT NULL DEFAULT '',
    terms_days  INTEGER NOT NULL DEFAULT 0,
    note        TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS coupons (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    code         TEXT NOT NULL UNIQUE,
    kind         TEXT NOT NULL DEFAULT 'flat',
    value        INTEGER NOT NULL,
    min_order    INTEGER NOT NULL DEFAULT 0,
    max_discount INTEGER NOT NULL DEFAULT 0,
    expires_at   TEXT NOT NULL DEFAULT '',
    uses         INTEGER NOT NULL DEFAULT 0,
    active       INTEGER NOT NULL DEFAULT 1,
    note         TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS wastage (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    day         TEXT NOT NULL,
    item_id     INTEGER NOT NULL,
    item_name   TEXT NOT NULL,
    quantity    REAL NOT NULL,
    unit        TEXT NOT NULL,
    cost        INTEGER NOT NULL DEFAULT 0,
    reason      TEXT NOT NULL DEFAULT '',
    recorded_by TEXT NOT NULL DEFAULT '',
    at          TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_wastage_day ON wastage(day);
`;

export function openErpDB(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);

  return {
    // ── Inventory ──────────────────────────────────────
    inventoryList() {
      return db.prepare('SELECT * FROM inventory_items ORDER BY name COLLATE NOCASE').all().map(r => ({
        ...r, low: r.quantity <= r.reorder_level,
      }));
    },
    inventoryAdd({ name, unit, quantity, reorder_level }) {
      const res = db.prepare(`INSERT INTO inventory_items (name, unit, quantity, reorder_level, updated_at)
                              VALUES (?, ?, ?, ?, ?)`)
        .run(name, unit, quantity, reorder_level, new Date().toISOString());
      return Number(res.lastInsertRowid);
    },
    /** Add (positive) or use up (negative) stock. Never goes below zero. */
    inventoryAdjust(id, delta) {
      const res = db.prepare(`UPDATE inventory_items SET quantity = MAX(0, quantity + ?), updated_at = ? WHERE id = ?`)
        .run(delta, new Date().toISOString(), id);
      return res.changes > 0;
    },
    inventoryRemove(id) {
      return db.prepare('DELETE FROM inventory_items WHERE id = ?').run(id).changes > 0;
    },

    // ── Expenses ───────────────────────────────────────
    expensesList({ from, to } = {}) {
      return db.prepare(`SELECT * FROM expenses WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC`)
        .all(from || '0000-01-01', to || '9999-12-31');
    },
    expenseAdd({ day, category, amount, note }) {
      const res = db.prepare('INSERT INTO expenses (day, category, amount, note) VALUES (?, ?, ?, ?)')
        .run(day, category, amount, note);
      return Number(res.lastInsertRowid);
    },
    expenseRemove(id) {
      return db.prepare('DELETE FROM expenses WHERE id = ?').run(id).changes > 0;
    },

    // ── Purchases ──────────────────────────────────────
    purchasesList({ from, to } = {}) {
      return db.prepare('SELECT * FROM purchases WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC')
        .all(from || '0000-01-01', to || '9999-12-31');
    },
    /** One purchase: stock goes up and the money is recorded as an ingredients expense, together or not at all. */
    purchaseAdd({ day, supplier, itemId, quantity, amount }) {
      const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(itemId);
      if (!item) return null;
      db.exec('BEGIN');
      try {
        this.inventoryAdjust(itemId, quantity);
        const expense = this.expenseAdd({ day, category: 'ingredients', amount, note: `${item.name} from ${supplier}` });
        const res = db.prepare('INSERT INTO purchases (day, supplier, item_id, item, quantity, unit, amount, expense_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(day, supplier, itemId, item.name, quantity, item.unit, amount, expense);
        db.exec('COMMIT');
        return Number(res.lastInsertRowid);
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    /** Undo a purchase entered by mistake: takes the stock and the expense back out. */
    purchaseRemove(id) {
      const p = db.prepare('SELECT * FROM purchases WHERE id = ?').get(id);
      if (!p) return false;
      this.inventoryAdjust(p.item_id, -p.quantity);
      this.expenseRemove(p.expense_id);
      return db.prepare('DELETE FROM purchases WHERE id = ?').run(id).changes > 0;
    },

    // ── Daily sales ────────────────────────────────────
    salesList({ from, to } = {}) {
      return db.prepare('SELECT * FROM sales_days WHERE day BETWEEN ? AND ? ORDER BY day DESC')
        .all(from || '0000-01-01', to || '9999-12-31');
    },
    /** One row per day: cash and digital (UPI/card) totals, number of covers, and a note. Saving again replaces the day. */
    salesSave({ day, cash, digital, covers, note }) {
      db.prepare(`INSERT INTO sales_days (day, cash, digital, covers, note) VALUES (?, ?, ?, ?, ?)
                  ON CONFLICT(day) DO UPDATE SET cash = excluded.cash, digital = excluded.digital,
                  covers = excluded.covers, note = excluded.note`)
        .run(day, cash, digital, covers, note);
    },
    salesRemove(day) {
      return db.prepare('DELETE FROM sales_days WHERE day = ?').run(day).changes > 0;
    },

    // ── Reports ────────────────────────────────────────
    /** Totals for a date range, plus a per-month breakdown. Profit is sales minus expenses (no tax, no stock cost). */
    report({ from, to } = {}) {
      const f = from || '0000-01-01';
      const t = to || '9999-12-31';
      const sales = db.prepare(`SELECT COALESCE(SUM(cash + digital), 0) AS total, COALESCE(SUM(covers), 0) AS covers,
                                       COUNT(*) AS days FROM sales_days WHERE day BETWEEN ? AND ?`).get(f, t);
      const spent = db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE day BETWEEN ? AND ?').get(f, t);
      const byCategory = db.prepare(`SELECT category, SUM(amount) AS total FROM expenses WHERE day BETWEEN ? AND ?
                                     GROUP BY category ORDER BY total DESC`).all(f, t);
      const monthsSales = db.prepare(`SELECT substr(day, 1, 7) AS month, SUM(cash + digital) AS sales
                                      FROM sales_days WHERE day BETWEEN ? AND ? GROUP BY month`).all(f, t);
      const monthsSpent = db.prepare(`SELECT substr(day, 1, 7) AS month, SUM(amount) AS spent
                                      FROM expenses WHERE day BETWEEN ? AND ? GROUP BY month`).all(f, t);
      const months = new Map();
      for (const r of monthsSales) months.set(r.month, { month: r.month, sales: r.sales, spent: 0 });
      for (const r of monthsSpent) {
        const m = months.get(r.month) || { month: r.month, sales: 0, spent: 0 };
        m.spent = r.spent;
        months.set(r.month, m);
      }
      return {
        sales: sales.total,
        covers: sales.covers,
        days: sales.days,
        expenses: spent.total,
        profit: sales.total - spent.total,
        byCategory,
        months: [...months.values()]
          .map(m => ({ ...m, profit: m.sales - m.spent }))
          .sort((a, b) => a.month.localeCompare(b.month)),
      };
    },

    // ── Recipes / BOM & Auto Stock Deduction ───────────
    recipeList() {
      return db.prepare(`
        SELECT r.dish_id, r.item_id, r.qty_per_serving, i.name AS item_name, i.unit
        FROM recipe_lines r JOIN inventory_items i ON i.id = r.item_id
        ORDER BY r.dish_id, i.name COLLATE NOCASE
      `).all();
    },
    recipeSet(dishId, lines) {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM recipe_lines WHERE dish_id = ?').run(dishId);
        const ins = db.prepare('INSERT INTO recipe_lines (dish_id, item_id, qty_per_serving) VALUES (?, ?, ?)');
        for (const l of lines) {
          const item = db.prepare('SELECT id FROM inventory_items WHERE id = ?').get(l.item_id);
          if (!item) continue;
          if (l.qty_per_serving > 0) ins.run(dishId, l.item_id, l.qty_per_serving);
        }
        db.exec('COMMIT');
        return this.recipeList().filter(r => r.dish_id === dishId);
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    /** Idempotent BOM deduction when an order is paid. Never deducts the same order twice. */
    deductOrder(orderId, items) {
      const refId = String(orderId);
      const totals = new Map();
      const getLines = db.prepare('SELECT r.item_id, r.qty_per_serving, i.name FROM recipe_lines r JOIN inventory_items i ON i.id = r.item_id WHERE r.dish_id = ?');
      for (const dish of items || []) {
        for (const line of getLines.all(dish.id)) {
          const prev = totals.get(line.item_id) || { name: line.name, qty: 0 };
          prev.qty += line.qty_per_serving * (Number(dish.qty) || 0);
          totals.set(line.item_id, prev);
        }
      }
      if (!totals.size) return 0;
      let deducted = 0;
      const now = new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const [itemId, { name, qty }] of totals) {
          if (qty <= 0) continue;
          const res = db.prepare('INSERT OR IGNORE INTO stock_movements (item_id, item_name, delta, reason, ref_type, ref_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(itemId, name, -qty, `Order #${orderId}`, 'order', refId, now);
          if (res.changes > 0) {
            db.prepare('UPDATE inventory_items SET quantity = MAX(0, quantity - ?), updated_at = ? WHERE id = ?').run(qty, now, itemId);
            deducted++;
          }
        }
        db.exec('COMMIT');
        return deducted;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    /** Ingredient cost of one plate, from the recipe and the average purchase price. Dishes with an unpriced ingredient are left out. */
    dishCosts() {
      const lines = db.prepare(`SELECT r.dish_id, r.qty_per_serving * (SELECT SUM(p.amount) * 1.0 / NULLIF(SUM(p.quantity), 0) FROM purchases p WHERE p.item_id = r.item_id) AS cost
                                FROM recipe_lines r`).all();
      const costs = {}, unpriced = new Set();
      for (const l of lines) {
        if (l.cost === null) unpriced.add(l.dish_id);
        else costs[l.dish_id] = (costs[l.dish_id] || 0) + l.cost;
      }
      for (const id of unpriced) delete costs[id];
      return costs;
    },
    /** Recipes and current stock, for the prep plan. */
    prepData() {
      return {
        lines: db.prepare('SELECT dish_id, item_id, qty_per_serving AS qty FROM recipe_lines').all(),
        items: db.prepare('SELECT id, name, unit, quantity FROM inventory_items').all(),
      };
    },
    movementsList(limit = 100) {
      return db.prepare('SELECT * FROM stock_movements ORDER BY id DESC LIMIT ?').all(limit);
    },

    // ── Cash-drawer shifts (open / blind close) ────────
    activeShift: () => db.prepare("SELECT * FROM shifts WHERE status = 'open' ORDER BY id DESC LIMIT 1").get() || null,
    shiftsList: (limit = 30) => db.prepare('SELECT * FROM shifts ORDER BY id DESC LIMIT ?').all(limit),
    openShift({ user, opening_cash, note = '' }) {
      const current = this.activeShift();
      if (current) return { error: 'A shift is already open. Close it before opening a new one.' };
      const res = db.prepare("INSERT INTO shifts (opened_by, opened_at, opening_cash, note, status) VALUES (?, ?, ?, ?, 'open')")
        .run(user, new Date().toISOString(), opening_cash, String(note).slice(0, 200));
      return db.prepare('SELECT * FROM shifts WHERE id = ?').get(res.lastInsertRowid);
    },
    closeShift({ user, counted_cash, cash_sales = 0, note = '' }) {
      const current = this.activeShift();
      if (!current) return { error: 'No open shift to close.' };
      const expected = current.opening_cash + Math.max(0, Math.round(cash_sales));
      const variance = counted_cash - expected;
      db.prepare("UPDATE shifts SET closed_by = ?, closed_at = ?, expected_cash = ?, counted_cash = ?, variance = ?, note = ?, status = 'closed' WHERE id = ?")
        .run(user, new Date().toISOString(), expected, counted_cash, variance, String(note || current.note).slice(0, 200), current.id);
      return db.prepare('SELECT * FROM shifts WHERE id = ?').get(current.id);
    },

    // ── Suppliers directory & AP summary ───────────────
    suppliersList() {
      return db.prepare(`
        SELECT s.*,
               COALESCE((SELECT SUM(p.amount) FROM purchases p WHERE LOWER(p.supplier) = LOWER(s.name)), 0) AS total_purchased,
               COALESCE((SELECT COUNT(*) FROM purchases p WHERE LOWER(p.supplier) = LOWER(s.name)), 0) AS purchase_count
        FROM suppliers s ORDER BY s.name COLLATE NOCASE
      `).all();
    },
    supplierAdd({ name, phone = '', gstin = '', email = '', terms_days = 0, note = '' }) {
      const res = db.prepare('INSERT INTO suppliers (name, phone, gstin, email, terms_days, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(String(name).trim().slice(0, 100), String(phone).trim().slice(0, 20), String(gstin).trim().toUpperCase().slice(0, 15), String(email).trim().slice(0, 120), Math.max(0, Number(terms_days) || 0), String(note).trim().slice(0, 200), new Date().toISOString());
      return Number(res.lastInsertRowid);
    },
    supplierRemove: id => db.prepare('DELETE FROM suppliers WHERE id = ?').run(id).changes > 0,

    // ── Coupons / Promo Codes ──────────────────────────
    couponsList: () => db.prepare('SELECT * FROM coupons ORDER BY active DESC, id DESC').all().map(c => ({ ...c, active: c.active === 1 })),
    couponByCode(code) {
      const c = db.prepare('SELECT * FROM coupons WHERE UPPER(code) = UPPER(?)').get(String(code || '').trim());
      return c ? { ...c, active: c.active === 1 } : null;
    },
    couponAdd({ code, kind = 'flat', value, min_order = 0, max_discount = 0, expires_at = '', note = '' }) {
      const cleanCode = String(code || '').trim().toUpperCase().slice(0, 24);
      const res = db.prepare(`INSERT INTO coupons (code, kind, value, min_order, max_discount, expires_at, note, active, created_at)
                              VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`)
        .run(cleanCode, kind === 'percent' ? 'percent' : 'flat', Math.round(value), Math.max(0, Math.round(min_order)), Math.max(0, Math.round(max_discount)), String(expires_at || '').trim().slice(0, 10), String(note || '').trim().slice(0, 140), new Date().toISOString());
      return Number(res.lastInsertRowid);
    },
    couponToggle: (id, active) => db.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active ? 1 : 0, id).changes > 0,
    couponRemove: id => db.prepare('DELETE FROM coupons WHERE id = ?').run(id).changes > 0,
    couponValidate(code, subtotal, today) {
      const c = this.couponByCode(code);
      if (!c) return { valid: false, message: 'Coupon code not found.' };
      if (!c.active) return { valid: false, message: 'This coupon is paused.' };
      if (c.expires_at && c.expires_at < today) return { valid: false, message: 'This coupon has expired.' };
      const sub = Math.max(0, Math.round(Number(subtotal) || 0));
      if (sub < c.min_order) return { valid: false, message: `Minimum order ₹${c.min_order} required.` };
      let discount = c.kind === 'percent' ? Math.round((sub * c.value) / 100) : c.value;
      if (c.kind === 'percent' && c.max_discount > 0) discount = Math.min(discount, c.max_discount);
      discount = Math.max(0, Math.min(discount, sub));
      return {
        valid: true,
        id: c.id,
        code: c.code,
        kind: c.kind,
        value: c.value,
        discount,
        message: c.kind === 'percent'
          ? `${c.value}% off applied (saves ₹${discount}).`
          : `₹${discount} flat discount applied.`,
      };
    },
    couponBumpUse: code => db.prepare('UPDATE coupons SET uses = uses + 1 WHERE UPPER(code) = UPPER(?)').run(String(code || '').trim()),
    expireCoupons(today) {
      const res = db.prepare("UPDATE coupons SET active = 0 WHERE active = 1 AND expires_at <> '' AND expires_at < ?").run(today);
      return Number(res.changes);
    },
    dishesUsingZeroStock() {
      return db.prepare(`
        SELECT DISTINCT r.dish_id
        FROM recipe_lines r
        JOIN inventory_items i ON i.id = r.item_id
        WHERE i.quantity <= 0
      `).all().map(r => r.dish_id);
    },

    // ── Wastage / Spoilage Log ─────────────────────────
    wastageList({ from, to } = {}) {
      return db.prepare('SELECT * FROM wastage WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC')
        .all(from || '0000-01-01', to || '9999-12-31');
    },
    wastageAdd({ day, itemId, quantity, cost = 0, reason = '', recorded_by = '' }) {
      const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(itemId);
      if (!item) return null;
      const now = new Date().toISOString();
      const qty = Math.max(0, Number(quantity) || 0);
      if (qty <= 0) return null;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE inventory_items SET quantity = MAX(0, quantity - ?), updated_at = ? WHERE id = ?').run(qty, now, itemId);
        const res = db.prepare(`INSERT INTO wastage (day, item_id, item_name, quantity, unit, cost, reason, recorded_by, at)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(day, itemId, item.name, qty, item.unit, Math.max(0, Math.round(cost)), String(reason || '').trim().slice(0, 160), String(recorded_by || '').slice(0, 60), now);
        db.prepare('INSERT INTO stock_movements (item_id, item_name, delta, reason, ref_type, ref_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(itemId, item.name, -qty, `Wastage: ${String(reason || 'spoilage').trim().slice(0, 80)}`, 'wastage', String(res.lastInsertRowid), now);
        db.exec('COMMIT');
        return Number(res.lastInsertRowid);
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    wastageRemove(id) {
      const w = db.prepare('SELECT * FROM wastage WHERE id = ?').get(id);
      if (!w) return false;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE inventory_items SET quantity = quantity + ?, updated_at = ? WHERE id = ?').run(w.quantity, new Date().toISOString(), w.item_id);
        db.prepare("DELETE FROM stock_movements WHERE ref_type = 'wastage' AND ref_id = ?").run(String(id));
        db.prepare('DELETE FROM wastage WHERE id = ?').run(id);
        db.exec('COMMIT');
        return true;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },

    close() {
      db.close();
    },
  };
}
