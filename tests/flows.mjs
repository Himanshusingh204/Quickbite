/**
 * Wiring test: every internal link opens a real page, the shop's main jobs work by clicking,
 * and no screen size scrolls sideways. Starts its own server on a temporary database.
 * Run after `npm run build`:  node tests/flows.mjs   (CHROME_PATH and SHOT_DIR are optional)
 */
/* global window, document */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { hashPassword } from '../scripts/password.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flows-'));
const BASE = 'http://localhost:3096';
const PASSWORD = 'flows-password-123';
const server = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: '3096', DATABASE_PATH: `${dir}/m.sqlite`, LOG_PATH: `${dir}/l.log`, ADMIN_PASSWORD_HASH: await hashPassword(PASSWORD), SMTP_HOST: '', NODE_ENV: 'test', HTTPS_PORT: 'off' }, stdio: 'inherit' });
for (let i = 0; i < 80; i++) { try { await fetch(`${BASE}/api/health`); break; } catch { await new Promise(r => setTimeout(r, 150)); } }

let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const errors = [];
const open = async (width = 1366, height = 800) => {
  // Reduced motion keeps the looping animations from slowing a headless test browser
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  // The embedded map can be slow or offline, so do not wait for it
  const goto = page.goto.bind(page);
  page.goto = url => goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
  return page;
};
async function step(name, run) {
  try { await run(); check(name, true); } catch (err) { check(name, false, err.message.split('\n')[0]); }
}

// 1. Follow every internal link
const guest = await open();
const seen = new Set(), queue = ['/'], broken = [];
while (queue.length) {
  const url = queue.shift();
  if (seen.has(url)) continue;
  seen.add(url);
  await guest.goto(BASE + url);
  await guest.waitForSelector('h1', { timeout: 8000 }).catch(() => broken.push(`${url} (no heading)`));
  await guest.waitForTimeout(150);
  const found = await guest.evaluate(() => ({
    title: document.title,
    links: [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href').split('#')[0]),
  }));
  if (found.title.includes('not found')) broken.push(url);
  queue.push(...found.links.filter(l => !l.startsWith('/api')));
}
check(`all ${seen.size} linked pages open`, broken.length === 0, broken.join(', '));

// 2. The owner signs in, adds a table
const owner = await open();
const tab = name => owner.getByRole('navigation', { name: 'Dashboard sections' }).getByRole('button', { name, exact: true }).click();
await step('owner signs in', async () => {
  await owner.goto(`${BASE}/admin`);
  await owner.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await owner.getByRole('button', { name: 'Sign in' }).click();
  await owner.getByRole('navigation', { name: 'Dashboard sections' }).waitFor();
});
let tableUrl;
await step('owner adds a table and gets its QR code', async () => {
  await tab('Tables and QR');
  await owner.getByLabel('Table name or number').fill('5');
  await owner.getByRole('button', { name: 'Add table' }).click();
  tableUrl = await owner.getByRole('link', { name: 'Open', exact: true }).first().getAttribute('href');
});

// 3. Guest order, kitchen, payment, review
await step('guest orders from the table', async () => {
  await guest.goto(tableUrl.replace(/^https?:\/\/[^/]+/, BASE));
  await guest.getByRole('button', { name: /^Add Classic Paneer Tikka/ }).click();
  await guest.getByRole('button', { name: /View cart/ }).click();
  await guest.getByLabel('Your mobile number').fill('9812345678');
  await guest.getByRole('button', { name: 'Send order' }).click();
  await guest.getByText('Sent to the kitchen').first().waitFor();
});
await step('kitchen moves it to paid', async () => {
  await tab('Orders');
  for (const name of ['Start cooking', 'Mark ready', 'Mark served', 'Paid cash']) await owner.getByRole('button', { name }).click();
  await owner.getByText('Paid · cash').first().waitFor();
});
await step('guest reviews and it reaches the home page', async () => {
  await guest.reload();
  await guest.getByRole('button', { name: '5 stars' }).click();
  await guest.getByLabel(/Tell us about it/).fill('Lovely paneer');
  await guest.getByRole('button', { name: 'Send review' }).click();
  await guest.getByText('Thank you for rating').waitFor();
  await guest.goto(BASE);
  await guest.getByText('Lovely paneer').waitFor();
});
await step('staff take a counter order', async () => {
  await owner.getByRole('button', { name: 'New order' }).click();
  await owner.locator('.pick-grid button', { hasText: 'Classic Paneer Tikka' }).click();
  await owner.getByRole('button', { name: 'Send to kitchen' }).click();
  await owner.getByRole('heading', { name: /Table Counter/ }).waitFor();
});

// 4. Forms reach the dashboard
await step('table request reaches the dashboard', async () => {
  await guest.goto(`${BASE}/contact`);
  const form = guest.locator('form').filter({ hasText: 'Request table' });
  await form.getByLabel('Your name').fill('Asha Rathore');
  await form.getByLabel('Phone number').fill('9876543210');
  await form.getByLabel('Date').fill(new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10));
  await form.getByLabel('Time').fill('19:30');
  await form.getByRole('button', { name: 'Request table' }).click();
  await guest.getByRole('button', { name: 'Add to my calendar' }).waitFor();
  await tab('Table requests');
  await owner.getByText('Asha Rathore').first().waitFor();
});
await step('message reaches the dashboard', async () => {
  await guest.goto(`${BASE}/contact`);
  await guest.getByRole('button', { name: 'Send a message' }).click();
  const form = guest.locator('form').filter({ hasText: 'Send message' });
  await form.getByLabel('Your name').fill('Ravi Bhati');
  const phone = form.getByLabel(/Phone|Email/).first();
  await phone.fill((await phone.getAttribute('type')) === 'email' ? 'ravi@example.com' : '9876501234');
  await form.getByLabel('Message').fill('Do you host birthdays?');
  await form.getByRole('button', { name: 'Send message' }).click();
  await guest.getByRole('status').filter({ hasText: /./ }).first().waitFor();
  await tab('Messages');
  await owner.getByText('Do you host birthdays?').waitFor();
});

