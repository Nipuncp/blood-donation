import type { Env, NotificationMessage } from '../types/env.js';
import { getSql } from '../db/client.js';
import { NOTIFICATION_TIERS, COOLDOWN_DAYS } from '../lib/constants.js';

// Producer — enqueue all 4 tiers when a request is created or re-opened.
// Cancellation is implicit: the consumer skips messages whose request is no
// longer in 'open' status, so there's no need to delete queued items.
export async function scheduleNotificationTiers(env: Env, requestId: number) {
  const messages: { body: NotificationMessage; delaySeconds: number }[] = NOTIFICATION_TIERS.map(
    (t, i) => ({
      body: { requestId, tier: i + 1, radiusKm: t.radiusKm },
      delaySeconds: t.delayMinutes * 60,
    }),
  );
  await env.NOTIFY_QUEUE.sendBatch(messages);
}

// Consumer — dispatch a single tier's pushes.
export async function dispatchNotificationTier(
  env: Env,
  msg: NotificationMessage,
): Promise<void> {
  const sql = getSql(env);
  try {
    await dispatch(env, sql, msg);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function dispatch(
  env: Env,
  sql: ReturnType<typeof getSql>,
  msg: NotificationMessage,
): Promise<void> {
  const { requestId, tier, radiusKm } = msg;

  const [request] = await sql`
    SELECT id, blood_group, hospital_name,
           ST_X(hospital_location::geometry) AS lng,
           ST_Y(hospital_location::geometry) AS lat,
           urgency, status
    FROM blood_requests WHERE id = ${requestId}
  `;
  if (!request || request.status !== 'open') return;

  const regionWide = radiusKm >= 9999;

  const donors = await sql`
    SELECT d.id, d.push_token, d.full_name
    FROM donors d
    WHERE d.blood_group = ${request.blood_group}
      AND d.availability = TRUE
      AND d.push_token IS NOT NULL
      AND (d.last_donated_at IS NULL OR d.last_donated_at < NOW() - INTERVAL '${sql(String(COOLDOWN_DAYS))} days')
      AND NOT EXISTS (
        SELECT 1 FROM notifications_log nl
        WHERE nl.donor_id = d.id AND nl.request_id = ${requestId}
      )
      AND (
        ${regionWide} OR
        ST_DWithin(
          d.location::geography,
          ST_SetSRID(ST_MakePoint(${request.lng}, ${request.lat}), 4326)::geography,
          ${radiusKm * 1000}
        )
      )
    ORDER BY ST_Distance(
      d.location::geography,
      ST_SetSRID(ST_MakePoint(${request.lng}, ${request.lat}), 4326)::geography
    )
  `;

  if (donors.length === 0) return;

  const messages = donors
    .filter((d) => isExpoPushToken(d.push_token))
    .map((d) => ({
      to: d.push_token as string,
      title: `Blood needed: ${request.blood_group}`,
      body: `${request.hospital_name} needs ${request.blood_group} blood. Can you help?`,
      data: { requestId, type: 'blood_request' },
      sound: 'default',
    }));

  await sendExpoPush(env, messages);

  await sql`
    INSERT INTO notifications_log (request_id, donor_id, tier)
    SELECT ${requestId}, unnest(${donors.map((d) => d.id)}::int[]), ${tier}
    ON CONFLICT (request_id, donor_id) DO NOTHING
  `;

  await sql`UPDATE blood_requests SET last_tier_radius_km = ${radiusKm} WHERE id = ${requestId}`;
}

function isExpoPushToken(token: unknown): token is string {
  return typeof token === 'string' && /^Expo(?:nent)?PushToken\[.+\]$/.test(token);
}

// Expo's HTTP API accepts up to 100 messages per call.
async function sendExpoPush(env: Env, messages: unknown[]) {
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
    } catch {
      // Individual chunk failure shouldn't block others — Expo will surface
      // delivery errors via receipt API; we don't poll receipts here.
    }
  }
}
