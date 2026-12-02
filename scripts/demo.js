import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { createPool, transaction } from '../server/db.js';
import { insertUser } from '../server/users.js';
import { newStore, newUser } from '../shared/validation.js';
import { accounts, stores } from './demo-data.js';

const credentialsFile = new URL('../.env.demo', import.meta.url);

async function loadCredentials() {
  const lines = accounts.flatMap(({ key, email }) => [
    key + '_EMAIL=' + email,
    key + '_PASSWORD=A!' + randomBytes(11).toString('base64url').slice(0, 14),
    '',
  ]);

  try {
    await writeFile(credentialsFile, lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return parseEnv(await readFile(credentialsFile, 'utf8'));
}

async function seedAccounts(client, credentials) {
  const ids = new Map();

  for (const { key, ...fixture } of accounts) {
    const account = newUser.parse({ ...fixture, password: credentials[key + '_PASSWORD'] });
    const { rows: [existing] } = await client.query('SELECT id, name, role FROM users WHERE email = $1', [account.email]);

    if (existing && (existing.role !== account.role || existing.name !== account.name)) {
      throw new Error('Demo email is already in use: ' + account.email);
    }
    const user = existing ?? await insertUser(client, account);
    ids.set(key, user.id);
  }

  return ids;
}

async function seedStores(client, ids) {
  for (const { owner, ratings, ...fixture } of stores) {
    const { name, email, address, ownerId } = newStore.parse({ ...fixture, ownerId: ids.get(owner) });
    const { rows: [created] } = await client.query(
      'INSERT INTO stores (name, email, address, owner_id) VALUES ($1, $2, $3, $4) ' +
      'ON CONFLICT (email) DO NOTHING RETURNING id, name',
      [name, email, address, ownerId ?? null],
    );
    const store = created ?? (await client.query('SELECT id, name FROM stores WHERE email = $1', [email])).rows[0];
    if (store.name !== name) throw new Error('Demo store email is already in use: ' + email);

    for (const [customer, score] of Object.entries(ratings)) {
      await client.query(
        'INSERT INTO ratings (store_id, user_id, score) VALUES ($1, $2, $3) ON CONFLICT (store_id, user_id) DO NOTHING',
        [store.id, ids.get(customer), score],
      );
    }
  }
}

const db = createPool();
try {
  await transaction(db, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(794112638)');
    const credentials = await loadCredentials();
    const ids = await seedAccounts(client, credentials);
    await seedStores(client, ids);
  });
  console.log('Demo stores, accounts, and ratings are ready. See .env.demo for sign-in details.');
} finally {
  await db.end();
}
