import { useMemo, useRef, useEffect } from 'react';
import { useAuth as useClerkAuth } from '@clerk/clerk-expo';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
const REQUEST_TIMEOUT_MS = 30_000;

export type TokenGetter = () => Promise<string | null>;

export async function apiFetch<T>(
  getToken: TokenGetter | null,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const t0 = Date.now();
  console.log('[api]', path, 'start');

  let token: string | null = null;
  try {
    token = getToken ? await getToken() : null;
  } catch (e) {
    console.warn('[api]', path, 'getToken failed', e);
    throw e;
  }
  console.log('[api]', path, 'token len', token?.length ?? 0, 'in', Date.now() - t0, 'ms');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const hasBody = options.body !== undefined && options.body !== null;
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    console.log('[api]', path, res.status, 'in', Date.now() - t0, 'ms');

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message ?? `HTTP ${res.status}`);
    }

    return (await res.json()) as T;
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') {
      throw new Error(`Request to ${path} timed out after ${REQUEST_TIMEOUT_MS}ms`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// Returns a STABLE object that survives re-renders. Clerk's `getToken` ref
// changes on every render, which would invalidate downstream useEffect /
// useCallback / useFocusEffect deps and trigger fetch loops. We pin it to a
// ref and call through that.
export function useApi() {
  const { getToken } = useClerkAuth();
  const tokenRef = useRef(getToken);
  useEffect(() => {
    tokenRef.current = getToken;
  }, [getToken]);
  return useMemo(
    () => ({
      request: <T>(path: string, options: RequestInit = {}) =>
        apiFetch<T>(() => tokenRef.current(), path, options),
    }),
    [],
  );
}
