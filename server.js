/**
 * server.js — Neel Chulha backend API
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
import { openAuthDB, ROLES, PERMISSIONS, BOOKING_STATUSES } from './lib/auth-db.mjs';
import { openOrderDB, ORDER_STATUSES, PAY_METHODS } from './lib/order-db.mjs';
import QRCode from 'qrcode';
import compression from 'compression';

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
const authDB = openAuthDB(DATABASE_PATH);
const orderDB = openOrderDB(DATABASE_PATH);

// First run: turn the existing admin password into the "owner" account.
if (authDB.userCount() === 0) {
  const hash = menuDB.getPasswordHash() || ADMIN_HASH;
  if (hash) authDB.addUser({ username: 'owner', name: 'Owner', role: 'owner', hash });
}

// The built website. When it exists, this one server serves both the site and the API.
const DIST = path.resolve('dist');
const HAS_SITE = fs.existsSync(path.join(DIST, 'index.html'));
const SITE_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: https:; frame-src https://www.google.com https://maps.google.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const app = express();

// ── Security headers & proxy ───────────────────────────
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render and similar hosts: use the real client IP
app.use(compression());
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],   // API responses are JSON; site pages get their own policy below
      frameAncestors: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'same-site' },
}));

// ── CORS (credentials needed for the admin cookie) ─────
const isTrusted = (req, origin) => ALLOWED_ORIGINS.includes(origin) || origin === `${req.protocol}://${req.get('host')}`;
app.use('/api', cors((req, done) => done(null, {
  // No Origin header = curl or server-to-server; allow it. Browsers must be same-origin or on the list.
  origin: !req.get('origin') || isTrusted(req, req.get('origin')),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type'],
  exposedHeaders: ['Content-Disposition'], // lets the dashboard read the backup file name
  maxAge: 600,
})));

app.use(express.json({ limit: '100kb' }));
app.use('/photos', express.static(path.resolve('public/photos'), { maxAge: '7d' }));
app.use('/placeholders', express.static(path.resolve('public/placeholders'), { maxAge: '7d' }));

// ── CSRF guard for state-changing requests ─────────────
// The admin cookie is SameSite=None in production (site and API are on different hosts).
// So we also require: a JSON content type (a cross-site form cannot send that without
// a CORS preflight, which we refuse for unlisted origins) and a listed Origin.
function requireTrustedOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && !isTrusted(req, origin)) {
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

// ── Sessions and roles ─────────────────────────────────
function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore a malformed cookie */ }
  }
  return out;
}
const tokenOf = req => parseCookies(req.get('cookie'))[SESSION_COOKIE] || '';
// SameSite=None only when the website is hosted on a different address from the API.
const cookieFlags = () => IS_PROD ? `Secure; SameSite=${HAS_SITE ? 'Strict' : 'None'}` : 'SameSite=Lax';
const sessionCookie = (token, maxAge) => `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Max-Age=${maxAge}; ${cookieFlags()}`;
const currentUser = req => { const t = tokenOf(req); return t ? authDB.sessionUser(t) : null; };

/** Allows the request only for a signed-in user whose role holds the permission. */
const requirePermission = permission => (req, res, next) => {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please log in.' });
  if (permission && !PERMISSIONS[user.role]?.includes(permission)) {
    authDB.log(user.username, 'denied', `${req.method} ${req.path}`);
    return res.status(403).json({ error: 'Your role does not allow this.' });
  }
  req.user = user;
  res.set('Cache-Control', 'no-store');
  // Every successful change is written to the audit log
  if (req.method !== 'GET') res.on('finish', () => {
    if (res.statusCode < 400) authDB.log(user.username, `${req.method} ${req.baseUrl}${req.path}`, req.auditNote || '');
  });
  next();
};

// ── Rate limits ────────────────────────────────────────
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, skipSuccessfulRequests: true, // only wrong passwords count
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
const orderLimit = rateLimit({
  windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many orders from this connection. Please call our staff.' },
});
const pollLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 1500, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many requests. Please slow down.' } });
// Menu, settings and reviews are read on every page load, and a whole dining room shares one Wi-Fi address
const readLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 3000, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many requests. Please slow down.' } });
const isPublicRead = req => req.method === 'GET' && ['/menu', '/settings', '/reviews'].includes(req.path);
const isPoll = req => req.method === 'GET' && (req.path.startsWith('/orders/') || req.path === '/admin/orders');
app.use('/api', (req, res, next) => (isPublicRead(req) ? readLimit : isPoll(req) ? pollLimit : apiLimit)(req, res, next));

