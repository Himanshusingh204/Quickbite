/* global window, document */ // used inside page.evaluate, which runs in the browser
// Accessibility check with axe-core on the public pages. Needs the site running (npm run dev).
// Run: npm run test:a11y   (set CHROME_PATH if Chrome/Edge is not in the default place)
import { chromium } from 'playwright-core';
import fs from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SITE = process.env.SITE_URL || 'http://localhost:5173';
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);
const executablePath = candidates.find(p => fs.existsSync(p));
if (!executablePath) throw new Error('No Chrome or Edge found. Set CHROME_PATH.');

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
let bad = 0;

for (const route of ['', '#menu', '#about', '#contact', '#privacy', '#nothing-here']) {
  await page.goto(`${SITE}/${route}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading').first().waitFor({ timeout: 10000 });
  await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }));
  const serious = res.violations.filter(v => ['serious', 'critical'].includes(v.impact));
  bad += serious.length;
  console.log(`${(route || '#home').padEnd(14)} violations: ${res.violations.length} (serious/critical: ${serious.length})`);
  for (const v of serious) {
    console.log(`   ${v.impact} ${v.id}: ${v.help} [${v.nodes.length} node(s)]`);
    for (const n of v.nodes) console.log(`      ${n.target.join(' ')} :: ${(n.failureSummary || '').split('\n')[1] || ''}`);
  }
}

await browser.close();
console.log(bad ? `${bad} serious/critical issue(s)` : 'no serious or critical issues');
process.exitCode = bad ? 1 : 0;
