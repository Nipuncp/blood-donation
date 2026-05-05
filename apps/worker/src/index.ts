import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { userRoutes } from './routes/users.js';
import { donorRoutes } from './routes/donors.js';
import { requestRoutes } from './routes/requests.js';
import { dispatchNotificationTier } from './services/notifications.js';
import { getSql } from './db/client.js';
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

app.get('/stats', async (c) => {
  const sql = getSql(c.env);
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

  // Optional safety sweeper — only fires if a cron trigger is configured in
  // wrangler.toml. Currently a no-op placeholder; uncomment the cron block to
  // enable. Useful for re-enqueueing requests stuck in 'open' beyond the last
  // tier (i.e. queue messages were dropped).
  async scheduled(_event: ScheduledEvent, _env: Env): Promise<void> {
    // intentionally empty
  },
};
