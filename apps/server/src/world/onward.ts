import { randomUUID } from 'node:crypto';
import {
  bandDistanceFp,
  bandSettlements,
  canonicalJson,
  equipmentSaleQuote,
  huntProfile,
  MICRO_FP_PER_FP,
  PAINTED_ATLAS_REGION,
  type PointMicroFp,
} from '@warwrit/game-core';
import { sql, type Kysely, type Transaction } from 'kysely';

import { executeOrdinaryPlayerCompanyCommand } from '../company/executor.js';
import { itemTransferOptions } from '../company/item-transfer.js';
import { pickUpHostileLoot, readHostileLoot } from '../contracts/hostile-loot-store.js';
import type { DatabaseSchema } from '../db/database.js';
import { bandCountry } from './band-store.js';
import { executePaintedMovement } from './cartography.js';
import { companyRoutePosition, MovementRejection, readWay } from './continuous-movement.js';
import { lockCompany } from './road-company.js';
import { recordRoadEvent } from './road-events.js';
import { isPlayerOnline, listOwedOnward, payOnward, type RoadStatus } from './road-status.js';

type Database = Kysely<DatabaseSchema>;
/** Something else changed the company at the same moment. The next step tries again. */
const CONFLICTS: ReadonlySet<string> = new Set(['STALE_REVISION', 'STALE_MOVEMENT_EPOCH']);
/** More things than any band and its victims carry. */
const MOST_THINGS = 60;

const dearest = <Thing extends Parameters<typeof equipmentSaleQuote>[0]>(
  things: readonly Thing[],
) =>
  things.toSorted(
    (left, right) => Number(equipmentSaleQuote(right) ?? 0) - Number(equipmentSaleQuote(left) ?? 0),
  )[0];

/**
 * Put one more thing into the baggage: first what a fallen comrade wore, then the dearest thing of
 * the beaten. False when nothing is left that fits.
 */
async function takeOneThing(
  transaction: Transaction<DatabaseSchema>,
  { world_id: worldId, company_id: companyId, battle_won: won }: RoadStatus,
  instanceId: string,
  tooHeavy: Set<string>,
): Promise<boolean> {
  const company = await lockCompany(transaction, worldId, companyId);
  if (!company) return false;
  const { state, accountId } = company;
  const options = itemTransferOptions(state);
  const baggage = options?.destinations.find(({ kind }) => kind === 'PARTY_SUPPLY');
  if (!options || !baggage) return false;
  const toContainerId = baggage.containerId;
  const expectedPublicRevision = state.economy.lifecycle.knowledge.revision;
  const fits = ({ itemId }: { readonly itemId: string }) => !tooHeavy.has(itemId);

  const onGround = new Set(
    options.containers
      .filter(({ kind }) => kind === 'CORPSE' || kind === 'GROUND_BUNDLE')
      .map(({ containerId }) => containerId),
  );
  const own = dearest(
    options.items.flatMap((item) =>
      item.containerId !== null && onGround.has(item.containerId) && fits(item)
        ? [{ ...item, fromContainerId: item.containerId }]
        : [],
    ),
  );
  if (own) {
    const { itemId, quantity, fromContainerId } = own;
    const request = {
      schemaVersion: 2 as const,
      commandId: randomUUID(),
      expectedPublicRevision,
      type: 'TransferItem' as const,
      payload: { itemId, quantity, fromContainerId, toContainerId },
    };
    const moved = await executeOrdinaryPlayerCompanyCommand({
      transaction,
      accountId,
      expectedCompanyId: companyId,
      worldId,
      request,
      requestKey: canonicalJson(request),
      now: new Date(),
    });
    if (moved.kind === 'REJECTED') tooHeavy.add(itemId);
    return true;
  }

  const profile = won ? huntProfile(instanceId) : undefined;
  const loot = profile && (await readHostileLoot(transaction, worldId, companyId, profile, state));
  const thing = dearest(
    (loot?.sources ?? []).flatMap(({ hostileId, items }) =>
      items.filter(fits).map((item) => ({ ...item, hostileId })),
    ),
  );
  if (!profile || !thing) return false;
  const { itemId, hostileId } = thing;
  const picked = await pickUpHostileLoot(transaction, worldId, accountId, companyId, profile, {
    schemaVersion: 1,
    commandId: randomUUID(),
    expectedPublicRevision,
    instanceId,
    hostileId,
    itemId,
    toContainerId,
  });
  if (!picked.ok) tooHeavy.add(itemId);
  return true;
}

/** Where the company still goes: the place it was stopped on the way to, else the nearest shelter. */
function shelters(from: PointMicroFp, interrupted: string | null | undefined): readonly string[] {
  const distance = ({ xFp, zFp }: { readonly xFp: number; readonly zFp: number }) =>
    bandDistanceFp(from, {
      xMicroFp: String(xFp * MICRO_FP_PER_FP),
      zMicroFp: String(zFp * MICRO_FP_PER_FP),
    });
  const nearest = bandSettlements(bandCountry)
    .toSorted((left, right) => distance(left.anchorFp) - distance(right.anchorFp))
    .map(({ siteId }) => siteId);
  return interrupted ? [interrupted, ...nearest.filter((id) => id !== interrupted)] : nearest;
}

