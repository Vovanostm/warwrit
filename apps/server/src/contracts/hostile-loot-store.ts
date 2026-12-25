import { randomUUID } from 'node:crypto';
import {
  availableContainerG,
  canonicalJson,
  COMPANY_CATALOGUE,
  companySourceKey,
  isEntityId,
  readCompanyCombatAggregateState,
  sameLocation,
  type CompanyCombatAggregateState,
  type LocationRef,
} from '@warwrit/game-core';
import type {
  HostileLootAvailabilityDto,
  HostileLootPickupRequestDto,
  HostileLootPickupResponseDto,
  HostileLootSourceDto,
} from '@warwrit/protocol';
import { sql, type Transaction } from 'kysely';

import {
  lockCompanyAggregate,
  readCompanyCommandReceipt,
  readCompanySourceReceipt,
  updateCompanyAggregateWithReceipt,
} from '../company/repository.js';
import type { DatabaseSchema } from '../db/database.js';
import { readWorldClock } from '../world/clock.js';
import { claimHostileGearItems } from './first-hunt-gear.js';
import {
  readHuntWorldState,
  selectHuntWorldRow,
  updateHuntWorldRow,
} from './first-hunt-runtime.js';
import { prepareHostileLootPickup } from './hostile-loot.js';

type HuntProfile = Parameters<typeof readHuntWorldState>[1];

/** What the beaten left at this place for this company, and where it can put that. */
export async function readHostileLoot(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  profile: HuntProfile,
  state: CompanyCombatAggregateState,
): Promise<HostileLootAvailabilityDto | undefined> {
  const rawWorld = await selectHuntWorldRow(transaction, worldId, profile, false);
  if (!rawWorld) return undefined;
  const world = readHuntWorldState(worldId, profile, rawWorld);
  const physical = state.economy.physical;
  if (!physical)
    return {
      schemaVersion: 1 as const,
      publicRevision: state.economy.lifecycle.knowledge.revision,
      sources: [],
      targetContainerIds: [],
    };
  const holdsJob = await holdsHuntSeat(transaction, worldId, profile.instanceId, companyId);
  const candidates: HostileLootSourceDto[] = [];
  const here = state.economy.lifecycle.parties[0]?.location;
  const atHand = (location: LocationRef) => here !== undefined && sameLocation(here, location);
  for (const hostile of world.hostiles) {
    const gear = hostile.gear;
    if (
      !gear ||
      // What lies on a road is known only to those who stand there.
      (profile.roaming && !atHand(gear.container.location)) ||
      (hostile.currentPools['health'] !== 0 && hostile.disposition !== 'surrendered') ||
      !gear.terminalSourceId ||
      gear.terminalRevision === undefined ||
      gear.items.length === 0
    )
      continue;
    const terminal = await lockVerifiedTerminal(
      transaction,
      worldId,
      profile.instanceId,
      gear.terminalSourceId,
      gear.terminalRevision,
      companyId,
    );
    if (!terminal || !(terminal.fought || holdsJob)) continue;
    const items = gear.items.filter((item) => !gear.claimedItemIds?.includes(item.itemId));
    if (items.length === 0) continue;
    candidates.push({
      hostileId: hostile.entityId,
      terminalSourceId: gear.terminalSourceId,
      terminalRevision: gear.terminalRevision,
      location: profile.roaming ? null : profile.objectiveLocation,
      items: items.map((item) => ({
        itemId: item.itemId,
        definitionId: item.definitionId,
        ...(item.named ? { nameId: item.named.nameId } : {}),
        currentCondition: item.currentCondition,
        maximumCondition: item.maximumCondition,
      })),
    });
  }
  const isLootPlace = (location: LocationRef) =>
    profile.roaming
      ? atHand(location)
      : sameLocation(location, { kind: 'AT', ...profile.objectiveLocation });
  const targetContainerIds = physical.containers
    .filter((container) => {
      const owned =
        (container.custodian.kind === 'COMPANY' && container.custodian.id === companyId) ||
        (container.custodian.kind === 'CHARACTER' &&
          state.economy.lifecycle.memberships.some(
            (membership) =>
              membership.endedAt === null &&
              String(membership.characterId) === container.custodian.id,
          ));
      return (
        owned &&
        container.access === 'COMPANY' &&
        container.closed === null &&
        ['CARRIED', 'PARTY_SUPPLY', 'STATIC'].includes(container.kind) &&
        isLootPlace(container.location) &&
        candidates.some((candidate) =>
          candidate.items.some((item) => {
            const definition = COMPANY_CATALOGUE.items.find(
              (entry) => entry.id === item.definitionId,
            );
            return (
              definition !== undefined &&
              availableContainerG(physical, container.containerId) >= definition.weightG
            );
          }),
        )
      );
    })
    .map((container) => container.containerId)
    .toSorted();
  return {
    schemaVersion: 1 as const,
    publicRevision: state.economy.lifecycle.knowledge.revision,
    sources: candidates,
    targetContainerIds,
  } satisfies HostileLootAvailabilityDto;
}

