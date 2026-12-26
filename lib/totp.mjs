/** totp.mjs — the 6-digit codes of Google Authenticator and similar apps (RFC 6238, SHA-1, 30 seconds). */
import crypto from 'crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => Array.from(crypto.randomBytes(32), b => ALPHABET[b % 32]).join('');

function decode(secret) {
  const bits = [...secret].map(c => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) || []).map(b => parseInt(b, 2)));
}

export function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac('sha1', decode(secret)).update(counter).digest();
  const at = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}

/** The time step the code belongs to, or 0 when wrong. Steps up to `after` are spent, so a code works once. */
export function checkCode(secret, code, after = 0, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return 0;
  const step = Math.floor(now / 30_000);
  return [step, step - 1, step + 1].find(s => s > after && codeAt(secret, s) === code) || 0;
}
