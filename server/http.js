import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field && !Object.hasOwn(fields, field)) fields[field] = issue.message;
  }
  throw new HttpError(400, 'Check the highlighted fields and try again.', fields);
}

export function parseId(id) {
  const result = z.coerce.number().int().positive().max(2147483647).safeParse(id);
  if (!result.success) throw new HttpError(404, 'That record could not be found.');
  return result.data;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message, fields: error.fields });
  }
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });

  if (error.code === '23505') {
    if (error.constraint === 'stores_owner_id_key') {
      return res.status(409).json({ message: 'That owner is already assigned to a store.', fields: { ownerId: 'Choose another owner.' } });
    }
    if (['users_email_key', 'stores_email_key'].includes(error.constraint)) {
      return res.status(409).json({ message: 'That email is already registered.', fields: { email: 'Use a different email.' } });
    }
  }

  console.error('Request failed', { method: req.method, code: error.code || error.name });
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
}
