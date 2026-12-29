import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';

process.env.DATABASE_URL ??= 'postgresql://unused:unused@127.0.0.1:5432/unused';

async function loadRouter() {
  return (await import('./adminStats')).default;
}

function invoke(
  router: Awaited<ReturnType<typeof loadRouter>>,
  path: string,
  user?: { id: number; email: string; isAdmin?: boolean },
  query: Record<string, string> = {},
) {
  return new Promise<{ status: number; data: unknown }>((resolve, reject) => {
    let status = 200;
    const req = {
      method: 'GET',
      url: path,
      path,
      query,
      headers: {},
      ip: '127.0.0.1',
      socket: { remoteAddress: '127.0.0.1' },
      user,
    } as unknown as Request;
    const res = {
      status(code: number) { status = code; return this; },
      json(data: unknown) { resolve({ status, data }); return this; },
    } as unknown as Response;
    router(req, res, error => reject(error ?? new Error(`Unhandled ${path}`)));
  });
}

test('admin stats rejects emails containing admin unless explicitly listed in ADMIN_EMAILS', async () => {
  const router = await loadRouter();
  const prev = process.env.ADMIN_EMAILS;
  try {
    process.env.ADMIN_EMAILS = 'ops@uniso.example';
    assert.equal((await invoke(router, '/otp')).status, 401);
    assert.equal((await invoke(router, '/otp', { id: 1, email: 'myadmin@example.com', isAdmin: true })).status, 403);
    assert.equal((await invoke(router, '/security', { id: 2, email: 'admin@other.example' })).status, 403);

    process.env.ADMIN_EMAILS = '';
    assert.equal((await invoke(router, '/overview', { id: 3, email: 'admin@uniso.example' })).status, 403);
    assert.equal((await invoke(router, '/overview', { id: 4, email: '' })).status, 403);
  } finally {
    if (prev === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = prev;
  }
});

test('admin stats validates hours query parameter on security and overview routes', async () => {
  const router = await loadRouter();
  const prev = process.env.ADMIN_EMAILS;
  try {
    process.env.ADMIN_EMAILS = 'ops@uniso.example';
    assert.equal((await invoke(router, '/security', { id: 1, email: 'OPS@uniso.example' }, { hours: '999' })).status, 400);
    assert.equal((await invoke(router, '/overview', { id: 1, email: 'OPS@uniso.example' }, { hours: 'abc' })).status, 400);
  } finally {
    if (prev === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = prev;
  }
});
