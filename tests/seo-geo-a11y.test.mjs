import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { t, setLang } from '../src/lib/i18n.js';

const read = p => fs.readFileSync(path.resolve(p), 'utf8');

test('SEO: index.html has valid meta tags, OpenGraph, Twitter Card, and geo tags', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>.*Jhatpat Bites.*<\/title>/);
  assert.match(html, /<meta name="description" content=".+"/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1\.0"/);
  assert.match(html, /<meta property="og:title"/);
  assert.match(html, /<meta property="og:description"/);
  assert.match(html, /<meta property="og:image"/);
  assert.match(html, /<meta property="og:image:alt"/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image"/);
  assert.match(html, /<meta name="geo\.region" content="IN-RJ"/);
  assert.match(html, /<meta name="geo\.position" content="26\.2797;73\.0051"/);
  assert.match(html, /<link rel="alternate" type="text\/plain" href="\/llms\.txt"/);
  assert.match(html, /<noscript>/);
});

test('SEO/GEO: JSON-LD Restaurant schema is valid and complete', () => {
  const html = read('index.html');
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'JSON-LD script missing');
  const data = JSON.parse(match[1]);
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'Restaurant');
  assert.equal(data.name, 'Jhatpat Bites');
  assert.equal(data.address.addressLocality, 'Jodhpur');
  assert.equal(data.address.addressCountry, 'IN');
  assert.equal(typeof data.geo.latitude, 'number');
  assert.equal(typeof data.geo.longitude, 'number');
  assert.ok(Array.isArray(data.servesCuisine) && data.servesCuisine.length >= 3);
  assert.ok(Array.isArray(data.openingHoursSpecification) && data.openingHoursSpecification.length >= 1);
  assert.equal(data.hasMenu, '/menu');
  assert.equal(data.potentialAction['@type'], 'ReserveAction');
});

test('GEO: public/llms.txt exists with key business facts for AI answer engines', () => {
  const llms = read('public/llms.txt');
  assert.match(llms, /Jhatpat Bites/);
  assert.match(llms, /Jodhpur/);
  assert.match(llms, /\/menu/);
  assert.match(llms, /\/contact/);
  assert.match(llms, /₹/);
});

test('PWA: manifest.webmanifest is valid and every referenced icon exists', () => {
  const m = JSON.parse(read('public/manifest.webmanifest'));
  assert.ok(m.name && m.short_name && m.start_url === '/' && m.display === 'standalone');
  assert.ok(Array.isArray(m.icons) && m.icons.length >= 2);
  for (const icon of m.icons) {
    const filePath = path.join('public', icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing manifest icon: ${filePath}`);
    assert.ok(fs.statSync(filePath).size > 0, `Empty manifest icon: ${filePath}`);
  }
});

test('Crawl & Security: robots.txt, security.txt, and _headers are properly configured', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /llms\.txt/);

  const sec = read('public/.well-known/security.txt');
  assert.match(sec, /^Contact:/m);
  const expMatch = sec.match(/^Expires:\s*(.+)$/m);
  assert.ok(expMatch, 'security.txt missing Expires');
  assert.ok(Date.parse(expMatch[1]) > Date.now(), 'security.txt Expires must be in the future');

  const headers = read('public/_headers');
  for (const required of ['X-Frame-Options: DENY', 'X-Content-Type-Options: nosniff', 'Strict-Transport-Security:', 'Content-Security-Policy:', 'Referrer-Policy:']) {
    assert.ok(headers.includes(required), `Missing security header: ${required}`);
  }
});

test('Privacy-first: public pages use click-to-load MapEmbed instead of eager Google Maps iframe', () => {
  assert.doesNotMatch(read('src/components/FindUs.jsx'), /<iframe/);
  assert.doesNotMatch(read('src/pages/Contact.jsx'), /<iframe/);
  assert.match(read('src/components/FindUs.jsx'), /MapEmbed/);
  assert.match(read('src/pages/Contact.jsx'), /MapEmbed/);
});

test('Accessibility: App shell has skip link and main landmark; brand PNGs exist', () => {
  const app = read('src/App.jsx');
  assert.match(app, /className="skip-link"/);
  assert.match(app, /<main id="main"/);
  for (const f of ['public/brand/mark.png', 'public/brand/logo.png', 'public/brand/logo-on-dark.png', 'public/brand/app-icon-1024.png']) {
    assert.ok(fs.existsSync(f) && fs.statSync(f).size > 500, `Brand asset missing or too small: ${f}`);
  }
});

test('i18n: English/Hindi translation helper interpolates placeholders cleanly', () => {
  // In Node without document, test key interpolation contract safely
  assert.equal(typeof t, 'function');
  assert.equal(typeof setLang, 'function');
  assert.equal(t('Table {name}', { name: 4 }), 'Table 4');
  assert.equal(t('Show map'), 'Show map');
});
