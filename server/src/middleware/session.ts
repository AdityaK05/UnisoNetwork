import { parse } from 'cookie';
import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';

type Channel = 'email' | 'sms';
export type Identity = { id: number; email: string };
type Account = Identity & {
  name: string;
  avatar_url?: string | null;
  created_at?: Date | string | null;
};

const sessionCookie = 'session';
const pendingCookie = 'pending_2fa';
const sessionSeconds = 7 * 24 * 60 * 60;
const pendingSeconds = 5 * 60;

export const parseCookies: RequestHandler = (req, _res, next) => {
  req.cookies = parse(req.headers.cookie ?? '');
  next();
};

export function publicUser({ id, name, email, avatar_url, created_at }: Account) {
  return { id, name, email, avatar_url, created_at };
}

export function createSessions(secret: string | undefined, production: boolean) {
  if (!secret?.trim()) throw new Error('JWT_SECRET is required');
  const key = secret;
  const options: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: production, path: '/' };

  function verify(value: unknown, purpose: 'session' | 'login-2fa') {
    if (typeof value !== 'string') return;
    try {
      const claims = jwt.verify(value, key, { algorithms: ['HS256'] });
      if (typeof claims !== 'string' && claims.purpose === purpose && typeof claims.exp === 'number') {
        return claims;
      }
    } catch {
      return;
    }
  }

  function currentIdentity(req: Request): Identity | undefined {
    const claims = verify(req.cookies?.[sessionCookie], 'session');
    if (!claims || !Number.isSafeInteger(claims.id) || claims.id < 1 || typeof claims.email !== 'string') {
      return;
    }
    return { id: claims.id, email: claims.email };
  }

  const authenticate: RequestHandler = (req, res, next) => {
    const user = currentIdentity(req);
    if (!user) return res.status(401).json({ message: 'Authentication required' });
    Object.assign(req, { user });
    next();
  };

  function beginChallenge(res: Response, userId: number, channel: Channel) {
    const pending = jwt.sign({ purpose: 'login-2fa', userId, channel }, key, { expiresIn: pendingSeconds });
    res.cookie(pendingCookie, pending, { ...options, maxAge: pendingSeconds * 1000 });
    return res.json({ require_otp: true, user_id: userId, two_factor_channel: channel });
  }

  function pendingChannel(req: Request, userId: number): Channel | undefined {
    const claims = verify(req.cookies?.[pendingCookie], 'login-2fa');
    if (!claims || claims.userId !== userId || !Number.isSafeInteger(userId) || userId < 1) return;
    if (req.body?.channel !== undefined && req.body.channel !== claims.channel) return;
    if (claims.channel === 'email' || claims.channel === 'sms') return claims.channel;
  }

  function complete(res: Response, account: Account) {
    const { id, email } = account;
    const session = jwt.sign({ purpose: 'session', id, email }, key, { expiresIn: sessionSeconds });
    res.clearCookie(pendingCookie, options);
    res.cookie(sessionCookie, session, { ...options, maxAge: sessionSeconds * 1000 });
    return res.json({ user: publicUser(account) });
  }

  const logout: RequestHandler = (_req, res) => {
    res.clearCookie(sessionCookie, options);
    res.clearCookie(pendingCookie, options);
    res.status(204).end();
  };

  return { authenticate, currentIdentity, beginChallenge, pendingChannel, complete, logout };
}