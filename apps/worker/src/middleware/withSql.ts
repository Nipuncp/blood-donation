import type { MiddlewareHandler } from 'hono';
import postgres from 'postgres';
import type { Env, AppVariables } from '../types/env.js';

// Create a postgres.js client per request and tear it down via waitUntil after
// the response is sent. This is the pattern Cloudflare Hyperdrive recommends:
// the client itself is cheap to create, Hyperdrive pools real connections at
// the edge, and explicit `sql.end()` releases the socket so it doesn't pin a
// pool slot. We MUST NOT cache the client across requests — the underlying
// TCP socket is a per-request I/O object that Workers will refuse to share.
export const withSql: MiddlewareHandler<{ Bindings: Env; Variables: AppVariables }> = async (
  c,
  next,
) => {
  const sql = postgres(c.env.HYPERDRIVE.connectionString, {
    max: 5,
    prepare: false,
    fetch_types: false,
  });
  c.set('sql', sql);
  try {
    await next();
  } finally {
    c.executionCtx.waitUntil(sql.end({ timeout: 5 }));
  }
};
