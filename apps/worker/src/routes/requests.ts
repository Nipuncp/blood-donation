import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { decrypt } from '../lib/crypto.js';
import { scheduleNotificationTiers } from '../services/notifications.js';
import { BLOOD_GROUPS, COOLDOWN_DAYS, MATCH_CANCEL_WINDOW_MINUTES } from '../lib/constants.js';
import type { Env, AppVariables } from '../types/env.js';

const bloodGroupEnum = z.enum(BLOOD_GROUPS as [string, ...string[]]);

const createSchema = z.object({
  blood_group: bloodGroupEnum,
  units: z.number().int().positive(),
  hospital_name: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  urgency: z.enum(['critical', 'urgent', 'normal']),
});

const statusSchema = z.object({ status: z.enum(['fulfilled', 'unfulfilled']) });
const idParam = z.object({ id: z.coerce.number() });

export const requestRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

requestRoutes.use('*', requireAuth);

requestRoutes.post('/', async (c) => {
  const clerkUserId = c.get('userId');
  const parsed = createSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ message: 'Invalid body', issues: parsed.error.issues }, 400);
  const body = parsed.data;
  const sql = c.get('sql');

  await sql`
    INSERT INTO users (clerk_user_id, is_recipient) VALUES (${clerkUserId}, TRUE)
    ON CONFLICT (clerk_user_id) DO UPDATE SET is_recipient = TRUE
  `;

  const [req] = await sql`
    INSERT INTO blood_requests (recipient_clerk_id, blood_group, units, hospital_name, hospital_location, urgency)
    VALUES (
      ${clerkUserId},
      ${body.blood_group},
      ${body.units},
      ${body.hospital_name},
      ST_SetSRID(ST_MakePoint(${body.longitude}, ${body.latitude}), 4326),
      ${body.urgency}
    )
    RETURNING id, blood_group, units, hospital_name, urgency, status, created_at
  `;

  // Queue the notification tiers in the background so the user gets a fast
  // 201 — they don't need to wait for the queue write to be confirmed.
  c.executionCtx.waitUntil(
    scheduleNotificationTiers(c.env, req.id).catch((e) =>
      console.error('scheduleNotificationTiers failed', { id: req.id, err: String(e) }),
    ),
  );
  return c.json(req, 201);
});

// Visibility radius matches the request's current notification tier (last_tier_radius_km), expanding over time.
// Freshly-created requests (radius=0) are visible within 5km — the first tier — to avoid a gap before the worker fires.
requestRoutes.get('/open', async (c) => {
  const clerkUserId = c.get('userId');
  const sql = c.get('sql');
  const [donor] = await sql`
    SELECT blood_group, location FROM donors WHERE clerk_user_id = ${clerkUserId}
  `;
  if (!donor) return c.json({ message: 'Register as a donor first' }, 400);
  if (!donor.location) return c.json({ message: 'Donor location missing — please re-register' }, 400);

  const rows = await sql`
    SELECT
      r.id, r.blood_group, r.units, r.hospital_name, r.urgency, r.created_at,
      CASE r.urgency
        WHEN 'critical' THEN 100
        WHEN 'urgent'   THEN 60
        ELSE                 20
      END AS urgency_score,
      ROUND(
        (ST_Distance(
          d.location::geography,
          r.hospital_location::geography
        ) / 1000)::numeric,
        1
      ) AS distance_km
    FROM blood_requests r
    JOIN donors d ON d.clerk_user_id = ${clerkUserId}
    WHERE r.status = 'open'
      AND r.blood_group = d.blood_group
      AND (
        GREATEST(r.last_tier_radius_km, 5) >= 9999
        OR ST_DWithin(
             d.location::geography,
             r.hospital_location::geography,
             GREATEST(r.last_tier_radius_km, 5) * 1000
           )
      )
    ORDER BY urgency_score DESC, distance_km ASC, r.created_at ASC
  `;
  return c.json(rows);
});

requestRoutes.get('/:id', async (c) => {
  const parsed = idParam.safeParse({ id: c.req.param('id') });
  if (!parsed.success) return c.json({ message: 'Invalid id' }, 400);
  const sql = c.get('sql');
  const [req] = await sql`
    SELECT id, blood_group, units, hospital_name, urgency, status, created_at
    FROM blood_requests WHERE id = ${parsed.data.id}
  `;
  if (!req) return c.json({ message: 'Request not found' }, 404);
  return c.json(req);
});

requestRoutes.patch('/:id/status', async (c) => {
  const clerkUserId = c.get('userId');
  const parsedId = idParam.safeParse({ id: c.req.param('id') });
  if (!parsedId.success) return c.json({ message: 'Invalid id' }, 400);
  const parsedBody = statusSchema.safeParse(await c.req.json());
  if (!parsedBody.success) return c.json({ message: 'Invalid body' }, 400);
  const id = parsedId.data.id;
  const body = parsedBody.data;
  const sql = c.get('sql');

  const [req] = await sql`
    SELECT id, status, recipient_clerk_id, last_tier_radius_km FROM blood_requests WHERE id = ${id}
  `;
  if (!req) return c.json({ message: 'Request not found' }, 404);
  if (req.recipient_clerk_id !== clerkUserId) return c.json({ message: 'Not your request' }, 403);

  await sql`UPDATE blood_requests SET status = ${body.status} WHERE id = ${id}`;

  if (body.status === 'unfulfilled' && req.status === 'matched') {
    await sql`UPDATE blood_requests SET status = 'open' WHERE id = ${id}`;
    await scheduleNotificationTiers(c.env, id);
  }

  return c.json({ ok: true });
});

