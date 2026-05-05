import Fastify from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import { donorRoutes } from './routes/donors.js';
import { requestRoutes } from './routes/requests.js';
import { userRoutes } from './routes/users.js';
import { startNotificationWorker } from './workers/notification.worker.js';
import { migrate } from './db/migrate.js';
import { sql } from './db/client.js';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-User-Id'],
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
});
await app.register(sensible);

await app.register(userRoutes, { prefix: '/users' });
await app.register(donorRoutes, { prefix: '/donors' });
await app.register(requestRoutes, { prefix: '/requests' });

app.get('/health', async () => ({ ok: true }));

app.get('/stats', async () => {
  const [donations] = await sql`SELECT COUNT(*)::int AS n FROM donations`;
  const [donors] = await sql`SELECT COUNT(*)::int AS n FROM donors`;
  const [fulfilled] = await sql`SELECT COUNT(*)::int AS n FROM blood_requests WHERE status = 'fulfilled'`;
  return {
    total_donations: donations.n,
    total_donors: donors.n,
    requests_fulfilled: fulfilled.n,
  };
});

await migrate();
startNotificationWorker();

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
