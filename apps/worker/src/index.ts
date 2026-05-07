import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { userRoutes } from './routes/users.js';
import { donorRoutes } from './routes/donors.js';
import { requestRoutes } from './routes/requests.js';
import { dispatchNotificationTier } from './services/notifications.js';
import { withSql } from './middleware/withSql.js';
import type { Env, AppVariables, NotificationMessage } from './types/env.js';

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

app.use(
  '*',
  cors({
    origin: '*',
    allowHeaders: ['Content-Type', 'Authorization', 'X-User-Id'],
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  }),
);

app.get('/health', (c) => c.json({ ok: true }));

// Diagnostic: run a trivial query through Hyperdrive with a short connect
// timeout. Returns timing or the error so we can tell if the DB path itself
// is broken (e.g. stale Hyperdrive pool after a Supabase restart).
app.get('/db-ping', async (c) => {
  const { default: postgres } = await import('postgres');
  const sql = postgres(c.env.HYPERDRIVE.connectionString, {
    max: 1,
    prepare: false,
    fetch_types: false,
    connect_timeout: 5,
    idle_timeout: 1,
  });
  const t0 = Date.now();
  try {
    const row = await Promise.race([
      sql`SELECT 1 AS ok, current_database() AS db`.then((rows) => rows[0]),
      new Promise<never>((_, rej) =>
        setTimeout(() => rej(new Error('query timeout 20s')), 20000),
      ),
    ]);
    return c.json({ ok: true, ms: Date.now() - t0, row });
  } catch (e) {
    return c.json(
      {
        ok: false,
        ms: Date.now() - t0,
        error: e instanceof Error ? e.message : String(e),
        stack: e instanceof Error ? e.stack?.split('\n').slice(0, 5) : undefined,
      },
      500,
    );
  } finally {
    c.executionCtx.waitUntil(sql.end({ timeout: 2 }));
  }
});

// All routes that need DB access run through withSql, which creates a
// per-request postgres client and tears it down in waitUntil after the
// response is sent. /health intentionally stays out of this path.
app.use('/stats', withSql);
app.use('/users/*', withSql);
app.use('/donors/*', withSql);
app.use('/requests/*', withSql);

app.get('/stats', async (c) => {
  const sql = c.get('sql');
  const [donations] = await sql`SELECT COUNT(*)::int AS n FROM donations`;
  const [donors] = await sql`SELECT COUNT(*)::int AS n FROM donors`;
  const [fulfilled] = await sql`SELECT COUNT(*)::int AS n FROM blood_requests WHERE status = 'fulfilled'`;
  return c.json({
    total_donations: donations.n,
    total_donors: donors.n,
    requests_fulfilled: fulfilled.n,
  });
});

app.route('/users', userRoutes);
app.route('/donors', donorRoutes);
app.route('/requests', requestRoutes);

export default {
  fetch: app.fetch,

  async queue(batch: MessageBatch<NotificationMessage>, env: Env): Promise<void> {
    for (const msg of batch.messages) {
      try {
        await dispatchNotificationTier(env, msg.body);
        msg.ack();
      } catch (err) {
        console.error('queue dispatch failed', { id: msg.id, err: String(err) });
        msg.retry();
      }
    }
  },

  // Cron-triggered every minute. Runs a trivial query to keep Hyperdrive's
  // connection pool warm — without this, the first query on a cold isolate
  // takes ~8s while postgres.js establishes the socket.
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    const { default: postgres } = await import('postgres');
    const sql = postgres(env.HYPERDRIVE.connectionString, {
      max: 1,
      prepare: false,
      fetch_types: false,
      connect_timeout: 5,
      idle_timeout: 1,
    });
    try {
      await sql`SELECT 1`;
    } catch (e) {
      console.error('warmup query failed', { err: String(e) });
    } finally {
      ctx.waitUntil(sql.end({ timeout: 2 }));
    }
  },
};
