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

    close() {
      db.close();
    },
  };
}
