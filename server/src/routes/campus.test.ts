import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Router, type Request, type Response } from 'express';
import { registerCampusRoutes, type CampusStorage } from './campus';

function campus(storage: Partial<CampusStorage>, signedIn = true) {
  const router = Router();
  registerCampusRoutes(router, (req, res, next) => {
    if (!signedIn) {
      res.status(401).json({ message: 'Sign in' });
      return;
    }
    Object.assign(req, { user: { id: 42 } });
    next();
  }, storage as CampusStorage);

  return (method: string, path: string, query = {}, body?: unknown) =>
    new Promise<{ status: number; data: unknown }>((resolve, reject) => {
      let status = 200;
      const request = { method, url: `/api/${path}`, query, body } as Request;
      const response = {
        status(code: number) { status = code; return this; },
        json(data: unknown) { resolve({ status, data }); },
      } as Response;
      router(request, response, error => reject(error ?? new Error(`Missing ${method} ${path}`)));
    });
}

test('all campus routes run the supplied auth middleware first', async () => {
  const request = campus({}, false);
  const paths = ['groups', 'forums', 'forums/8/posts', 'events', 'internships', 'resources', 'companies'];
  for (const method of ['GET', 'POST']) {
    const extra = method === 'GET' ? ['groups/my', 'search'] : ['groups/8/join'];
    for (const path of [...paths, ...extra]) {
      assert.deepEqual(await request(method, path), { status: 401, data: { message: 'Sign in' } });
    }
  }
});

test('lists pass bounded filters and return raw rows, with viewer scope for groups', async () => {
  const request = campus({
    getGroups: async (filters, viewer) => [{ ...filters, viewer, member_count: 3 }],
    getGroupsForUser: async viewer => [{ viewer }],
    getForumThreads: async filters => [{ ...filters, author_name: 'Student', reply_count: 2 }],
    getEvents: async filters => [{ ...filters }],
    getInternships: async filters => [{ ...filters, company_name: 'Studio' }],
    getResources: async filters => [{ ...filters }],
  });
  const defaults = { limit: 25, offset: 0 };
  assert.deepEqual((await request('GET', 'groups')).data, [{ ...defaults, viewer: 42, member_count: 3 }]);
  assert.deepEqual((await request('GET', 'groups/my')).data, [{ viewer: 42 }]);
  assert.deepEqual((await request('GET', 'forums')).data, [{ ...defaults, author_name: 'Student', reply_count: 2 }]);
  const query = { q: ' art ', category: 'design', offset: '10', limit: '100' };
  const filters = { q: 'art', category: 'design', offset: 10, limit: 100 };
  assert.deepEqual((await request('GET', 'events', query)).data, [filters]);
  assert.deepEqual((await request('GET', 'resources', query)).data, [filters]);
  assert.deepEqual((await request('GET', 'internships', query)).data, [{ ...filters, company_name: 'Studio' }]);
});

test('rejects malformed pagination, ambiguous filters, unknown fields and invalid identifiers', async () => {
  const request = campus({});
  for (const query of [
    { limit: '0' }, { limit: '101' }, { limit: '1.5' }, { offset: '-1' }, { offset: '1000001' },
    { q: ['art'] }, { q: 'a'.repeat(201) }, { category: ' ' }, { other: 'field' },
    { category: 'lecture', event_type: 'workshop' },
  ]) {
    assert.equal((await request('GET', 'events', query)).status, 400);
  }
  for (const id of ['0', '1.5', '2147483648']) {
    assert.equal((await request('POST', `groups/${id}/join`)).status, 400);
  }
  assert.equal((await request('GET', 'search')).status, 400);
});

test('group writes use the actor and distinguish successful retries from unavailable groups', async () => {
  const request = campus({
    createGroup: async row => row,
    joinGroup: async (viewer, groupId) => viewer === 42 && groupId === 8,
  });
  const group = { name: 'Studio', description: 'Practice', category: 'art', privacy: 'public' };
  assert.deepEqual((await request('POST', 'groups', {}, group)).data, { ...group, created_by: 42 });
  assert.equal((await request('POST', 'groups', {}, { ...group, privacy: 'private' })).status, 400);
  assert.equal((await request('POST', 'groups', {}, { ...group, created_by: 42 })).status, 400);
  assert.deepEqual(await request('POST', 'groups/8/join'), { status: 200, data: { success: true } });
  assert.deepEqual(await request('POST', 'groups/8/join', {}, {}), { status: 200, data: { success: true } });
  assert.equal((await request('POST', 'groups/9/join')).status, 404);
});

test('group leave and delete scope actions to the authenticated actor', async () => {
  const request = campus({
    leaveGroup: async (viewer, groupId) => viewer === 42 && groupId === 8,
    deleteGroup: async (viewer, groupId) => viewer === 42 && groupId === 8,
  });
  assert.deepEqual(await request('DELETE', 'groups/8/leave'), { status: 200, data: { success: true } });
  assert.equal((await request('DELETE', 'groups/9/leave')).status, 404);
  assert.deepEqual(await request('DELETE', 'groups/8'), { status: 200, data: { success: true } });
  assert.equal((await request('DELETE', 'groups/9')).status, 404);
  assert.equal((await request('DELETE', 'groups/0/leave')).status, 400);
});

test('forum threads and replies use distinct operations and the requested thread ID', async () => {
  const request = campus({
    createForumThread: async row => row,
    createForumReply: async row => row,
    getForumReplies: async (thread_id, limit, offset) => [{ thread_id, limit, offset, author_name: 'Student' }],
  });
  const thread = { title: 'Studio', content: 'Open today?', category: 'art' };
  assert.deepEqual((await request('POST', 'forums', {}, thread)).data, { ...thread, created_by: 42 });
  assert.equal((await request('POST', 'forums', {}, { content: 'Question' })).status, 400);
  assert.deepEqual((await request('POST', 'forums/8/posts', {}, { content: 'Yes' })).data,
    { content: 'Yes', thread_id: 8, created_by: 42 });
  assert.deepEqual((await request('GET', 'forums/8/posts', { offset: '2' })).data,
    [{ thread_id: 8, limit: 25, offset: 2, author_name: 'Student' }]);
});

test('resources accept only HTTP(S) links with the authenticated poster', async () => {
  const request = campus({ createResource: async row => row });
  const resource = {
    title: 'Guide', resource_url: 'https://example.org/guide', description: 'Reference',
    resource_type: 'link', category: 'art',
  };
  assert.deepEqual((await request('POST', 'resources', {}, resource)).data, { ...resource, posted_by: 42 });
  for (const change of [{ resource_url: 'ftp://example.org' }, { resource_url: '/guide' },
    { resource_type: 'pdf' }, { posted_by: 42 }]) {
    assert.equal((await request('POST', 'resources', {}, { ...resource, ...change })).status, 400);
  }
});

test('storage failures return a generic error, never an empty collection', async () => {
  const request = campus({ getEvents: async () => { throw new Error('internal details'); } });
  assert.deepEqual(await request('GET', 'events'), { status: 500, data: { message: 'Campus request failed' } });
});