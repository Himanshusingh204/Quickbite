/**
 * server.js — Food Menu backend API
 *
 * Runs on http://localhost:3001 by default.
 * Storage: SQLite (DATABASE_PATH, default ./data/menu.sqlite). Seeded once from SEED_JSON.
 * Admin: password login → HTTP-only session cookie. See docs/SECURITY.md.
 * Config: see .env.example
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { verifyPassword, hashPassword } from './scripts/password.mjs';
import { openMenuDB, CATEGORIES } from './lib/menu-db.mjs';
import { openErpDB, EXPENSE_CATEGORIES } from './lib/erp-db.mjs';

const IS_PROD        = process.env.NODE_ENV === 'production';
const PORT           = Number(process.env.PORT) || 3001;
const DATABASE_PATH  = process.env.DATABASE_PATH || './data/menu.sqlite';
const SEED_JSON      = process.env.SEED_JSON || './db.json';
const LOG_PATH       = process.env.LOG_PATH || './data/messages.log';
const OWNER_EMAIL    = process.env.OWNER_EMAIL || '';
const ADMIN_HASH     = process.env.ADMIN_PASSWORD_HASH || '';
const SESSION_HOURS  = Number(process.env.SESSION_HOURS) || 8;
const SESSION_COOKIE = 'fm_session';
const ALLOWED_ORIGINS = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',').map(s => s.trim()).filter(Boolean);

const menuDB = openMenuDB(DATABASE_PATH, { seedJsonPath: SEED_JSON });
const erpDB  = openErpDB(DATABASE_PATH);

const app = express();

// ── Security headers & proxy ───────────────────────────
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render and similar hosts: use the real client IP
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],   // the API serves only JSON, nothing to load
      frameAncestors: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'same-site' },
}));

// ── CORS (credentials needed for the admin cookie) ─────
app.use(cors({
  origin(origin, cb) {
    // No Origin header = curl or server-to-server; allow it. Browsers must be on the list.
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type'],
  exposedHeaders: ['Content-Disposition'], // lets the dashboard read the backup file name
  maxAge: 600,
}));

app.use(express.json({ limit: '100kb' }));
app.use('/photos', express.static(path.resolve('public/photos'), { maxAge: '7d' }));
app.use('/placeholders', express.static(path.resolve('public/placeholders'), { maxAge: '7d' }));

// ── CSRF guard for state-changing requests ─────────────
// The admin cookie is SameSite=None in production (site and API are on different hosts).
// So we also require: a JSON content type (a cross-site form cannot send that without
// a CORS preflight, which we refuse for unlisted origins) and a listed Origin.
function requireTrustedOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }
  // Check the header directly: req.is() returns nothing for requests with no body (e.g. DELETE)
  const contentType = (req.get('content-type') || '').toLowerCase();
  if (req.method !== 'GET' && !contentType.startsWith('application/json')) {
    return res.status(415).json({ error: 'Content-Type must be application/json.' });
  }
  next();
}
app.use('/api', requireTrustedOrigin);

// ── Admin sessions (in memory; logout on restart) ──────
const sessions = new Map(); // token hash → expiry (ms)

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function parseCookies(header = '') {
  return Object.fromEntries(
    header.split(';').map(p => p.trim()).filter(Boolean).map(p => {
      const i = p.indexOf('=');
      return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))];
    })
  );
}

function createSession(res) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(sha256(token), Date.now() + SESSION_HOURS * 3600_000);
  const attrs = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_HOURS * 3600}`,
    IS_PROD ? 'Secure; SameSite=None' : 'SameSite=Lax',
  ];
  res.append('Set-Cookie', attrs.join('; '));
}

function clearSession(req, res) {
  const token = parseCookies(req.get('cookie'))[SESSION_COOKIE];
  if (token) sessions.delete(sha256(token));
  res.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; ${IS_PROD ? 'Secure; SameSite=None' : 'SameSite=Lax'}`);
}

function isAdmin(req) {
  const token = parseCookies(req.get('cookie'))[SESSION_COOKIE];
  if (!token) return false;
  const key = sha256(token);
  const expiry = sessions.get(key);
  if (!expiry) return false;
  if (expiry < Date.now()) { sessions.delete(key); return false; }
  return true;
}

function requireAdmin(req, res, next) {
  if (!ADMIN_HASH) return res.status(503).json({ error: 'Admin is not set up. Run: npm run hash-password' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'Please log in.' });
  next();
}

// Expire old sessions every hour
setInterval(() => {
  const now = Date.now();
  for (const [k, exp] of sessions) if (exp < now) sessions.delete(k);
}, 3600_000).unref();

// ── Rate limits ────────────────────────────────────────
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});
const formLimit = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});
// Every other API route: generous cap per IP, so scraping or floods are cut off. Health checks are exempt.
const apiLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false,
  skip: req => req.path === '/health',
  message: { error: 'Too many requests. Please slow down.' },
});
app.use('/api', apiLimit);

const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
// Input formats. Phone: digits, spaces, brackets, dashes, optional +. Date: YYYY-MM-DD. Time: HH:MM (24 h).
const PHONE_RE = /^\+?[\d\s()-]{6,20}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isRealDate = s => DATE_RE.test(s) && new Date(s).toISOString().slice(0, 10) === s;
// Today's date in India (the restaurant's time zone), as YYYY-MM-DD
const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const isHttps = s => { try { return new URL(s).protocol === 'https:'; } catch { return false; } };

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Validates a menu item. Returns { value } or { error }.
function validateItem(body, existingId) {
  if (!body || typeof body !== 'object') return { error: 'Body must be a JSON object.' };
  if (!str(body.name, 80))              return { error: 'Name is required (max 80 characters).' };
  if (!CATEGORIES.includes(body.category)) return { error: 'Invalid category.' };
  const price = Number(body.price);
  if (!Number.isInteger(price) || price < 0 || price > 100000) {
    return { error: 'Price must be a whole number between 0 and 100000.' };
  }
  if (!str(body.description, 400))      return { error: 'Description is required (max 400 characters).' };

  const image = body.image || '';
  if (image) {
    const isLocalPlaceholder = /^\/placeholders\/[a-z0-9-]+\.svg$/.test(image);
    const isLocalPhoto = /^\/photos\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/.test(image);
    let isHttps = false;
    try { isHttps = new URL(image).protocol === 'https:'; } catch { /* not a URL */ }
    if (!isLocalPlaceholder && !isLocalPhoto && !isHttps) {
      return { error: 'Image must be an https URL or a /placeholders/ or /photos/ path.' };
    }
  }

  const spice = body.spice === undefined ? 1 : body.spice;
  if (!Number.isInteger(spice) || spice < 0 || spice > 3) return { error: 'Spice level must be a whole number from 0 (mild) to 3 (very hot).' };

  const id = existingId || body.id || `${slugify(body.name)}-${crypto.randomBytes(3).toString('hex')}`;
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return { error: 'Invalid id.' };

  return {
    value: {
      id,
      name: body.name.trim(),
      category: body.category,
      price,
      description: body.description.trim(),
      image: image || '/placeholders/dish-default.svg',
      popular: Boolean(body.popular),
      available: body.available !== false,
      veg: body.veg !== false,
      spice,
    },
  };
}

