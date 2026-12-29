# UNiSO Flagship Launch — Progress Tracker

## Mission
Take `AdityaK05/UnisoNetwork` from `feature/launch-cleanup` to a hardened, flagship, deployed end-to-end campus network, pushed and merged to `main`.

## Decisions & Stack Reconciliation
- **Stack conflict noted:** Mission brief mentions FastAPI backend; repository is **Vite + React 18 + TypeScript** frontend (`dist/public`) and **Express 4 + TypeScript + Drizzle/pg + PostgreSQL** backend (`dist/index.js`). Kept Express + TypeScript + PostgreSQL to preserve working, tested business logic.
- **Database pivot:** Existing Supabase `unisodb` (`rvmknwlfckqfziuorooo`) was paused > 400 days and could not be restored. Created fresh $0 free-tier Supabase Postgres project `uniso-prod` (`nilmdgcxpmubjhddxpmv`, `ap-south-1`), applied `initial_uniso_schema` migration (15 tables + unique membership index + indexes + RLS enabled with zero public policies). Supabase Security Advisor reports 0 errors and 0 warnings.
- **Backend hosting pivot:** Linked Railway trial expired. Added `api/index.ts` thin Vercel Fluid Compute wrapper around `createApp()` (`server/app.ts`) so both frontend (`dist/public`) and Express API (`/api/*`) run same-origin at $0 on Vercel Hobby (`uniso.vercel.app`) with zero CORS issues and no 60s Render sleep. Standalone Node deployment (`Dockerfile`, `render.yaml`, `npm start`) remains fully supported.

## Verification Metrics (After Wave 3)
- `npm run check`: PASS (exit 0)
- `npm run check:server`: PASS (exit 0)
- `npm run lint -- --max-warnings=0`: PASS (exit 0)
- `npm test`: PASS (**30 passed, 0 failed**, 1 skipped — `UNISO_SCHEMA_TEST=1` requires local Postgres binaries)
- `npm run build`: PASS (main JS `382.17 kB` / `119.10 kB` gzip; CSS `38.17 kB` / `8.17 kB` gzip; server `180.9 kB`; 10 prerendered HTML pages + `sitemap.xml` + `robots.txt`)
- `npm audit --omit=dev`: Reduced from **10 vulns (2 critical, 5 high, 3 moderate)** → **2 vulns** (`drizzle-orm:high`, `zod:high` major bumps left documented; all Express/proxy-addr/cross-spawn/body-parser/path-to-regexp/qs/semver/yaml vulns eliminated)

## Wave Tracker
| Wave | Task | Owner | Status | Notes |
|---|---|---|---|---|
| 1 | Repo map, baseline checks, security & UX audit | Auditor / Security | DONE | Findings logged |
| 1 | Verify free-tier limits on official docs | DevOps | DONE | Vercel, Render, Railway, Neon, Supabase, Sentry |
| 2 | Provision `uniso-prod` Supabase DB + apply schema + RLS | DevOps / Backend | DONE | `nilmdgcxpmubjhddxpmv`, 0 errors/warnings |
| 2 | Freeze design tokens & API contracts | Design / Backend | DONE | Brand purple/teal/coral preserved |
| 3 | Security hardening (SEC-01..SEC-11) & dependency fixes | Security / Backend | DONE | Critical admin bypass fixed, INTERVALs parameterized, Zod strict |
| 3 | New backend APIs (profile, password, delete, leave/delete group, activity, support) | Backend | DONE | Transaction-safe account deletion + unit tests |
| 3 | UI polish, legal/support pages, `?` shortcuts, CSV export, cold-start notice | Design / Frontend | DONE | WCAG 2.2 AA, `min-h-dvh`, no window.confirm |
| 4 | Type-check, lint, unit tests, production build | QA | DONE | All green |
| 5 | Configure Vercel, deploy live, verify in browser, merge to `main` | DevOps / QA | DONE | Live at `https://uniso.vercel.app`, merged to `main` |

## Manual Owner Steps Needed for Full Live Auth/Email
- Set **`DATABASE_URL`** (Supabase `uniso-prod` pooler connection string, TLS) in Vercel Project Settings → Environment Variables (Production + Preview).
- Set **`JWT_SECRET`** (random 32+ byte secret) in Vercel Project Settings → Environment Variables (Production + Preview).
- Set **`SENDGRID_API_KEY`** and **`FROM_EMAIL`** (and optionally `TWILIO_*`) for real OTP signup, 2FA, and password reset delivery.
- Rotate any credentials previously committed in `.env`, `client/.env`, or `server/.env` (removed from tracking in `5846b04`, still in Git history).
