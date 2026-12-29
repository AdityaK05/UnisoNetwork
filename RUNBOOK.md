# UNiSO Operations Runbook

## Architecture
- **Frontend:** Vite + React 18 + TypeScript static build (`dist/public`), deployed on Vercel Hobby (`https://uniso.vercel.app`).
- **Backend API:** Express 4 + TypeScript (`server/app.ts`) running as a Vercel Function via `api/index.ts` (Fluid Compute) OR standalone Node server via `npm start` (`dist/index.js`) on Render/Railway/Docker.
- **Database:** Managed PostgreSQL (`uniso-prod` on Supabase `ap-south-1`, free tier; RLS enabled on all tables with zero public policies so PostgREST/anon access is blocked).

## Health Checks
- `GET /api/health/live` — returns `200 { "status": "live" }` when the HTTP process responds.
- `GET /api/health/ready` — returns `200 { "status": "ready" }` when PostgreSQL responds and `public.users` exists; otherwise `503`.
- `GET /api/health` — alias of readiness check.

## Required Environment Variables
Set separately for Preview and Production on Vercel (or Render/Railway for standalone mode):
- `DATABASE_URL` — TLS PostgreSQL connection string (prefer Supabase transaction/session pooler URL on serverless).
- `JWT_SECRET` — cryptographically random 32+ byte secret. Never commit or reuse across environments.
- `PUBLIC_SITE_URL` — exact HTTPS origin with no trailing slash or path (e.g., `https://uniso.vercel.app`).
- `NODE_ENV` — `production`.
- `SENDGRID_API_KEY`, `FROM_EMAIL` — required for signup OTP, email 2FA, and password reset emails.
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` — optional, required only for SMS OTP/2FA.
- `ADMIN_EMAILS` — optional comma-separated exact lowercase email allowlist for `/api/admin/stats/*`.

## Backups & Restore
1. **Manual snapshot (before schema changes):**
   ```sh
   pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f backup-$(date +%Y%m%d).dump
   ```
2. **Restore test (always into an isolated empty database first):**
   ```sh
   pg_restore --clean --if-exists --no-owner --no-acl -d "$RESTORE_DATABASE_URL" backup-YYYYMMDD.dump
   ```
3. Verify row counts and run `GET /api/health/ready` against the restored copy before switching traffic.

## Schema Migrations
- Production uses explicit, reviewed SQL migrations (`server/db/migrate-*.sql` or Supabase migrations). Startup never runs DDL automatically.
- Additive migrations (such as `server/db/migrate-support.sql`) use `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` and do not drop existing data.

## Rollback Procedure
1. **Application rollback:** Promote the previous `READY` deployment in Vercel (Deployments → Promote to Production) or revert the commit on `main` and redeploy.
2. **Database rollback:** Never re-run empty development bootstrap on a production database. For additive migrations, keep old code compatible with the new table/column; for destructive changes, restore from the pre-migration snapshot.

## Security Incident Checklist
1. **Previously committed `.env` files:** Commit `5846b04` stopped tracking `.env`, `client/.env`, and `server/.env`, but earlier revisions remain in Git history. Rotate any database passwords, JWT secrets, SendGrid keys, Twilio tokens, or third-party API keys that were ever placed in those files.
2. **Suspected session compromise:** Rotate `JWT_SECRET` (immediately invalidates all active session and pending 2FA cookies).
3. **Abuse / rate-limit spikes:** Inspect `audit_logs` for `rate_limit_exceeded` and `otp_locked` events.
4. **Verify Supabase RLS:** Run Supabase Security Advisors after any DDL change to confirm zero public table exposure.

## Free-Tier Limits That Trigger Paid Upgrades
- **Vercel Hobby:** 100 GB bandwidth/mo, 1M edge requests/mo, 1M function invocations/mo; **strictly non-commercial** (commercial use requires Vercel Pro at \$20/mo/seat or Cloudflare Workers/Pages).
- **Supabase Free:** 500 MB DB storage, 2 active projects max, **auto-pauses after 7 days of inactivity** (projects paused > 400 days cannot be restored). Paid Pro removes auto-pause.
- **Render Free (optional standalone backend fallback):** 0.1 CPU / 512 MB RAM, 750 hrs/mo, spins down after 15 min idle (~60s cold start). Render free Postgres expires after 30 days — never use it for persistent data.
- **Railway:** Trial expired on the linked workspace; requires a paid plan (\$5/mo Hobby base) to host new services.
- **Sentry Free Developer:** 5,000 errors/mo, 50 replays/mo, 1 user, 30-day retention.