// Log every enquiry locally, then email the owner if SMTP is configured.
async function deliverToOwner(kind, fields) {
  const record = { kind, at: new Date().toISOString(), ...fields };
  try {
    fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
    fs.appendFileSync(LOG_PATH, JSON.stringify(record) + '\n');
  } catch (err) {
    console.error('Could not write submission log:', err.message);
  }

  if (!process.env.SMTP_HOST || !OWNER_EMAIL) return { emailed: false };

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n');
  await transport.sendMail({
    from: process.env.MAIL_FROM || OWNER_EMAIL,
    to: OWNER_EMAIL,
    subject: `[Food Menu] New ${kind}`,
    text: `${lines}\n\nReceived: ${record.at}`,
  });
  return { emailed: true };
}

// ── Auth routes ────────────────────────────────────────

// POST /api/auth/login — { password } → session cookie
// The hash changed in the dashboard wins; ADMIN_PASSWORD_HASH from the environment is the fallback.
const currentHash = () => menuDB.getPasswordHash() || ADMIN_HASH;

app.post('/api/auth/login', loginLimit, async (req, res) => {
  const hash = currentHash();
  if (!hash) return res.status(503).json({ error: 'Admin is not set up.' });
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password || password.length > 200) return res.status(401).json({ error: 'Wrong password.' });
  const ok = await verifyPassword(password, hash);
  if (!ok) return res.status(401).json({ error: 'Wrong password.' });
  createSession(res);
  res.json({ ok: true });
});

