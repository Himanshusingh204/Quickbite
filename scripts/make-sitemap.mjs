// Writes public/sitemap.xml from SITE_URL, e.g. SITE_URL=https://example.com npm run sitemap.
// Lists every public page and dish.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = (process.env.SITE_URL || '').replace(/\/$/, '');
if (!base.startsWith('https://')) {
  console.error('Set SITE_URL to your https address, e.g. SITE_URL=https://example.com');
  process.exit(1);
}
const seed = JSON.parse(readFileSync(new URL('../db.json', import.meta.url)));
const staticPages = [
  '', 'menu', 'popular', 'under-200', 'sweets-and-drinks', 'visit',
  'gallery', 'about', 'contact', 'download', 'group-dining', 'how-to-order',
  'allergens', 'faq', 'cookies', 'cancellation-policy', 'accessibility',
  'refunds', 'food-safety', 'disclaimer', 'complaints', 'site-map',
  'privacy', 'terms', 'credits',
];
const cuisines = [...new Set(seed.menu.map(d => d.category).filter(Boolean))].map(c => `cuisine/${c}`);
const urls = [...staticPages, ...cuisines, ...seed.menu.map(d => `dish/${d.id}`)].map(p => `${base}/${p}`);
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
  .map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
writeFileSync(fileURLToPath(new URL('../public/sitemap.xml', import.meta.url)), xml);
console.log(`Wrote public/sitemap.xml with ${urls.length} URL(s).`);
