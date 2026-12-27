/**
 * server.js — Jhatpat Bites backend API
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
import { openMenuDB, CATEGORIES, SETTINGS_DEFAULTS } from './lib/menu-db.mjs';
import { openErpDB, EXPENSE_CATEGORIES } from './lib/erp-db.mjs';
import { openAuthDB, ROLES, PERMISSIONS, BOOKING_STATUSES } from './lib/auth-db.mjs';
import { openOrderDB, ORDER_STATUSES, PAY_METHODS } from './lib/order-db.mjs';
import { openOpsDB, CALL_KINDS } from './lib/ops.mjs';
import { newSecret, checkCode } from './lib/totp.mjs';
import { paymentsOn, paymentKey, createPaymentOrder, checkoutSignatureOk, webhookSignatureOk } from './lib/payments.mjs';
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
const opsDB = openOpsDB(DATABASE_PATH, Object.keys(SETTINGS_DEFAULTS));

// First run: turn the existing admin password into the "owner" account.
if (authDB.userCount() === 0) {
  const hash = menuDB.getPasswordHash() || ADMIN_HASH;
  if (hash) authDB.addUser({ username: 'owner', name: 'Owner', role: 'owner', hash });
}

// The built website. When it exists, this one server serves both the site and the API.
const DIST = path.resolve('dist');
const HAS_SITE = fs.existsSync(path.join(DIST, 'index.html'));
const RZP = paymentsOn();
const SITE_CSP = `default-src 'self'; script-src 'self'${RZP ? ' https://checkout.razorpay.com' : ''}; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: https:; frame-src https://www.google.com https://maps.google.com${RZP ? ' https://api.razorpay.com https://checkout.razorpay.com' : ''}; connect-src 'self'${RZP ? ' https://api.razorpay.com https://lumberjack.razorpay.com' : ''}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;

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

const smallJson = express.json({ limit: '100kb' });
app.use((req, res, next) => (['/api/admin/import', '/api/payments/webhook'].includes(req.path) ? next() : smallJson(req, res, next))); // those two parse their own

// Staff screens listen here and reload as soon as an order, call or payment changes
const listeners = new Set();
const announce = () => { for (const res of listeners) { res.write('data: changed\n\n'); res.flush?.(); } };
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && /^\/(admin\/)?(orders|calls|tables|payments)\b/.test(req.path)) res.on('finish', () => res.statusCode < 400 && announce());
  next();
});
setInterval(() => { for (const res of listeners) { res.write(': still here\n\n'); res.flush?.(); } }, 25_000).unref();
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
const isPoll = req => req.method === 'GET' && (req.path.startsWith('/orders/') || req.path === '/admin/orders' || req.path === '/admin/calls');
app.use('/api', (req, res, next) => (isPublicRead(req) ? readLimit : isPoll(req) ? pollLimit : apiLimit)(req, res, next));

const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
// Input formats. Phone: digits, spaces, brackets, dashes, optional +. Date: YYYY-MM-DD. Time: HH:MM (24 h).
const ID_INT_OK = s => /^\d{1,9}$/.test(s);
const PHONE_RE = /^\+?[\d\s()-]{6,20}$/;
// The pattern alone would accept "((((((", so also ask for enough digits
const isPhone = s => PHONE_RE.test(s) && s.replace(/\D/g, '').length >= 7;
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

const mailer = () => nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
});
const mailFailed = err => { console.error('Mail error:', err.message); opsDB.logError('email', err.message); };

// Fixed wording only: nothing a stranger typed is ever mailed to an address they chose
async function mailGuest(booking, confirmed) {
  if (!booking.email || !process.env.SMTP_HOST) return;
  const s = menuDB.settings();
  await mailer().sendMail({
    from: process.env.MAIL_FROM || OWNER_EMAIL,
    to: booking.email,
    subject: `${s.name}: table ${confirmed ? 'confirmed' : 'request received'}`,
    text: `${confirmed ? 'Your table is confirmed.' : 'We have your request. Your table is booked once we confirm it.'}\n\nDate: ${booking.day}\nTime: ${booking.time}\nGuests: ${booking.guests}\nRequest number: ${booking.id}\n\n${s.name}\n${s.address}`,
  }).catch(mailFailed);
}

/** Why the restaurant is shut on this day, or ''. */
function closedOn(day) {
  const s = menuDB.settings();
  if (s.closed_dates.split(',').map(d => d.trim()).includes(day)) return 'We are closed on that date.';
  if (s.weekly_off !== '' && new Date(day).getUTCDay() === Number(s.weekly_off)) return 'We are closed on that day of the week.';
  return '';
}

