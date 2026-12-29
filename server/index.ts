import type { Server } from 'node:http';
import type { Pool } from 'pg';
import { createApp } from './app';
import { handleError, notFound } from './src/middleware/http';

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
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');

  const instance = await createApp({
    isStopping: () => stopping,
    attachFallback: false,
  });
  server = instance.server;
  pool = instance.pool;

  if (instance.app.get('env') === 'development') {
    const { setupVite } = await import('./vite');
    vite = await setupVite(instance.app, server);
  }
  instance.app.use(notFound);
  instance.app.use(handleError);

  if (!await instance.testConnection()) console.warn('Database is not ready');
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
