import type { Request, Response } from 'express';
import { createApp } from './app';

let appPromise: ReturnType<typeof createApp> | undefined;

function getApp() {
  appPromise ??= createApp({ attachFallback: true });
  return appPromise;
}

export default async function handler(req: Request, res: Response) {
  const path = (req.url ?? '').split('?')[0];
  if (path === '/api/health/live') {
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({ status: 'live' });
    return;
  }
  try {
    const { app } = await getApp();
    return app(req, res);
  } catch {
    appPromise = undefined;
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(503).json({ status: 'unavailable', message: 'Service configuration incomplete' });
  }
}
