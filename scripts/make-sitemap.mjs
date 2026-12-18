// Writes public/sitemap.xml from SITE_URL, e.g. SITE_URL=https://example.com npm run sitemap.
// Pages are hash routes, so search engines see only the home URL. Real per-page URLs need path routing.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = (process.env.SITE_URL || '').replace(/\/$/, '');
if (!base.startsWith('https://')) {
  console.error('Set SITE_URL to your https address, e.g. SITE_URL=https://example.com');
  process.exit(1);
}
const urls = [`${base}/`];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
  .map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
writeFileSync(fileURLToPath(new URL('../public/sitemap.xml', import.meta.url)), xml);
console.log(`Wrote public/sitemap.xml with ${urls.length} URL(s).`);
