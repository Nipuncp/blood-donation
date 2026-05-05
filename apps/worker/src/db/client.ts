import postgres from 'postgres';
import type { Env } from '../types/env.js';

// One connection pool per Worker isolate. `prepare: false` is required for
// Supabase's pgbouncer (transaction pooling mode), which Hyperdrive front-ends.
let cached: ReturnType<typeof postgres> | null = null;

export function getSql(env: Env) {
  if (cached) return cached;
  cached = postgres(env.HYPERDRIVE.connectionString, {
    max: 5,
    prepare: false,
    fetch_types: false,
  });
  return cached;
}
