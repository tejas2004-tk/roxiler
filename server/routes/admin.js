import { Router } from 'express';
import { newStore, newUser } from '../../shared/validation.js';
import { HttpError, parse, parseId } from '../http.js';
import { listing } from '../listing.js';
import { requireSession } from '../sessions.js';
import { insertUser } from '../users.js';

const userFields = { name: 'lower(u.name)', email: 'lower(u.email)', address: 'lower(u.address)' };
const storeFields = { name: 'lower(s.name)', email: 'lower(s.email)', address: 'lower(s.address)' };

export function adminRoutes(db) {
  const router = Router();
  router.use(requireSession(db, 'admin'));

  router.get('/stats', async (_req, res) => {
    const { rows: [stats] } = await db.query(
      'SELECT (SELECT count(*) FROM users)::int AS users, (SELECT count(*) FROM stores)::int AS stores, (SELECT count(*) FROM ratings)::int AS ratings',
    );
    res.json(stats);
  });

  router.get('/users', async (req, res) => {
    const list = listing(req.query, {
      search: userFields, sort: { ...userFields, role: 'u.role::text' }, role: 'u.role', tieBreaker: 'u.id',
    });
    const { rows } = await db.query(
      'SELECT u.id, u.name, u.email, u.address, u.role FROM users u WHERE true' + list.where + list.order,
      list.values,
    );
    res.json(rows);
  });

  router.get('/users/:id', async (req, res) => {
    const { rows: [user] } = await db.query(
      'SELECT u.id, u.name, u.email, u.address, u.role, s.name AS "storeName", scores.rating ' +
      'FROM users u LEFT JOIN stores s ON s.owner_id = u.id LEFT JOIN store_scores scores ON scores.store_id = s.id WHERE u.id = $1',
      [parseId(req.params.id)],
    );
    if (!user) throw new HttpError(404, 'User could not be found.');
    res.json(user);
  });

  router.post('/users', async (req, res) => {
    const user = await insertUser(db, parse(newUser, req.body));
    res.status(201).json(user);
  });

  router.get('/stores', async (req, res) => {
    const list = listing(req.query, {
      search: storeFields, sort: { ...storeFields, rating: 'scores.rating' }, role: 'u.role', tieBreaker: 's.id',
    });
    const { rows } = await db.query(
      'SELECT s.id, s.name, s.email, s.address, scores.rating, u.name AS "ownerName" FROM stores s ' +
      'LEFT JOIN users u ON u.id = s.owner_id LEFT JOIN store_scores scores ON scores.store_id = s.id WHERE true' +
      list.where + list.order,
      list.values,
    );
    res.json(rows);
  });

  router.get('/available-owners', async (_req, res) => {
    const { rows } = await db.query(
      "SELECT u.id, u.name, u.email FROM users u WHERE u.role = 'owner' " +
      'AND NOT EXISTS (SELECT 1 FROM stores s WHERE s.owner_id = u.id) ORDER BY lower(u.name), u.id',
    );
    res.json(rows);
  });

  router.post('/stores', async (req, res) => {
    const { name, email, address, ownerId } = parse(newStore, req.body);
    try {
      const { rows: [store] } = await db.query(
        'INSERT INTO stores (name, email, address, owner_id) VALUES ($1, $2, $3, $4) RETURNING id, name, email, address',
        [name, email, address, ownerId ?? null],
      );
      res.status(201).json(store);
    } catch (error) {
      if (error.code === '23503') {
        throw new HttpError(400, 'Choose a valid store owner.', { ownerId: 'This account is unavailable.' });
      }
      throw error;
    }
  });

  router.put('/stores/:id/owner', async (req, res) => {
    const id = parseId(req.params.id);
    const { ownerId } = parse(newStore.pick({ ownerId: true }).required(), req.body);
    try {
      const result = await db.query('UPDATE stores SET owner_id = $1 WHERE id = $2 AND owner_id IS NULL', [ownerId, id]);
      if (!result.rowCount) throw new HttpError(409, 'This store is unavailable or already has an owner.');
    } catch (error) {
      if (error.code === '23503') {
        throw new HttpError(400, 'Choose a valid store owner.', { ownerId: 'This account is unavailable.' });
      }
      throw error;
    }
    res.sendStatus(204);
  });

  return router;
}
