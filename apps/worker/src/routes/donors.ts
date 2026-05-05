import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { getSql } from '../db/client.js';
import { encrypt } from '../lib/crypto.js';
import { BLOOD_GROUPS, COOLDOWN_DAYS } from '../lib/constants.js';
import type { Env, AppVariables } from '../types/env.js';

const bloodGroupEnum = z.enum(BLOOD_GROUPS as [string, ...string[]]);

const registerSchema = z.object({
  blood_group: bloodGroupEnum,
  latitude: z.number(),
  longitude: z.number(),
  full_name: z.string().min(1),
  phone: z.string().min(7),
  availability: z.boolean().optional(),
});

const locationSchema = z.object({ latitude: z.number(), longitude: z.number() });
const availabilitySchema = z.object({ available: z.boolean() });
const tokenSchema = z.object({ token: z.string() });

async function parseJson<T>(c: any, schema: z.ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; res: Response }> {
  const parsed = schema.safeParse(await c.req.json());
  if (!parsed.success) return { ok: false, res: c.json({ message: 'Invalid body', issues: parsed.error.issues }, 400) };
  return { ok: true, data: parsed.data };
}

export const donorRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

donorRoutes.use('*', requireAuth);

donorRoutes.post('/', async (c) => {
  const clerkUserId = c.get('userId');
  const r = await parseJson(c, registerSchema);
  if (!r.ok) return r.res;
  const body = r.data;
  const sql = getSql(c.env);

  const { encrypted, iv } = await encrypt(body.phone, c.env.ENCRYPTION_KEY);

  await sql`
    INSERT INTO users (clerk_user_id, is_donor) VALUES (${clerkUserId}, TRUE)
    ON CONFLICT (clerk_user_id) DO UPDATE SET is_donor = TRUE
  `;

  const existing = await sql`SELECT id FROM donors WHERE clerk_user_id = ${clerkUserId}`;
  if (existing.length > 0) {
    const [donor] = await sql`SELECT id, blood_group, availability, donation_count FROM donors WHERE clerk_user_id = ${clerkUserId}`;
    return c.json(donor);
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
      ${body.availability ?? true}
    )
    RETURNING id, blood_group, availability, donation_count
  `;

  await sql`UPDATE users SET is_donor = TRUE WHERE clerk_user_id = ${clerkUserId}`;
  return c.json(donor, 201);
});

donorRoutes.patch('/me/location', async (c) => {
  const clerkUserId = c.get('userId');
  const r = await parseJson(c, locationSchema);
  if (!r.ok) return r.res;
  const sql = getSql(c.env);

  const [donor] = await sql`
    UPDATE donors
    SET location = ST_SetSRID(ST_MakePoint(${r.data.longitude}, ${r.data.latitude}), 4326)
    WHERE clerk_user_id = ${clerkUserId}
    RETURNING id
  `;
  if (!donor) return c.json({ message: 'Donor profile not found' }, 404);
  return c.json({ ok: true });
});

donorRoutes.patch('/me/availability', async (c) => {
  const clerkUserId = c.get('userId');
  const r = await parseJson(c, availabilitySchema);
  if (!r.ok) return r.res;
  const sql = getSql(c.env);

  const [donor] = await sql`
    UPDATE donors SET availability = ${r.data.available}
    WHERE clerk_user_id = ${clerkUserId}
    RETURNING id, availability
  `;
  if (!donor) return c.json({ message: 'Donor profile not found' }, 404);
  return c.json(donor);
});

donorRoutes.get('/me', async (c) => {
  const clerkUserId = c.get('userId');
  const sql = getSql(c.env);
  const [donor] = await sql`
    SELECT
      id, blood_group, availability, donation_count,
      last_donated_at,
      (last_donated_at IS NOT NULL AND last_donated_at > NOW() - INTERVAL '${sql(String(COOLDOWN_DAYS))} days') AS in_cooldown
    FROM donors WHERE clerk_user_id = ${clerkUserId}
  `;
  if (!donor) return c.json({ message: 'Donor profile not found' }, 404);
  return c.json(donor);
});

donorRoutes.get('/me/donations', async (c) => {
  const clerkUserId = c.get('userId');
  const sql = getSql(c.env);
  const [donor] = await sql`SELECT id FROM donors WHERE clerk_user_id = ${clerkUserId}`;
  if (!donor) return c.json({ message: 'Donor profile not found' }, 404);

  const donations = await sql`
    SELECT blood_group, donated_at, request_id
    FROM donations WHERE donor_id = ${donor.id}
    ORDER BY donated_at DESC
  `;
  return c.json(donations);
});

donorRoutes.post('/me/push-token', async (c) => {
  const clerkUserId = c.get('userId');
  const r = await parseJson(c, tokenSchema);
  if (!r.ok) return r.res;
  const sql = getSql(c.env);
  await sql`UPDATE donors SET push_token = ${r.data.token} WHERE clerk_user_id = ${clerkUserId}`;
  return c.json({ ok: true });
});
