import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!env.dbConfigured) {
    throw new Error('DATABASE_URL is not configured');
  }

  if (!pool) {
    const useSsl =
      env.DATABASE_SSL === true ||
      (env.DATABASE_SSL === 'auto' &&
        (env.NODE_ENV === 'production' ||
          env.DATABASE_URL.includes('sslmode=require') ||
          env.DATABASE_URL.includes('neon.tech') ||
          env.DATABASE_URL.includes('supabase.co')));

    pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });

    pool.on('error', (err) => {
      logger.error('Unexpected PostgreSQL pool error', { message: err.message });
    });
  }

  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDatabaseConnection(): Promise<boolean> {
  if (!env.dbConfigured) return false;
  try {
    await getPool().query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
