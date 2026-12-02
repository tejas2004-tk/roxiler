import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64, options);
  return salt + ':' + key.toString('hex');
}

export async function verifyPassword(password, hash) {
  // Derive a key even for an unknown email so both login paths perform comparable work.
  const [salt, storedKey] = (hash || ('0'.repeat(32) + ':' + '0'.repeat(128))).split(':');
  const key = await derive(password, salt, 64, options);
  return timingSafeEqual(key, Buffer.from(storedKey, 'hex')) && Boolean(hash);
}
