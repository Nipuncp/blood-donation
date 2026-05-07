import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { decrypt } from '../lib/crypto.js';
import type { Env, AppVariables } from '../types/env.js';

const roleSchema = z.object({
  is_donor: z.boolean(),
  is_recipient: z.boolean(),
});

export const userRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

userRoutes.use('*', requireAuth);

userRoutes.post('/me', async (c) => {
  const clerkUserId = c.get('userId');
  const parsed = roleSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ message: 'Invalid body', issues: parsed.error.issues }, 400);
  const body = parsed.data;
  const sql = c.get('sql');

  const dbT0 = Date.now();
  const [user] = await sql`
    INSERT INTO users (clerk_user_id, is_donor, is_recipient)
    VALUES (${clerkUserId}, ${body.is_donor}, ${body.is_recipient})
    ON CONFLICT (clerk_user_id) DO UPDATE
      SET is_donor = EXCLUDED.is_donor, is_recipient = EXCLUDED.is_recipient
    RETURNING id, clerk_user_id, is_donor, is_recipient
  `;
  console.log('db-timing POST /users/me', { ms: Date.now() - dbT0 });
  return c.json(user);
});

userRoutes.get('/me', async (c) => {
  const clerkUserId = c.get('userId');
  const sql = c.get('sql');
  const dbT0 = Date.now();
  const [user] = await sql`
    SELECT id, clerk_user_id, is_donor, is_recipient, created_at
    FROM users WHERE clerk_user_id = ${clerkUserId}
  `;
  console.log('db-timing GET /users/me', { ms: Date.now() - dbT0 });
  if (!user) return c.json({ message: 'User not found' }, 404);
  return c.json(user);
});

userRoutes.get('/me/requests', async (c) => {
  const clerkUserId = c.get('userId');
  const sql = c.get('sql');
  const rows = await sql`
    SELECT
      br.id,
      br.blood_group,
      br.units,
      br.hospital_name,
      br.urgency,
      br.status,
      br.created_at,
      d.full_name        AS donor_name,
      d.phone_encrypted  AS donor_phone_encrypted,
      d.phone_iv         AS donor_phone_iv,
      h.matched_at       AS matched_at
    FROM blood_requests br
    LEFT JOIN handshakes h
      ON h.request_id = br.id AND h.cancelled_at IS NULL
    LEFT JOIN donors d
      ON d.id = h.donor_id
    WHERE br.recipient_clerk_id = ${clerkUserId}
    ORDER BY br.created_at DESC
  `;

  const requests = await Promise.all(
    rows.map(async (r) => {
      const matched_donor =
        r.donor_phone_encrypted && r.donor_phone_iv
          ? {
              name: r.donor_name as string,
              phone: await decrypt(
                r.donor_phone_encrypted as string,
                r.donor_phone_iv as string,
                c.env.ENCRYPTION_KEY,
              ),
              matched_at: r.matched_at as string,
            }
          : null;
      return {
        id: r.id,
        blood_group: r.blood_group,
        units: r.units,
        hospital_name: r.hospital_name,
        urgency: r.urgency,
        status: r.status,
        created_at: r.created_at,
        matched_donor,
      };
    }),
  );

  return c.json({ requests });
});