/** Why a guest cannot order from a table right now, or ''. */
function orderBlock() {
  const s = menuDB.settings();
  if (s.ordering !== '1') return 'Ordering from the table is paused. Please order with our staff.';
  if (closedOn(todayIST())) return 'The kitchen is closed today.';
  if (s.hours_lock === '1') {
    const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    const open = s.open_time < s.close_time ? now >= s.open_time && now < s.close_time : now >= s.open_time || now < s.close_time;
    if (!open) return `The kitchen takes orders from ${s.open_time} to ${s.close_time}.`;
  }
  return '';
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

  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n');
  await mailer().sendMail({
    from: process.env.MAIL_FROM || OWNER_EMAIL,
    to: OWNER_EMAIL,
    subject: `[Jhatpat Bites] New ${kind}`,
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
  if (user.totp) {
    const code = String(req.body?.code || '').replace(/\s/g, '');
    if (!code) return res.status(202).json({ needCode: true });
    const step = checkCode(user.totp, code, user.totp_step);
    if (!step) {
      authDB.noteFailure(user);
      authDB.log(username, 'login failed', `${req.ip} wrong code`);
      return res.status(401).json({ error: 'That code is wrong or already used. Wait for the next one.' });
    }
    authDB.useTotp(user.id, step);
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

// Two-factor sign-in for your own account
app.post('/api/auth/2fa/setup', requirePermission(), async (req, res) => {
  if (req.user.totp) return res.status(409).json({ error: 'Two-factor sign-in is already on.' });
  const secret = newSecret();
  authDB.startTotp(req.user.id, secret);
  const url = `otpauth://totp/${encodeURIComponent(`${menuDB.settings().name}:${req.user.username}`)}?secret=${secret}&issuer=${encodeURIComponent(menuDB.settings().name)}`;
  res.json({ secret, qr: await QRCode.toDataURL(url, { width: 240, margin: 1 }) });
});
app.post('/api/auth/2fa/enable', loginLimit, requirePermission(), (req, res) => {
  const step = req.user.totp_pending && checkCode(req.user.totp_pending, String(req.body?.code || '').replace(/\s/g, ''));
  if (!step) return res.status(400).json({ error: 'That code does not match. Check the phone clock and try the next code.' });
  authDB.enableTotp(req.user.id, step);
  authDB.endUserSessions(req.user.id, tokenOf(req));
  res.json({ ok: true });
});
app.post('/api/auth/2fa/disable', loginLimit, requirePermission(), async (req, res) => {
  if (typeof req.body?.password !== 'string' || !(await verifyPassword(req.body.password, req.user.hash))) return res.status(401).json({ error: 'Password is wrong.' });
  authDB.clearTotp(req.user.id);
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
  if (b.password !== undefined && user.id !== req.user.id) authDB.clearTotp(user.id); // owner's reset also covers a lost phone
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
  const id = ID_INT_OK(req.params.id) ? Number(req.params.id) : 0;
  const before = authDB.booking(id);
  if (!before || !authDB.setBookingStatus(id, req.body.status)) return res.status(404).json({ error: 'Request not found.' });
  if (req.body.status === 'confirmed' && before.status !== 'confirmed') void mailGuest(before, true);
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
  if (!isPhone(b.phone.trim())) return res.status(400).json({ error: 'Phone number looks wrong. Use digits, for example +91 98765 43210.' });
  if (!str(b.message, 1000)) return res.status(400).json({ error: 'Message is required (max 1000 characters).' });
  const fields = { name: b.name.trim(), phone: b.phone.trim(), message: b.message.trim() };
  authDB.addMessage(fields);
  // Saved already: an email problem must not tell the guest it failed
  await deliverToOwner('contact message', fields).catch(mailFailed);
  res.json({ ok: true });
});

// POST /api/reservations
app.post('/api/reservations', formLimit, async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true });
  if (!str(b.name, 80))  return res.status(400).json({ error: 'Name is required.' });
  if (!str(b.phone, 20)) return res.status(400).json({ error: 'Phone is required.' });
  if (!isPhone(b.phone.trim())) return res.status(400).json({ error: 'Phone number looks wrong. Use digits, for example +91 98765 43210.' });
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
  const email = typeof b.email === 'string' ? b.email.trim().slice(0, 100) : '';
  if (email && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return res.status(400).json({ error: 'Email address looks wrong.' });
  if (closedOn(b.date.trim())) return res.status(400).json({ error: `${closedOn(b.date.trim())} Please choose another date.` });
  const fields = { name: b.name.trim(), phone: b.phone.trim(), date: b.date.trim(), time: b.time.trim(), guests, note, email };
  const ref = authDB.addBooking(fields);
  void mailGuest(authDB.booking(ref), false);
  await deliverToOwner('reservation request', fields).catch(mailFailed);
  res.json({ ok: true, ref });
});

// ── Dine-in ordering (public: needs the secret token printed in the table's QR code) ──
const TOKEN_RE = /^[A-Za-z0-9_-]{16}$/;
const tableFor = token => (typeof token === 'string' && TOKEN_RE.test(token) ? orderDB.tableByToken(token) : null);

app.get('/api/tables/:token', (req, res) => {
  const table = tableFor(req.params.token);
  if (!table) return res.status(404).json({ error: 'This table code is not valid. Please ask our staff.' });
  res.json({ name: table.name, blocked: orderBlock() });
});

// "Call a waiter", "bring the bill" and "water" buttons on the table's page
app.post('/api/tables/:token/call', orderLimit, (req, res) => {
  const table = tableFor(req.params.token);
  if (!table) return res.status(404).json({ error: 'This table code is not valid. Please ask our staff.' });
  if (!CALL_KINDS.includes(req.body?.kind)) return res.status(400).json({ error: 'Unknown request.' });
  opsDB.addCall(table.name, req.body.kind);
  res.json({ ok: true });
});
app.get('/api/admin/calls', requirePermission('orders'), (req, res) => res.json(opsDB.calls()));
app.patch('/api/admin/calls/:id', requirePermission('orders'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !opsDB.finishCall(Number(req.params.id))) return res.status(404).json({ error: 'Call not found.' });
  res.json({ ok: true });
});

const DELIVERY_APPS = ['zomato', 'swiggy'];

/** A 10-digit Indian mobile number, or '' when it is not a believable one. */
function mobileNumber(v) {
  const digits = typeof v === 'string' ? v.replace(/[\s()-]/g, '').replace(/^(\+91|0)(?=\d{10}$)/, '') : '';
  return /^[6-9]\d{9}$/.test(digits) && !/^(\d)\1{9}$/.test(digits) ? digits : '';
}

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
  // Delivery apps collect and pay the GST on their own orders, so none is added to those
  const source = DELIVERY_APPS.includes(b.source) && table.staff ? b.source : '';
  const ref = source && typeof b.ref === 'string' ? b.ref.trim().slice(0, 20) : '';
  const s = menuDB.settings();
  const rate = s.gstin && !source ? Number(s.gst_rate) : 0;
  const name = source ? `${source === 'zomato' ? 'Zomato' : 'Swiggy'} ${ref}`.trim() : table.name;
  // The guest saw a total. If a price changed since, ask them to look again rather than charge a surprise
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  if (b.expect !== undefined && Number(b.expect) !== subtotal) return res.status(409).json({ error: `Prices have changed. Your order is now ₹${subtotal}. Please check it and send again.` });
  const key = typeof b.key === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(b.key) ? b.key : '';
  res.status(201).json(orderDB.addOrder({ table: name, items, note, rate, inclusive: s.gst_inclusive === '1', source, key, phone: table.staff ? '' : mobileNumber(b.phone) }));
}

