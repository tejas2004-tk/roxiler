import { Router } from 'express';
import { rating } from '../../shared/validation.js';
import { HttpError, parse, parseId } from '../http.js';
import { listing } from '../listing.js';
import { requireSession } from '../sessions.js';

export function storeRoutes(db) {
  const router = Router();
  router.use(requireSession(db, 'user'));

  router.get('/', async (req, res) => {
    const search = { name: 'lower(s.name)', address: 'lower(s.address)' };
    const list = listing(req.query, {
      search, sort: { ...search, rating: 'scores.rating', myRating: 'mine.score' }, tieBreaker: 's.id',
    }, [req.user.id]);
    const { rows } = await db.query(
      'SELECT s.id, s.name, s.address, scores.rating, coalesce(scores.rating_count, 0) AS "ratingCount", mine.score AS "myRating" ' +
      'FROM stores s LEFT JOIN store_scores scores ON scores.store_id = s.id ' +
      'LEFT JOIN ratings mine ON mine.store_id = s.id AND mine.user_id = $1 WHERE true' + list.where + list.order,
      list.values,
    );
    res.json(rows);
  });

  router.put('/:id/rating', async (req, res) => {
    const storeId = parseId(req.params.id);
    const { score } = parse(rating, req.body);
    const { rows: [saved] } = await db.query(
      'INSERT INTO ratings (store_id, user_id, score) SELECT id, $2, $3 FROM stores WHERE id = $1 ' +
      'ON CONFLICT (store_id, user_id) DO UPDATE SET score = EXCLUDED.score, updated_at = now() RETURNING score',
      [storeId, req.user.id, score],
    );
    if (!saved) throw new HttpError(404, 'Store could not be found.');
    res.json(saved);
  });

  return router;
}
