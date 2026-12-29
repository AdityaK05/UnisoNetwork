# UNiSO

UNiSO is a campus network for groups, discussion threads, events, internships and shared study links. The application does not seed campus records. Registration links and internship applications open the destination supplied by the publisher. Resource sharing accepts a link, not a file upload.

## Local development

Use Node 24, npm and PostgreSQL. Run commands at the repository root. There is one package manifest and one lockfile.

1. Run `npm ci --ignore-scripts`.
2. Provision a **new empty development database** using [the database guide](server/db/README.md). Do not run bootstrap or Drizzle push against an existing database.
3. Supply `DATABASE_URL` and a private `JWT_SECRET` in your local environment. Use `PUBLIC_SITE_URL` for the browser origin without a path. Local development defaults to port 5000. Never prefix private values with `VITE_`.
4. Configure `SENDGRID_API_KEY` and `FROM_EMAIL` for email verification and password recovery. SMS needs `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM_NUMBER`. Only use approved test recipients in development. Missing delivery configuration is an error, not a simulated send.
5. Run `npm run dev` and open `http://localhost:5000`. Express serves both the API and Vite development middleware. `npm run dev:client` is an alternative frontend process that proxies to port 5000.

## Verification

```sh
npm run check
npm run check:server
npm run lint -- --max-warnings=0
npm test
npm run build
```

By default the database test is skipped. On an isolated runner, put the PostgreSQL binaries on `PATH` and set `UNISO_SCHEMA_TEST=1` for `npm test`. It creates a disposable cluster, validates bootstrap and data persistence, and stops the cluster. Test fixtures are confined to the test process and temporary database.

## Release contract

- Build from the root with `PUBLIC_SITE_URL` set to the canonical HTTPS frontend origin. Publish `dist/public` on Vercel. Verify generated canonical links, preview image and sitemap against that origin.
- Run `npm start` on the separate Node host with `NODE_ENV=production`, `DATABASE_URL` for TLS PostgreSQL, `JWT_SECRET`, `PUBLIC_SITE_URL` and the delivery configuration. Use the same signing secret and database across replicas. A replica has a pool of up to 10 connections; leave database headroom for maintenance and rollouts.
- On the frontend host, proxy `/api/*` to the approved Express host preserving the path, browser origin, cookies and `Set-Cookie`. Never cache API responses. The browser uses same-origin requests. No legacy serverless handlers are required.
- Serve `/` from `index.html` and `/login`, `/signup`, `/forgot-password` and `/reset-password` from their matching generated HTML. Map `/reset-password/:token` to `reset-password.html` without redirecting. Do not put token-bearing URLs in analytics or access logs.
- Rewrite `/groups`, `/my-groups`, `/create-group`, `/forums`, `/resources`, `/events`, `/internships` and `/profile` to `private.html`. Serve static assets directly. Return `404.html` with status 404 for unknown pages. Do not route all pages to the public homepage.
- Check `/api/health/live` and `/api/health/ready` separately. Readiness checks connectivity and the users table, not every migration. Deploy headers for the static origin separately from Express. Confirm HTTPS, report-only CSP and policy headers on the final host.

## Before admitting users

1. Review any previously tracked configuration with the project owner. Removing it from tracking does not remove past revisions. Arrange replacement of any exposed credentials before launch.
2. Verify a backup restore. Rehearse the schema upgrade on an isolated copy and reconcile duplicate memberships without discarding user data. There is no automatic production migration.
3. Verify real email/SMS delivery, sign-up, recovery, sign-in, two-factor flows and sign-out on staging. Check account isolation, moderation and support procedures, rate limits and provider quotas before opening registration.
4. Exercise a full campus workflow with approved content. Verify direct links, keyboard and mobile operation, error reporting, monitoring and alerts. Load-test expected concurrency before selecting replica counts.
5. Keep the previous compatible client and API artifacts. Revert both together if health checks or core flows fail. Database rollback needs its own reviewed plan; never re-run bootstrap as a rollback.