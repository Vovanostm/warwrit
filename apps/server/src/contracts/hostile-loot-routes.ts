import { huntProfile } from '@warwrit/game-core';
import { isHostileLootPickupRequestDto } from '@warwrit/protocol';
import type { FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';

import { lockIdentityAccount, resolveSessionAccount } from '../auth/session.js';
import type { DatabaseSchema } from '../db/database.js';
import { findOwnedCompanyId, loadCompanyAggregate } from '../company/repository.js';
import { readExpectedCompanyId } from '../company/request-scope.js';
import { pickUpHostileLoot, readHostileLoot, rejection } from './hostile-loot-store.js';

export function registerHostileLootRoutes(
  app: FastifyInstance,
  options: { readonly database: Kysely<DatabaseSchema>; readonly worldId: string },
): void {
  const { database, worldId } = options;

  app.get<{ Params: { instanceId: string } }>(
    '/company/hostile-loot/:instanceId',
    async (request, reply) => {
      const accountId = await resolveSessionAccount(request, database);
      if (!accountId) return reply.code(401).send({ error: 'authentication required' });
      const expectedCompanyId = readExpectedCompanyId(request.raw.rawHeaders);
      const profile = huntProfile(request.params.instanceId);
      if (!profile) return reply.code(404).send({ error: 'unknown hunt' });
      const result = await database.transaction().execute(async (transaction) => {
        if (!(await lockIdentityAccount(transaction, accountId))) return null;
        const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
        if (!companyId || expectedCompanyId !== companyId)
          return reply.code(403).send({ error: 'company scope changed' });
        const state = await loadCompanyAggregate(transaction, worldId, companyId);
        if (!state) throw new Error('Owned company snapshot is unavailable');
        return (await readHostileLoot(transaction, worldId, companyId, profile, state)) ?? null;
      });
      if (result === null) return reply.code(403).send({ error: 'company required' });
      reply.header('cache-control', 'no-store');
      return result;
    },
  );

  app.post<{ Params: { instanceId: string }; Body: unknown }>(
    '/company/hostile-loot/:instanceId/pickup',
    async (request, reply) => {
      const accountId = await resolveSessionAccount(request, database);
      if (!accountId) return reply.code(401).send({ error: 'authentication required' });
      const requestDto = request.body;
      const profile = huntProfile(request.params.instanceId);
      if (
        !isHostileLootPickupRequestDto(requestDto) ||
        !profile ||
        requestDto.instanceId !== profile.instanceId
      )
        return reply
          .code(400)
          .send(
            rejection(
              typeof (requestDto as { commandId?: unknown } | null)?.commandId === 'string'
                ? String((requestDto as { commandId: string }).commandId)
                : 'invalid-command',
              'INVALID_COMMAND',
              '0',
            ),
          );
      const expectedCompanyId = readExpectedCompanyId(request.raw.rawHeaders);
      const response = await database.transaction().execute(async (transaction) => {
        if (!(await lockIdentityAccount(transaction, accountId)))
          return rejection(requestDto.commandId, 'NOT_AUTHORIZED', '0');
        const companyId = await findOwnedCompanyId(transaction, worldId, accountId);
        if (!companyId || expectedCompanyId !== companyId)
          return rejection(requestDto.commandId, 'NOT_AUTHORIZED', '0');
        return pickUpHostileLoot(transaction, worldId, accountId, companyId, profile, requestDto);
      });
      return response;
    },
  );
}
