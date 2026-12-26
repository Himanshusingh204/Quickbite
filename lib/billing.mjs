/**
 * billing.mjs — GST arithmetic for one bill, and Indian financial-year invoice numbers.
 * Money is in rupees; tax is kept to two decimals and the payable total is rounded to a whole rupee.
 */
const p2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

export function bill({ items, discount = 0, rate = 0, inclusive = true }) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const off = Math.min(Math.max(discount, 0), subtotal);
  const net = subtotal - off;
  // CGST and SGST are always equal halves
  const half = inclusive ? p2((net * rate) / (100 + rate) / 2) : p2((net * rate) / 200);
  const tax = p2(half * 2);
  const taxable = inclusive ? p2(net - tax) : net;
  const exact = p2(taxable + tax);
  const total = Math.round(exact);
  return { subtotal, discount: off, taxable, cgst: half, sgst: half, tax, roundOff: p2(total - exact), total };
}

/** "26-27" for any day from 1 April 2026 to 31 March 2027. Takes YYYY-MM-DD. */
export function financialYear(day) {
  const [y, m] = day.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${String(start % 100).padStart(2, '0')}-${String((start + 1) % 100).padStart(2, '0')}`;
}
