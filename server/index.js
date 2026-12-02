import { createApp } from './app.js';
import { createPool } from './db.js';

const db = createPool();
const port = Number(process.env.PORT || 4174);
const host = process.env.HOST || '127.0.0.1';
const app = createApp(db, {
  origin: process.env.APP_ORIGIN,
  secureCookies: process.env.COOKIE_SECURE === 'true',
  serveClient: true,
});

try {
  await db.query('SELECT 1 FROM users LIMIT 1');
  const server = app.listen(port, host);
  server.on('listening', () => console.log('Store Ratings listening at http://' + host + ':' + port));
  server.on('error', async (error) => {
    console.error('Server could not start:', error.code || error.name);
    process.exitCode = 1;
    await db.end();
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => db.end()));
  }
} catch (error) {
  console.error('Database unavailable or schema missing. Check .env and run npm run db:migrate.', error.code || error.name);
  process.exitCode = 1;
  await db.end();
}
