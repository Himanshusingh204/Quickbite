/**
 * billing.mjs — GST/tax arithmetic, Indian financial-year invoice numbers, credit notes,
 * and amount-in-words formatting (India INR + global currencies).
 * Money is in major currency units (rupees); tax is kept to two decimals and payable total rounded.
 */
const p2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

/** Default India GST Service Accounting Code for restaurant dining/takeaway services. */
export const DEFAULT_SAC = '996331';

/** Strict format check for Indian 15-character GSTIN. */
export const isValidGSTIN = s => typeof s === 'string' && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s.trim().toUpperCase());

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

/** Sequential document number: "26-27/00001" for invoices, "CN/26-27/00001" for credit notes. */
export function formatInvoiceNo(fy, seq, prefix = '') {
  return `${prefix ? `${prefix}/` : ''}${fy}/${String(seq).padStart(5, '0')}`;
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function under1000(n) {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${under1000(n % 100)}` : ''}`;
}

function intToWordsIndian(n) {
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10000000);
  if (crore) { parts.push(`${under1000(crore)} Crore`); n %= 10000000; }
  const lakh = Math.floor(n / 100000);
  if (lakh) { parts.push(`${under1000(lakh)} Lakh`); n %= 100000; }
  const thousand = Math.floor(n / 1000);
  if (thousand) { parts.push(`${under1000(thousand)} Thousand`); n %= 1000; }
  if (n) parts.push(under1000(n));
  return parts.join(' ');
}

function intToWordsIntl(n) {
  if (n === 0) return 'Zero';
  const scales = ['', 'Thousand', 'Million', 'Billion'];
  const parts = [];
  let i = 0;
  while (n > 0 && i < scales.length) {
    const chunk = n % 1000;
    if (chunk) parts.unshift(`${under1000(chunk)}${scales[i] ? ` ${scales[i]}` : ''}`);
    n = Math.floor(n / 1000);
    i++;
  }
  return parts.join(' ');
}

const CURRENCIES = {
  INR: { major: 'Rupees', minor: 'Paise', indian: true, decimals: 2 },
  USD: { major: 'Dollars', minor: 'Cents', indian: false, decimals: 2 },
  GBP: { major: 'Pounds', minor: 'Pence', indian: false, decimals: 2 },
  EUR: { major: 'Euros', minor: 'Cents', indian: false, decimals: 2 },
  AED: { major: 'Dirhams', minor: 'Fils', indian: false, decimals: 2 },
  SAR: { major: 'Riyals', minor: 'Halalas', indian: false, decimals: 2 },
  CAD: { major: 'Dollars', minor: 'Cents', indian: false, decimals: 2 },
  AUD: { major: 'Dollars', minor: 'Cents', indian: false, decimals: 2 },
  JPY: { major: 'Yen', minor: '', indian: false, decimals: 0 },
};

/** Converts a numeric total into legal invoice words, e.g. "Rupees Nine Hundred Only". */
export function amountInWords(amount, currency = 'INR') {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const safe = Math.max(0, Number(amount) || 0);
  const whole = Math.floor(safe);
  const frac = cfg.decimals ? Math.round((safe - whole) * 10 ** cfg.decimals) : 0;
  const fn = cfg.indian ? intToWordsIndian : intToWordsIntl;
  const head = `${cfg.major} ${fn(whole)}`;
  if (frac > 0 && cfg.minor) return `${head} and ${fn(frac)} ${cfg.minor} Only`;
  return `${head} Only`;
}
