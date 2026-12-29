import type { Request, RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { PostgreSQLStorage } from '../../storage';

export type CampusStorage = Pick<PostgreSQLStorage,
  | 'getGroups' | 'getGroupsForUser' | 'createGroup' | 'joinGroup' | 'leaveGroup' | 'deleteGroup'
  | 'getForumThreads' | 'createForumThread' | 'getForumReplies' | 'createForumReply'
  | 'getEvents' | 'createEvent' | 'getInternships' | 'createInternship'
  | 'getCompanies' | 'createCompany' | 'getResources' | 'createResource' | 'searchContent'
>;

const text = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\0]+$/);
const id = z.number().int().positive().max(2147483647);
const decimal = z.string().max(10).regex(/^(0|[1-9]\d*)$/).transform(Number);
const limit = decimal.pipe(z.number().int().min(1).max(100));
const page = z.object({
  limit: limit.default('25'),
  offset: decimal.pipe(z.number().int().min(0).max(1000000)).default('0'),
}).strict();
const category = text(50);
const queryText = text(200);
const list = page.extend({ q: queryText.optional(), category: category.optional() });
const empty = z.object({}).strict();
const request = z.object({ params: empty, query: empty, body: empty.default({}) });
const byId = request.extend({ params: z.object({ id: decimal.pipe(id) }).strict() });
const title = text(200);
const description = text(10000);
const content = text(20000);
const url = text(2048).url().regex(/^https?:\/\/[^\s\\]+$/i);
const date = z.union([z.string().date(), z.string().datetime({ offset: true, local: true })])
  .transform(value => new Date(value)).pipe(z.date());

const group = z.object({
  name: text(100), description, category, privacy: z.literal('public'),
}).strict();
const thread = z.object({ title, content, category }).strict();
const reply = z.object({ content }).strict();
const resource = z.object({
  title, resource_url: url, description, resource_type: z.literal('link'), category,
}).strict();
const event = z.object({
  title, description, event_date: date, location: text(100), event_type: category,
  organizer: text(100), registration_link: url.optional(), max_participants: id.optional(),
}).strict();
const internship = z.object({
  role: text(100), company_id: id, location: text(100), type: category, domain: category,
  description, requirements: text(10000).optional(), salary_range: text(100).optional(),
  apply_link: url, deadline: date.optional(), logo: text(2048).optional(), company_color: text(50).optional(),
}).strict();
const company = z.object({
  name: text(100), logo_url: url.optional(), website: url.optional(), description: description.optional(),
}).strict();

function handle<Schema extends z.ZodTypeAny>(
  schema: Schema,
  run: (input: z.output<Schema>, userId: number) => Promise<unknown>
): RequestHandler {
  return async (req: Request & { user?: { id?: unknown } }, res) => {
    const actor = id.safeParse(req.user?.id);
    if (!actor.success) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }
    const input = schema.safeParse({ params: req.params, query: req.query, body: req.body });
    if (!input.success) {
      res.status(400).json({ message: 'Invalid campus request' });
      return;
    }
    try {
      const result = await run(input.data, actor.data);
      if (result == null) {
        res.status(404).json({ message: 'Not found' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ message: 'Campus request failed' });
    }
  };
}

export function registerCampusRoutes(app: Router, authMiddleware: RequestHandler, storage: CampusStorage) {
  const groups = list.extend({ privacy: z.enum(['public', 'private']).optional() });
  app.get('/api/groups', authMiddleware, handle(request.extend({ query: groups }),
    ({ query }, userId) => storage.getGroups(query, userId)));
  app.get('/api/groups/my', authMiddleware, handle(request.extend({ query: groups }),
    ({ query }, userId) => storage.getGroupsForUser(userId, query)));
  app.post('/api/groups', authMiddleware, handle(request.extend({ body: group }),
    ({ body }, userId) => storage.createGroup({ ...body, created_by: userId })));
  app.post('/api/groups/:id/join', authMiddleware, handle(byId, async ({ params }, userId) => {
    const joined = await storage.joinGroup(userId, params.id);
    return joined ? { success: true } : null;
  }));
  app.delete('/api/groups/:id/leave', authMiddleware, handle(byId, async ({ params }, userId) => {
    const left = await storage.leaveGroup(userId, params.id);
    return left ? { success: true } : null;
  }));
  app.delete('/api/groups/:id', authMiddleware, handle(byId, async ({ params }, userId) => {
    const deleted = await storage.deleteGroup(userId, params.id);
    return deleted ? { success: true } : null;
  }));

  app.get('/api/forums', authMiddleware, handle(request.extend({ query: list }),
    ({ query }) => storage.getForumThreads(query)));
  app.post('/api/forums', authMiddleware, handle(request.extend({ body: thread }),
    ({ body }, userId) => storage.createForumThread({ ...body, created_by: userId })));
  app.get('/api/forums/:id/posts', authMiddleware, handle(byId.extend({ query: page }),
    ({ params, query }) => storage.getForumReplies(params.id, query.limit, query.offset)));
  app.post('/api/forums/:id/posts', authMiddleware, handle(byId.extend({ body: reply }),
    ({ params, body }, userId) => storage.createForumReply({ ...body, thread_id: params.id, created_by: userId })));

  const resources = list.extend({ resource_type: category.optional() });
  app.get('/api/resources', authMiddleware, handle(request.extend({ query: resources }),
    ({ query }) => storage.getResources(query)));
  app.post('/api/resources', authMiddleware, handle(request.extend({ body: resource }),
    ({ body }, userId) => storage.createResource({ ...body, posted_by: userId })));

  const events = list.extend({ event_type: category.optional() })
    .refine(filters => !filters.category || !filters.event_type || filters.category === filters.event_type);
  app.get('/api/events', authMiddleware, handle(request.extend({ query: events }),
    ({ query }) => storage.getEvents(query)));
  app.post('/api/events', authMiddleware, handle(request.extend({ body: event }),
    ({ body }, userId) => storage.createEvent({ ...body, created_by: userId })));

  const internships = list.extend({ type: category.optional(), domain: category.optional(), location: text(100).optional() })
    .refine(filters => !filters.category || !filters.domain || filters.category === filters.domain);
  app.get('/api/internships', authMiddleware, handle(request.extend({ query: internships }),
    ({ query }) => storage.getInternships(query)));
  app.post('/api/internships', authMiddleware, handle(request.extend({ body: internship }),
    ({ body }, userId) => storage.createInternship({ ...body, created_by: userId })));

  const companies = page.extend({ q: queryText.optional() });
  app.get('/api/companies', authMiddleware, handle(request.extend({ query: companies }),
    ({ query }) => storage.getCompanies(query)));
  app.post('/api/companies', authMiddleware, handle(request.extend({ body: company }),
    ({ body }) => storage.createCompany(body)));

  const search = page.extend({
    q: queryText, type: z.enum(['internships', 'events', 'resources']).optional(), limit: limit.default('20'),
  });
  app.get('/api/search', authMiddleware, handle(request.extend({ query: search }),
    ({ query }) => storage.searchContent(query.q, query.type, query.limit, query.offset)));
}