app.post('/api/orders', orderLimit, (req, res) => {
  const table = tableFor(req.body?.table);
  if (!table) return res.status(404).json({ error: 'This table code is not valid. Please ask our staff.' });
  // Second tap or a retry after a dropped connection: hand back the order already made
  const again = typeof req.body.key === 'string' && req.body.key ? orderDB.byKey(req.body.key) : null;
  if (again) return res.json(again);
  if (orderBlock()) return res.status(409).json({ error: orderBlock() });
  const phone = mobileNumber(req.body.phone);
  if (!phone) return res.status(400).json({ error: 'Enter your 10-digit mobile number so our staff can confirm the order.' });
  if (orderDB.waitingFor(phone) >= 2) return res.status(429).json({ error: 'This number already has orders waiting. Please speak to our staff.' });
  if (orderDB.openCount(table.name) >= 5) return res.status(429).json({ error: 'This table already has several open orders. Please call our staff.' });
  placeOrder(table, req.body, res);
});

// Staff taking an order at the counter or by the table. tableId 0 is a walk-in or takeaway.
app.post('/api/admin/orders', requirePermission('orders'), (req, res) => {
  const id = Number(req.body?.tableId);
  const table = id === 0 ? { name: 'Counter' } : orderDB.tables().find(t => t.id === id);
  if (!table) return res.status(404).json({ error: 'Choose a table.' });
  placeOrder({ ...table, staff: true }, req.body, res);
});

