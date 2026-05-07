import type { MiddlewareHandler } from 'hono';
import { createLocalJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { Env, AppVariables } from '../types/env.js';

// Cache the parsed JWKS (plain JSON) at module scope. We deliberately do NOT
// cache jose's createRemoteJWKSet result, because it retains the originating
// request's fetch I/O — Cloudflare Workers forbid reusing I/O across requests.
// Storing only POJOs is safe to share across isolate-scoped requests.
type JwksJson = { keys: Array<Record<string, unknown>> };
const JWKS_TTL_MS = 10 * 60 * 1000; // 10 minutes
let cached: { issuer: string; jwks: JwksJson; fetchedAt: number } | null = null;

async function fetchJwks(issuer: string): Promise<JwksJson> {
  const url = `${issuer}/.well-known/jwks.json`;
  const res = await fetch(url, { cf: { cacheTtl: 600, cacheEverything: true } });
  if (!res.ok) throw new Error(`JWKS fetch ${res.status}`);
  return (await res.json()) as JwksJson;
}

async function getJwks(issuer: string): Promise<JwksJson> {
  const now = Date.now();
  if (cached && cached.issuer === issuer && now - cached.fetchedAt < JWKS_TTL_MS) {
    return cached.jwks;
  }
  const jwks = await fetchJwks(issuer);
  cached = { issuer, jwks, fetchedAt: now };
  return jwks;
}

export const requireAuth: MiddlewareHandler<{ Bindings: Env; Variables: AppVariables }> = async (c, next) => {
  if (c.env.AUTH_MODE === 'dev') {
    const headerId = c.req.header('x-user-id');
    if (!headerId) return c.json({ message: 'Missing X-User-Id header' }, 401);
    c.set('userId', headerId);
    return next();
  }

  const auth = c.req.header('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return c.json({ message: 'Missing Authorization bearer token' }, 401);

  const issuer = c.env.CLERK_ISSUER.replace(/\/$/, '');

  try {
    const t0 = Date.now();
    const jwksJson = await getJwks(issuer);
    const t1 = Date.now();
    const jwks = createLocalJWKSet(jwksJson as unknown as Parameters<typeof createLocalJWKSet>[0]);
    const { payload } = await jwtVerify(token, jwks, { issuer });
    const t2 = Date.now();
    console.log('auth-timing', {
      path: c.req.path,
      jwksMs: t1 - t0,
      verifyMs: t2 - t1,
      jwksCacheHit: cached !== null && t1 - t0 < 5,
    });
    const sub = (payload as JWTPayload).sub;
    if (!sub) return c.json({ message: 'Token has no subject' }, 401);
    c.set('userId', sub);
  } catch (err) {
    // If the failure was due to a stale key, drop the cache so the next
    // request re-fetches.
    cached = null;
    console.error('jwtVerify failed', {
      issuer,
      error: err instanceof Error ? err.message : String(err),
      tokenPreview: token.slice(0, 32) + '...',
    });
    return c.json({ message: 'Invalid token' }, 401);
  }

  return next();
};
