import test from 'node:test';
import assert from 'node:assert/strict';
import { bill, financialYear } from '../lib/billing.mjs';

const items = [{ price: 320, qty: 2 }, { price: 130, qty: 1 }]; // 770

test('tax included in the price: total is unchanged and tax is split in equal halves', () => {
  const b = bill({ items, rate: 5, inclusive: true });
  assert.equal(b.total, 770);
  assert.equal(b.cgst, b.sgst);
  assert.equal(b.cgst, 18.33);
  assert.equal(b.taxable, 733.34);
});

test('tax on top of the price, after a discount, rounded to a rupee', () => {
  const b = bill({ items, discount: 70, rate: 5, inclusive: false });
  assert.deepEqual([b.taxable, b.cgst, b.sgst, b.total, b.roundOff], [700, 17.5, 17.5, 735, 0]);
  assert.equal(bill({ items, rate: 5, inclusive: false }).total, 809); // 808.50
});

test('no GST number means no tax, and a discount can never go below zero', () => {
  assert.equal(bill({ items }).tax, 0);
  assert.equal(bill({ items, discount: 9999 }).total, 0);
});

test('the financial year starts on 1 April', () => {
  assert.equal(financialYear('2026-03-31'), '25-26');
  assert.equal(financialYear('2026-04-01'), '26-27');
});
