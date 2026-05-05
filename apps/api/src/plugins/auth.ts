import { FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.headers['x-user-id'];
  if (typeof userId !== 'string' || !userId) {
    reply.unauthorized('Missing X-User-Id header');
    return;
  }
  request.userId = userId;
}
