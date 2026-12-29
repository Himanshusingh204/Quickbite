import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { amountInWords, formatInvoiceNo, isValidGSTIN, DEFAULT_SAC } from '../lib/billing.mjs';
import { openOrderDB } from '../lib/order-db.mjs';
import { openAuthDB } from '../lib/auth-db.mjs';

function tempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jhatpat-p2-'));
  return { dir, file: path.join(dir, 'test.sqlite') };
}

test('amountInWords handles Indian numbering and global currencies', () => {
  assert.equal(DEFAULT_SAC, '996331');
  assert.equal(amountInWords(900, 'INR'), 'Rupees Nine Hundred Only');
  assert.equal(amountInWords(125450, 'INR'), 'Rupees One Lakh Twenty Five Thousand Four Hundred Fifty Only');
  assert.equal(amountInWords(42.5, 'USD'), 'Dollars Forty Two and Fifty Cents Only');
  assert.equal(amountInWords(1500, 'JPY'), 'Yen One Thousand Five Hundred Only');
  assert.equal(amountInWords(0, 'GBP'), 'Pounds Zero Only');
});

test('isValidGSTIN and formatInvoiceNo validate and format correctly', () => {
  assert.equal(isValidGSTIN('08ABCDE1234F1Z5'), true);
  assert.equal(isValidGSTIN('08abcde1234f1z5'), true);
  assert.equal(isValidGSTIN('INVALID'), false);
  assert.equal(formatInvoiceNo('26-27', 7), '26-27/00007');
  assert.equal(formatInvoiceNo('26-27', 12, 'CN'), 'CN/26-27/00012');
});

