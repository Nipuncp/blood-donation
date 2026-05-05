import { useMemo } from 'react';
import { useAuth } from './auth';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

// When the worker is deployed with AUTH_MODE="clerk", callers must supply a
// Clerk JWT via `token`. With AUTH_MODE="dev", `userId` is sent as X-User-Id
// (matches the legacy Fastify API and current dev-mode auth.tsx).
export async function apiFetch<T>(
  userId: string | null,
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, ...rest } = options;
  const hasBody = rest.body !== undefined && rest.body !== null;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(userId ? { 'X-User-Id': userId } : {}),
      ...rest.headers,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export function useApi() {
  const { userId } = useAuth();
  return useMemo(
    () => ({
      request: <T>(path: string, options: RequestInit = {}) => apiFetch<T>(userId, path, options),
    }),
    [userId],
  );
}
