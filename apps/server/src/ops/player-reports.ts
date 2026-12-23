import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Kysely } from 'kysely';

import { resolveSessionAccount } from '../auth/session.js';
import type { DatabaseSchema } from '../db/database.js';

export interface PlayerReportOptions {
  readonly database: Kysely<DatabaseSchema>;
  readonly worldId: string;
  readonly buildId: string;
}

interface ReportSource {
  readonly screen: string;
  readonly buildId: string;
}

interface FeedbackBody extends ReportSource {
  readonly text: string;
}

interface ClientErrorBody extends ReportSource {
  readonly kind: string;
  readonly message: string;
  readonly stack?: string;
}

const bodyLimit = 8 * 1024;
const source = {
  screen: { type: 'string', pattern: '^[a-z-]{1,32}$' },
  buildId: { type: 'string', pattern: '^[A-Za-z0-9._-]{1,64}$' },
};
const feedbackSchema = {
  type: 'object',
  required: ['text', 'screen', 'buildId'],
  properties: { ...source, text: { type: 'string', minLength: 1, maxLength: 2000 } },
};
const clientErrorSchema = {
  type: 'object',
  required: ['kind', 'message', 'screen', 'buildId'],
  properties: {
    ...source,
    kind: { type: 'string', enum: ['render', 'error', 'rejection'] },
    message: { type: 'string', minLength: 1, maxLength: 500 },
    stack: { type: 'string', maxLength: 3000 },
  },
};

/** Reports live in the server log only. `scripts/ops/collect-reports.sh` keeps them across updates. */
export function registerPlayerReportRoutes(
  app: FastifyInstance,
  options: PlayerReportOptions,
): void {
  async function record(
    request: FastifyRequest,
    reply: FastifyReply,
    event: 'player.feedback' | 'client.error',
    details: Readonly<Record<string, string | undefined>>,
  ) {
    const accountId = await resolveSessionAccount(request, options.database);
    if (accountId === undefined) return reply.code(401).send({ error: 'authentication required' });
    const owned = await options.database
      .selectFrom('company_account_owners')
      .select('company_id')
      .where('world_id', '=', options.worldId)
      .where('account_id', '=', accountId)
      .executeTakeFirst();
    request.log.info(
      {
        event,
        companyId: owned?.company_id ?? null,
        serverBuildId: options.buildId,
        ...details,
      },
      event === 'player.feedback' ? 'Player feedback' : 'Client error',
    );
    return reply.code(204).send();
  }

  app.post<{ Body: FeedbackBody }>(
    '/feedback',
    { bodyLimit, schema: { body: feedbackSchema } },
    (request, reply) => {
      const { buildId, screen, text } = request.body;
      return record(request, reply, 'player.feedback', { buildId, screen, text });
    },
  );
  app.post<{ Body: ClientErrorBody }>(
    '/client-errors',
    { bodyLimit, schema: { body: clientErrorSchema } },
    (request, reply) => {
      const { buildId, screen, kind, message, stack } = request.body;
      return record(request, reply, 'client.error', { buildId, screen, kind, message, stack });
    },
  );
}