requestRoutes.post('/:id/accept', async (c) => {
  const clerkUserId = c.get('userId');
  const parsed = idParam.safeParse({ id: c.req.param('id') });
  if (!parsed.success) return c.json({ message: 'Invalid id' }, 400);
  const id = parsed.data.id;
  const sql = c.get('sql');

  const [donor] = await sql`
    SELECT id, full_name, phone_encrypted, phone_iv, blood_group
    FROM donors
    WHERE clerk_user_id = ${clerkUserId}
      AND availability = TRUE
      AND (last_donated_at IS NULL OR last_donated_at < NOW() - INTERVAL '${sql(String(COOLDOWN_DAYS))} days')
  `;
  if (!donor) return c.json({ message: 'You are not eligible to donate right now' }, 403);

  const [req] = await sql`
    SELECT id, status, blood_group, units, hospital_name, recipient_clerk_id,
           ST_X(hospital_location::geometry) AS lng,
           ST_Y(hospital_location::geometry) AS lat
    FROM blood_requests WHERE id = ${id}
  `;
  if (!req) return c.json({ message: 'Request not found' }, 404);
  if (req.status !== 'open') return c.json({ message: 'This request has already been matched' }, 409);
  if (req.blood_group !== donor.blood_group) return c.json({ message: 'Blood group mismatch' }, 400);

  await sql`UPDATE blood_requests SET status = 'matched' WHERE id = ${id}`;
  await sql`INSERT INTO handshakes (request_id, donor_id) VALUES (${id}, ${donor.id})`;
  // No explicit cancel: queued tier consumers see status='matched' and skip.

  const donorPhone = await decrypt(donor.phone_encrypted, donor.phone_iv, c.env.ENCRYPTION_KEY);

  return c.json({
    matched: true,
    donor: { name: donor.full_name, phone: donorPhone },
    request: {
      hospital_name: req.hospital_name,
      latitude: req.lat,
      longitude: req.lng,
      units: req.units,
      blood_group: req.blood_group,
    },
  });
});

requestRoutes.post('/:id/cancel-match', async (c) => {
  const clerkUserId = c.get('userId');
  const parsed = idParam.safeParse({ id: c.req.param('id') });
  if (!parsed.success) return c.json({ message: 'Invalid id' }, 400);
  const id = parsed.data.id;
  const sql = c.get('sql');

  const [donor] = await sql`SELECT id FROM donors WHERE clerk_user_id = ${clerkUserId}`;
  if (!donor) return c.json({ message: 'Donor profile not found' }, 403);

  const [handshake] = await sql`
    SELECT id, matched_at FROM handshakes WHERE request_id = ${id} AND donor_id = ${donor.id} AND cancelled_at IS NULL
  `;
  if (!handshake) return c.json({ message: 'No active match found' }, 404);

  const matchedAt = new Date(handshake.matched_at);
  const elapsedMinutes = (Date.now() - matchedAt.getTime()) / 60000;
  if (elapsedMinutes > MATCH_CANCEL_WINDOW_MINUTES) {
    return c.json({ message: `Cancellation window of ${MATCH_CANCEL_WINDOW_MINUTES} minutes has passed` }, 403);
  }

  await sql`UPDATE handshakes SET cancelled_at = NOW() WHERE id = ${handshake.id}`;
  await sql`UPDATE blood_requests SET status = 'open' WHERE id = ${id}`;
  await scheduleNotificationTiers(c.env, id);

  return c.json({ ok: true, message: 'Match cancelled. Resuming notifications.' });
});

requestRoutes.post('/:id/complete', async (c) => {
  const clerkUserId = c.get('userId');
  const parsed = idParam.safeParse({ id: c.req.param('id') });
  if (!parsed.success) return c.json({ message: 'Invalid id' }, 400);
  const id = parsed.data.id;
  const sql = c.get('sql');

  const [donor] = await sql`SELECT id, blood_group FROM donors WHERE clerk_user_id = ${clerkUserId}`;
  if (!donor) return c.json({ message: 'Donor profile not found' }, 403);

  const [handshake] = await sql`
    SELECT id FROM handshakes WHERE request_id = ${id} AND donor_id = ${donor.id} AND cancelled_at IS NULL
  `;
  if (!handshake) return c.json({ message: 'No active match for this request' }, 403);

  await sql`
    UPDATE donors
    SET last_donated_at = NOW(), donation_count = donation_count + 1
    WHERE id = ${donor.id}
  `;
  await sql`
    INSERT INTO donations (donor_id, request_id, blood_group)
    VALUES (${donor.id}, ${id}, ${donor.blood_group})
  `;
  await sql`UPDATE blood_requests SET status = 'fulfilled' WHERE id = ${id}`;

  return c.json({ ok: true, message: 'Donation recorded. You are in cooldown for 90 days.' });
});
