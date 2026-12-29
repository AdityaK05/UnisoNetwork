# UNiSO

UNiSO is a campus network for student groups, forum discussions, events, internships, and shared study links.

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Radix UI (`shadcn/ui` primitives), TanStack Query, Wouter
- **Backend:** Express 4, TypeScript, PostgreSQL (`pg` + Drizzle schema definitions), Zod validation, JWT HttpOnly sessions, PBKDF2-salted OTPs, optional 2FA + backup codes + trusted devices
- **Deployment:** Vercel (static `dist/public` + `api/index.ts` Fluid Compute function) + Supabase PostgreSQL (`uniso-prod`), with standalone Node (`Dockerfile` / `render.yaml`) support preserved

## Core Features
- **Groups:** Browse and filter public groups, create new groups, join and leave with Undo toast, copy group links, creator delete confirmation
- **Forums:** Searchable discussion threads by category with paginated replies and accessible dialogs
- **Events, Internships & Resources:** URL-persisted filters and pagination, density toggle (comfortable/compact), `.ics` calendar export for events, safe formula-escaped CSV export, validated external links
- **Account & Security:** Email/SMS OTP signup verification, sign-in with optional 2FA & recovery backup codes, forgot/reset password, profile editing, password change, recent account activity log, permanent account deletion
- **Startup Essentials:** `Ctrl/Cmd+K` campus search palette, `?` keyboard shortcuts dialog, system-aware light/dark themes with no flash, cold-start connection notice, `/privacy` (draft), `/terms` (draft), `/support` contact form backed by PostgreSQL

## Local Development

Use Node 22+ and PostgreSQL. All commands run from the repository root.

1. Run `npm ci --ignore-scripts`.
2. Copy `.env.example` to `.env` and supply `DATABASE_URL` and a private `JWT_SECRET`.
3. Provision a **new empty development database** following [server/db/README.md](server/db/README.md).
4. Configure `SENDGRID_API_KEY` and `FROM_EMAIL` for email OTP/reset delivery (and `TWILIO_*` for SMS). Missing delivery configuration fails explicitly rather than simulating sends.
5. Run `npm run dev` and open `http://localhost:5000`.

## Verification

```sh
npm run check
npm run check:server
npm run lint -- --max-warnings=0
npm test
npm run build
```

For the full disposable PostgreSQL smoke test on an isolated runner with Postgres binaries on `PATH`, set `UNISO_SCHEMA_TEST=1`.

## Deployment & Operations
See [RUNBOOK.md](RUNBOOK.md) for deployment architecture, required environment variables, backups/restore, rollback steps, and free-tier limits.
