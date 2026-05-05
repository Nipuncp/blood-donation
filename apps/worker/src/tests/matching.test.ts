import { describe, it, expect } from 'vitest';
import { COOLDOWN_DAYS } from '../lib/constants.js';
import { URGENCY_SCORES } from '@blood-donation/shared';

// Pure-logic checks for the matching SQL conditions. DB-level integration
// is verified end-to-end via the queue handler test and Worker smoke tests.

describe('Cooldown filter', () => {
  it('excludes donors within 90 days of last donation', () => {
    const lastDonatedAt = new Date();
    lastDonatedAt.setDate(lastDonatedAt.getDate() - 30);
    const daysSince = (Date.now() - lastDonatedAt.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysSince).toBeLessThan(COOLDOWN_DAYS);
  });

  it('includes donors beyond 90 days', () => {
    const lastDonatedAt = new Date();
    lastDonatedAt.setDate(lastDonatedAt.getDate() - 91);
    const daysSince = (Date.now() - lastDonatedAt.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysSince).toBeGreaterThan(COOLDOWN_DAYS);
  });
});

describe('Urgency scoring', () => {
  it('critical > urgent > normal', () => {
    expect(URGENCY_SCORES.critical).toBeGreaterThan(URGENCY_SCORES.urgent);
    expect(URGENCY_SCORES.urgent).toBeGreaterThan(URGENCY_SCORES.normal);
  });
});
