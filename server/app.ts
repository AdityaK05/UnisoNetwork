import express from 'express';
import type { Server } from 'node:http';
import {
  apiPolicy, handleError, notFound, productionOrigin, readiness, requestHeaders, securityHeaders,
} from './src/middleware/http';

export interface AppInstance {
  app: express.Express;
  server: Server;
  testConnection: () => Promise<boolean>;
  pool: import('pg').Pool;
}

export async function createApp(options: { isStopping?: () => boolean; attachFallback?: boolean } = {}): Promise<AppInstance> {
  const production = process.env.NODE_ENV === 'production';
  const origin = production ? productionOrigin(process.env.PUBLIC_SITE_URL) : undefined;
  if (production && (!(process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || process.env.POSTGRES_PRISMA_URL?.trim()) || !process.env.JWT_SECRET?.trim())) {
    throw new Error('Missing production configuration');
  }

  const database = await import('./db/index');
  const app = express();
  app.disable('x-powered-by');
  if (production || process.env.VERCEL) app.set('trust proxy', 1);
  app.use(requestHeaders, securityHeaders(production));
  app.use('/api', apiPolicy(origin), express.json({ limit: '64kb' }),
    express.urlencoded({ extended: false, limit: '64kb' }));

  const checkReady = async () => !(options.isStopping?.()) && await database.testConnection();
  app.get('/api/health', readiness(checkReady));
  app.get('/api/health/live', (_req, res) => {
    res.json({ status: 'live' });
  });
  app.get('/api/health/ready', readiness(checkReady));

  const { registerRoutes } = await import('./routes');
  const server = await registerRoutes(app);
  app.use('/api', notFound);
  if (options.attachFallback !== false) {
    app.use(notFound);
    app.use(handleError);
  }

  return { app, server, testConnection: database.testConnection, pool: database.pool };
}
