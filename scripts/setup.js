import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const template = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
const env = template
  .replace(/^PGPASSWORD=$/m, 'PGPASSWORD=' + randomBytes(24).toString('hex'))
  .replace(/^ADMIN_PASSWORD=$/m, 'ADMIN_PASSWORD=A!' + randomBytes(7).toString('hex'));

try {
  await writeFile(new URL('../.env', import.meta.url), env, { flag: 'wx', mode: 0o600 });
  console.log('Created .env with unique database and administrator passwords.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('.env already exists. Its settings were kept.');
}
