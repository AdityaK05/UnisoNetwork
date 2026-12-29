import type { Request, Response } from 'express';
import { createApp } from '../server/app';

let appPromise: ReturnType<typeof createApp> | undefined;

function getApp() {
  appPromise ??= createApp({ attachFallback: true });
  return appPromise;
}

export default async function handler(req: Request, res: Response) {
  try {
    const { app } = await getApp();
    return app(req, res);
  } catch {
    res.status(503).json({ status: 'unavailable', message: 'Service temporarily unavailable' });
  }
}
