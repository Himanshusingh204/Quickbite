import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openMenuDB } from '../lib/menu-db.mjs';
import { openErpDB } from '../lib/erp-db.mjs';
import { openAuthDB } from '../lib/auth-db.mjs';
import { openOpsDB } from '../lib/ops.mjs';

function makeTmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-owner-pro-'));
  return path.join(dir, 'test.sqlite');
}

test('menu_items stores pro metadata (sku, prep_mins, calories, tags, tax_rate)', () => {
  const db = openMenuDB(makeTmp());
  const saved = db.save({
    id: 'paneer-pro',
    name: 'Paneer Tikka Pro',
    category: 'main-course',
    price: 299,
    description: 'Smoky tandoori paneer.',
    image: '/photos/hero.jpg',
    popular: true,
    available: true,
    veg: true,
    spice: 2,
    sku: 'PNR-007',
    prep_mins: 18,
    calories: 460,
    tags: ['Chef Special', 'Jain'],
    tax_rate: 5,
  });
  assert.equal(saved.sku, 'PNR-007');
  assert.equal(saved.prep_mins, 18);
  assert.equal(saved.calories, 460);
  assert.deepEqual(saved.tags, ['Chef Special', 'Jain']);
  assert.equal(saved.tax_rate, 5);
  db.close();
});

test('coupons support flat, percent with cap, min order, expiry, and pause', () => {
  const erp = openErpDB(makeTmp());
  const id1 = erp.couponAdd({ code: 'save10', kind: 'percent', value: 10, min_order: 200, max_discount: 50, expires_at: '2030-01-01' });
  erp.couponAdd({ code: 'FLAT75', kind: 'flat', value: 75, min_order: 300 });
  erp.couponAdd({ code: 'OLD50', kind: 'flat', value: 50, expires_at: '2020-01-01' });

  // Under minimum order
  assert.equal(erp.couponValidate('SAVE10', 100, '2026-12-29').valid, false);
  // Percent capped at 50
  const r1 = erp.couponValidate('SAVE10', 1000, '2026-12-29');
  assert.equal(r1.valid, true);
  assert.equal(r1.discount, 50);
  // Flat discount
  const r2 = erp.couponValidate('flat75', 400, '2026-12-29');
  assert.equal(r2.valid, true);
  assert.equal(r2.discount, 75);
  // Expired
  assert.equal(erp.couponValidate('OLD50', 500, '2026-12-29').valid, false);
  // Pause & bump uses
  erp.couponBumpUse('SAVE10');
  assert.equal(erp.couponByCode('SAVE10').uses, 1);
  erp.couponToggle(id1, false);
  assert.equal(erp.couponValidate('SAVE10', 500, '2026-12-29').valid, false);
  erp.close();
});

test('wastage atomically deducts stock, records movement, and reverses on undo', () => {
  const erp = openErpDB(makeTmp());
  const itemId = erp.inventoryAdd({ name: 'Paneer', unit: 'kg', quantity: 10, reorder_level: 2 });
  const wid = erp.wastageAdd({ day: '2026-12-29', itemId, quantity: 2.5, cost: 850, reason: 'Spoiled', recorded_by: 'owner' });
  assert.ok(wid > 0);
  assert.equal(erp.inventoryList()[0].quantity, 7.5);
  assert.equal(erp.movementsList(10).length, 1);
  assert.equal(erp.movementsList(10)[0].delta, -2.5);

  // Undo restores stock & removes movement
  assert.equal(erp.wastageRemove(wid), true);
  assert.equal(erp.inventoryList()[0].quantity, 10);
  assert.equal(erp.movementsList(10).length, 0);
  erp.close();
});

test('customer notes & VIP flags persist per phone number', () => {
  const dbPath = makeTmp();
  const auth = openAuthDB(dbPath);
  const ops = openOpsDB(dbPath, []);
  auth.addBooking({ name: 'Asha', phone: '+91 98765 43210', date: '2026-12-30', time: '20:00', guests: 4, note: '', email: '' });
  ops.saveCustomerNote('9876543210', 'Window seat, Jain food', true);
  const list = ops.customers();
  assert.equal(list.length, 1);
  assert.equal(list[0].note, 'Window seat, Jain food');
  assert.equal(list[0].vip, true);
  ops.close();
  auth.close();
});

test('settings accept new branding, receipt & LAN printer keys', () => {
  const db = openMenuDB(makeTmp());
  const out = db.saveSettings({
    logo_url: '/uploads/test.png',
    invoice_prefix: 'JB',
    receipt_footer: 'Thanks!',
    service_charge_pct: '5',
    packaging_fee: '20',
    default_prep_mins: '20',
    table_count: '18',
    printer_host: '192.168.1.50',
    printer_port: '9100',
  });
  assert.equal(out.logo_url, '/uploads/test.png');
  assert.equal(out.invoice_prefix, 'JB');
  assert.equal(out.printer_host, '192.168.1.50');
  assert.equal(out.service_charge_pct, '5');
  db.close();
});

test('automation helpers expire old coupons, detect zero-stock recipe dishes, and prune sessions', () => {
  const dbPath = makeTmp();
  const erp = openErpDB(dbPath);
  const auth = openAuthDB(dbPath);

  // Expired coupon auto-paused; future coupon stays active
  erp.couponAdd({ code: 'EXPIRED1', kind: 'flat', value: 50, expires_at: '2020-01-01' });
  erp.couponAdd({ code: 'FUTURE1', kind: 'flat', value: 50, expires_at: '2035-01-01' });
  assert.equal(erp.expireCoupons('2026-12-29'), 1);
  assert.equal(erp.couponByCode('EXPIRED1').active, false);
  assert.equal(erp.couponByCode('FUTURE1').active, true);

  // Zero-stock recipe detection
  const itemId = erp.inventoryAdd({ name: 'Cheese', unit: 'kg', quantity: 0, reorder_level: 1 });
  erp.recipeSet('pizza-1', [{ item_id: itemId, qty_per_serving: 0.2 }]);
  assert.deepEqual(erp.dishesUsingZeroStock(), ['pizza-1']);

  // Session pruning returns a valid count
  assert.equal(auth.pruneSessions(), 0);

  erp.close();
  auth.close();
});