// 5. Owner changes show on the site
await step('new restaurant name shows on the site', async () => {
  await tab('Site settings');
  await owner.getByLabel(/Restaurant name/).fill('Neel Rasoi');
  await owner.getByRole('button', { name: /Save/ }).click();
  await owner.getByText('Saved.').first().waitFor();
  const fresh = await open();
  await fresh.goto(`${BASE}/about`);
  await fresh.locator('header .logo', { hasText: 'Neel Rasoi' }).waitFor();
  await fresh.close();
});
await step('every dashboard tab opens', async () => {
  for (const name of ['Overview', 'Dishes', 'Back office', 'Team', 'Activity', 'My account', 'How to use']) {
    await tab(name);
    await owner.getByRole('heading', { level: 1, name }).waitFor();
  }
});

await step('back office: purchase, day end, exports', async () => {
  await tab('Back office');
  const section = name => owner.getByRole('navigation', { name: 'Back office sections' }).getByRole('button', { name, exact: true }).click();
  await section('Stock');
  await owner.locator('#inv-name').fill('Test paneer');
  await owner.getByRole('button', { name: 'Add item' }).click();
  await owner.getByRole('cell', { name: 'Test paneer', exact: true }).waitFor();
  await section('Purchases');
  await owner.locator('#pur-sup').fill('Test dairy');
  await owner.locator('#pur-item').selectOption({ label: 'Test paneer (kg)' });
  await owner.locator('#pur-qty').fill('5');
  await owner.locator('#pur-amt').fill('1500');
  await owner.getByRole('button', { name: 'Save purchase' }).click();
  await owner.getByRole('cell', { name: 'Test dairy', exact: true }).waitFor();
  for (const [button, ext] of [['Excel', '.xlsx'], ['CSV', '.csv'], ['JSON', '.json']]) {
    const [file] = await Promise.all([owner.waitForEvent('download'), owner.getByRole('button', { name: button, exact: true }).click()]);
    if (!file.suggestedFilename().endsWith(ext)) throw new Error('wrong file for ' + button);
  }
  for (const name of ['Expenses', 'Daily sales', 'Reports', 'Bills & GST']) await section(name);
  await section('Day end');
  await owner.getByText(/Day report/).first().waitFor();
});

// 6. Screen sizes
const PAGES = ['', 'menu', 'dish/paneer-tikka', 'about', 'gallery', 'contact', 'order', 'allergens', 'print-menu', 'faq'];
for (const [width, height] of [[360, 740], [768, 1024], [1024, 768], [1366, 768], [1920, 1080], [2560, 1440]]) {
  const page = await open(width, height);
  const wide = [];
  for (const name of PAGES) {
    await page.goto(`${BASE}/${name}`);
    await page.waitForTimeout(500);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 0) wide.push(`${name || 'home'} +${over}px`);
    if (process.env.SHOT_DIR && ['', 'menu'].includes(name)) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name || 'home'}-${width}.png` });
  }
  check(`no sideways scroll at ${width}px`, wide.length === 0, wide.join(', '));
  await page.close();
}
for (const width of [390, 1024]) {
  const page = await open(width, 800);
  await step(`menu button works at ${width}px`, async () => {
    await page.goto(BASE);
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
    await page.waitForURL('**/about');
  });
  await page.close();
}

check('no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
server.kill();
console.log(failed ? `${failed} check(s) failed` : 'All flows passed');
process.exit(failed ? 1 : 0);
