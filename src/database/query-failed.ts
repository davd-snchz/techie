import { PgPreparedQuery } from 'drizzle-orm/pg-core';

/**
 * What a query throws when the database refuses it or does not answer. Drizzle writes the values of the query in
 * its error and Postgres repeats the row in its own, and from there an email would reach the logs. This one
 * replaces both, and only says what failed and why.
 */
export class QueryFailed extends Error {
  override readonly name = 'QueryFailed';
  /** Of Postgres, such as `23505`, or of the connection, such as `ECONNREFUSED`. */
  readonly code: string | undefined;
  readonly constraint: string | undefined;

  constructor(query: string, reason: unknown) {
    const { code, constraint } = (reason ?? {}) as { code?: string; constraint?: string };
    super(`${[code ?? 'no code', constraint].filter(Boolean).join(', ')}: ${query}`);
    this.code = code;
    this.constraint = constraint;
  }
}

export const isQueryFailed = (error: unknown): error is QueryFailed => error instanceof Error && error.name === 'QueryFailed';

type RunQuery = (query: string, values: unknown[], run: () => Promise<unknown>) => Promise<unknown>;

// Drizzle offers no place to change its errors, and every query goes through here, transactions included.
// `logs.test.ts` fails if a new version of Drizzle does it in another way.
const prepared = PgPreparedQuery.prototype as unknown as { queryWithCache: RunQuery };
const runQuery = prepared.queryWithCache;
prepared.queryWithCache = async function (query, values, run) {
  try {
    return await runQuery.call(this, query, values, run);
  } catch (error) {
    // By its name, because Next.js can load this file, and so wrap the queries, more than once.
    if (isQueryFailed(error)) throw error;
    throw new QueryFailed(query, error instanceof Error ? error.cause : undefined);
  }
};
