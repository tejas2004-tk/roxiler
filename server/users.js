import { hashPassword } from './passwords.js';

export async function insertUser(db, { name, email, address, password, role }) {
  const hash = await hashPassword(password);
  const { rows: [user] } = await db.query(
    'INSERT INTO users (name, email, address, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, address, role',
    [name, email, address, hash, role],
  );
  return user;
}
