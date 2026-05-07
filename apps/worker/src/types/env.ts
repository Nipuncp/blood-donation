import type postgres from 'postgres';

export interface Env {
  HYPERDRIVE: Hyperdrive;
  NOTIFY_QUEUE: Queue<NotificationMessage>;
  AUTH_MODE: 'clerk' | 'dev';
  CLERK_ISSUER: string;
  ENCRYPTION_KEY: string;
  EXPO_ACCESS_TOKEN?: string;
}

export interface NotificationMessage {
  requestId: number;
  tier: number;
  radiusKm: number;
}

export type AppVariables = {
  userId: string;
  sql: ReturnType<typeof postgres>;
};
