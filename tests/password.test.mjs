import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../scripts/password.mjs';

test('hash verifies the right password only', async () => {
  const hash = await hashPassword('correct-horse-battery');
  assert.equal(await verifyPassword('correct-horse-battery', hash), true);
  assert.equal(await verifyPassword('wrong-password-here', hash), false);
});

test('each hash uses a new salt', async () => {
  const a = await hashPassword('same-password-12');
  const b = await hashPassword('same-password-12');
  assert.notEqual(a, b);
});

test('malformed stored hash is rejected, not thrown', async () => {
  assert.equal(await verifyPassword('x', 'not-a-hash'), false);
  assert.equal(await verifyPassword('x', ''), false);
});
