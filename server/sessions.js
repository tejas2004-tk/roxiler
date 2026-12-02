import { createHash, randomBytes } from 'node:crypto';
import { HttpError } from './http.js';

const cookieName = 'store_ratings_session';
const lifetime = 7 * 24 * 60 * 60 * 1000;
const digest = (token) => createHash('sha256').update(token).digest('hex');

export function readSession(req) {
  const token = req.cookies[cookieName];
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
}

export async function createSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  await db.query('DELETE FROM sessions WHERE expires_at <= now()');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
    [digest(token), userId, new Date(Date.now() + lifetime)]);
  return token;
}

export function sessionCookie(res, secure, token) {
  const options = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  if (token) res.cookie(cookieName, token, { ...options, maxAge: lifetime });
  else res.clearCookie(cookieName, options);
}

export function requireSession(db, role) {
  return async (req, _res, next) => {
    const tokenHash = readSession(req);
    if (!tokenHash) throw new HttpError(401, 'Sign in to continue.');

    const { rows: [user] } = await db.query(
      'SELECT u.id, u.name, u.email, u.address, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()',
      [tokenHash],
    );
    if (!user) throw new HttpError(401, 'Your session has expired. Sign in to continue.');
    if (role && user.role !== role) throw new HttpError(403, 'You do not have access to this page.');
    req.user = user;
    next();
  };
}
