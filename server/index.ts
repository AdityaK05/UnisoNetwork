import express from 'express';
import type { Server } from 'node:http';
import type { Pool } from 'pg';
import {
  apiPolicy, handleError, notFound, productionOrigin, readiness, requestHeaders, securityHeaders,
} from './src/middleware/http';

let server: Server | undefined;
let pool: Pool | undefined;
let vite: { close(): Promise<void> } | undefined;
let stopping = false;

async function shutdown(exitCode: number) {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(1), 20_000);
  deadline.unref();

  const drain = new Promise<void>((resolve, reject) => {
    if (!server?.listening) return resolve();
    server.close(error => error ? reject(error) : resolve());
    server.closeIdleConnections();
  });
  const results = await Promise.allSettled([drain, vite?.close()]);
  if (results.some(result => result.status === 'rejected')) exitCode = 1;
  try {
    await pool?.end();
  } catch {
    exitCode = 1;
  }
  clearTimeout(deadline);
  process.exitCode = exitCode;
}

async function start() {
  const production = process.env.NODE_ENV === 'production';
  const origin = production ? productionOrigin(process.env.PUBLIC_SITE_URL) : undefined;
  if (production && (!process.env.DATABASE_URL?.trim() || !process.env.JWT_SECRET?.trim())) {
    throw new Error('Missing production configuration');
  }

  const database = await import('./db/index');
  pool = database.pool;
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
  const app = express();
  app.disable('x-powered-by');
  if (production) app.set('trust proxy', 1);
  app.use(requestHeaders, securityHeaders(production));
  app.use('/api', apiPolicy(origin), express.json({ limit: '64kb' }),
    express.urlencoded({ extended: false, limit: '64kb' }));

  app.get('/api/health/live', (_req, res) => {
    res.json({ status: 'live' });
  });
  app.get('/api/health/ready', readiness(async () => !stopping && await database.testConnection()));

  const { registerRoutes } = await import('./routes');
  server = await registerRoutes(app);
  app.use('/api', notFound);
  if (app.get('env') === 'development') {
    const { setupVite } = await import('./vite');
    vite = await setupVite(app, server);
  }
  app.use(notFound);
  app.use(handleError);

  if (!await database.testConnection()) console.warn('Database is not ready');
  process.once('SIGINT', () => void shutdown(0));
  process.once('SIGTERM', () => void shutdown(0));
  server.on('error', () => {
    console.error('HTTP server error');
    void shutdown(1);
  });
  server.listen(port, () => console.info('HTTP server listening'));
}

start().catch(() => {
  console.error('Server startup failed. Check configuration and dependencies.');
  return shutdown(1);
});
