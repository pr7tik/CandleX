import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, signAccessToken, verifyAccessToken, verifyPassword } from '../src/auth/authService.js';

test('authService hashes and verifies passwords with bcrypt', async () => {
  const hash = await hashPassword('StrongPass123!');
  assert.notEqual(hash, 'StrongPass123!');
  assert.equal(await verifyPassword('StrongPass123!', hash), true);
  assert.equal(await verifyPassword('WrongPass', hash), false);
});

test('authService signs and verifies JWT userId payloads', () => {
  const token = signAccessToken({
    sub: 'user-123',
    userId: 'PR7TIK',
  });
  const decoded = verifyAccessToken(token);
  assert.equal(decoded.sub, 'user-123');
  assert.equal(decoded.userId, 'PR7TIK');

  assert.throws(() => verifyAccessToken(`${token}corrupted`));
});
