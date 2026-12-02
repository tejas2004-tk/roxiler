import { z } from 'zod';
import { parse } from './http.js';

const filters = z.object({
  name: z.string().trim().max(100).optional(),
  email: z.string().trim().max(254).optional(),
  address: z.string().trim().max(400).optional(),
  role: z.enum(['admin', 'user', 'owner', 'unassigned']).optional(),
  sort: z.string().optional(),
  direction: z.enum(['asc', 'desc']).default('asc'),
});

export function listing(query, { search, sort, role, tieBreaker }, initialValues = []) {
  const input = parse(filters, query);
  const values = [...initialValues];
  const clauses = [];

  for (const [key, column] of Object.entries(search)) {
    if (input[key]) {
      values.push(input[key]);
      clauses.push('strpos(lower(' + column + '), lower($' + values.length + ')) > 0');
    }
  }

  if (role && input.role) {
    if (input.role === 'unassigned') {
      clauses.push(role + ' IS NULL');
    } else {
      values.push(input.role);
      clauses.push(role + ' = $' + values.length);
    }
  }

  const field = Object.hasOwn(sort, input.sort) ? sort[input.sort] : sort.name;
  const where = clauses.length ? ' AND ' + clauses.join(' AND ') : '';
  return {
    where,
    order: ' ORDER BY ' + field + ' ' + input.direction.toUpperCase() + ' NULLS LAST, ' + tieBreaker + ' ASC',
    values,
  };
}
