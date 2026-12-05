import 'server-only';

import { Pool, type PoolClient, type QueryResultRow } from 'pg';

/**
 * One small pool per server instance.
 *
 * On Netlify every function instance gets its own pool, so `max` is kept
 * low and the production DATABASE_URL must be the provider's *pooled*
 * endpoint (Neon: the `-pooler` host). Cached on globalThis so dev-mode
 * hot reloads do not leak connections.
 */
const globalForPg = globalThis as unknown as { rotasPool?: Pool };

function createPool(): Pool {
  // DATABASE_URL (Neon / any Postgres) or NETLIFY_DB_URL (Netlify Database).
  const connectionString = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;
  if (!connectionString) throw new Error('No database configured (DATABASE_URL / NETLIFY_DB_URL).');
  return new Pool({
    connectionString,
    max: Number(process.env.PG_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
  });
}

export const pool: Pool = globalForPg.rotasPool ?? createPool();
if (process.env.NODE_ENV !== 'production') globalForPg.rotasPool = pool;

export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const res = await pool.query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** Run `fn` inside a transaction; rolls back on any throw. */
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
