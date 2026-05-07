import postgres from 'postgres';
import type { Env } from '../types/env.js';

// Standalone helper for code paths that don't go through the Hono middleware
// (e.g. the queue consumer). HTTP routes use the `withSql` middleware which
// also handles teardown via `sql.end()` in waitUntil.
//
// IMPORTANT: callers MUST call `await sql.end({ timeout: 5 })` in a finally
// block to release the socket. Workers forbid sharing postgres.js clients
// across requests — never cache this at module scope.
export function getSql(env: Env) {
  return postgres(env.HYPERDRIVE.connectionString, {
    max: 5,
    prepare: false,
    fetch_types: false,
  });
}
