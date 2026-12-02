import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { changePassword, login, registration } from '../../shared/validation.js';
import { transaction } from '../db.js';
import { HttpError, parse } from '../http.js';
import { hashPassword, verifyPassword } from '../passwords.js';
import { createSession, readSession, requireSession, sessionCookie } from '../sessions.js';
import { insertUser } from '../users.js';

export function authRoutes(db, secureCookies) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please try again in 15 minutes.' },
  });
  const signedIn = requireSession(db);

  router.post('/register', limit, async (req, res) => {
    const { accountType, ...input } = parse(registration, req.body);
    const { user, token } = await transaction(db, async (client) => {
      const user = await insertUser(client, { ...input, role: accountType });
      return { user, token: await createSession(client, user.id) };
    });
    sessionCookie(res, secureCookies, token);
    res.status(201).json({ user });
  });

  router.post('/login', limit, async (req, res) => {
    const { email, password } = parse(login, req.body);
    const { rows: [account] } = await db.query(
      'SELECT id, name, email, address, role, password_hash FROM users WHERE email = $1', [email],
    );

    if (!(await verifyPassword(password, account?.password_hash))) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }

    const { password_hash: hash, ...user } = account;
    const token = await transaction(db, async (client) => {
      const { rows: [current] } = await client.query('SELECT password_hash FROM users WHERE id = $1 FOR UPDATE', [user.id]);
      if (current?.password_hash !== hash) throw new HttpError(401, 'Email or password is incorrect.');
      const previous = readSession(req);
      if (previous) await client.query('DELETE FROM sessions WHERE token_hash = $1', [previous]);
      return createSession(client, user.id);
    });

    sessionCookie(res, secureCookies, token);
    res.json({ user });
  });

  router.get('/me', signedIn, (req, res) => res.json({ user: req.user }));

  router.post('/logout', async (req, res) => {
    const tokenHash = readSession(req);
    if (tokenHash) await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
    sessionCookie(res, secureCookies);
    res.sendStatus(204);
  });

  router.put('/password', signedIn, limit, async (req, res) => {
    const { currentPassword, newPassword } = parse(changePassword, req.body);
    const { id } = req.user;
    const { rows: [account] } = await db.query('SELECT password_hash FROM users WHERE id = $1', [id]);

    if (!(await verifyPassword(currentPassword, account?.password_hash))) {
      throw new HttpError(400, 'Check your current password.', { currentPassword: 'Current password is incorrect.' });
    }

    const hash = await hashPassword(newPassword);
    const token = await transaction(db, async (client) => {
      const result = await client.query('UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash = $3',
        [hash, id, account.password_hash]);
      if (!result.rowCount) throw new HttpError(409, 'Your password changed in another session. Sign in again.');
      await client.query('DELETE FROM sessions WHERE user_id = $1', [id]);
      return createSession(client, id);
    });
    sessionCookie(res, secureCookies, token);
    res.sendStatus(204);
  });

  return router;
}
