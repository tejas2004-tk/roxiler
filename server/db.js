import pg from 'pg';

export function createPool(connectionString = process.env.DATABASE_URL) {
  return new pg.Pool({ connectionString, connectionTimeoutMillis: 5000, max: 10 });
}

export async function transaction(db, work) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