// PUT /api/auth/password — { current, next }, admin only. Needs the current password, so a stolen session alone is not enough.
app.put('/api/auth/password', loginLimit, requireAdmin, async (req, res) => {
  const { current, next } = req.body || {};
  if (typeof current !== 'string' || !(await verifyPassword(current, currentHash()))) {
    return res.status(401).json({ error: 'Current password is wrong.' });
  }
  if (typeof next !== 'string' || next.length < 12 || next.length > 200) {
    return res.status(400).json({ error: 'New password must be 12 to 200 characters.' });
  }
  if (next === current) return res.status(400).json({ error: 'Choose a different password.' });
  menuDB.setPasswordHash(await hashPassword(next));
  res.json({ ok: true });
});

// POST /api/auth/logout
app.post('/api/auth/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

// GET /api/auth/me — is the current browser logged in?
app.get('/api/auth/me', (req, res) => {
  res.json({ admin: Boolean(ADMIN_HASH) && isAdmin(req) });
});

// ── Menu routes ────────────────────────────────────────
const ID_PATTERN = /^[a-z0-9-]{1,80}$/;

// GET /api/menu?category=&q=&popular=1&available=1 — public, cacheable for 60 s
app.get('/api/menu', (req, res) => {
  const { category, q, popular, available } = req.query;
  if (category !== undefined && !CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'Invalid category.' });
  }
  if (q !== undefined && (typeof q !== 'string' || q.length > 80)) {
    return res.status(400).json({ error: 'Search text is too long (max 80 characters).' });
  }
  resetSoldOutAtOpening();
  res.set('Cache-Control', 'public, max-age=60');
  res.json(menuDB.list({
    category: category || undefined,
    q: typeof q === 'string' && q.trim() ? q.trim() : undefined,
    popular: popular === '1',
    available: available === '1',
    veg: req.query.veg === '1',
  }));
});

// Sold-out dishes come back on the first request after opening time each day (India time).
function resetSoldOutAtOpening() {
  const nowHM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  if (nowHM >= menuDB.settings().open_time) menuDB.resetSoldOutForDay(todayIST());
}

// GET /api/menu/:id — public
app.get('/api/menu/:id', (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  const item = menuDB.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found.' });
  res.json(item);
});

// POST /api/menu — create, or update when the id already exists (admin)
app.post('/api/menu', requireAdmin, (req, res) => {
  const existing = req.body?.id && ID_PATTERN.test(req.body.id) ? menuDB.get(req.body.id) : null;
  const result = validateItem(req.body, existing?.id);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(menuDB.save(result.value));
});

// PATCH /api/menu/:id/availability — mark sold out / back in stock (admin)
app.patch('/api/menu/:id/availability', requireAdmin, (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  if (typeof req.body?.available !== 'boolean') {
    return res.status(400).json({ error: 'Send { "available": true or false }.' });
  }
  if (!menuDB.setAvailable(req.params.id, req.body.available)) {
    return res.status(404).json({ error: 'Item not found.' });
  }
  res.json(menuDB.get(req.params.id));
});

