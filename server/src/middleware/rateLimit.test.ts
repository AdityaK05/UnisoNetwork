import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { RateLimit } from './rateLimit';

function fixture() {
  const rows = new Map<string, { requests: number; window_start: Date; expires_at: Date }>();
  const blocked: string[] = [];
  const storage: ConstructorParameters<typeof RateLimit>[1] = {
    async getRateLimit(key) { return rows.get(key) ?? null; },
    async incrementRateLimit(key, window_start, expires_at) {
      const row = rows.get(key);
      if (row && row.expires_at > new Date()) row.requests++;
      else rows.set(key, { requests: 1, window_start, expires_at });
    },
    async deleteRateLimit(key) { rows.delete(key); },
  };
  const limiter = new RateLimit({ windowMs: 60_000, maxRequests: 1, keyGenerator: req => req.path }, storage, {
    async logRateLimit(key) { blocked.push(key); },
  });

  const middleware = limiter.middleware();
  async function request(path: string) {
    const req: Partial<Parameters<typeof middleware>[0]> = {
      path, method: 'POST', ip: '127.0.0.1', headers: { 'x-forwarded-for': '127.0.0.1' },
    };
    const headers: Record<string, string> = {};
    let body: unknown;
    let nextCalls = 0;
    const res = {
      set(values: Record<string, string>) { Object.assign(headers, values); return res; },
      status(code: number) { res.statusCode = code; return res; },
      json(value: unknown) { body = value; return res; },
    } as unknown as Response;
    await middleware(req as Request, res, () => { nextCalls++; });
    return { nextCalls, headers, body, status: res.statusCode, info: req.rateLimit };
  }
  return { limiter, request, rows, blocked, storage };
}

test('the last allowed request consumes the quota; the next is audited and blocked without incrementing', async () => {
  const { request, rows, blocked } = fixture();
  const allowed = await request('/one');
  assert.equal(allowed.nextCalls, 1);
  assert.equal(allowed.info?.remaining, 0);
  assert.equal(allowed.headers['X-RateLimit-Remaining'], '0');
  assert.equal(allowed.headers['X-RateLimit-Limit'], '1');
  assert.deepEqual(blocked, []);

  const denied = await request('/one');
  assert.equal(denied.nextCalls, 0);
  assert.equal(denied.status, 429);
  assert.equal(denied.headers['X-RateLimit-Reset'], allowed.headers['X-RateLimit-Reset']);
  assert.ok(denied.body && typeof denied.body === 'object' && 'retryAfter' in denied.body);
  assert.ok(typeof denied.body.retryAfter === 'number' && denied.body.retryAfter > 0 && denied.body.retryAfter <= 60);
  assert.equal(rows.get('/one')?.requests, 1);
  assert.deepEqual(blocked, ['/one']);
});

test('reset clears only the selected key and expired windows allow requests again', async () => {
  const { limiter, request, rows } = fixture();
  await request('/one');
  await request('/two');
  await limiter.resetRateLimit('/one');
  assert.equal((await request('/one')).nextCalls, 1);
  assert.equal((await request('/two')).status, 429);

  rows.set('/two', { requests: 1, window_start: new Date(0), expires_at: new Date(60_000) });
  assert.equal((await request('/two')).nextCalls, 1);
  assert.equal((await limiter.getRateLimitStatus('/two'))?.remaining, 0);
});

test('storage failures allow the request without reporting an unverified quota', async context => {
  context.mock.method(console, 'error', () => {});
  const fail = async () => { throw new Error('Storage unavailable'); };
  for (const operation of ['getRateLimit', 'incrementRateLimit'] as const) {
    const { limiter, request, storage } = fixture();
    storage[operation] = fail;
    const result = await request('/one');
    assert.equal(result.nextCalls, 1);
    assert.deepEqual(result.headers, {});
    assert.equal(result.info, undefined);
    if (operation === 'getRateLimit') {
      assert.equal(await limiter.getRateLimitStatus('/one'), null);
    }
  }
});