/** Take one thing. The caller holds the account and has made sure that it owns the company. */
export async function pickUpHostileLoot(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  accountId: string,
  companyId: string,
  profile: HuntProfile,
  request: HostileLootPickupRequestDto,
): Promise<HostileLootPickupResponseDto> {
  const requestKey = canonicalJson(request);
  const byCommand = await readCompanyCommandReceipt(
    transaction,
    worldId,
    companyId,
    request.commandId,
  );
  if (byCommand) {
    if (byCommand.requestKey !== requestKey)
      return rejection(request.commandId, 'IDEMPOTENCY_CONFLICT', byCommand.resultingRevision);
    return (
      acceptedReceipt(byCommand.response, request.commandId) ??
      rejection(request.commandId, 'NOT_AVAILABLE', byCommand.resultingRevision)
    );
  }
  const hintRow = await selectHuntWorldRow(transaction, worldId, profile, false);
  if (!hintRow) return rejection(request.commandId, 'NOT_AVAILABLE', '0');
  const hintWorld = readHuntWorldState(worldId, profile, hintRow);
  const hint = hintWorld.hostiles.find((entry) => entry.entityId === request.hostileId);
  const hintGear = hint?.gear;
  if (!hint || !hintGear?.terminalSourceId || hintGear.terminalRevision === undefined)
    return rejection(request.commandId, 'NOT_AVAILABLE', '0');
  const admission = await lockVerifiedTerminal(
    transaction,
    worldId,
    profile.instanceId,
    hintGear.terminalSourceId,
    hintGear.terminalRevision,
    companyId,
  );
  if (!admission) return rejection(request.commandId, 'NOT_AVAILABLE', '0');
  const state = await lockCompanyAggregate(transaction, worldId, companyId);
  if (!state) throw new Error('Owned company snapshot is unavailable');
  const publicRevision = state.economy.lifecycle.knowledge.revision;
  if (request.expectedPublicRevision !== publicRevision)
    return rejection(request.commandId, 'STALE_REVISION', publicRevision);
  const rawWorld = await selectHuntWorldRow(transaction, worldId, profile);
  if (!rawWorld) return rejection(request.commandId, 'NOT_AVAILABLE', publicRevision);
  const world = readHuntWorldState(worldId, profile, rawWorld);
  const hostile = world.hostiles.find((entry) => entry.entityId === request.hostileId);
  const gear = hostile?.gear;
  if (
    !hostile ||
    !gear?.terminalSourceId ||
    gear.terminalRevision === undefined ||
    gear.terminalSourceId !== hintGear.terminalSourceId ||
    gear.terminalRevision !== hintGear.terminalRevision ||
    // Every change of a seat locks the hunt row first, so the job stays with its holder.
    !(
      admission.fought || (await holdsHuntSeat(transaction, worldId, profile.instanceId, companyId))
    )
  )
    return rejection(request.commandId, 'NOT_AVAILABLE', publicRevision);
  const previous = readCompanyCombatAggregateState(state);
  const clock = await readWorldClock(transaction, worldId);
  const prepared = prepareHostileLootPickup({
    previous,
    accountId,
    request: request,
    worldId,
    hostile,
    terminalSourceId: gear.terminalSourceId,
    terminalRevision: gear.terminalRevision,
    campaignTick: clock.tick,
  });
  if (prepared.kind !== 'PREPARED')
    return rejection(request.commandId, prepared.code, publicRevision);
  const sourceKey = companySourceKey(prepared.command);
  if (sourceKey) {
    const bySource = await readCompanySourceReceipt(transaction, worldId, companyId, sourceKey);
    if (bySource)
      return rejection(request.commandId, 'IDEMPOTENCY_CONFLICT', bySource.resultingRevision);
  }
  const receiptId = randomUUID();
  const nextPublicRevision = (BigInt(publicRevision) + 1n).toString();
  const accepted: HostileLootPickupResponseDto = {
    schemaVersion: 1,
    commandId: request.commandId,
    ok: true,
    receiptId,
    publicRevision: nextPublicRevision,
  };
  const nextHostile = claimHostileGearItems({
    worldId,
    profile,
    hostile,
    itemIds: [request.itemId],
    terminalSourceId: gear.terminalSourceId,
    terminalRevision: gear.terminalRevision,
  });
  await updateCompanyAggregateWithReceipt(
    transaction,
    previous.economy.lifecycle.revision,
    prepared.next.economy.lifecycle.revision,
    prepared.next,
    {
      command: prepared.command,
      receipt: {
        receiptId,
        commandId: request.commandId,
        sourceKey,
        requestKey,
        response: accepted,
        resultingRevision: prepared.next.economy.lifecycle.revision,
      },
      auditEvents: [
        {
          eventId: `${request.commandId}:hostile-loot-picked-up`,
          revision: prepared.next.economy.lifecycle.revision,
          event: {
            schemaVersion: 1,
            type: 'HostileLootPickedUp',
            instanceId: profile.instanceId,
            hostileId: hostile.entityId,
            itemId: request.itemId,
            terminalSourceId: gear.terminalSourceId,
            targetContainerId: request.toContainerId,
          },
        },
      ],
    },
  );
  await updateHuntWorldRow(transaction, world, {
    revision: (BigInt(world.revision) + 1n).toString(),
    hostiles: world.hostiles.map((entry) =>
      entry.entityId === hostile.entityId ? nextHostile : entry,
    ),
  });
  return accepted;
}

