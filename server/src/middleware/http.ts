import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import helmet from 'helmet';

export function productionOrigin(value: string | undefined): string {
  if (!value?.trim()) throw new Error('PUBLIC_SITE_URL is required');
  const site = new URL(value);
  if (site.protocol !== 'https:' || site.username || site.password ||
      site.pathname !== '/' || site.search || site.hash || site.hostname.includes('*')) {
    throw new Error('PUBLIC_SITE_URL must be an HTTPS origin');
  }
  return site.origin;
}

export function securityHeaders(production: boolean): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      reportOnly: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: production ? [] : null,
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    xFrameOptions: { action: 'deny' },
    xContentTypeOptions: true,
    strictTransportSecurity: production ? { maxAge: 31_536_000 } : false,
  });
}

export const getClientIp = (req: Request): string => {
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

export const requestHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader('X-Request-ID', randomUUID());
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
};

function localOrigin(req: Request): string | undefined {
  const host = req.get('host');
  if (!host || !['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)) return;
  return `${req.protocol}://${host}`;
}

export function apiPolicy(siteOrigin: string | undefined): RequestHandler {
  return (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

    const origin = req.get('origin');
    const fetchSite = req.get('sec-fetch-site');
    const allowedOrigin = siteOrigin ?? localOrigin(req);
    const matchesAllowed = origin === allowedOrigin ||
      (Boolean(process.env.VERCEL_URL) && origin === `https://${process.env.VERCEL_URL}`);
    if (req.get('X-UNiSO-Request') !== '1' || !origin || !matchesAllowed ||
        (fetchSite !== undefined && fetchSite !== 'same-origin')) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    next();
  };
}

export function readiness(check: () => Promise<boolean>): RequestHandler {
  return async (_req, res) => {
    let ready: boolean;
    try {
      ready = await check();
    } catch {
      ready = false;
    }
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
  };
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'Not found' });
};

export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const code = error?.status ?? error?.statusCode;
  const status = Number.isInteger(code) && code >= 400 && code < 600 ? code : 500;
  res.status(status).json({ message: status >= 500 ? 'Internal server error' : 'Request rejected' });
};