const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
// Input formats. Phone: digits, spaces, brackets, dashes, optional +. Date: YYYY-MM-DD. Time: HH:MM (24 h).
const ID_INT_OK = s => /^\d{1,9}$/.test(s);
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
      // Keep the stored text when a request (such as the popular switch) does not send it
      ...Object.fromEntries(['story', 'ingredients', 'allergens', 'serving'].map(f => [f, typeof body[f] === 'string' ? body[f].trim().slice(0, 400) : (menuDB.get(id)?.[f] || '')])),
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
    subject: `[Neel Chulha] New ${kind}`,
    text: `${lines}\n\nReceived: ${record.at}`,
  });
  return { emailed: true };
}

// ── Auth routes ────────────────────────────────────────

// A real hash to compare against when the username does not exist, so timing does not reveal accounts
const DUMMY_HASH = await hashPassword(crypto.randomBytes(16).toString('hex'));
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const passwordProblem = p => (typeof p !== 'string' || p.length < 12 || p.length > 200) ? 'Password must be 12 to 200 characters.' : '';

app.post('/api/auth/login', loginLimit, async (req, res) => {
  const username = String(req.body?.username || 'owner').trim().toLowerCase().slice(0, 30);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (authDB.userCount() === 0) return res.status(503).json({ error: 'Admin is not set up. Run: npm run hash-password' });
  const user = authDB.findByUsername(username);
  const locked = user && authDB.isLocked(user);
  const ok = password.length > 0 && password.length <= 200 && await verifyPassword(password, user?.hash || DUMMY_HASH);
  if (!user || !user.active || locked || !ok) {
    if (user && !locked) authDB.noteFailure(user);
    authDB.log(username, 'login failed', req.ip);
    return res.status(401).json({ error: locked ? 'Too many wrong passwords. Try again in 15 minutes.' : 'Wrong username or password.' });
  }
  authDB.noteSuccess(user);
  authDB.log(user.username, 'login', req.ip);
  res.append('Set-Cookie', sessionCookie(authDB.createSession(user.id, SESSION_HOURS), SESSION_HOURS * 3600));
  res.json({ ok: true, user: authDB.publicUser(user) });
});

// Change your own password. Needs the current one, so a stolen session alone is not enough.
app.put('/api/auth/password', loginLimit, requirePermission(), async (req, res) => {
  const { current, next } = req.body || {};
  if (typeof current !== 'string' || !(await verifyPassword(current, req.user.hash))) {
    return res.status(401).json({ error: 'Current password is wrong.' });
  }
  if (passwordProblem(next)) return res.status(400).json({ error: passwordProblem(next) });
  if (next === current) return res.status(400).json({ error: 'Choose a different password.' });
  authDB.setHash(req.user.id, await hashPassword(next));
  authDB.endUserSessions(req.user.id, tokenOf(req));
  res.json({ ok: true });
});

app.post('/api/auth/logout', (req, res) => {
  const token = tokenOf(req);
  if (token) authDB.endSession(token);
  res.append('Set-Cookie', sessionCookie('', 0));
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = currentUser(req);
  res.set('Cache-Control', 'no-store');
  res.json({ admin: Boolean(user), user: user ? authDB.publicUser(user) : null });
});

// ── Staff accounts (owner only) ────────────────────────
app.get('/api/admin/users', requirePermission('users'), (req, res) => res.json(authDB.listUsers()));