app.get('/api/orders/:code', (req, res) => {
  const order = TOKEN_RE.test(req.params.code) ? orderDB.byCode(req.params.code) : null;
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  res.set('Cache-Control', 'no-store');
  res.json({ id: order.id, table: order.table_name, items: order.items, total: order.total, status: order.status, at: order.at, rating: order.rating, reason: order.cancel_reason,
    paidOnline: Boolean(order.paid_ref), payable: paymentsOn() && !order.paid_ref && !order.source && !['paid', 'cancelled'].includes(order.status) });
});

// An online payment landed. If the food is already served, the order is finished.
function settle(order) {
  if (order?.paid_ref && order.status === 'served') {
    orderDB.setStatus(order.id, 'paid', 'digital', todayIST());
    orderDB.invoice(order.id, todayIST());
  }
}

app.post('/api/orders/:code/pay', orderLimit, async (req, res) => {
  const order = TOKEN_RE.test(req.params.code) ? orderDB.byCode(req.params.code) : null;
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!paymentsOn()) return res.status(409).json({ error: 'Online payment is not available. Please pay at the counter.' });
  if (order.paid_ref || order.source || ['paid', 'cancelled'].includes(order.status)) return res.status(409).json({ error: 'This order cannot be paid online.' });
  try {
    let id = order.rzp_order;
    if (!id || order.rzp_amount !== order.total) {
      id = await createPaymentOrder(order.total, `order-${order.id}`);
      orderDB.setPaymentOrder(order.id, id, order.total);
    }
    res.json({ key: paymentKey(), orderId: id, amount: order.total * 100, name: menuDB.settings().name });
  } catch (err) {
    opsDB.logError('payment', err.message);
    res.status(502).json({ error: 'The payment service did not answer. Please try again or pay at the counter.' });
  }
});

app.post('/api/orders/:code/pay/verify', orderLimit, (req, res) => {
  const order = TOKEN_RE.test(req.params.code) ? orderDB.byCode(req.params.code) : null;
  const b = req.body || {};
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!order.rzp_order || b.razorpay_order_id !== order.rzp_order || !checkoutSignatureOk(order.rzp_order, b.razorpay_payment_id, b.razorpay_signature)) {
    opsDB.logError('payment', `Unverified payment for order ${order.id}`);
    return res.status(400).json({ error: 'The payment could not be confirmed. Please show your payment message to our staff.' });
  }
  settle(orderDB.markPaidOnline(order.rzp_order, String(b.razorpay_payment_id)));
  res.json({ ok: true });
});

// Razorpay tells us directly, in case the guest closed the page right after paying
app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '100kb' }), (req, res) => {
  if (!Buffer.isBuffer(req.body) || !webhookSignatureOk(req.body, req.get('x-razorpay-signature'))) return res.status(400).json({ error: 'Bad signature.' });
  let event;
  try { event = JSON.parse(req.body); } catch { return res.status(400).json({ error: 'Invalid JSON.' }); }
  const payment = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && payment?.order_id) settle(orderDB.markPaidOnline(payment.order_id, payment.id));
  res.json({ ok: true });
});

