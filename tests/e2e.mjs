// Browser smoke test. Needs the site (npm run dev) and API (npm run start:backend) running,
// and ADMIN_PASSWORD_HASH set on the API for the login steps.
// Run: E2E_PASSWORD="your-password" node tests/e2e.mjs
// Uses an installed Chrome/Edge via CHROME_PATH (or the default install locations).
/* global document, getComputedStyle */ // used inside page.evaluate, which runs in the browser
import { chromium } from 'playwright-core';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SITE = process.env.SITE_URL || 'http://localhost:5173';
const PASSWORD = process.env.E2E_PASSWORD || '';
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);
const executablePath = candidates.find(p => fs.existsSync(p));
if (!executablePath) throw new Error('No Chrome or Edge found. Set CHROME_PATH.');

const shots = path.join(process.env.SHOT_DIR || os.tmpdir());
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); // phone width
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

let failed = 0;
async function check(name, fn) {
  try { await fn(); console.log('ok   ', name); }
  catch (e) { failed++; console.log('FAIL ', name, '-', e.message.split('\n')[0]); }
}

await check('home shows hero and popular dishes', async () => {
  await page.goto(SITE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /Good Food/ }).waitFor({ timeout: 10000 });
  await page.locator('.menu-card').first().waitFor({ timeout: 10000 });
  await page.screenshot({ path: path.join(shots, 'home-mobile.png'), fullPage: false });
});

await check('no horizontal scroll at phone width', async () => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 1) throw new Error(`page is ${overflow}px wider than the screen`);
});

await check('menu search filters cards', async () => {
  await page.goto(`${SITE}/#menu`, { waitUntil: 'domcontentloaded' });
  const before = await page.locator('.menu-card').count();
  await page.getByLabel('Search dishes').fill('paneer');
  await page.waitForTimeout(200);
  const after = await page.locator('.menu-card').count();
  if (!(after > 0 && after < before)) throw new Error(`before ${before}, after ${after}`);
  await page.getByLabel('Search dishes').fill('');
});

await check('contact page shows masked phone and both forms', async () => {
  await page.goto(`${SITE}/#contact`, { waitUntil: 'domcontentloaded' });
  await page.getByText('+91 *** *** 7890').waitFor();
  await page.getByRole('heading', { name: 'Request a table' }).waitFor();
  await page.getByRole('heading', { name: 'Send us a message' }).waitFor();
});

await check('dish page lists related dishes from the same category', async () => {
  await page.goto(`${SITE}/#menu`, { waitUntil: 'domcontentloaded' });
  await page.locator('.menu-card h3 a').first().click();
  await page.getByRole('heading', { name: /More / }).waitFor({ timeout: 5000 });
  if (await page.locator('.dish-page ~ section .menu-card, section[aria-labelledby="related-title"] .menu-card').count() === 0) {
    throw new Error('no related dishes shown');
  }
});

await check('hero shows its background image', async () => {
  await page.goto(SITE, { waitUntil: 'domcontentloaded' });
  await page.locator('.hero-bg-img').waitFor({ state: 'attached' });
  const bg = await page.locator('.hero-bg-img').evaluate(el => getComputedStyle(el).backgroundImage);
  if (!bg.includes('hero.svg')) throw new Error(`hero background is ${bg}`);
});

await check('menu card opens the dish page', async () => {
  await page.goto(`${SITE}/#menu`, { waitUntil: 'domcontentloaded' });
  const link = page.locator('.menu-card h3 a').first();
  const name = await link.innerText();
  await link.click();
  await page.getByRole('heading', { name, level: 1 }).waitFor({ timeout: 5000 });
  await page.getByText('Back to menu').waitFor();
});

await check('about page shows hours and address', async () => {
  await page.goto(`${SITE}/#about`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Hours' }).waitFor();
  await page.getByRole('heading', { name: 'Address' }).waitFor();
});

await check('unknown page shows the 404 view', async () => {
  await page.goto(`${SITE}/#nothing-here`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Page not found' }).waitFor();
});

await check('admin gate refuses a wrong password', async () => {
  await page.goto(`${SITE}/#admin`, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Password').fill('definitely-wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('alert').filter({ hasText: /Wrong password|Admin is not set up/ }).waitFor({ timeout: 5000 });
});

if (PASSWORD) {
  await check('admin logs in and sees the dashboard tabs', async () => {
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('navigation', { name: 'Dashboard sections' }).waitFor({ timeout: 10000 });
    await page.screenshot({ path: path.join(shots, 'admin-overview.png') });
    await page.getByRole('button', { name: 'Dishes' }).click();
    await page.getByRole('table').waitFor();
  });

  await check('back office: reports load, and the stock form is there', async () => {
    await page.getByRole('button', { name: 'Back office' }).click();
    await page.getByRole('region', { name: 'Back office' }).waitFor({ timeout: 5000 });
    await page.getByRole('form', { name: 'Add stock item' }).waitFor();
    await page.getByRole('button', { name: 'Reports' }).click();
    await page.getByText('Profit (sales − expenses)').waitFor({ timeout: 5000 });
  });

  await check('settings: password change and backup are on the page', async () => {
    await page.getByRole('button', { name: 'Site settings' }).click();
    await page.getByRole('heading', { name: 'Change admin password' }).waitFor();
    await page.getByRole('button', { name: 'Download backup' }).waitFor();
  });
}

await check('menu: vegetarian filter narrows the list, and print button is there', async () => {
  await page.goto(`${SITE}/#menu`, { waitUntil: 'domcontentloaded' });
  const all = await page.locator('.menu-card').count();
  const veg = page.getByRole('button', { name: 'Vegetarian only' });
  await veg.click();
  if ((await veg.getAttribute('aria-pressed')) !== 'true') throw new Error('filter did not turn on');
  const vegCount = await page.locator('.menu-card').count();
  if (!(vegCount > 0 && vegCount <= all)) throw new Error(`all ${all}, veg ${vegCount}`);
  await veg.click();
  await page.getByRole('button', { name: 'Print or save as PDF' }).waitFor();
});

await check('home shows the open or closed status', async () => {
  await page.goto(SITE, { waitUntil: 'domcontentloaded' });
  await page.locator('.open-badge').first().waitFor({ timeout: 10000 });
  const text = await page.locator('.open-badge').first().innerText();
  if (!/^(Open now|Closed)/.test(text)) throw new Error(`badge says: ${text}`);
});

await check('dish cards show a veg mark with a text label', async () => {
  await page.goto(`${SITE}/#menu`, { waitUntil: 'domcontentloaded' });
  await page.locator('.menu-card .veg-mark').first().waitFor();
  const label = await page.locator('.menu-card .veg-mark').first().getAttribute('aria-label');
  if (!/^(Vegetarian|Non-vegetarian)$/.test(label || '')) throw new Error(`label is ${label}`);
});

await check('site can be installed: manifest and icon are linked', async () => {
  await page.goto(SITE, { waitUntil: 'domcontentloaded' });
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  if (href !== '/manifest.webmanifest') throw new Error(`manifest link is ${href}`);
  const res = await page.request.get(`${SITE}/manifest.webmanifest`);
  if (!res.ok()) throw new Error(`manifest returned ${res.status()}`);
});

await check('no uncaught JavaScript errors', async () => {
  const real = errors.filter(e => !/Failed to load resource|401|404/.test(e));
  if (real.length) throw new Error(real.slice(0, 3).join(' | '));
});

console.log(failed ? `\n${failed} check(s) failed` : '\nall browser checks passed');
// Closing the browser has hung on Windows before; do not let it block the result.
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
process.exit(failed ? 1 : 0);
