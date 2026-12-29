import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { redactSensitive, isSafeExternalUrl, formatMoney } from '../lib/security.mjs';
import { openAuthDB } from '../lib/auth-db.mjs';

test('redactSensitive masks passwords, tokens, cookies and API keys in logs', () => {
  const raw = 'login failed password=supersecret token: abc123 Bearer eyJhbGciOiJIUzI1NiJ9 rzp_live_999888';
  const clean = redactSensitive(raw);
  assert.doesNotMatch(clean, /supersecret/);
  assert.doesNotMatch(clean, /abc123/);
  assert.doesNotMatch(clean, /eyJhbGciOiJIUzI1NiJ9/);
  assert.doesNotMatch(clean, /rzp_live_999888/);
  assert.match(clean, /\[REDACTED\]/);
});

test('isSafeExternalUrl blocks SSRF targets (localhost, RFC-1918, metadata, non-HTTPS)', () => {
  assert.equal(isSafeExternalUrl('https://jhatpatbites.in/menu'), true);
  assert.equal(isSafeExternalUrl('http://jhatpatbites.in/menu'), false);
  assert.equal(isSafeExternalUrl('https://localhost/admin'), false);
  assert.equal(isSafeExternalUrl('https://127.0.0.1:3001/api/health'), false);
  assert.equal(isSafeExternalUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isSafeExternalUrl('https://10.0.0.5/internal'), false);
  assert.equal(isSafeExternalUrl('https://192.168.1.10/printer'), false);
  assert.equal(isSafeExternalUrl('https://172.16.0.2/secret'), false);
});

test('formatMoney formats currencies by country locale cleanly', () => {
  assert.match(formatMoney(1250, 'INR', 'en-IN'), /1,250/);
  assert.match(formatMoney(42.5, 'USD', 'en-US'), /42\.50/);
  assert.match(formatMoney(1500, 'JPY', 'ja-JP'), /1,500/);
});

test('sessionsForUser lists active devices without exposing tokens or hashes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jhatpat-sess-'));
  const file = path.join(dir, 'auth.sqlite');
  const authDB = openAuthDB(file);
  try {
    const uid = authDB.addUser({ username: 'owner', name: 'Owner', role: 'owner', hash: 'h' });
    const t1 = authDB.createSession(uid, 8);
    const t2 = authDB.createSession(uid, 8);
    const list = authDB.sessionsForUser(uid, t1);
    assert.equal(list.length, 2);
    assert.equal(list.filter(s => s.current).length, 1);
    assert.equal(JSON.stringify(list).includes(t1), false);
    assert.equal(JSON.stringify(list).includes(t2), false);
    authDB.endUserSessions(uid, t1);
    assert.equal(authDB.sessionsForUser(uid, t1).length, 1);
  } finally {
    authDB.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
