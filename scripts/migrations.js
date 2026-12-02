import { readdir, readFile } from 'node:fs/promises';
import { transaction } from '../server/db.js';

const directory = new URL('../db/', import.meta.url);

export async function migrate(db) {
  const files = (await readdir(directory)).filter((file) => /^\d+-.+\.sql$/.test(file)).sort();

  return transaction(db, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(794112637)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map(({ name }) => name));
    const pending = files.filter((file) => !applied.has(file));

    for (const file of pending) {
      await client.query(await readFile(new URL(file, directory), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    }
    return pending;
  });
}
