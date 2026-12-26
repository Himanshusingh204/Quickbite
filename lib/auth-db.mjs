/**
 * auth-db.mjs — staff accounts, roles, sessions, audit log, table requests and messages.
 * Session tokens are stored only as SHA-256 hashes, so a copied database cannot be used to log in.
 */
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';

/** What each role may do. The server checks these on every request; the dashboard only hides what you cannot use. */
export const PERMISSIONS = {
  owner:   ['orders', 'menu:write', 'menu:availability', 'bookings', 'stock', 'finance', 'settings', 'users', 'audit', 'backup'],
  manager: ['orders', 'menu:write', 'menu:availability', 'bookings', 'stock', 'finance', 'settings'],
  staff:   ['orders', 'menu:availability', 'bookings', 'stock'],
};
export const ROLES = Object.keys(PERMISSIONS);
export const BOOKING_STATUSES = ['new', 'confirmed', 'seated', 'cancelled'];

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    username     TEXT NOT NULL UNIQUE,
    name         TEXT NOT NULL,
    role         TEXT NOT NULL,
    hash         TEXT NOT NULL,
    active       INTEGER NOT NULL DEFAULT 1,
    failed       INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL,
    expires    INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS audit (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    at     TEXT NOT NULL,
    actor  TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    at     TEXT NOT NULL,
    name   TEXT NOT NULL,
    phone  TEXT NOT NULL,
    day    TEXT NOT NULL,
    time   TEXT NOT NULL,
    guests INTEGER NOT NULL,
    note   TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new'
  );
  CREATE TABLE IF NOT EXISTS messages (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    at      TEXT NOT NULL,
    name    TEXT NOT NULL,
    phone   TEXT NOT NULL,
    message TEXT NOT NULL,
    handled INTEGER NOT NULL DEFAULT 0
  );
`;

const LOCK_AFTER = 8;
const LOCK_MS = 15 * 60 * 1000;
const sha256 = t => crypto.createHash('sha256').update(t).digest('hex');
const now = () => new Date().toISOString();
const publicUser = u => u && ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active === 1, permissions: PERMISSIONS[u.role] || [], twoFactor: Boolean(u.totp) });

export function openAuthDB(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  if (!db.prepare('PRAGMA table_info(bookings)').all().some(c => c.name === 'email')) db.exec("ALTER TABLE bookings ADD COLUMN email TEXT NOT NULL DEFAULT ''");
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'totp')) db.exec(`ALTER TABLE users ADD COLUMN totp TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN totp_pending TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN totp_step INTEGER NOT NULL DEFAULT 0`);
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);

  return {
    // ── Users ───────────────────────────────────────
    userCount: () => one('SELECT COUNT(*) AS n FROM users').n,
    findByUsername: username => one('SELECT * FROM users WHERE username = ?', username),
    findById: id => one('SELECT * FROM users WHERE id = ?', id),
    publicUser,
    listUsers: () => all('SELECT * FROM users ORDER BY id').map(publicUser),
    addUser({ username, name, role, hash }) {
      return Number(run('INSERT INTO users (username, name, role, hash, created_at) VALUES (?, ?, ?, ?, ?)',
        username, name, role, hash, now()).lastInsertRowid);
    },
    updateUser(id, { name, role, active }) {
      run('UPDATE users SET name = ?, role = ?, active = ?, failed = 0, locked_until = 0 WHERE id = ?', name, role, active ? 1 : 0, id);
    },
    setHash(id, hash) { run('UPDATE users SET hash = ?, failed = 0, locked_until = 0 WHERE id = ?', hash, id); },
    removeUser(id) { run('DELETE FROM sessions WHERE user_id = ?', id); run('DELETE FROM users WHERE id = ?', id); },
    activeOwners: () => one("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND active = 1").n,

    // ── Lockout (per account, on top of the per-IP limit) ──
    isLocked: u => u.locked_until > Date.now(),
    noteFailure(u) {
      const failed = u.failed + 1;
      if (failed >= LOCK_AFTER) run('UPDATE users SET failed = 0, locked_until = ? WHERE id = ?', Date.now() + LOCK_MS, u.id);
      else run('UPDATE users SET failed = ? WHERE id = ?', failed, u.id);
    },
    noteSuccess(u) { run('UPDATE users SET failed = 0, locked_until = 0 WHERE id = ?', u.id); },

    // ── Two-factor codes ────────────────────────────
    startTotp: (id, secret) => run('UPDATE users SET totp_pending = ? WHERE id = ?', secret, id),
    enableTotp: (id, step) => run("UPDATE users SET totp = totp_pending, totp_pending = '', totp_step = ? WHERE id = ?", step, id),
    useTotp: (id, step) => run('UPDATE users SET totp_step = ? WHERE id = ?', step, id),
    clearTotp: id => run("UPDATE users SET totp = '', totp_pending = '', totp_step = 0 WHERE id = ?", id),

    // ── Sessions ────────────────────────────────────
    createSession(userId, hours) {
      const token = crypto.randomBytes(32).toString('base64url');
      run('DELETE FROM sessions WHERE expires < ?', Date.now());
      run('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)', sha256(token), userId, Date.now() + hours * 3600_000);
      return token;
    },
    sessionUser(token) {
      const u = one(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
                     WHERE s.token_hash = ? AND s.expires > ? AND u.active = 1`, sha256(token), Date.now());
      return u || null;
    },
    endSession(token) { run('DELETE FROM sessions WHERE token_hash = ?', sha256(token)); },
    /** Signs a user out everywhere, optionally keeping the session making the request. */
    endUserSessions(userId, keepToken = '') {
      run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', userId, keepToken ? sha256(keepToken) : '');
    },

    // ── Audit log ───────────────────────────────────
    log(actor, action, detail = '') {
      run('INSERT INTO audit (at, actor, action, detail) VALUES (?, ?, ?, ?)', now(), actor, action, String(detail).slice(0, 300));
    },
    auditList: () => all('SELECT * FROM audit ORDER BY id DESC LIMIT 300'),

    // ── Table requests and messages ─────────────────
    addBooking({ name, phone, date, time, guests, note, email = '' }) {
      return Number(run('INSERT INTO bookings (at, name, phone, day, time, guests, note, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        now(), name, phone, date, time, guests, note, email).lastInsertRowid);
    },
    booking: id => one('SELECT * FROM bookings WHERE id = ?', id),
    bookings: () => all('SELECT * FROM bookings ORDER BY day DESC, time DESC LIMIT 500'),
    setBookingStatus: (id, status) => run('UPDATE bookings SET status = ? WHERE id = ?', status, id).changes > 0,
    removeBooking: id => run('DELETE FROM bookings WHERE id = ?', id).changes > 0,
    addMessage({ name, phone, message }) {
      return Number(run('INSERT INTO messages (at, name, phone, message) VALUES (?, ?, ?, ?)', now(), name, phone, message).lastInsertRowid);
    },
    messages: () => all('SELECT * FROM messages ORDER BY id DESC LIMIT 500').map(m => ({ ...m, handled: m.handled === 1 })),
    setHandled: (id, handled) => run('UPDATE messages SET handled = ? WHERE id = ?', handled ? 1 : 0, id).changes > 0,
    removeMessage: id => run('DELETE FROM messages WHERE id = ?', id).changes > 0,

    close: () => db.close(),
  };
}