app.post('/api/orders/:code/cancel', orderLimit, (req, res) => {
  const order = TOKEN_RE.test(req.params.code) ? orderDB.byCode(req.params.code) : null;
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (!orderDB.guestCancel(order.id)) return res.status(409).json({ error: order.paid_ref ? 'This order is paid. Please speak to our staff about a refund.' : 'The kitchen has already started. Please speak to our staff.' });
  res.json({ ok: true });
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
  const pages = ['', 'menu', 'gallery', 'about', 'contact', 'faq', 'privacy', 'terms', 'credits', 'cookies', 'cancellation-policy', 'accessibility', 'allergens', 'group-dining', 'print-menu', 'how-to-order', 'refunds', 'food-safety', 'disclaimer', 'complaints', 'site-map', 'popular', 'under-200', 'sweets-and-drinks', 'visit', ...['snacks', 'main-course', 'south-indian', 'chinese', 'fast-food', 'desserts', 'drinks'].map(c => `cuisine/${c}`), ...menuDB.list().map(d => `dish/${d.id}`)];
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
  orderDB.setReason(order.id, status === 'cancelled' && typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 120) : '');
  if (status === 'paid') orderDB.invoice(order.id, todayIST());
  if (status === 'served') settle({ ...order, status });
  req.auditNote = `order ${order.id}: ${order.status} to ${status}`;
  res.json(orderDB.byId(order.id));
});

app.get('/api/admin/order-summary', requirePermission('finance'), (req, res) => {
  const { from, to } = rangeOf(req.query);
  res.json(orderDB.summary(from || '0000-01-01', to || '9999-12-31'));
});

