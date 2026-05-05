import { describe, it, expect, vi } from 'vitest';
import { scheduleNotificationTiers } from '../services/notifications.js';
import { NOTIFICATION_TIERS } from '../lib/constants.js';
import type { Env } from '../types/env.js';

describe('scheduleNotificationTiers', () => {
  it('enqueues 4 messages with the configured tier delays', async () => {
    const sendBatch = vi.fn().mockResolvedValue(undefined);
    const env = { NOTIFY_QUEUE: { sendBatch } } as unknown as Env;

    await scheduleNotificationTiers(env, 42);

    expect(sendBatch).toHaveBeenCalledTimes(1);
    const messages = sendBatch.mock.calls[0][0] as Array<{
      body: { requestId: number; tier: number; radiusKm: number };
      delaySeconds: number;
    }>;

    expect(messages).toHaveLength(NOTIFICATION_TIERS.length);
    messages.forEach((m, i) => {
      expect(m.body.requestId).toBe(42);
      expect(m.body.tier).toBe(i + 1);
      expect(m.body.radiusKm).toBe(NOTIFICATION_TIERS[i].radiusKm);
      expect(m.delaySeconds).toBe(NOTIFICATION_TIERS[i].delayMinutes * 60);
    });
  });
});
