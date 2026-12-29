# PostgreSQL development setup

Run commands from the repository root with the project dependencies already available.

## One-time bootstrap

Use only a new, dedicated, empty local development database. Provision it separately
with a normal empty `public` schema (for example, from `template0`). The setup
role needs `CONNECT` and permission to create objects in `public`. Keep other
clients out until setup finishes. The CLI does not create the database or role.

```sh
npm run db:setup -- --empty-development uniso_dev --port 55432
```

The target is always `127.0.0.1`. Omit `--port 55432` for port `5432`.
The optional port must follow the name and be decimal `1` through `65535`
without signs, whitespace or leading zeroes. Names must match
`^[a-z][a-z0-9_]{0,57}_dev$`. The CLI uses node-postgres authentication
(for example, `PGUSER` and securely supplied `PGPASSWORD`), not `DATABASE_URL`
or a dotenv file. It does not take a host, URL or password argument.

Setup runs [schema.sql](schema.sql) followed by [migrate-campus.sql](migrate-campus.sql)
in one transaction. The SQL checks the explicitly selected database against
`current_database()`, takes a transaction advisory lock and rejects extra
non-system schemas, relations, routines or types in `public`, and extensions
other than `plpgsql`. Empty tables still count. An error rolls back the setup;
a second run is supposed to fail. Do not bypass the guard or clear a database
to make setup pass. Check the name, port, role and permissions, or provision a
different empty development database.

## Normal startup

Supply `DATABASE_URL` for the same database, role and port (for example,
`postgresql://dev_user@127.0.0.1:55432/uniso_dev`) and a private, nonempty
`JWT_SECRET` to the application. Use `npm run dev` for each start. `PORT`
controls HTTP (default `5000`), not PostgreSQL. Startup does not apply SQL.
Check `GET /api/health/ready`; it checks for `public.users`, not the entire
schema. A listening server or `GET /api/health/live` is not a schema check.

## Existing databases

There is no supported automatic upgrade path. `npm run db:migrate:server`
intentionally exits with an error. Neither Drizzle push/migrate nor replaying
all SQL files is a substitute for a reviewed migration.

1. Back up and verify restoration to an isolated copy. Compare the actual columns,
   types, defaults, constraints, foreign keys and indexes with the application
   requirements. The historical OTP, password reset, 2FA and polish scripts
   overlap; `IF NOT EXISTS` does not reconcile incompatible definitions.
2. In particular, [migrate-otp.sql](migrate-otp.sql) uses legacy `otp_code`
   and `otp_type`. [migrate-secure-otp.sql](migrate-secure-otp.sql) refuses
   `public.otp_storage.otp_code`. Plan a reviewed transition to the hashed,
   salted, channel- and purpose-specific layout, including handling outstanding
   codes. [simple-otp-migration.sql](simple-otp-migration.sql) is not a converter.
3. The campus script only adds a unique `(group_id, user_id)` index to
   `group_members`. Check for duplicate memberships and verify the definition
   of any same-named index first. The script does not resolve duplicates.
4. Prepare a version-specific migration and rollback plan, rehearse on the
   restored copy with errors fatal, and validate the application before any
   separately approved rollout. The fresh-schema test does not test upgrades.

## Isolated CI smoke test

Use an isolated, single-tenant runner as an unprivileged user, with Node.js
22, project dependencies including `tsx`, and matching PostgreSQL `initdb`,
`pg_ctl`, `postgres` and `psql` binaries on `PATH`. No database service, app
configuration or credentials are needed. The runner must allow local process
creation, a writable temporary directory and an ephemeral IPv4 loopback port.
The temporary server uses trust authentication, so do not run on a shared host.

POSIX shell:

```sh
UNISO_SCHEMA_TEST=1 node --import tsx --test server/src/db/schema.test.ts
```

PowerShell (job-scoped environment):

```powershell
$env:UNISO_SCHEMA_TEST = '1'
node --import tsx --test server/src/db/schema.test.ts
exit $LASTEXITCODE
```

Require exit code zero, **one passed test and zero skips**. Without the exact
opt-in the test skips before allocating a port. It initializes a new cluster,
creates separate sentinel and empty test databases, exercises the real CLI,
checks auth columns and the campus unique index, and verifies nonempty and
repeat-run refusal. It stops its own server and removes its temporary directory
in `finally`. Use an ephemeral runner so forced termination also discards the
test environment.