export function rejection(
  commandId: string,
  code: Exclude<HostileLootPickupResponseDto['code'], undefined>,
  publicRevision: string,
): HostileLootPickupResponseDto {
  return { schemaVersion: 1, commandId, ok: false, code, publicRevision };
}

function acceptedReceipt(
  value: unknown,
  commandId: string,
): HostileLootPickupResponseDto | undefined {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    (value as Record<string, unknown>)['schemaVersion'] !== 1 ||
    (value as Record<string, unknown>)['commandId'] !== commandId ||
    (value as Record<string, unknown>)['ok'] !== true ||
    typeof (value as Record<string, unknown>)['receiptId'] !== 'string' ||
    typeof (value as Record<string, unknown>)['publicRevision'] !== 'string'
  )
    return undefined;
  return value as HostileLootPickupResponseDto;
}

/**
 * Loot belongs to the companies that fought for it. What a lost fight left on the ground waits
 * for whoever holds the job now.
 */
async function holdsHuntSeat(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  instanceId: string,
  companyId: string,
): Promise<boolean> {
  const seat = await transaction
    .selectFrom('contract_instances')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .where(({ eb, or }) =>
      or([eb('owner_company_id', '=', companyId), eb('helper_company_id', '=', companyId)]),
    )
    .executeTakeFirst();
  return seat !== undefined;
}

async function lockVerifiedTerminal(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  instanceId: string,
  sourceId: string,
  terminalRevision: number,
  companyId: string,
) {
  const match = /^encounter:([^:]+):terminal$/.exec(sourceId);
  if (!match || !isEntityId(match[1])) return undefined;
  const admission = await transaction
    .selectFrom('encounter_admissions')
    .select([
      'encounter_id',
      'terminal_revision',
      'effects_applied_at',
      sql<boolean>`binding -> 'participants' @> ${JSON.stringify([{ companyId }])}::jsonb`.as(
        'fought',
      ),
    ])
    .where('world_id', '=', worldId)
    .where('instance_id', '=', instanceId)
    .where('encounter_id', '=', match[1])
    .forUpdate()
    .executeTakeFirst();
  if (
    !admission ||
    admission.terminal_revision !== terminalRevision ||
    admission.effects_applied_at === null
  )
    return undefined;
  const encounter = await transaction
    .selectFrom('encounters')
    .select(['status', 'revision'])
    .where('id', '=', admission.encounter_id)
    .forUpdate()
    .executeTakeFirst();
  return encounter?.status === 'resolved' && encounter.revision === terminalRevision
    ? admission
    : undefined;
}
