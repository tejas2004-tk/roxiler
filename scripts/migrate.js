import { createPool } from '../server/db.js';
import { migrate } from './migrations.js';

const db = createPool();

try {
  const files = await migrate(db);
  console.log(files.length ? 'Applied migrations: ' + files.join(', ') : 'Database is up to date.');
} finally {
  await db.end();
}
