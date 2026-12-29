/**
 * ops.mjs — running the place: daily backups, the error log, waiter calls, the customer list,
 * and moving all data out of this software or into it.
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

export const CALL_KINDS = ['waiter', 'bill', 'water'];
/** What an export holds. Staff accounts, sessions and the activity log stay behind on purpose. */
export const EXPORT_TABLES = ['menu_items', 'settings', 'dining_tables', 'orders', 'bookings', 'messages', 'inventory_items', 'expenses', 'purchases', 'sales_days', 'employees'];
export const EXPORT_FORMAT = 'restaurant-export';
const KEEP_BACKUPS = 14;
const BACKUP_NAME = /^daily-\d{4}-\d{2}-\d{2}\.sqlite$/;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS errors (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    at      TEXT NOT NULL,
    source  TEXT NOT NULL,
    message TEXT NOT NULL,
    path    TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS employees (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    name    TEXT NOT NULL,
    job     TEXT NOT NULL DEFAULT '',
    monthly INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS service_calls (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    at         TEXT NOT NULL,
    table_name TEXT NOT NULL,
    kind       TEXT NOT NULL,
    done       INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS customer_notes (
    phone_key  TEXT PRIMARY KEY,
    note       TEXT NOT NULL DEFAULT '',
    vip        INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
`;

/** Open this after the other databases, so their tables exist. `settingKeys` limits which settings leave or enter. */
export function openOpsDB(dbPath, settingKeys) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const backupDir = path.join(path.dirname(path.resolve(dbPath)), 'backups');
  const keySlots = settingKeys.map(() => '?').join(',');
  const columns = table => all(`PRAGMA table_info(${table})`).map(c => c.name);

  const backups = () => (fs.existsSync(backupDir) ? fs.readdirSync(backupDir) : [])
    .filter(f => BACKUP_NAME.test(f)).sort().reverse()
    .map(name => ({ name, size: fs.statSync(path.join(backupDir, name)).size }));

  /** One copy per day, the newest 14 kept. `force` rewrites today's copy. */
  function backup(day, force = false) {
    fs.mkdirSync(backupDir, { recursive: true });
    const file = path.join(backupDir, `daily-${day}.sqlite`);
    if (fs.existsSync(file) && !force) return false;
    const part = `${file}.part`;
    fs.rmSync(part, { force: true });
    db.exec(`VACUUM INTO '${part.replace(/'/g, "''")}'`);
    fs.renameSync(part, file); // a half-written copy never replaces a good one
    // A second copy somewhere else, such as a folder that a cloud drive syncs
    if (process.env.BACKUP_COPY_DIR) {
      fs.mkdirSync(process.env.BACKUP_COPY_DIR, { recursive: true });
      fs.copyFileSync(file, path.join(process.env.BACKUP_COPY_DIR, path.basename(file)));
    }
    for (const old of backups().slice(KEEP_BACKUPS)) fs.rmSync(path.join(backupDir, old.name), { force: true });
    return true;
  }

  function exportAll() {
    const tables = {};
    for (const t of EXPORT_TABLES) {
      tables[t] = t === 'settings' ? all(`SELECT * FROM settings WHERE key IN (${keySlots})`, ...settingKeys) : all(`SELECT * FROM ${t}`);
    }
    return { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), tables };
  }

  /** Why a file cannot be imported, or '' when it can. */
  function importProblem(data) {
    if (data?.format !== EXPORT_FORMAT || data.version !== 1 || typeof data.tables !== 'object' || !data.tables) return 'This is not an export file from this software.';
    const names = Object.keys(data.tables);
    if (!names.length) return 'The file holds no data.';
    for (const t of names) {
      if (!EXPORT_TABLES.includes(t)) return `Unknown table in the file: ${t.slice(0, 40)}.`;
      const rows = data.tables[t];
      if (!Array.isArray(rows)) return `${t} must be a list.`;
      for (const r of rows) {
        if (!r || typeof r !== 'object' || Object.values(r).some(v => v !== null && !['string', 'number'].includes(typeof v))) return `${t} holds a value that is not text or a number.`;
        if (t === 'orders') {
          let items;
          try { items = JSON.parse(r.items); } catch { /* handled below */ }
          if (!Array.isArray(items)) return 'An order in the file has damaged dish lines.';
        }
      }
    }
    return '';
  }

  /** Replaces every table named in the file, all or nothing. */
  function importAll(data) {
    const counts = {};
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const [table, rows] of Object.entries(data.tables)) {
        const known = columns(table);
        // Only the public settings are touched: passwords and internal flags stay as they are
        if (table === 'settings') run(`DELETE FROM settings WHERE key IN (${keySlots})`, ...settingKeys);
        else run(`DELETE FROM ${table}`);
        let n = 0;
        for (const r of rows) {
          if (table === 'settings' && !settingKeys.includes(r.key)) continue;
          const cols = known.filter(c => r[c] !== undefined);
          run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map(c => r[c]));
          n++;
        }
        counts[table] = n;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return counts;
  }

  return {
    backup, backups, exportAll, importProblem, importAll,
    size: () => fs.statSync(path.resolve(dbPath)).size,

    logError(source, message, where = '') {
      try {
        run('INSERT INTO errors (at, source, message, path) VALUES (?, ?, ?, ?)',
          new Date().toISOString(), source, String(message).slice(0, 500), String(where).slice(0, 200));
        run('DELETE FROM errors WHERE id <= (SELECT MAX(id) FROM errors) - 200');
      } catch (err) { console.error('Could not record an error:', err.message); }
    },
    errors: () => all('SELECT * FROM errors ORDER BY id DESC LIMIT 100'),
    clearErrors: () => run('DELETE FROM errors'),

    /** A table pressing the same button twice is one call. */
    addCall(table, kind) {
      if (!all('SELECT 1 FROM service_calls WHERE table_name = ? AND kind = ? AND done = 0', table, kind).length) {
        run('INSERT INTO service_calls (at, table_name, kind) VALUES (?, ?, ?)', new Date().toISOString(), table, kind);
      }
    },
    calls: () => all('SELECT * FROM service_calls WHERE done = 0 ORDER BY id'),
    finishCall: id => run('UPDATE service_calls SET done = 1 WHERE id = ?', id).changes > 0,

    employees: () => all('SELECT * FROM employees ORDER BY name COLLATE NOCASE'),
    addEmployee: ({ name, job, monthly }) => Number(run('INSERT INTO employees (name, job, monthly) VALUES (?, ?, ?)', name, job, monthly).lastInsertRowid),
    removeEmployee: id => run('DELETE FROM employees WHERE id = ?', id).changes > 0,
    employee: id => all('SELECT * FROM employees WHERE id = ?', id)[0],

    /** Everyone who has asked for a table or written, one row per phone number, with owner CRM notes & VIP flag. */
    customers() {
      const notes = new Map(all('SELECT phone_key, note, vip FROM customer_notes').map(n => [n.phone_key, n]));
      const people = new Map();
      const rows = all(`SELECT name, phone, at, 1 AS booking FROM bookings
                        UNION ALL SELECT name, phone, at, 0 FROM messages ORDER BY at`);
      for (const r of rows) {
        const key = r.phone.replace(/\D/g, '').slice(-10);
        const saved = notes.get(key);
        const p = people.get(key) || { key, name: '', phone: '', requests: 0, messages: 0, first: r.at.slice(0, 10), last: '', note: saved?.note || '', vip: saved ? saved.vip === 1 : false };
        Object.assign(p, { name: r.name, phone: r.phone, last: r.at.slice(0, 10) });
        p[r.booking ? 'requests' : 'messages']++;
        if (saved === undefined && p.requests >= 2) p.vip = true;
        people.set(key, p);
      }
      return [...people.values()].sort((a, b) => b.last.localeCompare(a.last));
    },
    saveCustomerNote(phone, note, vip) {
      const key = String(phone || '').replace(/\D/g, '').slice(-10);
      if (key.length < 7) return false;
      run(`INSERT INTO customer_notes (phone_key, note, vip, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(phone_key) DO UPDATE SET note = excluded.note, vip = excluded.vip, updated_at = excluded.updated_at`,
        key, String(note || '').trim().slice(0, 300), vip ? 1 : 0, new Date().toISOString());
      return true;
    },
    close: () => db.close(),
  };
}
