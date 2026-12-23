import { createHash } from 'node:crypto';

import { fastifyCookie } from '@fastify/cookie';
import type { FastifyInstance, FastifyRequest } from 'fastify';

import { sessionCookie } from '../auth/session.js';

export interface RequestBudget {
  /** Requests admitted at once after a quiet period. */
  readonly burst: number;
  /** Sustained rate. */
  readonly perMinute: number;
}

interface Bucket {
  readonly tokens: number;
  readonly atMs: number;
}

const maxBuckets = 10_000;

/** One process owns every counter, so a restart clears them. */
export function createRequestLimiter(budget: RequestBudget, now: () => number = Date.now) {
  const buckets = new Map<string, Bucket>();
  const perMs = budget.perMinute / 60_000;
  const refilled = (bucket: Bucket, atMs: number) =>
    Math.min(budget.burst, bucket.tokens + Math.max(0, atMs - bucket.atMs) * perMs);

  /** Returns 0 when admitted, otherwise the seconds to wait. */
  return function take(key: string): number {
    const atMs = now();
    const previous = buckets.get(key);
    const tokens = previous === undefined ? budget.burst : refilled(previous, atMs);
    buckets.delete(key);
    if (buckets.size >= maxBuckets) {
      for (const [other, bucket] of buckets)
        if (refilled(bucket, atMs) >= budget.burst) buckets.delete(other);
      const oldest = buckets.keys().next();
      if (buckets.size >= maxBuckets && !oldest.done) buckets.delete(oldest.value);
    }
    const admitted = tokens >= 1;
    buckets.set(key, { tokens: admitted ? tokens - 1 : tokens, atMs });
    return admitted ? 0 : Math.max(1, Math.ceil((1 - tokens) / perMs / 1000));
  };
}

/** Reads are not limited: the game polls them every second while a page is open. */
export const REQUEST_BUDGETS = {
  signInPerAddress: { burst: 40, perMinute: 60 },
  reportsPerSession: { burst: 15, perMinute: 10 },
  commandsPerSession: { burst: 120, perMinute: 300 },
  // Several testers can share one address.
  writesPerAddress: { burst: 600, perMinute: 1500 },
} as const satisfies Record<string, RequestBudget>;

const signInRoutes = new Set(['/auth/login', '/auth/callback']);
const reportRoutes = new Set(['/feedback', '/client-errors']);

/** Two browsers of one account count separately. The address budget bounds invented cookies. */
function sessionKey(request: FastifyRequest): string {
  const token = fastifyCookie.parse(request.headers.cookie ?? '')[sessionCookie];
  return token === undefined
    ? `address:${request.ip}`
    : `session:${createHash('sha256').update(token).digest('base64url')}`;
}

export function registerRequestLimits(
  app: FastifyInstance,
  options: { readonly publicOrigin: string; readonly now?: () => number },
): void {
  const limiter = (budget: RequestBudget) => createRequestLimiter(budget, options.now);
  const signIn = limiter(REQUEST_BUDGETS.signInPerAddress);
  const reports = limiter(REQUEST_BUDGETS.reportsPerSession);
  const commands = limiter(REQUEST_BUDGETS.commandsPerSession);
  const writes = limiter(REQUEST_BUDGETS.writesPerAddress);

  app.addHook('onRequest', async (request, reply) => {
    const route = request.routeOptions.url ?? '';
    const isSignIn = signInRoutes.has(route);
    if (!isSignIn && ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
    const waitSeconds = isSignIn
      ? signIn(request.ip)
      : writes(request.ip) || (reportRoutes.has(route) ? reports : commands)(sessionKey(request));
    if (waitSeconds === 0) return;
    request.log.warn({ event: 'request.limited', route }, 'Request limit reached');
    reply.header('retry-after', String(waitSeconds));
    if (isSignIn && request.headers['sec-fetch-mode'] === 'navigate')
      return reply
        .header('cache-control', 'no-store')
        .redirect(`${options.publicOrigin}/?login=unavailable`);
    return reply.code(429).send({ error: 'too many requests' });
  });
}