app.post('/api/admin/users', requirePermission('users'), async (req, res) => {
  const b = req.body || {};
  const username = String(b.username || '').trim().toLowerCase();
  if (!USERNAME_RE.test(username)) return res.status(400).json({ error: 'Username: 3 to 30 small letters, digits, dot, dash or underscore.' });
  if (!str(b.name, 60)) return res.status(400).json({ error: 'Name is required.' });
  if (!ROLES.includes(b.role)) return res.status(400).json({ error: 'Choose a role.' });
  if (passwordProblem(b.password)) return res.status(400).json({ error: passwordProblem(b.password) });
  if (authDB.findByUsername(username)) return res.status(409).json({ error: 'That username is taken.' });
  const id = authDB.addUser({ username, name: b.name.trim(), role: b.role, hash: await hashPassword(b.password) });
  req.auditNote = `${username} as ${b.role}`;
  res.status(201).json(authDB.publicUser(authDB.findById(id)));
});

// The last active owner can never be demoted, disabled or removed.
const lastOwner = user => user.role === 'owner' && user.active === 1 && authDB.activeOwners() === 1;

app.patch('/api/admin/users/:id', requirePermission('users'), async (req, res) => {
  const user = ID_INT_OK(req.params.id) && authDB.findById(Number(req.params.id));
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const b = req.body || {};
  const name = str(b.name, 60) ? b.name.trim() : user.name;
  const role = b.role === undefined ? user.role : b.role;
  const active = typeof b.active === 'boolean' ? b.active : user.active === 1;
  if (!ROLES.includes(role)) return res.status(400).json({ error: 'Choose a role.' });
  if (lastOwner(user) && (role !== 'owner' || !active)) return res.status(400).json({ error: 'There must be at least one active owner.' });
  if (b.password !== undefined && passwordProblem(b.password)) return res.status(400).json({ error: passwordProblem(b.password) });
  authDB.updateUser(user.id, { name, role, active });
  if (b.password !== undefined) authDB.setHash(user.id, await hashPassword(b.password));
  if (b.password !== undefined || !active || role !== user.role) authDB.endUserSessions(user.id, user.id === req.user.id ? tokenOf(req) : '');
  req.auditNote = user.username;
  res.json(authDB.publicUser(authDB.findById(user.id)));
});

