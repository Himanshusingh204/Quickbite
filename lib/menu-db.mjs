/**
 * menu-db.mjs — menu storage in SQLite (built into Node 22.13+ as node:sqlite).
 *
 * On first start, if the table is empty and SEED_JSON (db.json) exists,
 * the seed dishes are imported once. After that, SQLite is the source of truth.
 * Columns added later (veg, spice) are added with ALTER TABLE when missing, so old databases upgrade in place.
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

export const CATEGORIES = [
  'fast-food', 'snacks', 'main-course', 'chinese',
  'south-indian', 'desserts', 'drinks',
];

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS menu_items (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    price       INTEGER NOT NULL,
    description TEXT NOT NULL,
    image       TEXT NOT NULL,
    popular     INTEGER NOT NULL DEFAULT 0,
    available   INTEGER NOT NULL DEFAULT 1,
    updated_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_menu_category ON menu_items(category);
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

/** Site settings the owner can edit from the dashboard. Keys and defaults. */
export const SETTINGS_DEFAULTS = {
  name: 'Jhatpat Bites',
  hours: 'Daily · 10:00 AM – 11:00 PM',
  address: 'Sardarpura, Jodhpur, Rajasthan',
  tagline: 'Good food, served hot.',
  shop_line: 'Jodhpur fast food', // short line under the logo ('' = hidden)
  open_time: '10:00',        // 24-hour HH:MM, used for the "Open now" badge
  close_time: '23:00',
  special: '',               // id of the dish shown as today's special ('' = none)
  whatsapp: '',              // country code and number, digits only, e.g. 919876543210 ('' = hidden)
  email: '',                 // public restaurant email ('' = hidden)
  instagram_url: '',         // https link ('' = hidden)
  facebook_url: '',          // https link ('' = hidden)
  review_url: '',            // https link to the restaurant's review page ('' = hidden)
  gstin: '',                 // GST number; no GST is charged while this is empty
  fssai: '',                 // food licence number, printed on bills
  gst_rate: '5',             // percent: 0, 5 or 18
  gst_inclusive: '1',        // '1' = menu prices already include GST
  currency: 'INR',           // ISO 4217 currency code (INR, USD, GBP, EUR, AED...)
  place_of_supply: 'Rajasthan (08)', // printed on GST tax invoices
  upi_id: '',                // printed on unpaid bills as a UPI QR code
  zomato_url: '',            // ordering pages on delivery apps ('' = hidden)
  swiggy_url: '',
  ordering: '1',             // '0' pauses QR table orders
  hours_lock: '0',           // '1' refuses QR orders outside opening hours
  weekly_off: '',            // '' or 0 (Sunday) to 6 (Saturday)
  closed_dates: '',          // holidays as YYYY-MM-DD, separated by commas
  logo_url: '',              // custom uploaded logo (/uploads/... or https://)
  hero_url: '',              // custom uploaded hero banner
  invoice_prefix: '',        // optional prefix printed on bills (e.g. JB)
  receipt_footer: '',        // custom receipt footer line
  service_charge_pct: '0',   // 0..15 optional service charge %
  packaging_fee: '0',        // whole-currency takeaway packaging fee
  default_prep_mins: '15',   // default kitchen prep time in minutes
  table_count: '12',         // seating capacity table count
  printer_host: '',          // optional LAN-only thermal printer IPv4 (RFC-1918)
  printer_port: '9100',      // thermal printer TCP port (usually 9100)
  auto_sync_sales: '1',      // '1' auto-sync paid orders into Daily Sales
  auto_soldout_zero_stock: '0', // '1' auto-mark dish sold out when recipe stock hits 0
  auto_expire_coupons: '1',  // '1' auto-pause expired coupons daily
  auto_reset_soldout: '1',   // '1' auto-restore sold-out dishes at opening time
};

export const DISH_TAGS = ['Bestseller', 'Chef Special', 'Jain', 'Vegan', 'Gluten-Free', 'New'];

// Turn a DB row into the JSON shape the frontend uses
function toItem(row) {
  let extra = [];
  try { extra = JSON.parse(row.images || '[]'); } catch { extra = []; }
  const images = [...new Set([row.image, ...(Array.isArray(extra) ? extra : [])].filter(Boolean))];
  let tags = [];
  try { tags = JSON.parse(row.tags || '[]'); } catch { tags = []; }
  if (!Array.isArray(tags)) tags = [];
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    description: row.description,
    image: row.image,
    images,
    popular: row.popular === 1,
    available: row.available === 1,
    veg: row.veg === 1,
    spice: row.spice,
    sku: row.sku || '',
    prep_mins: Number(row.prep_mins) || 0,
    calories: Number(row.calories) || 0,
    tags: tags.filter(t => typeof t === 'string'),
    tax_rate: Number.isInteger(row.tax_rate) ? row.tax_rate : -1,
    ...Object.fromEntries(DETAIL_FIELDS.map(f => [f, row[f] || ''])),
  };
}

