import { signup } from '../shared/validation.js';
import { createPool } from '../server/db.js';
import { insertUser } from '../server/users.js';

const db = createPool();

try {
  const { data, success } = signup.safeParse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    address: process.env.ADMIN_ADDRESS,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!success) throw new Error('Set valid ADMIN_NAME, ADMIN_EMAIL, ADMIN_ADDRESS, and ADMIN_PASSWORD in .env.');

  try {
    await insertUser(db, { ...data, role: 'admin' });
    console.log('Created administrator account for ' + data.email + '.');
  } catch (error) {
    if (error.code !== '23505' || error.constraint !== 'users_email_key') throw error;
    const { rows: [account] } = await db.query('SELECT role FROM users WHERE email = $1', [data.email]);
    if (account?.role !== 'admin') {
      throw new Error('ADMIN_EMAIL belongs to another account. Choose a different address.');
    }
    console.log('Administrator already exists. The existing password was kept.');
  }
} finally {
  await db.end();
}
