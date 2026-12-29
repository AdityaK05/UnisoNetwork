import { pathToFileURL } from 'node:url';
import pg from 'pg';

export default async function testDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return false;
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    await client.query('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  testDatabase().catch(() => false).then(passed => { process.exitCode = passed ? 0 : 1; });
}
