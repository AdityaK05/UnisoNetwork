import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../../shared/schema';
import dotenv from 'dotenv';

if (!process.env.NODE_ENV || process.env.NODE_ENV === 'development') {
  dotenv.config({ quiet: true });
}

const connectionString = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || process.env.POSTGRES_PRISMA_URL?.trim();
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const isProduction = process.env.NODE_ENV === 'production';
const sslEnabled = isProduction && process.env.DATABASE_SSL !== 'false';
const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false';
const poolMax = Number.parseInt(process.env.DATABASE_POOL_MAX ?? '', 10);

export const pool = new Pool({
  connectionString,
  ssl: sslEnabled ? { rejectUnauthorized } : false,
  max: Number.isInteger(poolMax) && poolMax >= 1 && poolMax <= 20 ? poolMax : (process.env.VERCEL ? 5 : 10),
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  statement_timeout: 10_000,
  query_timeout: 12_000,
  idle_in_transaction_session_timeout: 15_000,
});

pool.on('error', () => console.error('Idle PostgreSQL connection failed'));

export const db = drizzle(pool, { schema });
export default pool;

export async function testConnection(): Promise<boolean> {
  try {
    const result = await pool.query<{ ready: boolean }>(
      "SELECT to_regclass('public.users') IS NOT NULL AS ready",
    );
    return result.rows[0]?.ready === true;
  } catch {
    return false;
  }
}