// Opening a bill gives it its number (once) and returns the tax split and, while unpaid, a UPI QR code
app.post('/api/admin/orders/:id/invoice', requirePermission('orders'), async (req, res) => {
  const id = ID_INT_OK(req.params.id) ? Number(req.params.id) : 0;
  const found = orderDB.byId(id);
  if (!found || found.status === 'cancelled') return res.status(404).json({ error: 'No bill for this order.' });
  orderDB.invoice(id, todayIST());
  const order = orderDB.byId(id);
  const s = menuDB.settings();
  const upi = s.upi_id && order.status !== 'paid' && !order.source && !order.paid_ref
    ? await QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(s.upi_id)}&pn=${encodeURIComponent(s.name)}&am=${order.total}&cu=INR&tn=${encodeURIComponent(`Bill ${order.invoice_no}`)}`, { margin: 1, width: 240 })
    : '';
  res.json({ ...order, ...orderDB.amounts(order), upi });
});

// A discount needs the finance permission and is only possible before the bill is numbered
app.patch('/api/admin/orders/:id/discount', requirePermission('finance'), (req, res) => {
  const order = ID_INT_OK(req.params.id) && orderDB.byId(Number(req.params.id));
  const discount = Number(req.body?.discount);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.invoice_no || order.rzp_order || ['paid', 'cancelled'].includes(order.status)) return res.status(409).json({ error: 'The bill is already issued.' });
  const { subtotal } = orderDB.amounts(order);
  if (!Number.isInteger(discount) || discount < 0 || discount > subtotal) return res.status(400).json({ error: `Discount must be a whole number from 0 to ${subtotal}.` });
  orderDB.setDiscount(order.id, discount);
  req.auditNote = `order ${order.id}: discount ${discount}`;
  res.json(orderDB.byId(order.id));
});

app.get('/api/admin/gst', requirePermission('finance'), (req, res) => {
  const { from, to } = rangeOf(req.query);
  res.json(orderDB.invoices(from || '0000-01-01', to || '9999-12-31'));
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
  const limits = { name: 40, hours: 100, address: 150, tagline: 120, open_time: 5, close_time: 5, special: 80, whatsapp: 15, review_url: 300, gstin: 15, fssai: 14, gst_rate: 2, gst_inclusive: 1, upi_id: 60, zomato_url: 300, swiggy_url: 300, ordering: 1, hours_lock: 1, weekly_off: 1, closed_dates: 400 };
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

  if (clean.gstin) clean.gstin = clean.gstin.toUpperCase();
  if (clean.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]{3}$/.test(clean.gstin)) return res.status(400).json({ error: 'GSTIN must be the 15-character number on your GST certificate.' });
  if (clean.fssai && !/^\d{14}$/.test(clean.fssai)) return res.status(400).json({ error: 'FSSAI licence number is 14 digits.' });
  if (clean.gst_rate !== undefined && !['0', '5', '18'].includes(clean.gst_rate)) return res.status(400).json({ error: 'GST rate must be 0, 5 or 18.' });
  if (clean.gst_inclusive !== undefined && !['0', '1'].includes(clean.gst_inclusive)) return res.status(400).json({ error: 'Choose whether prices include GST.' });
  if (clean.upi_id && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(clean.upi_id)) return res.status(400).json({ error: 'UPI ID looks like name@bank.' });
  for (const key of ['zomato_url', 'swiggy_url']) if (clean[key] && !isHttps(clean[key])) return res.status(400).json({ error: 'Delivery app links must start with https://.' });

  for (const key of ['ordering', 'hours_lock']) if (clean[key] !== undefined && !['0', '1'].includes(clean[key])) return res.status(400).json({ error: `${key} must be on or off.` });
  if (clean.weekly_off && !/^[0-6]$/.test(clean.weekly_off)) return res.status(400).json({ error: 'Choose a weekly day off.' });
  if (clean.closed_dates && !clean.closed_dates.split(',').every(d => isRealDate(d.trim()))) return res.status(400).json({ error: 'Holidays must be dates like 2026-12-31, separated by commas.' });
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

// Purchases from suppliers
app.get('/api/admin/purchases', requirePermission('finance'), (req, res) => res.json(erpDB.purchasesList(rangeOf(req.query))));

app.post('/api/admin/purchases', requirePermission('finance'), (req, res) => {
  const b = req.body || {};
  if (!DAY_OK(b.day)) return res.status(400).json({ error: 'Choose the purchase date.' });
  if (!str(b.supplier, 60)) return res.status(400).json({ error: 'Supplier name is required (max 60 characters).' });
  if (!(typeof b.quantity === 'number' && b.quantity > 0 && b.quantity <= 1_000_000)) return res.status(400).json({ error: 'Quantity must be more than zero.' });
  if (!MONEY_OK(b.amount) || b.amount === 0) return res.status(400).json({ error: 'Amount paid must be whole rupees.' });
  const id = Number.isInteger(b.itemId) ? erpDB.purchaseAdd({ day: b.day, supplier: b.supplier.trim(), itemId: b.itemId, quantity: b.quantity, amount: b.amount }) : null;
  if (!id) return res.status(404).json({ error: 'Choose a stock item.' });
  res.status(201).json({ id });
});

app.delete('/api/admin/purchases/:id', requirePermission('finance'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !erpDB.purchaseRemove(Number(req.params.id))) return res.status(404).json({ error: 'Purchase not found.' });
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

// ── Customers, system health and moving data ───────────
app.get('/api/admin/events', requirePermission('orders'), (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  res.write('retry: 5000\n\n');
  res.flush?.();
  listeners.add(res);
  req.on('close', () => listeners.delete(res));
});

app.get('/api/admin/insights', requirePermission('finance'), (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const to = todayIST();
  res.json(orderDB.insights(new Date(Date.parse(to) - (days - 1) * 86400_000).toISOString().slice(0, 10), to));
});
app.get('/api/admin/reviews', requirePermission('settings'), (req, res) => res.json(orderDB.ratings()));

// Staff pay: a list of who earns what; paying a month records a salary expense
app.get('/api/admin/employees', requirePermission('finance'), (req, res) => {
  const paid = erpDB.expensesList({}).filter(e => e.category === 'salary');
  res.json(opsDB.employees().map(p => ({ ...p, paidMonths: paid.filter(e => e.note.startsWith(`Salary #${p.id} `)).map(e => e.note.slice(-7)) })));
});
app.post('/api/admin/employees', requirePermission('finance'), (req, res) => {
  const b = req.body || {}, monthly = Number(b.monthly);
  if (!str(b.name, 60)) return res.status(400).json({ error: 'Name is required.' });
  if (!MONEY_OK(monthly) || !monthly) return res.status(400).json({ error: 'Monthly pay must be whole rupees above zero.' });
  res.status(201).json({ id: opsDB.addEmployee({ name: b.name.trim(), job: typeof b.job === 'string' ? b.job.trim().slice(0, 40) : '', monthly }) });
});
app.delete('/api/admin/employees/:id', requirePermission('finance'), (req, res) => {
  if (!ID_INT_OK(req.params.id) || !opsDB.removeEmployee(Number(req.params.id))) return res.status(404).json({ error: 'Person not found.' });
  res.json({ success: true });
});
app.post('/api/admin/employees/:id/pay', requirePermission('finance'), (req, res) => {
  const person = ID_INT_OK(req.params.id) && opsDB.employee(Number(req.params.id));
  const month = String(req.body?.month || ''), amount = Number(req.body?.amount);
  if (!person) return res.status(404).json({ error: 'Person not found.' });
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ error: 'Choose a month.' });
  if (!MONEY_OK(amount) || !amount) return res.status(400).json({ error: 'Amount must be whole rupees above zero.' });
  const note = `Salary #${person.id} ${person.name}, ${month}`;
  if (erpDB.expensesList({}).some(e => e.note.startsWith(`Salary #${person.id} `) && e.note.endsWith(month))) return res.status(409).json({ error: `${person.name} is already paid for ${month}.` });
  erpDB.expenseAdd({ day: todayIST(), category: 'salary', amount, note });
  res.status(201).json({ ok: true });
});

