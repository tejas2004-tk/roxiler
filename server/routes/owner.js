import { Router } from 'express';
import { listing } from '../listing.js';
import { requireSession } from '../sessions.js';

export function ownerRoutes(db) {
  const router = Router();
  router.use(requireSession(db, 'owner'));

  router.get('/store', async (req, res) => {
    const { rows: [store] } = await db.query(
      'SELECT s.id, s.name, s.email, s.address, scores.rating, coalesce(scores.rating_count, 0) AS "ratingCount" ' +
      'FROM stores s LEFT JOIN store_scores scores ON scores.store_id = s.id WHERE s.owner_id = $1',
      [req.user.id],
    );
    res.json({ store: store ?? null });
  });

  router.get('/ratings', async (req, res) => {
    const search = { name: 'lower(u.name)', email: 'lower(u.email)', address: 'lower(u.address)' };
    const list = listing(req.query, {
      search, sort: { ...search, rating: 'r.score', updatedAt: 'r.updated_at' }, tieBreaker: 'u.id',
    }, [req.user.id]);
    const { rows } = await db.query(
      'SELECT u.id, u.name, u.email, r.score AS rating, r.updated_at AS "updatedAt" FROM stores s ' +
      'JOIN ratings r ON s.id = r.store_id JOIN users u ON u.id = r.user_id WHERE s.owner_id = $1' +
      list.where + list.order,
      list.values,
    );
    res.json(rows);
  });

  return router;
}
