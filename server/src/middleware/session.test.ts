import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import type { CookieOptions, Request, Response } from 'express';
import { createSessions, parseCookies } from './session';

const secret = randomBytes(32).toString('hex');
const user = { id: 17, name: 'Test', email: 'test@example.invalid', avatar_url: null, created_at: null };
const options = { httpOnly: true, sameSite: 'lax', secure: true, path: '/' };

function browser() {
  const cookies = new Map<string, { value: string; options: CookieOptions }>();
  const cleared = new Map<string, CookieOptions>();
  const res = {
    cookie(name: string, value: string, options: CookieOptions) {
      cookies.set(name, { value, options });
    },
    clearCookie(name: string, options: CookieOptions) {
      cookies.delete(name);
      cleared.set(name, options);
    },
    json(body: unknown) { return body; },
    status(code: number) { res.statusCode = code; return res; },
    end() {},
  } as unknown as Response;

  function request(body: object = {}) {
    const cookie = Array.from(cookies, ([name, entry]) => `${name}=${entry.value}`).join('; ');
    const req = { headers: { cookie }, body } as Request & { user?: unknown };
    parseCookies(req, res, () => {});
    return req;
  }

  return { cookies, cleared, request, res };
}

test('startup requires a configured signing secret', () => {
  for (const missing of [undefined, '', '  ']) {
    assert.throws(() => createSessions(missing, false), /JWT_SECRET/);
  }
});

test('session round trip exposes only client account fields and a verified identity', () => {
  const sessions = createSessions(secret, true);
  const { cookies, request, res } = browser();
  const account = { ...user, phone: 'private', password_hash: 'private', otp_code: 'private' };
  assert.deepEqual(sessions.complete(res, account), { user });
  assert.deepEqual(cookies.get('session')?.options, { ...options, maxAge: 604800000 });
  const req = request();
  let authenticated = false;
  sessions.authenticate(req, res, () => { authenticated = true; });
  assert.equal(authenticated, true);
  assert.deepEqual(req.user, { id: user.id, email: user.email });
  assert.equal(sessions.pendingChannel(req, user.id), undefined);
});

test('pending login binds the account and channel without authenticating, then clears on completion', () => {
  const sessions = createSessions(secret, true);
  const { cookies, cleared, request, res } = browser();
  assert.deepEqual(sessions.beginChallenge(res, user.id, 'sms'), {
    require_otp: true, user_id: user.id, two_factor_channel: 'sms',
  });
  assert.deepEqual(cookies.get('pending_2fa')?.options, { ...options, maxAge: 300000 });
  assert.equal(cookies.has('session'), false);
  sessions.authenticate(request(), res, () => assert.fail('pending login is not a session'));
  assert.equal(res.statusCode, 401);
  assert.equal(sessions.pendingChannel(request({ channel: 'sms' }), user.id), 'sms');
  assert.equal(sessions.pendingChannel(request({ channel: 'email' }), user.id), undefined);
  assert.equal(sessions.pendingChannel(request(), user.id + 1), undefined);
  assert.equal(sessions.pendingChannel(request(), user.id), 'sms');
  assert.deepEqual(sessions.complete(res, user), { user });
  assert.deepEqual(cleared.get('pending_2fa'), options);
  assert.equal(sessions.pendingChannel(request(), user.id), undefined);
});

test('logout expires both cookies with matching development options and ends the response', () => {
  const sessions = createSessions(secret, false);
  const { cookies, cleared, request, res } = browser();
  sessions.complete(res, user);
  sessions.beginChallenge(res, user.id, 'email');
  assert.equal(cookies.get('session')?.options.secure, false);
  sessions.logout(request(), res, () => assert.fail('logout should finish the request'));
  assert.equal(res.statusCode, 204);
  assert.equal(cookies.size, 0);
  for (const name of ['session', 'pending_2fa']) {
    assert.deepEqual(cleared.get(name), { ...options, secure: false });
  }
});