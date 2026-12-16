import { db } from '@/config/db.config';

/**
 * Centralized query helper over the shared pg.Pool.
 *
 * Contract: callers MUST pass fully schema-qualified SQL
 * (e.g. `SELECT * FROM security.fn_login($1, $2)`).
 * This helper NEVER issues `SET search_path` — pooled connections
 * are not guaranteed to persist a prior session-level SET across
 * calls, so schema-qualifying every statement keeps queries
 * connection-independent.
 */
export async function query<T = unknown>(
  text: string,
  params?: unknown[],
): Promise<T[]> {
  const result = await db.query(text, params);
  return result.rows as T[];
}
