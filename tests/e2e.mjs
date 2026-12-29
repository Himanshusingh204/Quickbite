/* global window, document */ // used inside page.evaluate, which runs in the browser
// Browser check of every page and the staff dashboard, at phone and desktop widths, with axe accessibility rules.
// Run against a built site served by the API:
//   npm run build && npm run start:backend
//   E2E_PASSWORD="owner password" SITE_URL=http://localhost:3001 npm run test:e2e
import { chromium } from 'playwright-core';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SITE = process.env.SITE_URL || 'http://localhost:3001';
const PASSWORD = process.env.E2E_PASSWORD || '';
const SHOTS = process.env.SHOT_DIR || os.tmpdir();
const executablePath = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!executablePath) throw new Error('No Chrome or Edge found. Set CHROME_PATH.');
const axe = fs.readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const ROUTES = ['/', '/menu', '/dish/paneer-tikka', '/gallery', '/about', '/contact', '/faq', '/privacy', '/terms', '/credits', '/cookies', '/cancellation-policy', '/accessibility', '/allergens', '/group-dining', '/print-menu', '/nope', '/admin', ...(process.env.ORDER_PATH ? [process.env.ORDER_PATH] : [])];
const browser = await chromium.launch({ executablePath, headless: true });
let failed = 0;
const report = (ok, name, extra = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };

async function audit(page, name) {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => {});
  await page.evaluate(axe);
  const bad = await page.evaluate(async () => (await window.axe.run()).violations
    .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id}: ${v.nodes[0].target}`));
  report(bad.length === 0, `${name} accessibility`, bad.join(' | '));
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  report(wide <= 1, `${name} no sideways scroll`, wide > 1 ? `${wide}px` : '');
}

async function shot(page, name) {
  // Scroll through once so lazy images load before the picture is taken
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

for (const [label, width, height] of [['phone', 390, 844], ['desktop', 1366, 800]]) {
  // Reduced motion keeps screenshots stable
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', bypassCSP: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/401|403|404|google/i.test(m.text())) errors.push(m.text()); });
  for (const route of ROUTES) {
    await page.goto(SITE + route, { waitUntil: 'load' });
    await page.locator('h1').first().waitFor({ timeout: 10000 });
    const name = `${label}${route.split('?')[0].replace(/\//g, '-').replace(/-$/, '-home')}`;
    await shot(page, name);
    const broken = await page.evaluate(() => [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src));
    report(broken.length === 0, `${name} images load`, broken.join(' '));
    await audit(page, name);
  }

  if (PASSWORD) {
    await page.goto(`${SITE}/admin`);
    await page.locator('input[autocomplete="current-password"]').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('heading', { name: 'Overview' }).waitFor({ timeout: 10000 });
    for (const tab of ['Overview', 'Orders', 'Tables and QR', 'Table requests', 'Messages', 'Dishes', 'Back office', 'Site settings', 'Team', 'Activity', 'My account']) {
      const burger = page.locator('.admin-burger');
      if (await burger.isVisible()) await burger.click();
      await page.getByRole('navigation', { name: 'Dashboard sections' }).getByRole('button', { name: tab }).click();
      await page.waitForTimeout(500);
      const name = `${label}-admin-${tab.replace(/ /g, '-')}`;
      await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
      await audit(page, name);
    }
  }
  report(errors.length === 0, `${label} no console errors`, errors.slice(0, 5).join(' | '));
  await context.close();
}
await browser.close();
console.log(failed ? `${failed} check(s) failed` : 'All checks passed');
process.exit(failed ? 1 : 0);