// DELETE /api/menu/:id — remove an item (admin)
app.delete('/api/menu/:id', requireAdmin, (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  if (!menuDB.remove(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  res.json({ success: true });
});

// ── Enquiry routes (public, rate-limited) ──────────────

// POST /api/contact
app.post('/api/contact', formLimit, async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot: silently accept bots
  if (!str(b.name, 80))      return res.status(400).json({ error: 'Name is required.' });
  if (!str(b.phone, 20))     return res.status(400).json({ error: 'Phone is required.' });
  if (!PHONE_RE.test(b.phone.trim())) return res.status(400).json({ error: 'Phone number looks wrong. Use digits, for example +91 98765 43210.' });
  if (!str(b.message, 1000)) return res.status(400).json({ error: 'Message is required (max 1000 characters).' });
  try {
    await deliverToOwner('contact message', {
      name: b.name.trim(), phone: b.phone.trim(), message: b.message.trim(),
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Mail error:', err.message);
    res.status(500).json({ error: 'Could not send your message. Please call us instead.' });
  }
});

// POST /api/reservations
app.post('/api/reservations', formLimit, async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true });
  if (!str(b.name, 80))  return res.status(400).json({ error: 'Name is required.' });
  if (!str(b.phone, 20)) return res.status(400).json({ error: 'Phone is required.' });
  if (!PHONE_RE.test(b.phone.trim())) return res.status(400).json({ error: 'Phone number looks wrong. Use digits, for example +91 98765 43210.' });
  if (!str(b.date, 10))  return res.status(400).json({ error: 'Date is required.' });
  if (!isRealDate(b.date.trim())) return res.status(400).json({ error: 'Date must look like 2026-12-31.' });
  if (b.date.trim() < todayIST()) return res.status(400).json({ error: 'Date cannot be in the past.' });
  if (!str(b.time, 10))  return res.status(400).json({ error: 'Time is required.' });
  if (!TIME_RE.test(b.time.trim())) return res.status(400).json({ error: 'Time must look like 19:30.' });
  const guests = Number(b.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > 50) {
    return res.status(400).json({ error: 'Guests must be between 1 and 50.' });
  }
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 300) : '';
  try {
    await deliverToOwner('reservation request', {
      name: b.name.trim(), phone: b.phone.trim(), date: b.date.trim(),
      time: b.time.trim(), guests, note,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Mail error:', err.message);
    res.status(500).json({ error: 'Could not send your request. Please call us instead.' });
  }
});

// ── Site settings (hours, address, tagline) ────────────
// GET is public; PUT is admin only. Phone number stays in env, not here.
app.get('/api/settings', (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(menuDB.settings());
});

app.put('/api/settings', requireAdmin, (req, res) => {
  const b = req.body || {};
  const limits = { hours: 100, address: 150, tagline: 120, open_time: 5, close_time: 5, special: 80, whatsapp: 15, review_url: 300 };
  for (const [key, max] of Object.entries(limits)) {
    if (b[key] !== undefined && (typeof b[key] !== 'string' || b[key].length > max)) {
      return res.status(400).json({ error: `${key} must be text, max ${max} characters.` });
    }
  }
  const clean = {};
  for (const key of Object.keys(limits)) if (typeof b[key] === 'string') clean[key] = b[key].trim();

  if (clean.open_time !== undefined && !TIME_RE.test(clean.open_time)) return res.status(400).json({ error: 'Opening time must look like 10:00.' });
  if (clean.close_time !== undefined && !TIME_RE.test(clean.close_time)) return res.status(400).json({ error: 'Closing time must look like 23:00.' });
  if (clean.whatsapp && !/^\d{8,15}$/.test(clean.whatsapp)) {
    return res.status(400).json({ error: 'WhatsApp number: digits only, with country code, e.g. 919876543210.' });
  }
  if (clean.review_url && !isHttps(clean.review_url)) return res.status(400).json({ error: 'Review link must start with https://.' });
  if (clean.special && !menuDB.get(clean.special)) return res.status(400).json({ error: "Today's special must be a dish from the menu." });

  res.json(menuDB.saveSettings(clean));
});

// ── Owner back office (ERP): stock, expenses, daily sales, reports. Admin only. ──
const DAY_OK = s => typeof s === 'string' && isRealDate(s);
const MONEY_OK = n => Number.isInteger(n) && n >= 0 && n <= 10_000_000;
const ID_INT_OK = s => /^\d{1,9}$/.test(s);
const rangeOf = q => ({ from: DAY_OK(q.from) ? q.from : undefined, to: DAY_OK(q.to) ? q.to : undefined });

// Stock
app.get('/api/admin/inventory', requireAdmin, (req, res) => res.json(erpDB.inventoryList()));

app.post('/api/admin/inventory', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!str(b.name, 80)) return res.status(400).json({ error: 'Item name is required (max 80 characters).' });
  if (!str(b.unit, 20)) return res.status(400).json({ error: 'Unit is required (e.g. kg, litre, piece).' });
  const quantity = Number(b.quantity ?? 0);
  const reorder = Number(b.reorder_level ?? 0);
  if (!Number.isFinite(quantity) || quantity < 0 || quantity > 1e9) return res.status(400).json({ error: 'Quantity must be zero or more.' });
  if (!Number.isFinite(reorder) || reorder < 0 || reorder > 1e9) return res.status(400).json({ error: 'Reorder level must be zero or more.' });
  const id = erpDB.inventoryAdd({ name: b.name.trim(), unit: b.unit.trim(), quantity, reorder_level: reorder });
  res.status(201).json({ id });
});

