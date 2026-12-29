#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';

async function bootstrap(database, port) {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  const campus = await readFile(new URL('./migrate-campus.sql', import.meta.url), 'utf8');
  const client = new pg.Client({ host: '127.0.0.1', port, database, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    try {
      await client.query("SELECT pg_catalog.set_config('uniso.bootstrap_database', $1, true)", [database]);
      await client.query(schema);
      await client.query(campus);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    await client.end();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , flag, database, portFlag, port] = process.argv;
  const validPort = process.argv.length === 4 || (
    process.argv.length === 6 && portFlag === '--port' && /^[1-9][0-9]{0,4}$/.test(port) && Number(port) <= 65535
  );
  if (flag !== '--empty-development' || !/^[a-z][a-z0-9_]{0,57}_dev$/.test(database) || !validPort) {
    console.error('Usage: node server/db/setup.js --empty-development <database_dev> [--port <1-65535>]');
    process.exitCode = 1;
  } else {
    bootstrap(database, port === undefined ? 5432 : Number(port)).then(
      () => console.log('Empty development schema created.'),
      () => {
        console.error('Bootstrap failed. Check the local target, permissions and empty database requirements in server/db/README.md.');
        process.exitCode = 1;
      },
    );
  }
}