app.get('/api/admin/customers', requirePermission('bookings'), (req, res) => res.json(opsDB.customers()));

app.get('/api/admin/system', requirePermission('backup'), (req, res) => {
  res.json({
    database: opsDB.size(), backups: opsDB.backups(), errors: opsDB.errors(),
    email: Boolean(process.env.SMTP_HOST && OWNER_EMAIL), uptime: Math.round(process.uptime()), node: process.version,
  });
});
app.post('/api/admin/system/backup', requirePermission('backup'), (req, res) => {
  opsDB.backup(todayIST(), true);
  res.json({ ok: true });
});
app.delete('/api/admin/system/errors', requirePermission('backup'), (req, res) => {
  opsDB.clearErrors();
  res.json({ ok: true });
});

app.get('/api/admin/export', requirePermission('backup'), (req, res) => {
  authDB.log(req.user.username, 'exported all data');
  res.attachment(`restaurant-export-${todayIST()}.json`).json(opsDB.exportAll());
});
app.post('/api/admin/import', requirePermission('backup'), express.json({ limit: '25mb' }), (req, res) => {
  const problem = opsDB.importProblem(req.body);
  if (problem) return res.status(400).json({ error: problem });
  // Keep what is there now, under its own name so today's daily copy is not touched
  const safety = path.join(path.dirname(path.resolve(DATABASE_PATH)), `before-import-${Date.now()}.sqlite`);
  menuDB.backupTo(safety);
  try {
    const counts = opsDB.importAll(req.body);
    req.auditNote = Object.entries(counts).map(([t, n]) => `${t} ${n}`).join(', ');
    res.json({ counts, safety: path.basename(safety) });
  } catch (err) {
    console.error('Import failed:', err.message);
    res.status(400).json({ error: `Nothing was changed. The file could not be loaded: ${err.message}` });
  }
});