test('invoice series allocates gapless numbers and credit notes enforce caps', () => {
  const { dir, file } = tempDb();
  const orderDB = openOrderDB(file);
  try {
    const o1 = orderDB.addOrder({ table: 'T1', items: [{ id: 'a', name: 'Tikka', price: 250, qty: 2 }], note: '' });
    const o2 = orderDB.addOrder({ table: 'T2', items: [{ id: 'b', name: 'Dosa', price: 150, qty: 1 }], note: '' });

    // Cannot credit before invoice exists
    assert.ok(orderDB.issueCreditNote(o1.id, { amount: 100, reason: 'early', day: '2026-12-29' }).error);

    orderDB.invoice(o1.id, '2026-12-29');
    orderDB.invoice(o1.id, '2026-12-29'); // idempotent second call
    orderDB.invoice(o2.id, '2026-12-29');

    assert.equal(orderDB.byId(o1.id).invoice_no, '26-27/00001');
    assert.equal(orderDB.byId(o2.id).invoice_no, '26-27/00002');

    orderDB.setCustomer(o1.id, { customer_name: 'Acme Pvt Ltd', customer_gstin: '08abcde1234f1z5', place_of_supply: 'Rajasthan (08)' });
    const updated = orderDB.byId(o1.id);
    assert.equal(updated.customer_gstin, '08ABCDE1234F1Z5');

    const cn1 = orderDB.issueCreditNote(o1.id, { amount: 200, reason: 'damaged item', day: '2026-12-29' });
    assert.equal(cn1.note_no, 'CN/26-27/00001');
    // Cannot exceed remaining ₹300
    assert.ok(orderDB.issueCreditNote(o1.id, { amount: 301, reason: 'too much', day: '2026-12-29' }).error);
    const cn2 = orderDB.issueCreditNote(o1.id, { amount: 300, reason: 'full rest', day: '2026-12-29' });
    assert.equal(cn2.note_no, 'CN/26-27/00002');
    assert.equal(orderDB.creditNotesFor(o1.id).length, 2);
  } finally {
    orderDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('hash-chained audit log passes intact and detects tampering', () => {
  const { dir, file } = tempDb();
  const authDB = openAuthDB(file);
  try {
    authDB.log('owner', 'price_change', 'tikka 250->260');
    authDB.log('owner', 'discount', 'order 1: 50');
    authDB.log('manager', 'void', 'order 2 cancelled');
    assert.deepEqual(authDB.verifyAuditChain(), { ok: true, checked: 3 });

    // Tamper directly in SQLite (simulates rogue DB edit)
    const raw = new DatabaseSync(file);
    raw.prepare("UPDATE audit SET detail = 'order 1: 0' WHERE action = 'discount'").run();
    raw.close();

    const check = authDB.verifyAuditChain();
    assert.equal(check.ok, false);
    assert.equal(check.reason, 'row_hash mismatch');
  } finally {
    authDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('recipes/BOM auto-deduct stock idempotently on paid orders', async () => {
  const { openErpDB } = await import('../lib/erp-db.mjs');
  const { dir, file } = tempDb();
  const erpDB = openErpDB(file);
  try {
    const paneer = erpDB.inventoryAdd({ name: 'Paneer', unit: 'g', quantity: 1000, reorder_level: 200 });
    const butter = erpDB.inventoryAdd({ name: 'Butter', unit: 'g', quantity: 500, reorder_level: 100 });

    const lines = erpDB.recipeSet('paneer-tikka', [
      { item_id: paneer, qty_per_serving: 150 },
      { item_id: butter, qty_per_serving: 20 },
    ]);
    assert.equal(lines.length, 2);

    // Order #42 with 2 Paneer Tikka -> deducts 300g paneer, 40g butter
    assert.equal(erpDB.deductOrder(42, [{ id: 'paneer-tikka', qty: 2 }]), 2);
    // Calling again for same order #42 MUST be idempotent (0 deducted)
    assert.equal(erpDB.deductOrder(42, [{ id: 'paneer-tikka', qty: 2 }]), 0);

    const list = erpDB.inventoryList();
    assert.equal(list.find(i => i.id === paneer).quantity, 700);
    assert.equal(list.find(i => i.id === butter).quantity, 460);
    assert.equal(erpDB.movementsList().length, 2);
  } finally {
    erpDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cash-drawer shifts enforce single open shift and compute variance accurately', async () => {
  const { openErpDB } = await import('../lib/erp-db.mjs');
  const { dir, file } = tempDb();
  const erpDB = openErpDB(file);
  try {
    assert.equal(erpDB.activeShift(), null);
    const s1 = erpDB.openShift({ user: 'owner', opening_cash: 2000, note: 'morning' });
    assert.equal(s1.status, 'open');
    // Cannot open second concurrent shift
    assert.ok(erpDB.openShift({ user: 'staff1', opening_cash: 500 }).error);

    // Expected = 2000 float + 3500 cash sales = 5500. Counted = 5420 -> variance = -80
    const closed = erpDB.closeShift({ user: 'owner', counted_cash: 5420, cash_sales: 3500, note: 'short 80' });
    assert.equal(closed.status, 'closed');
    assert.equal(closed.expected_cash, 5500);
    assert.equal(closed.variance, -80);
    assert.equal(erpDB.activeShift(), null);
    assert.equal(erpDB.shiftsList().length, 1);
  } finally {
    erpDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('split payments settle order automatically once total is covered', () => {
  const { dir, file } = tempDb();
  const orderDB = openOrderDB(file);
  try {
    const o = orderDB.addOrder({ table: 'T5', items: [{ id: 'a', name: 'Thali', price: 500, qty: 1 }], note: '' });
    const p1 = orderDB.addPayment(o.id, { method: 'cash', amount: 200, day: '2026-12-29' });
    assert.equal(p1.settled, false);
    assert.equal(p1.remaining, 300);

    // Overpayment rejected
    assert.ok(orderDB.addPayment(o.id, { method: 'digital', amount: 301, day: '2026-12-29' }).error);

    const p2 = orderDB.addPayment(o.id, { method: 'digital', amount: 300, ref: 'upi_123', day: '2026-12-29' });
    assert.equal(p2.settled, true);
    assert.equal(p2.remaining, 0);
    assert.equal(orderDB.byId(o.id).status, 'paid');
    assert.equal(orderDB.paymentsFor(o.id).length, 2);
  } finally {
    orderDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('suppliers directory tracks cumulative purchases per vendor', async () => {
  const { openErpDB } = await import('../lib/erp-db.mjs');
  const { dir, file } = tempDb();
  const erpDB = openErpDB(file);
  try {
    const sid = erpDB.supplierAdd({ name: 'Jodhpur Dairy', phone: '+919999999999', gstin: '08abcde1234f1z5', terms_days: 15 });
    const item = erpDB.inventoryAdd({ name: 'Milk', unit: 'litre', quantity: 10, reorder_level: 5 });
    erpDB.purchaseAdd({ day: '2026-12-29', supplier: 'Jodhpur Dairy', itemId: item, quantity: 20, amount: 1200 });
    const list = erpDB.suppliersList();
    assert.equal(list.length, 1);
    assert.equal(list[0].gstin, '08ABCDE1234F1Z5');
    assert.equal(list[0].purchase_count, 1);
    assert.equal(list[0].total_purchased, 1200);
    assert.equal(erpDB.supplierRemove(sid), true);
  } finally {
    erpDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
