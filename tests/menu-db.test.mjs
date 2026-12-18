import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { openMenuDB, SETTINGS_DEFAULTS } from '../lib/menu-db.mjs';

function tempDB(seed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'menu-test-'));
  const seedPath = path.join(dir, 'seed.json');
  if (seed) fs.writeFileSync(seedPath, JSON.stringify(seed));
  const db = openMenuDB(path.join(dir, 'menu.sqlite'), { seedJsonPath: seedPath });
  return { db, dir };
}

const dish = (over = {}) => ({
  id: 'test-dish', name: 'Test Dish', category: 'snacks', price: 100,
  description: 'Desc', image: '/placeholders/snacks.svg', popular: false, available: true, ...over,
});

test('imports seed once, then does not re-import', () => {
  const { db, dir } = tempDB({ menu: [dish({ id: 'a' }), dish({ id: 'b' })] });
  assert.equal(db.count(), 2);
  db.remove('a');
  db.close();
  const again = openMenuDB(path.join(dir, 'menu.sqlite'), { seedJsonPath: path.join(dir, 'seed.json') });
  assert.equal(again.count(), 1, 'deleted seed dish must not come back');
  again.close();
});

test('search matches literally, including % and _', () => {
  const { db } = tempDB({ menu: [dish({ id: 'a', name: '50% Off Tea' }), dish({ id: 'b', name: 'Plain Tea' })] });
  assert.equal(db.list({ q: '%' }).length, 1);
  assert.equal(db.list({ q: '_' }).length, 0);
  assert.equal(db.list({ q: 'tea' }).length, 2);
  db.close();
});

test('save inserts then updates by id', () => {
  const { db } = tempDB(null);
  db.save(dish());
  db.save(dish({ price: 250 }));
  assert.equal(db.count(), 1);
  assert.equal(db.get('test-dish').price, 250);
  db.close();
});

test('settings return defaults, then saved values', () => {
  const { db } = tempDB(null);
  assert.deepEqual(db.settings(), SETTINGS_DEFAULTS);
  db.saveSettings({ hours: '9 to 5' });
  assert.equal(db.settings().hours, '9 to 5');
  assert.equal(db.settings().address, SETTINGS_DEFAULTS.address);
  db.close();
});
