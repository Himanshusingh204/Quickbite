// Starts the real server in a child process on a temporary database, then calls it over HTTP.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hashPassword } from '../scripts/password.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PASSWORD = 'correct-horse-battery';
const PORT = 4100 + Math.floor(Math.random() * 500);
const BASE = `http://localhost:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-test-'));
let server;
let cookie = '';

before(async () => {
  const hash = await hashPassword(PASSWORD);
  server = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: 'test',
      ADMIN_PASSWORD_HASH: hash,
      DATABASE_PATH: path.join(dir, 'menu.sqlite'),
      SEED_JSON: path.join(ROOT, 'db.json'),
      LOG_PATH: path.join(dir, 'messages.log'),
      FRONTEND_URL: 'http://localhost:5173',
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 80; i++) {
    try { await fetch(`${BASE}/api/health`); return; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  throw new Error('server did not start');
});

after(async () => {
  // Wait for the server to exit so Windows releases the SQLite file before cleanup
  if (server) {
    const exited = new Promise(r => server.once('exit', r));
    server.kill();
    await exited;
  }
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

async function call(method, url, body, headers = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

test('public menu lists dishes from the seed', async () => {
  const r = await call('GET', '/api/menu');
  assert.equal(r.status, 200);
  assert.ok(r.data.length >= 30);
});

test('filters: category, popular, search', async () => {
  assert.ok((await call('GET', '/api/menu?category=drinks')).data.every(d => d.category === 'drinks'));
  assert.ok((await call('GET', '/api/menu?popular=1')).data.every(d => d.popular));
  assert.ok((await call('GET', '/api/menu?q=paneer')).data.length > 0);
  assert.equal((await call('GET', '/api/menu?category=nope')).status, 400);
  assert.equal((await call('GET', '/api/menu?q=' + 'x'.repeat(81))).status, 400);
});

test('single dish, and 404 for unknown id', async () => {
  assert.equal((await call('GET', '/api/menu/paneer-tikka')).status, 200);
  assert.equal((await call('GET', '/api/menu/unknown-dish')).status, 404);
});

test('writes need a login', async () => {
  assert.equal((await call('POST', '/api/menu', { name: 'x' })).status, 401);
  assert.equal((await call('DELETE', '/api/menu/paneer-tikka', {})).status, 401);
  assert.equal((await call('PUT', '/api/settings', { hours: 'x' })).status, 401);
});

test('login: wrong password refused, right password sets cookie', async () => {
  assert.equal((await call('POST', '/api/auth/login', { password: 'wrong-password-x' })).status, 401);
  const r = await call('POST', '/api/auth/login', { password: PASSWORD });
  assert.equal(r.status, 200);
  cookie = r.headers.get('set-cookie').split(';')[0];
  assert.match(cookie, /^fm_session=/);
  assert.equal((await call('GET', '/api/auth/me')).data.admin, true);
});

test('create, validate, update, availability, delete a dish', async () => {
  const created = await call('POST', '/api/menu', { name: 'Test Thali', category: 'main-course', price: 200, description: 'A test' });
  assert.equal(created.status, 200);
  const id = created.data.id;
  assert.equal((await call('POST', '/api/menu', { name: 'Bad', category: 'bogus', price: 1, description: 'x' })).status, 400);
  assert.equal((await call('POST', '/api/menu', { name: 'Bad', category: 'drinks', price: 1, description: 'x', image: 'javascript:alert(1)' })).status, 400);
  assert.equal((await call('POST', '/api/menu', { name: 'Bad', category: 'drinks', price: 1.5, description: 'x' })).status, 400);
  const upd = await call('POST', '/api/menu', { id, name: 'Test Thali', category: 'main-course', price: 260, description: 'A test' });
  assert.equal(upd.data.price, 260);
  assert.equal((await call('PATCH', `/api/menu/${id}/availability`, { available: false })).data.available, false);
  assert.equal((await call('GET', `/api/menu/${id}`)).data.available, false);
  assert.equal((await call('DELETE', `/api/menu/${id}`, {})).status, 200);
  assert.equal((await call('DELETE', `/api/menu/${id}`, {})).status, 404);
});

test('settings: public read, admin write, validation', async () => {
  assert.equal((await call('GET', '/api/settings')).status, 200);
  assert.equal((await call('PUT', '/api/settings', { hours: 'x'.repeat(101) })).status, 400);
  const r = await call('PUT', '/api/settings', { hours: 'Mon-Sun 11 to 10' });
  assert.equal(r.data.hours, 'Mon-Sun 11 to 10');
  assert.equal((await call('GET', '/api/settings')).data.hours, 'Mon-Sun 11 to 10');
});

test('enquiries: validated, honeypot silent, logged', async () => {
  assert.equal((await call('POST', '/api/contact', { name: 'A' })).status, 400);
  assert.equal((await call('POST', '/api/contact', { website: 'spam' })).data.ok, true);
  const bad = await call('POST', '/api/reservations', { name: 'A', phone: '9', date: '2026-12-01', time: '19:00', guests: 999 });
  assert.equal(bad.status, 400);
  const future = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
  const ok = await call('POST', '/api/reservations', { name: 'A', phone: '9999999999', date: future, time: '19:00', guests: 2 });
  assert.equal(ok.status, 200);
  assert.match(fs.readFileSync(path.join(dir, 'messages.log'), 'utf8'), /reservation request/);
  // Fifth form request of this test (the form limit is 5 per hour): a past date is refused
  const past = await call('POST', '/api/reservations', { name: 'A', phone: '9999999999', date: '2020-01-01', time: '19:00', guests: 2 });
  assert.equal(past.status, 400);
  assert.match(past.data.error, /past/);
});

test('admin password: needs the current password, then the new one is stored', async () => {
  // Reuses the session from the login test above, so this adds only two counted requests to the login limit
  assert.equal((await call('PUT', '/api/auth/password', { current: 'not-the-password', next: 'brand-new-password-1' })).status, 401);
  assert.equal((await call('PUT', '/api/auth/password', { current: PASSWORD, next: 'short' })).status, 400);
  const changed = await call('PUT', '/api/auth/password', { current: PASSWORD, next: 'brand-new-password-1' });
  assert.equal(changed.status, 200);
});

test('dish veg and spice fields: validated, saved, and filterable', async () => {
  assert.equal((await call('POST', '/api/menu', { name: 'X', category: 'snacks', price: 10, description: 'd', spice: 9 })).status, 400);
  const made = await call('POST', '/api/menu', { name: 'Veg Test Dish', category: 'snacks', price: 90, description: 'Test dish.', veg: false, spice: 2 });
  assert.equal(made.status, 200);
  assert.equal(made.data.veg, false);
  assert.equal(made.data.spice, 2);
  const vegOnly = await call('GET', '/api/menu?veg=1');
  assert.ok(!vegOnly.data.some(d => d.id === made.data.id), 'non-veg dish must not appear in the veg filter');
  assert.equal((await call('DELETE', `/api/menu/${made.data.id}`, {})).status, 200);
});

test('settings: opening times, WhatsApp, review link, and today\'s special are validated', async () => {
  assert.equal((await call('PUT', '/api/settings', { open_time: '25:00' })).status, 400);
  assert.equal((await call('PUT', '/api/settings', { close_time: 'late' })).status, 400);
  assert.equal((await call('PUT', '/api/settings', { whatsapp: '+91 98765' })).status, 400);
  assert.equal((await call('PUT', '/api/settings', { review_url: 'http://example.com' })).status, 400);
  assert.equal((await call('PUT', '/api/settings', { special: 'no-such-dish' })).status, 400);
  const ok = await call('PUT', '/api/settings', { open_time: '10:00', close_time: '23:00', whatsapp: '919876543210', review_url: 'https://example.com/review', special: '' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.whatsapp, '919876543210');
});

test('back office: stock, expenses, daily sales, report, and backup need a login', async () => {
  const anon = await fetch(`${BASE}/api/admin/inventory`);
  assert.equal(anon.status, 401);

  const item = await call('POST', '/api/admin/inventory', { name: 'Paneer', unit: 'kg', quantity: 5, reorder_level: 2 });
  assert.equal(item.status, 201);
  const used = await call('PATCH', `/api/admin/inventory/${item.data.id}`, { delta: -4 });
  assert.equal(used.data.quantity, 1);
  assert.equal(used.data.low, true);
  assert.equal((await call('PATCH', `/api/admin/inventory/${item.data.id}`, { delta: -50 })).data.quantity, 0, 'stock never goes below zero');

  assert.equal((await call('POST', '/api/admin/expenses', { day: '2026-11-23', category: 'nonsense', amount: 100 })).status, 400);
  assert.equal((await call('POST', '/api/admin/expenses', { day: '2026-02-31', category: 'rent', amount: 100 })).status, 400);
  const exp = await call('POST', '/api/admin/expenses', { day: '2026-11-23', category: 'rent', amount: 15000, note: 'test' });
  assert.equal(exp.status, 201);

  assert.equal((await call('PUT', '/api/admin/sales/2026-11-23', { cash: 4000, digital: 2500, covers: 40 })).status, 200);
  assert.equal((await call('PUT', '/api/admin/sales/2026-11-23', { cash: -1 })).status, 400);

  const report = await call('GET', '/api/admin/report?from=2026-11-01&to=2026-11-30');
  assert.equal(report.data.sales, 6500);
  assert.equal(report.data.expenses, 15000);
  assert.equal(report.data.profit, -8500);

  const backup = await fetch(`${BASE}/api/admin/backup`, { headers: { cookie } });
  assert.equal(backup.status, 200);
  const head = Buffer.from(await backup.arrayBuffer()).subarray(0, 15).toString('utf8');
  assert.equal(head, 'SQLite format 3', 'backup must be a real SQLite file');
  assert.match(backup.headers.get('content-disposition') || '', /food-menu-backup-/);

  assert.equal((await call('DELETE', `/api/admin/inventory/${item.data.id}`, {})).status, 200);
  assert.equal((await call('DELETE', `/api/admin/expenses/${exp.data.id}`, {})).status, 200);
  assert.equal((await call('DELETE', '/api/admin/sales/2026-11-23', {})).status, 200);
});

test('logout ends the session', async () => {
  await call('POST', '/api/auth/logout', {});
  assert.equal((await call('GET', '/api/auth/me')).data.admin, false);
});

test('security: CORS, CSRF guard, headers, 404 JSON', async () => {
  const evil = await call('GET', '/api/menu', undefined, { Origin: 'https://evil.example' });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  const text = await fetch(BASE + '/api/menu', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
  assert.equal(text.status, 415);
  assert.equal(evil.headers.get('x-powered-by'), null);
  assert.equal((await call('GET', '/api/nope')).status, 404);
});

test('roles: each role can do only what it is allowed to', async () => {
  const login = async (username, password) => {
    const res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  cookie = (await login('owner', 'brand-new-password-1')).cookie;
  for (const [username, role] of [['meena', 'manager'], ['ravi', 'staff']]) {
    assert.equal((await call('POST', '/api/admin/users', { username, name: username, role, password: `${username}-password-123` })).status, 201);
  }
  assert.equal((await call('POST', '/api/admin/users', { username: 'x1y', name: 'x', role: 'root', password: 'long-enough-password' })).status, 400);
  const users = (await call('GET', '/api/admin/users')).data;
  assert.ok(users.every(u => !('hash' in u)), 'password hashes never leave the server');
  const ownerId = users.find(u => u.username === 'owner').id;
  assert.equal((await call('PATCH', `/api/admin/users/${ownerId}`, { role: 'staff' })).status, 400, 'last owner is protected');

  cookie = (await login('ravi', 'ravi-password-123')).cookie;
  assert.equal((await call('GET', '/api/admin/bookings')).status, 200);
  assert.equal((await call('PATCH', '/api/menu/paneer-tikka/availability', { available: true })).status, 200);
  for (const [m, url] of [['GET', '/api/admin/users'], ['GET', '/api/admin/report'], ['GET', '/api/admin/audit'], ['GET', '/api/admin/backup']]) {
    assert.equal((await call(m, url)).status, 403, `staff blocked from ${url}`);
  }
  assert.equal((await call('PUT', '/api/settings', { hours: 'x' })).status, 403);
  assert.equal((await call('DELETE', '/api/menu/paneer-tikka', {})).status, 403);
  const staffCookie = cookie;

  cookie = (await login('meena', 'meena-password-123')).cookie;
  assert.equal((await call('GET', '/api/admin/report')).status, 200);
  assert.equal((await call('GET', '/api/admin/users')).status, 403);

  // Disabling an account ends its session at once
  cookie = (await login('owner', 'brand-new-password-1')).cookie;
  const raviId = users.find(u => u.username === 'ravi').id;
  assert.equal((await call('PATCH', `/api/admin/users/${raviId}`, { active: false })).status, 200);
  const ownerCookie = cookie;
  cookie = staffCookie;
  assert.equal((await call('GET', '/api/admin/bookings')).status, 401);
  cookie = ownerCookie;

  const log = (await call('GET', '/api/admin/audit')).data;
  assert.ok(log.some(r => r.actor === 'ravi' && r.action === 'denied'));
  const booking = (await call('GET', '/api/admin/bookings')).data[0];
  assert.equal((await call('PATCH', `/api/admin/bookings/${booking.id}`, { status: 'confirmed' })).status, 200);
});

test('table ordering: needs a table code, prices come from the server, staff move it to paid', async () => {
  assert.equal((await call('POST', '/api/admin/tables', { name: 'T1' })).status, 201);
  const tables = (await call('GET', '/api/admin/tables')).data;
  assert.match(tables[0].qr, /^data:image\/png/);
  const token = new URL(tables[0].url).searchParams.get('t');
  assert.equal((await call('GET', `/api/tables/${token}`)).data.name, 'T1');
  assert.equal((await call('POST', '/api/orders', { table: 'aaaaaaaaaaaaaaaa', phone: '9812345678', items: [{ id: 'paneer-tikka', qty: 1 }] })).status, 404);
  assert.equal((await call('POST', '/api/orders', { table: token, phone: '9812345678', items: [{ id: 'paneer-tikka', qty: 99 }] })).status, 400);
  const made = await call('POST', '/api/orders', { table: token, phone: '9812345678', items: [{ id: 'paneer-tikka', qty: 2, price: 1 }] });
  assert.equal(made.status, 201);
  assert.equal(made.data.total, 640, 'a price sent by the browser is ignored');
  assert.equal((await call('GET', `/api/orders/${made.data.code}`)).data.status, 'new');
  assert.equal((await call('PATCH', `/api/admin/orders/${made.data.id}`, { status: 'paid' })).status, 400);
  assert.equal((await call('PATCH', `/api/admin/orders/${made.data.id}`, { status: 'paid', method: 'cash' })).status, 200);
  assert.equal((await call('GET', '/api/admin/order-summary')).data.cash, 640);
  assert.equal((await call('POST', `/api/orders/${made.data.code}/review`, { rating: 9 })).status, 400);
  assert.equal((await call('POST', `/api/orders/${made.data.code}/review`, { rating: 5, review: 'Good' })).status, 200);
  assert.equal((await call('POST', `/api/orders/${made.data.code}/review`, { rating: 1 })).status, 409, 'one review per paid order');
  assert.equal((await call('GET', '/api/reviews')).data[0].rating, 5);
});
