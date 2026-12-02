import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { errorHandler, HttpError } from './http.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { ownerRoutes } from './routes/owner.js';
import { storeRoutes } from './routes/stores.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

export function createApp(db, {
  origin,
  secureCookies = false,
  serveClient = false,
} = {}) {
  const app = express();
  const api = express.Router();

  app.disable('x-powered-by');
  app.use(helmet({
    strictTransportSecurity: secureCookies ? undefined : false,
    contentSecurityPolicy: secureCookies ? undefined : { directives: { upgradeInsecureRequests: null } },
  }));
  app.use(cookieParser());

  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const requestOrigin = req.get('origin');
      const allowedOrigin = origin || req.protocol + '://' + req.get('host');
      if (requestOrigin && requestOrigin !== allowedOrigin) {
        throw new HttpError(403, 'This request came from an unrecognized origin.');
      }
      if (!req.is('application/json')) throw new HttpError(415, 'Send requests as JSON.');
    }
    next();
  });
  api.use(express.json({ limit: '16kb' }));

  api.use('/auth', authRoutes(db, secureCookies));
  api.use('/admin', adminRoutes(db));
  api.use('/stores', storeRoutes(db));
  api.use('/owner', ownerRoutes(db));
  api.use((_req, res) => res.status(404).json({ message: 'Endpoint could not be found.' }));
  app.use('/api', api);

  if (serveClient && existsSync(dist + 'index.html')) {
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }));
  }

  app.use(errorHandler);
  return app;
}
