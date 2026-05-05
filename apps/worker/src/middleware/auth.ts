import type { MiddlewareHandler } from 'hono';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { Env, AppVariables } from '../types/env.js';

// JWKS is module-scoped so it caches across requests within a Worker isolate.
// jose's createRemoteJWKSet handles its own internal cooldown/cache.
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let jwksIssuer: string | null = null;

function getJwks(issuer: string) {
  if (!jwks || jwksIssuer !== issuer) {
    jwks = createRemoteJWKSet(new URL(`${issuer.replace(/\/$/, '')}/.well-known/jwks.json`));
    jwksIssuer = issuer;
  }
  return jwks;
}

export const requireAuth: MiddlewareHandler<{ Bindings: Env; Variables: AppVariables }> = async (c, next) => {
  // Dev mode — trust X-User-Id header (parity with the legacy Fastify API).
  if (c.env.AUTH_MODE === 'dev') {
    const headerId = c.req.header('x-user-id');
    if (!headerId) return c.json({ message: 'Missing X-User-Id header' }, 401);
    c.set('userId', headerId);
    return next();
  }

  const auth = c.req.header('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return c.json({ message: 'Missing Authorization bearer token' }, 401);

  try {
    const { payload } = await jwtVerify(token, getJwks(c.env.CLERK_ISSUER), {
      issuer: c.env.CLERK_ISSUER,
    });
    const sub = (payload as JWTPayload).sub;
    if (!sub) return c.json({ message: 'Token has no subject' }, 401);
    c.set('userId', sub);
  } catch {
    return c.json({ message: 'Invalid token' }, 401);
  }

  return next();
};