// Escape LIKE wildcards so user search text is matched literally
const likeEscape = s => s.replace(/[\\%_]/g, c => `\\${c}`);

/** Long text shown on each dish page. */
export const DETAIL_FIELDS = ['story', 'ingredients', 'allergens', 'serving'];

export function openMenuDB(dbPath, { seedJsonPath } = {}) {
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);

  // Upgrade older databases in place
  const cols = db.prepare('PRAGMA table_info(menu_items)').all().map(c => c.name);
  if (!cols.includes('veg')) db.exec('ALTER TABLE menu_items ADD COLUMN veg INTEGER NOT NULL DEFAULT 1');
  if (!cols.includes('spice')) db.exec('ALTER TABLE menu_items ADD COLUMN spice INTEGER NOT NULL DEFAULT 1');

  for (const f of DETAIL_FIELDS) if (!cols.includes(f)) db.exec(`ALTER TABLE menu_items ADD COLUMN ${f} TEXT NOT NULL DEFAULT ''`);
  if (!cols.includes('images')) db.exec("ALTER TABLE menu_items ADD COLUMN images TEXT NOT NULL DEFAULT '[]'");
  if (!cols.includes('sku')) db.exec("ALTER TABLE menu_items ADD COLUMN sku TEXT NOT NULL DEFAULT ''");
  if (!cols.includes('prep_mins')) db.exec('ALTER TABLE menu_items ADD COLUMN prep_mins INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('calories')) db.exec('ALTER TABLE menu_items ADD COLUMN calories INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('tags')) db.exec("ALTER TABLE menu_items ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'");
  if (!cols.includes('tax_rate')) db.exec('ALTER TABLE menu_items ADD COLUMN tax_rate INTEGER NOT NULL DEFAULT -1');

  const stmt = {
    count: db.prepare('SELECT COUNT(*) AS n FROM menu_items'),
    getById: db.prepare('SELECT * FROM menu_items WHERE id = ?'),
    upsert: db.prepare(`
      INSERT INTO menu_items (id, name, category, price, description, image, images, popular, available, veg, spice, sku, prep_mins, calories, tags, tax_rate, story, ingredients, allergens, serving, updated_at)
      VALUES (@id, @name, @category, @price, @description, @image, @images, @popular, @available, @veg, @spice, @sku, @prep_mins, @calories, @tags, @tax_rate, @story, @ingredients, @allergens, @serving, @updated_at)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, category = excluded.category, price = excluded.price,
        description = excluded.description, image = excluded.image, images = excluded.images,
        popular = excluded.popular, available = excluded.available,
        veg = excluded.veg, spice = excluded.spice,
        sku = excluded.sku, prep_mins = excluded.prep_mins, calories = excluded.calories,
        tags = excluded.tags, tax_rate = excluded.tax_rate,
        story = excluded.story, ingredients = excluded.ingredients, allergens = excluded.allergens,
        serving = excluded.serving, updated_at = excluded.updated_at
    `),
    setAvailable: db.prepare('UPDATE menu_items SET available = ?, updated_at = ? WHERE id = ?'),
    remove: db.prepare('DELETE FROM menu_items WHERE id = ?'),
    settingsAll: db.prepare('SELECT key, value FROM settings'),
    settingGet: db.prepare('SELECT value FROM settings WHERE key = ?'),
    settingUpsert: db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `),
  };

  // One-time import from the seed JSON file
  if (seedJsonPath && stmt.count.get().n === 0 && fs.existsSync(seedJsonPath)) {
    try {
      const seed = JSON.parse(fs.readFileSync(seedJsonPath, 'utf8'));
      const now = new Date().toISOString();
      db.exec('BEGIN');
      for (const item of seed.menu || []) {
        stmt.upsert.run(toRow(item, now));
      }
      db.exec('COMMIT');
      console.log(`Imported ${(seed.menu || []).length} dishes from ${seedJsonPath}`);
    } catch (err) {
      db.exec('ROLLBACK');
      console.error('Seed import failed:', err.message);
    }
  }

  // One-time upgrade: earlier seeds reused one photo for several dishes. Give each seeded dish its own.
  if (seedJsonPath && fs.existsSync(seedJsonPath) && !db.prepare("SELECT 1 FROM settings WHERE key = 'photos_v2'").get()) {
    try {
      const update = db.prepare("UPDATE menu_items SET image = ? WHERE id = ? AND (image LIKE '/photos/%' OR image LIKE '/placeholders/%')");
      for (const item of JSON.parse(fs.readFileSync(seedJsonPath, 'utf8')).menu || []) {
        if (item.image) update.run(item.image, item.id);
      }
      stmt.settingUpsert.run('photos_v2', '1');
    } catch (err) {
      console.error('Photo upgrade failed:', err.message);
    }
  }

  // One-time: fill the dish-page text for seeded dishes, never overwriting what the owner typed
  if (seedJsonPath && fs.existsSync(seedJsonPath) && !db.prepare("SELECT 1 FROM settings WHERE key = 'details_v1'").get()) {
    try {
      for (const item of JSON.parse(fs.readFileSync(seedJsonPath, 'utf8')).menu || []) {
        for (const f of DETAIL_FIELDS) if (item[f]) db.prepare(`UPDATE menu_items SET ${f} = ? WHERE id = ? AND ${f} = ''`).run(item[f], item.id);
      }
      stmt.settingUpsert.run('details_v1', '1');
    } catch (err) {
      console.error('Dish detail upgrade failed:', err.message);
    }
  }

  function toRow(item, now) {
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      price: Number(item.price),
      description: item.description,
      image: item.image,
      images: JSON.stringify(Array.isArray(item.images) ? item.images : []),
      popular: item.popular ? 1 : 0,
      available: item.available === false ? 0 : 1,
      veg: item.veg === false ? 0 : 1,
      spice: Number.isInteger(item.spice) ? item.spice : 1,
      sku: typeof item.sku === 'string' ? item.sku.slice(0, 32) : '',
      prep_mins: Number.isInteger(item.prep_mins) ? Math.max(0, Math.min(240, item.prep_mins)) : 0,
      calories: Number.isInteger(item.calories) ? Math.max(0, Math.min(5000, item.calories)) : 0,
      tags: JSON.stringify(Array.isArray(item.tags) ? item.tags.slice(0, 8) : []),
      tax_rate: Number.isInteger(item.tax_rate) && [-1, 0, 5, 12, 18].includes(item.tax_rate) ? item.tax_rate : -1,
      ...Object.fromEntries(DETAIL_FIELDS.map(f => [f, item[f] || ''])),
      updated_at: now,
    };
  }

  return {
    /** List dishes. Filters are optional. */
    list({ category, q, popular, available, veg } = {}) {
      const where = [];
      const args = [];
      if (category) { where.push('category = ?'); args.push(category); }
      if (q) {
        where.push("(name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')");
        const pattern = `%${likeEscape(q)}%`;
        args.push(pattern, pattern);
      }
      if (popular) where.push('popular = 1');
      if (available) where.push('available = 1');
      if (veg) where.push('veg = 1');
      const sql = `SELECT * FROM menu_items ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
                   ORDER BY popular DESC, name COLLATE NOCASE ASC`;
      return db.prepare(sql).all(...args).map(toItem);
    },

    get(id) {
      const row = stmt.getById.get(id);
      return row ? toItem(row) : null;
    },

    /** Insert or update by id. Returns the saved item. */
    save(item) {
      const now = new Date().toISOString();
      stmt.upsert.run(toRow(item, now));
      return this.get(item.id);
    },

    setAvailable(id, available) {
      const res = stmt.setAvailable.run(available ? 1 : 0, new Date().toISOString(), id);
      return res.changes > 0;
    },

    /** Marks every sold-out dish available again, once per day (called at opening time). Returns how many changed. */
    resetSoldOutForDay(day) {
      if (this.getSetting('availability_day') === day) return 0;
      const res = db.prepare('UPDATE menu_items SET available = 1, updated_at = ? WHERE available = 0')
        .run(new Date().toISOString());
      this.setSetting('availability_day', day);
      return Number(res.changes);
    },

    remove(id) {
      return stmt.remove.run(id).changes > 0;
    },

    count() {
      return stmt.count.get().n;
    },

    /** Settings merged over defaults. Only the public keys in SETTINGS_DEFAULTS are returned. */
    settings() {
      const out = { ...SETTINGS_DEFAULTS };
      for (const row of stmt.settingsAll.all()) {
        if (row.key in SETTINGS_DEFAULTS) out[row.key] = row.value;
      }
      return out;
    },

    saveSettings(values) {
      db.exec('BEGIN');
      try {
        for (const key of Object.keys(SETTINGS_DEFAULTS)) {
          if (typeof values[key] === 'string') stmt.settingUpsert.run(key, values[key]);
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      return this.settings();
    },

    /** Private key/value storage (never returned by settings()). Used for the password hash and internal state. */
    getSetting(key) {
      const row = stmt.settingGet.get(key);
      return row?.value || '';
    },

    setSetting(key, value) {
      stmt.settingUpsert.run(key, value);
    },

    getPasswordHash() {
      return this.getSetting('admin_password_hash');
    },

    setPasswordHash(hash) {
      this.setSetting('admin_password_hash', hash);
    },

    /** Writes a consistent copy of the whole database to a new file (VACUUM INTO). */
    backupTo(file) {
      db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
    },

    close() {
      db.close();
    },
  };
}