// Body: { "delta": 2.5 } adds stock, a negative number uses it up
app.patch('/api/admin/inventory/:id', requireAdmin, (req, res) => {
  if (!ID_INT_OK(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  const delta = Number(req.body?.delta);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1e9) return res.status(400).json({ error: 'Send a non-zero "delta" (amount to add or use).' });
  if (!erpDB.inventoryAdjust(Number(req.params.id), delta)) return res.status(404).json({ error: 'Item not found.' });
  res.json(erpDB.inventoryList().find(i => i.id === Number(req.params.id)));
});

app.delete('/api/admin/inventory/:id', requireAdmin, (req, res) => {
  if (!ID_INT_OK(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  if (!erpDB.inventoryRemove(Number(req.params.id))) return res.status(404).json({ error: 'Item not found.' });
  res.json({ success: true });
});

// Expenses
app.get('/api/admin/expenses', requireAdmin, (req, res) => res.json(erpDB.expensesList(rangeOf(req.query))));

app.post('/api/admin/expenses', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!DAY_OK(b.day)) return res.status(400).json({ error: 'Date must look like 2026-11-23.' });
  if (!EXPENSE_CATEGORIES.includes(b.category)) return res.status(400).json({ error: 'Choose an expense category.' });
  const amount = Number(b.amount);
  if (!MONEY_OK(amount) || amount === 0) return res.status(400).json({ error: 'Amount must be a whole number of rupees above zero.' });
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '';
  res.status(201).json({ id: erpDB.expenseAdd({ day: b.day, category: b.category, amount, note }) });
});

app.delete('/api/admin/expenses/:id', requireAdmin, (req, res) => {
  if (!ID_INT_OK(req.params.id)) return res.status(404).json({ error: 'Expense not found.' });
  if (!erpDB.expenseRemove(Number(req.params.id))) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ success: true });
});

// Daily sales: one row per day
app.get('/api/admin/sales', requireAdmin, (req, res) => res.json(erpDB.salesList(rangeOf(req.query))));

app.put('/api/admin/sales/:day', requireAdmin, (req, res) => {
  const day = req.params.day;
  if (!DAY_OK(day)) return res.status(400).json({ error: 'Date must look like 2026-11-23.' });
  const b = req.body || {};
  const cash = Number(b.cash ?? 0);
  const digital = Number(b.digital ?? 0);
  const covers = Number(b.covers ?? 0);
  if (!MONEY_OK(cash) || !MONEY_OK(digital)) return res.status(400).json({ error: 'Cash and UPI/card amounts must be whole rupees, zero or more.' });
  if (!Number.isInteger(covers) || covers < 0 || covers > 100000) return res.status(400).json({ error: 'Covers (guests served) must be a whole number.' });
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '';
  erpDB.salesSave({ day, cash, digital, covers, note });
  res.json({ day, cash, digital, covers, note });
});

app.delete('/api/admin/sales/:day', requireAdmin, (req, res) => {
  if (!DAY_OK(req.params.day)) return res.status(404).json({ error: 'Day not found.' });
  if (!erpDB.salesRemove(req.params.day)) return res.status(404).json({ error: 'Day not found.' });
  res.json({ success: true });
});

// Reports: totals and per-month profit for a range (defaults to everything)
app.get('/api/admin/report', requireAdmin, (req, res) => res.json(erpDB.report(rangeOf(req.query))));

// Full database copy for the owner to keep. Built with VACUUM INTO, so it is consistent even while the site runs.
app.get('/api/admin/backup', requireAdmin, (req, res) => {
  const file = path.join(path.dirname(path.resolve(DATABASE_PATH)), `backup-${crypto.randomBytes(4).toString('hex')}.sqlite`);
  try {
    menuDB.backupTo(file);
  } catch (err) {
    console.error('Backup failed:', err.message);
    return res.status(500).json({ error: 'Could not make a backup. Try again.' });
  }
  res.download(file, `food-menu-backup-${todayIST()}.sqlite`, () => fs.rmSync(file, { force: true }));
});

// ── Health, errors, start ──────────────────────────────
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Unknown API routes
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Generic error handler: never leak stack traces
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: 'Invalid JSON.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
});

export default app;

if (!process.env.NO_LISTEN) app.listen(PORT, () => {
  console.log(`\n✅ Backend running → http://localhost:${PORT}/api/menu`);
  if (!currentHash()) console.log('⚠️  ADMIN_PASSWORD_HASH is not set. Run: npm run hash-password');
  console.log('');
});
