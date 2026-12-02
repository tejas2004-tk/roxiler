import assert from 'node:assert/strict';
import test from 'node:test';
import { changePassword, password, rating, signup } from '../shared/validation.js';
import { hashPassword, verifyPassword } from '../server/passwords.js';

test('signup normalizes email and enforces the name and address limits', () => {
  const user = { name: 'A'.repeat(20), email: ' Sample@Example.com ', address: 'A'.repeat(400), password: 'Valid!123' };
  assert.equal(signup.parse(user).email, 'sample@example.com');
  assert.equal(signup.safeParse({ ...user, name: '🪴'.repeat(20) }).success, true);
  assert.equal(signup.safeParse({ ...user, name: 'A'.repeat(19) }).success, false);
  assert.equal(signup.safeParse({ ...user, name: 'A'.repeat(61) }).success, false);
  assert.equal(signup.safeParse({ ...user, address: 'A'.repeat(401) }).success, false);
  assert.equal(signup.safeParse({ ...user, email: 'sample@' }).success, false);
});

test('password rules and rating boundaries apply to all submissions', () => {
  for (const value of ['shortA!', 'lowercase!1', 'NoSpecial1', 'A!' + '1'.repeat(15)]) {
    assert.equal(password.safeParse(value).success, false);
  }
  assert.equal(password.safeParse('A!' + '1'.repeat(14)).success, true);
  assert.equal(changePassword.safeParse({ currentPassword: 'Valid!123', newPassword: 'Valid!123' }).success, false);

  for (const value of [0, 6, 2.5, '4', null]) assert.equal(rating.safeParse({ score: value }).success, false);
  assert.equal(rating.safeParse({ score: 1 }).success, true);
  assert.equal(rating.safeParse({ score: 5 }).success, true);
});

test('passwords are salted and verified against the stored key', async () => {
  const input = 'Local!Test01';
  const hash = await hashPassword(input);
  assert.notEqual(hash, input);
  assert.notEqual(hash, await hashPassword(input));
  assert.equal(await verifyPassword(input, hash), true);
  assert.equal(await verifyPassword('Wrong!Test01', hash), false);
  assert.equal(await verifyPassword(input), false);
});