app.delete('/api/admin/users/:id', requirePermission('users'), (req, res) => {
  const user = ID_INT_OK(req.params.id) && authDB.findById(Number(req.params.id));
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (user.id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account.' });
  if (lastOwner(user)) return res.status(400).json({ error: 'There must be at least one active owner.' });
  authDB.removeUser(user.id);
  req.auditNote = user.username;
  res.json({ success: true });
});

app.get('/api/admin/audit', requirePermission('audit'), (req, res) => res.json(authDB.auditList()));

// ── Table requests and messages ────────────────────────
app.get('/api/admin/bookings', requirePermission('bookings'), (req, res) => res.json(authDB.bookings()));
app.patch('/api/admin/bookings/:id', requirePermission('bookings'), (req, res) => {
  if (!BOOKING_STATUSES.includes(req.body?.status)) return res.status(400).json({ error: 'Unknown status.' });
  if (!ID_INT_OK(req.params.id) || !authDB.setBookingStatus(Number(req.params.id), req.body.status)) return res.status(404).json({ error: 'Request not found.' });
  req.auditNote = req.body.status;
  res.json({ ok: true });
});
app.delete('/api/admin/bookings/:id', requirePermission('bookings'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !authDB.removeBooking(Number(req.params.id))) return res.status(404).json({ error: 'Request not found.' });
  res.json({ success: true });
});
app.get('/api/admin/messages', requirePermission('bookings'), (req, res) => res.json(authDB.messages()));
app.patch('/api/admin/messages/:id', requirePermission('bookings'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !authDB.setHandled(Number(req.params.id), req.body?.handled === true)) return res.status(404).json({ error: 'Message not found.' });
  res.json({ ok: true });
});
app.delete('/api/admin/messages/:id', requirePermission('bookings'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !authDB.removeMessage(Number(req.params.id))) return res.status(404).json({ error: 'Message not found.' });
  res.json({ success: true });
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
app.post('/api/menu', requirePermission('menu:write'), (req, res) => {
  const existing = req.body?.id && ID_PATTERN.test(req.body.id) ? menuDB.get(req.body.id) : null;
  const result = validateItem(req.body, existing?.id);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(menuDB.save(result.value));
});

// PATCH /api/menu/:id/availability — mark sold out / back in stock (admin)
app.patch('/api/menu/:id/availability', requirePermission('menu:availability'), (req, res) => {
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
app.delete('/api/menu/:id', requirePermission('menu:write'), (req, res) => {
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
  const fields = { name: b.name.trim(), phone: b.phone.trim(), message: b.message.trim() };
  authDB.addMessage(fields);
  // Saved already: an email problem must not tell the guest it failed
  await deliverToOwner('contact message', fields).catch(err => console.error('Mail error:', err.message));
  res.json({ ok: true });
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
  const fields = { name: b.name.trim(), phone: b.phone.trim(), date: b.date.trim(), time: b.time.trim(), guests, note };
  const ref = authDB.addBooking(fields);
  await deliverToOwner('reservation request', fields).catch(err => console.error('Mail error:', err.message));
  res.json({ ok: true, ref });
});

// ── Dine-in ordering (public: needs the secret token printed in the table's QR code) ──
const TOKEN_RE = /^[A-Za-z0-9_-]{16}$/;
const tableFor = token => (typeof token === 'string' && TOKEN_RE.test(token) ? orderDB.tableByToken(token) : null);

app.get('/api/tables/:token', (req, res) => {
  const table = tableFor(req.params.token);
  if (!table) return res.status(404).json({ error: 'This table code is not valid. Please ask our staff.' });
  res.json({ name: table.name });
});

function placeOrder(table, b, res) {
  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 40) return res.status(400).json({ error: 'Add at least one dish.' });
  const items = [];
  for (const line of b.items) {
    const qty = Number(line?.qty);
    const dish = typeof line?.id === 'string' && ID_PATTERN.test(line.id) ? menuDB.get(line.id) : null;
    if (!dish || !Number.isInteger(qty) || qty < 1 || qty > 20) return res.status(400).json({ error: 'Something in your order is not valid. Please refresh the page.' });
    if (!dish.available) return res.status(409).json({ error: `${dish.name} is sold out today. Please remove it.` });
    items.push({ id: dish.id, name: dish.name, price: dish.price, qty });
  }
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '';
  res.status(201).json(orderDB.addOrder({ table: table.name, items, note }));
}

app.post('/api/orders', orderLimit, (req, res) => {
  const table = tableFor(req.body?.table);
  if (!table) return res.status(404).json({ error: 'This table code is not valid. Please ask our staff.' });
  if (orderDB.openCount(table.name) >= 5) return res.status(429).json({ error: 'This table already has several open orders. Please call our staff.' });
  placeOrder(table, req.body, res);
});

// Staff taking an order at the counter or by the table. tableId 0 is a walk-in or takeaway.
app.post('/api/admin/orders', requirePermission('orders'), (req, res) => {
  const id = Number(req.body?.tableId);
  const table = id === 0 ? { name: 'Counter' } : orderDB.tables().find(t => t.id === id);
  if (!table) return res.status(404).json({ error: 'Choose a table.' });
  placeOrder(table, req.body, res);
});

app.get('/api/orders/:code', (req, res) => {
  const order = TOKEN_RE.test(req.params.code) ? orderDB.byCode(req.params.code) : null;
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.set('Cache-Control', 'no-store');
  res.json({ id: order.id, table: order.table_name, items: order.items, total: order.total, status: order.status, at: order.at, rating: order.rating });
});

app.post('/api/orders/:code/review', orderLimit, (req, res) => {
  const order = TOKEN_RE.test(req.params.code) ? orderDB.byCode(req.params.code) : null;
  const rating = Number(req.body?.rating);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Choose 1 to 5 stars.' });
  const review = typeof req.body?.review === 'string' ? req.body.review.trim().slice(0, 240) : '';
  if (!orderDB.rate(order.id, rating, review)) return res.status(409).json({ error: 'A review can be left once, after the order is paid.' });
  res.json({ ok: true });
});

app.get('/api/reviews', (req, res) => res.json(orderDB.publicReviews()));

app.patch('/api/admin/orders/:id/review', requirePermission('settings'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !orderDB.hideReview(Number(req.params.id), req.body?.hidden === true)) return res.status(404).json({ error: 'Review not found.' });
  res.json({ ok: true });
});

// Sitemap built from the live menu, so new dishes appear without a rebuild
app.get('/sitemap.xml', (req, res) => {
  const base = (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '').replace(/[<>&"']/g, '');
  const pages = ['', 'menu', 'gallery', 'about', 'contact', 'faq', 'privacy', 'terms', 'credits', 'cookies', 'cancellation-policy', 'accessibility', 'allergens', 'group-dining', 'print-menu', 'how-to-order', 'refunds', 'food-safety', 'disclaimer', 'complaints', 'site-map', ...['snacks', 'main-course', 'south-indian', 'chinese', 'fast-food', 'desserts', 'drinks'].map(c => `cuisine/${c}`), ...menuDB.list().map(d => `dish/${d.id}`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p => `<url><loc>${base}/${p}</loc></url>`).join('')}</urlset>`);
});

// ── Orders and tables (staff) ──────────────────────────
app.get('/api/admin/orders', requirePermission('orders'), (req, res) => res.json(orderDB.list()));

app.patch('/api/admin/orders/:id', requirePermission('orders'), (req, res) => {
  const { status, method = '' } = req.body || {};
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status.' });
  if (status === 'paid' && !PAY_METHODS.includes(method)) return res.status(400).json({ error: 'Choose cash or UPI/card.' });
  const order = ID_INT_OK(req.params.id) && orderDB.byId(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  // A paid bill can only be reopened by someone who handles money
  if (order.status === 'paid' && !PERMISSIONS[req.user.role].includes('finance')) return res.status(403).json({ error: 'Only an owner or manager can change a paid order.' });
  orderDB.setStatus(order.id, status, method, todayIST());
  req.auditNote = `order ${order.id}: ${order.status} to ${status}`;
  res.json(orderDB.byId(order.id));
});

app.get('/api/admin/order-summary', requirePermission('finance'), (req, res) => {
  const { from, to } = rangeOf(req.query);
  res.json(orderDB.summary(from || '0000-01-01', to || '9999-12-31'));
});

app.get('/api/admin/tables', requirePermission('orders'), async (req, res) => {
  // QR codes point at the website address the dashboard is opened from (or SITE_URL)
  const origin = req.get('origin') || (req.get('referer') ? new URL(req.get('referer')).origin : '');
  const base = (process.env.SITE_URL || (origin && isTrusted(req, origin) ? origin : `${req.protocol}://${req.get('host')}`)).replace(/\/$/, '');
  res.json(await Promise.all(orderDB.tables().map(async t => {
    const url = `${base}/order?t=${t.token}`;
    return { id: t.id, name: t.name, url, qr: await QRCode.toDataURL(url, { width: 480, margin: 1 }) };
  })));
});
app.post('/api/admin/tables', requirePermission('settings'), (req, res) => {
  const name = str(req.body?.name, 20) ? req.body.name.trim() : '';
  if (!name) return res.status(400).json({ error: 'Table name is required (max 20 characters).' });
  if (orderDB.tableByName(name)) return res.status(409).json({ error: 'A table with that name exists.' });
  res.status(201).json({ id: orderDB.addTable(name) });
});
app.post('/api/admin/tables/:id/renew', requirePermission('settings'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !orderDB.renewTable(Number(req.params.id))) return res.status(404).json({ error: 'Table not found.' });
  res.json({ ok: true });
});
app.delete('/api/admin/tables/:id', requirePermission('settings'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !orderDB.removeTable(Number(req.params.id))) return res.status(404).json({ error: 'Table not found.' });
  res.json({ success: true });
});

// ── Site settings (hours, address, tagline) ────────────
// GET is public; PUT is admin only. Phone number stays in env, not here.
app.get('/api/settings', (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(menuDB.settings());
});

app.put('/api/settings', requirePermission('settings'), (req, res) => {
  const b = req.body || {};
  const limits = { name: 40, hours: 100, address: 150, tagline: 120, open_time: 5, close_time: 5, special: 80, whatsapp: 15, review_url: 300 };
  for (const [key, max] of Object.entries(limits)) {
    if (b[key] !== undefined && (typeof b[key] !== 'string' || b[key].length > max)) {
      return res.status(400).json({ error: `${key} must be text, max ${max} characters.` });
    }
  }
  const clean = {};
  for (const key of Object.keys(limits)) if (typeof b[key] === 'string') clean[key] = b[key].trim();

  if (clean.name === '') return res.status(400).json({ error: 'The restaurant name cannot be empty.' });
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
const rangeOf = q => ({ from: DAY_OK(q.from) ? q.from : undefined, to: DAY_OK(q.to) ? q.to : undefined });

// Stock
app.get('/api/admin/inventory', requirePermission('stock'), (req, res) => res.json(erpDB.inventoryList()));

app.post('/api/admin/inventory', requirePermission('stock'), (req, res) => {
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
app.patch('/api/admin/inventory/:id', requirePermission('stock'), (req, res) => {
  if (!ID_INT_OK(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  const delta = Number(req.body?.delta);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1e9) return res.status(400).json({ error: 'Send a non-zero "delta" (amount to add or use).' });
  if (!erpDB.inventoryAdjust(Number(req.params.id), delta)) return res.status(404).json({ error: 'Item not found.' });
  res.json(erpDB.inventoryList().find(i => i.id === Number(req.params.id)));
});

app.delete('/api/admin/inventory/:id', requirePermission('stock'), (req, res) => {
  if (!ID_INT_OK(req.params.id)) return res.status(404).json({ error: 'Item not found.' });
  if (!erpDB.inventoryRemove(Number(req.params.id))) return res.status(404).json({ error: 'Item not found.' });
  res.json({ success: true });
});

// Expenses
app.get('/api/admin/expenses', requirePermission('finance'), (req, res) => res.json(erpDB.expensesList(rangeOf(req.query))));

app.post('/api/admin/expenses', requirePermission('finance'), (req, res) => {
  const b = req.body || {};
  if (!DAY_OK(b.day)) return res.status(400).json({ error: 'Date must look like 2026-11-23.' });
  if (!EXPENSE_CATEGORIES.includes(b.category)) return res.status(400).json({ error: 'Choose an expense category.' });
  const amount = Number(b.amount);
  if (!MONEY_OK(amount) || amount === 0) return res.status(400).json({ error: 'Amount must be a whole number of rupees above zero.' });
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '';
  res.status(201).json({ id: erpDB.expenseAdd({ day: b.day, category: b.category, amount, note }) });
});

app.delete('/api/admin/expenses/:id', requirePermission('finance'), (req, res) => {
  if (!ID_INT_OK(req.params.id)) return res.status(404).json({ error: 'Expense not found.' });
  if (!erpDB.expenseRemove(Number(req.params.id))) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ success: true });
});

// Daily sales: one row per day
app.get('/api/admin/sales', requirePermission('finance'), (req, res) => res.json(erpDB.salesList(rangeOf(req.query))));

app.put('/api/admin/sales/:day', requirePermission('finance'), (req, res) => {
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

app.delete('/api/admin/sales/:day', requirePermission('finance'), (req, res) => {
  if (!DAY_OK(req.params.day)) return res.status(404).json({ error: 'Day not found.' });
  if (!erpDB.salesRemove(req.params.day)) return res.status(404).json({ error: 'Day not found.' });
  res.json({ success: true });
});

// Reports: totals and per-month profit for a range (defaults to everything)
app.get('/api/admin/report', requirePermission('finance'), (req, res) => res.json(erpDB.report(rangeOf(req.query))));

// Full database copy for the owner to keep. Built with VACUUM INTO, so it is consistent even while the site runs.
app.get('/api/admin/backup', requirePermission('backup'), (req, res) => {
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

// ── Website (production: one server for site and API) ──
if (HAS_SITE) {
  const siteHeaders = res => {
    res.set('Content-Security-Policy', SITE_CSP);
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  };
  app.use(express.static(DIST, {
    index: false,
    setHeaders(res, file) {
      siteHeaders(res);
      const rel = path.relative(DIST, file).replace(/\\/g, '/');
      res.set('Cache-Control', rel.startsWith('assets/') ? 'public, max-age=31536000, immutable'
        : rel.startsWith('photos/') ? 'public, max-age=604800' : 'no-cache');
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || !req.accepts('html') || path.extname(req.path)) return next();
    siteHeaders(res);
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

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
  if (authDB.userCount() === 0) console.log('⚠️  ADMIN_PASSWORD_HASH is not set. Run: npm run hash-password');
  console.log('');
});
