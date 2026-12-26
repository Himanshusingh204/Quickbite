import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { openMenuDB, SETTINGS_DEFAULTS } from '../lib/menu-db.mjs';
import { openOrderDB } from '../lib/order-db.mjs';
import { openAuthDB } from '../lib/auth-db.mjs';
import { openErpDB } from '../lib/erp-db.mjs';
import { openOpsDB } from '../lib/ops.mjs';
import { parseCSV } from '../src/admin/csv.js';

function open() {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ops-test-')), 'menu.sqlite');
  const menu = openMenuDB(file);
  const orders = openOrderDB(file);
  openAuthDB(file);
  openErpDB(file);
  return { menu, orders, ops: openOpsDB(file, Object.keys(SETTINGS_DEFAULTS)) };
}

test('an export loads into a new install, without passwords', () => {
  const old = open(), fresh = open();
  old.menu.saveSettings({ name: 'Old Place' });
  old.menu.setPasswordHash('secret-hash');
  fresh.menu.setPasswordHash('keep-me');
  old.orders.addOrder({ table: '1', items: [{ id: 'a', name: 'Chai', price: 20, qty: 2 }], note: '', key: 'k'.repeat(20) });
  const file = JSON.parse(JSON.stringify(old.ops.exportAll()));
  assert.ok(!JSON.stringify(file).includes('secret-hash'));
  assert.equal(fresh.ops.importProblem(file), '');
  fresh.ops.importAll(file);
  assert.equal(fresh.menu.settings().name, 'Old Place');
  assert.equal(fresh.menu.getPasswordHash(), 'keep-me');
  assert.equal(fresh.orders.list()[0].total, 40);
});

test('a broken import changes nothing', () => {
  const { orders, ops } = open();
  orders.addTable('1');
  assert.throws(() => ops.importAll({ tables: { dining_tables: [{ id: 2, name: null, token: 'x' }] } }));
  assert.equal(orders.tables().length, 1);
});

test('a repeated order key is found, and only new orders can be guest-cancelled', () => {
  const { orders } = open();
  const first = orders.addOrder({ table: '1', items: [{ id: 'a', name: 'Chai', price: 20, qty: 1 }], note: '', key: 'x'.repeat(20) });
  assert.equal(orders.byKey('x'.repeat(20)).code, first.code);
  orders.setStatus(first.id, 'preparing', '', '');
  assert.equal(orders.guestCancel(first.id), false);
});

test('CSV with quotes and commas', () => {
  assert.deepEqual(parseCSV('Name,Price\r\n"Dal, ""special""",120\r\n'), [{ name: 'Dal, "special"', price: '120' }]);
});