// Rows from another product's spreadsheet. Each row is checked like a form entry; bad ones are reported, good ones saved.
const num = v => Number(String(v ?? '').replace(/[₹,\s]/g, '') || NaN);
const IMPORTERS = {
  dishes(r) {
    const name = String(r.name || '').trim();
    const same = menuDB.list().find(d => d.name.toLowerCase() === name.toLowerCase());
    const veg = String(r.veg ?? '').trim();
    const result = validateItem({
      ...same, name, category: slugify(r.category || same?.category || ''), price: num(r.price), description: r.description || same?.description || name,
      veg: veg ? !/^(no|n|0|false|non.*)$/i.test(veg) : same?.veg,
    }, same?.id);
    if (result.value) menuDB.save(result.value);
    return result.error;
  },
  stock(r) {
    const quantity = num(r.quantity), reorder_level = num(r.reorder_level || 0);
    if (!str(r.name, 80) || !str(r.unit, 20) || !(quantity >= 0) || !(reorder_level >= 0)) return 'Needs name, unit and quantity.';
    if (erpDB.inventoryList().some(i => i.name.toLowerCase() === r.name.trim().toLowerCase())) return 'Already in the stock list.';
    erpDB.inventoryAdd({ name: r.name.trim(), unit: r.unit.trim(), quantity, reorder_level });
  },
  expenses(r) {
    const given = String(r.category || '').trim().toLowerCase(), amount = num(r.amount), note = String(r.note || '').trim().slice(0, 200);
    if (!DAY_OK(r.date) || !MONEY_OK(amount) || !amount) return 'Needs date (YYYY-MM-DD) and a whole-rupee amount.';
    const category = EXPENSE_CATEGORIES.includes(given) ? given : 'other';
    if (erpDB.expensesList({ from: r.date, to: r.date }).some(e => e.category === category && e.amount === amount && e.note === note)) return 'Already recorded.';
    erpDB.expenseAdd({ day: r.date, category, amount, note });
  },
  sales(r) {
    const cash = num(r.cash || 0), digital = num(r.digital || 0), covers = num(r.covers || 0);
    if (!DAY_OK(r.date) || !MONEY_OK(cash) || !MONEY_OK(digital) || !Number.isInteger(covers) || covers < 0) return 'Needs date (YYYY-MM-DD) and whole-rupee cash and digital.';
    erpDB.salesSave({ day: r.date, cash, digital, covers, note: String(r.note || '').trim().slice(0, 200) });
  },
};
app.post('/api/admin/import-rows', requirePermission('backup'), (req, res) => {
  const { kind, rows } = req.body || {};
  if (!Object.hasOwn(IMPORTERS, kind) || !Array.isArray(rows) || !rows.length || rows.length > 200) return res.status(400).json({ error: 'Send 1 to 200 rows of dishes, stock, expenses or sales.' });
  const skipped = [];
  rows.forEach((row, i) => {
    const error = row && typeof row === 'object' ? IMPORTERS[kind](row) : 'Empty row.';
    if (error) skipped.push({ row: i, error });
  });
  req.auditNote = `${kind}: ${rows.length - skipped.length} of ${rows.length}`;
  res.json({ added: rows.length - skipped.length, skipped });
});

// A crash in a visitor's browser, so the owner hears about it
const errorLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many reports.' } });
app.post('/api/client-errors', errorLimit, (req, res) => {
  const { message, path: where } = req.body || {};
  if (str(message, 2000)) opsDB.logError('browser', message, typeof where === 'string' ? where.split(/[?#]/)[0] : ''); // never the query: it holds table codes
  res.json({ ok: true });
});

// ── Health, errors, start ──────────────────────────────
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Unknown API routes
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// ── Website (production: one server for site and API) ──
if (HAS_SITE) {
  const siteHeaders = res => {
    res.set('Content-Security-Policy', SITE_CSP);
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()' + (RZP ? '' : ', payment=()'));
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
    if (req.path === '/') res.set('Link', '</photos/hero-768.jpg>; rel=preload; as=image; imagesrcset="/photos/hero-768.jpg 768w, /photos/hero.jpg 1344w"; imagesizes="100vw"');
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

// Generic error handler: never leak stack traces
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: 'Invalid JSON.' });
  console.error(err);
  opsDB.logError('server', err.message, `${req.method} ${req.path}`);
  res.status(500).json({ error: 'Something went wrong.' });
});

export default app;

function dailyBackup() {
  try { opsDB.backup(todayIST()); }
  catch (err) { console.error('Backup failed:', err.message); opsDB.logError('backup', err.message); }
}

if (!process.env.NO_LISTEN) app.listen(PORT, () => {
  dailyBackup();
  setInterval(dailyBackup, 60 * 60 * 1000).unref();
  console.log(`\n✅ Backend running → http://localhost:${PORT}/api/menu`);
  if (authDB.userCount() === 0) console.log('⚠️  ADMIN_PASSWORD_HASH is not set. Run: npm run hash-password');
  console.log('');
});
