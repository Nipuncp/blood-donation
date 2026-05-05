import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../plugins/auth.js';
import { sql } from '../db/client.js';
import { encrypt, decrypt } from '../lib/crypto.js';
import { BLOOD_GROUPS, COOLDOWN_DAYS } from '../lib/constants.js';

const bloodGroupEnum = z.enum(BLOOD_GROUPS as [string, ...string[]]);

export async function donorRoutes(app: FastifyInstance) {
  // 4.1 POST /donors
  app.post('/', { preHandler: requireAuth }, async (request, reply) => {
    const clerkUserId = request.userId!;
    const body = z.object({
      blood_group: bloodGroupEnum,
      latitude: z.number(),
      longitude: z.number(),
      full_name: z.string().min(1),
      phone: z.string().min(7),
      availability: z.boolean().default(true),
    }).parse(request.body);

    const { encrypted, iv } = encrypt(body.phone);

    // Ensure user row exists (FK target for donors)
    await sql`
      INSERT INTO users (clerk_user_id, is_donor) VALUES (${clerkUserId}, TRUE)
      ON CONFLICT (clerk_user_id) DO UPDATE SET is_donor = TRUE
    `;

    const existing = await sql`SELECT id FROM donors WHERE clerk_user_id = ${clerkUserId}`;
    if (existing.length > 0) {
      const donor = await sql`SELECT id, blood_group, availability, donation_count FROM donors WHERE clerk_user_id = ${clerkUserId}`;
      return reply.send(donor[0]);
    }

    const [donor] = await sql`
      INSERT INTO donors (clerk_user_id, blood_group, location, full_name, phone_encrypted, phone_iv, availability)
      VALUES (
        ${clerkUserId},
        ${body.blood_group},
        ST_SetSRID(ST_MakePoint(${body.longitude}, ${body.latitude}), 4326),
        ${body.full_name},
        ${encrypted},
        ${iv},
        ${body.availability}
      )
      RETURNING id, blood_group, availability, donation_count
    `;

    await sql`UPDATE users SET is_donor = TRUE WHERE clerk_user_id = ${clerkUserId}`;

    return reply.code(201).send(donor);
  });

  // 4.2 PATCH /donors/me/location
  app.patch('/me/location', { preHandler: requireAuth }, async (request, reply) => {
    const clerkUserId = request.userId!;
    const body = z.object({ latitude: z.number(), longitude: z.number() }).parse(request.body);

    const [donor] = await sql`
      UPDATE donors
      SET location = ST_SetSRID(ST_MakePoint(${body.longitude}, ${body.latitude}), 4326)
      WHERE clerk_user_id = ${clerkUserId}
      RETURNING id
    `;
    if (!donor) return reply.notFound('Donor profile not found');
    return reply.send({ ok: true });
  });

  // 4.3 PATCH /donors/me/availability
  app.patch('/me/availability', { preHandler: requireAuth }, async (request, reply) => {
    const clerkUserId = request.userId!;
    const body = z.object({ available: z.boolean() }).parse(request.body);

    const [donor] = await sql`
      UPDATE donors SET availability = ${body.available}
      WHERE clerk_user_id = ${clerkUserId}
      RETURNING id, availability
    `;
    if (!donor) return reply.notFound('Donor profile not found');
    return reply.send(donor);
  });

  // 4.4 GET /donors/me
  app.get('/me', { preHandler: requireAuth }, async (request, reply) => {
    const clerkUserId = request.userId!;
    const [donor] = await sql`
      SELECT
        id, blood_group, availability, donation_count,
        last_donated_at,
        (last_donated_at IS NOT NULL AND last_donated_at > NOW() - INTERVAL '${sql(String(COOLDOWN_DAYS))} days') AS in_cooldown
      FROM donors WHERE clerk_user_id = ${clerkUserId}
    `;
    if (!donor) return reply.notFound('Donor profile not found');
    return reply.send(donor);
  });

  // GET /donors/me/donations (Task 8.2)
  app.get('/me/donations', { preHandler: requireAuth }, async (request, reply) => {
    const clerkUserId = request.userId!;
    const [donor] = await sql`SELECT id FROM donors WHERE clerk_user_id = ${clerkUserId}`;
    if (!donor) return reply.notFound('Donor profile not found');

    const donations = await sql`
      SELECT blood_group, donated_at, request_id
      FROM donations WHERE donor_id = ${donor.id}
      ORDER BY donated_at DESC
    `;
    return reply.send(donations);
  });

  // POST /donors/me/push-token (for notification registration)
  app.post('/me/push-token', { preHandler: requireAuth }, async (request, reply) => {
    const clerkUserId = request.userId!;
    const body = z.object({ token: z.string() }).parse(request.body);
    await sql`UPDATE donors SET push_token = ${body.token} WHERE clerk_user_id = ${clerkUserId}`;
    return reply.send({ ok: true });
  });
}
