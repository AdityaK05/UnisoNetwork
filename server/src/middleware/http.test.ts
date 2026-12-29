import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { apiPolicy, handleError, notFound, productionOrigin, readiness, requestHeaders, securityHeaders } from './http';

function exchange(method = 'GET', headers: Record<string, string> = {}) {
  const req = {
    method, protocol: 'http', hostname: 'localhost',
    get(name: string) { return headers[name.toLowerCase()]; },
  } as Request;
  const output = new Map<string, string>();
  let body: unknown;
  let continued = false;
  const res = {
    setHeader(name: string, value: string) { output.set(name.toLowerCase(), value); },
    removeHeader(name: string) { output.delete(name.toLowerCase()); },
    status(code: number) { res.statusCode = code; return res; },
    json(value: unknown) { body = value; return res; },
  } as unknown as Response;
  function next() { continued = true; }
  return { req, res, next, output, body: () => body, continued: () => continued };
}

test('production uses a configured HTTPS origin', () => {
  assert.equal(productionOrigin('https://campus.example/'), 'https://campus.example');
  assert.throws(() => productionOrigin(undefined), /PUBLIC_SITE_URL/);
});

test('same-origin API mutations require the client marker even without a body', () => {
  const origin = 'https://campus.example';
  const policy = apiPolicy(origin);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const marked = exchange(method, { origin, 'sec-fetch-site': 'same-origin', 'x-uniso-request': '1' });
    policy(marked.req, marked.res, marked.next);
    assert.equal(marked.continued(), true);
    const unmarked = exchange(method, { origin });
    policy(unmarked.req, unmarked.res, unmarked.next);
    assert.equal(unmarked.res.statusCode, 403);
    assert.equal(unmarked.continued(), false);
  }
});

test('development accepts the local browser origin on the proxy port', () => {
  const host = 'localhost:5173';
  const { req, res, next, continued } = exchange('POST', {
    host, origin: `http://${host}`, 'x-uniso-request': '1',
  });
  apiPolicy(undefined)(req, res, next);
  assert.equal(continued(), true);
});

test('API reads are private and receive request IDs and browser policy headers', () => {
  for (const production of [false, true]) {
    const { req, res, next, output, continued } = exchange();
    requestHeaders(req, res, next);
    securityHeaders(production)(req, res, next);
    apiPolicy(undefined)(req, res, next);
    assert.equal(continued(), true);
    assert.match(output.get('x-request-id') ?? '', /^[a-f0-9-]{36}$/);
    assert.equal(output.get('cache-control'), 'private, no-store');
    assert.equal(output.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(output.get('x-frame-options'), 'DENY');
    assert.equal(output.get('x-content-type-options'), 'nosniff');
    assert.ok(output.has('permissions-policy'));
    assert.equal(output.has('strict-transport-security'), production);
    assert.equal(output.has('content-security-policy'), false);
    const policy = output.get('content-security-policy-report-only') ?? '';
    assert.match(policy, /script-src 'self'/);
    assert.doesNotMatch(policy, /unsafe-eval/);
  }
});

test('readiness reflects the supplied check without contacting a database', async () => {
  for (const ready of [true, false]) {
    const { req, res, next, body } = exchange();
    await readiness(async () => ready)(req, res, next);
    assert.equal(res.statusCode, ready ? 200 : 503);
    assert.deepEqual(body(), { status: ready ? 'ready' : 'unavailable' });
  }
});

test('API misses and errors return generic JSON and preserve parser status', () => {
  const { req, res, next, body } = exchange();
  notFound(req, res, next);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(body(), { message: 'Not found' });
  handleError({ status: 413 }, req, res, next);
  assert.equal(res.statusCode, 413);
  handleError(new Error('internal detail'), req, res, next);
  assert.equal(res.statusCode, 500);
  assert.deepEqual(body(), { message: 'Internal server error' });
});