type Walk = { readonly kind: 'DONE'; readonly siteId: string | null } | { readonly kind: 'AGAIN' };

/** Send the company on. One that walks already, or stands in a place, needs nobody's help. */
async function walkOn(database: Database, worldId: string, companyId: string): Promise<Walk> {
  const company = await database
    .transaction()
    .execute((transaction) => lockCompany(transaction, worldId, companyId));
  if (!company) return { kind: 'DONE', siteId: null };
  const { accountId, state, route } = company;
  const { lifecycle } = state.economy;
  const way = readWay(route);
  if (lifecycle.parties[0]?.location.kind !== 'TERRAIN')
    return { kind: 'DONE', siteId: way?.siteId ?? null };
  const from = companyRoutePosition(state, route, PAINTED_ATLAS_REGION)?.('0');
  if (!from) return { kind: 'DONE', siteId: null };
  for (const siteId of shelters(from, way?.state === 'STOPPED' ? way.siteId : null)) {
    try {
      await executePaintedMovement({ database, worldId }, accountId, companyId, {
        schemaVersion: 2,
        commandId: randomUUID(),
        expectedPublicRevision: lifecycle.knowledge.revision,
        expectedMovementEpoch: route?.route_epoch ?? '0',
        action: {
          kind: 'MOVE_TO',
          mapEdition: PAINTED_ATLAS_REGION.mapEdition,
          target: { kind: 'SITE', siteId },
        },
      });
      return { kind: 'DONE', siteId };
    } catch (error) {
      if (error instanceof MovementRejection) {
        if (CONFLICTS.has(error.code)) return { kind: 'AGAIN' };
      } else if (!(error instanceof RangeError)) throw error;
    }
  }
  return { kind: 'DONE', siteId: null };
}

/** The debt is paid once, and the book of the company says how. */
async function closeAccount(
  database: Database,
  { world_id: worldId, company_id: companyId }: RoadStatus,
  encounterId: string,
  walk: { readonly siteId: string | null } | undefined,
): Promise<void> {
  await database.transaction().execute(async (transaction) => {
    if (!(await payOnward(transaction, worldId, companyId, encounterId)) || !walk) return;
    const { taken, revision } = await transaction
      .selectFrom('company_snapshots')
      .select((eb) => [
        'canonical_revision as revision',
        eb
          .selectFrom('company_audit_events')
          .select(sql<number>`count(*)::int`.as('count'))
          .where('world_id', '=', worldId)
          .where('company_id', '=', companyId)
          .where(sql`event ->> 'type'`, '=', 'HostileLootPickedUp')
          .where(sql`event ->> 'terminalSourceId'`, '=', `encounter:${encounterId}:terminal`)
          .as('taken'),
      ])
      .where('world_id', '=', worldId)
      .where('company_id', '=', companyId)
      .executeTakeFirstOrThrow();
    await recordRoadEvent(
      transaction,
      { worldId, companyId, revision },
      { type: 'RoadWalkedOn', encounterId, taken: taken ?? 0, siteId: walk.siteId },
    );
  });
}

async function leadOnward(database: Database, status: RoadStatus, nowMs: string): Promise<void> {
  const {
    world_id: worldId,
    company_id: companyId,
    onward_encounter_id: encounterId,
    battle_instance_id: instanceId,
  } = status;
  if (encounterId === null) return;
  // The player is back and gives the orders himself.
  if (isPlayerOnline(status, nowMs)) return closeAccount(database, status, encounterId, undefined);
  if (instanceId !== null) {
    const tooHeavy = new Set<string>();
    for (let step = 0; step < MOST_THINGS; step += 1) {
      const more = await database
        .transaction()
        .execute((transaction) => takeOneThing(transaction, status, instanceId, tooHeavy));
      if (!more) break;
    }
  }
  const walk = await walkOn(database, worldId, companyId);
  if (walk.kind === 'DONE') await closeAccount(database, status, encounterId, walk);
}

/**
 * Lead those on whose battle ended without the player. They take what the beaten left and walk to
 * where they were going, or to the nearest settlement. Every part of it can be done again after a
 * restart, and none is done twice.
 */
export async function leadCompaniesOnward(
  database: Database,
  worldId: string,
  nowMs: string,
  onError: (error: unknown) => void,
): Promise<void> {
  const owed = await database
    .transaction()
    .execute((transaction) => listOwedOnward(transaction, worldId));
  for (const status of owed) {
    try {
      await leadOnward(database, status, nowMs);
    } catch (error) {
      onError(error);
      // It stays where it fought. Trying again every second would only fill the log.
      await closeAccount(database, status, status.onward_encounter_id!, { siteId: null });
    }
  }
}
