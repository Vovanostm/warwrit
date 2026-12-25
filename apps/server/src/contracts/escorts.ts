import {
  escortedPeople,
  loseEscortedPeople,
  ordinaryContractProfile,
  readOrdinaryContractState,
  type BattleState,
  type OrdinaryContractState,
  type OrdinaryCustodyTravelMode,
} from '@warwrit/game-core';
import { sql, type Kysely, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { recordJobExpiry } from './repeat-orders.js';

/** SQL pattern of every order to bring people to another settlement. */
const ESCORT_ORDERS = 'ci.m1.order-escort-%';
const CONVOYS = 'ci.m1.order-escort-convoy-%';

/** The people who walk with a company, and the order that brought them. */
export interface LedGroup {
  readonly instanceId: string;
  readonly people: readonly string[];
  /** The whole group slows the company once. */
  readonly travelMode?: OrdinaryCustodyTravelMode;
  readonly ownFood: boolean;
}

const readEscort = (row: { instance_id: string; profile_id: string; state: unknown }) => {
  const profile = ordinaryContractProfile(row.instance_id)!;
  return { profile, state: readOrdinaryContractState(profile, row.state, row.profile_id) };
};

const selectLedOrders = (
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
) =>
  transaction
    .selectFrom('ordinary_contracts')
    .select(['instance_id', 'profile_id', 'state'])
    .where('world_id', '=', worldId)
    .where('instance_id', 'like', ESCORT_ORDERS)
    .where('wallet_q', '>', '0')
    .where(sql<boolean>`state @> ${JSON.stringify({ custody: [{ companyId }] })}::jsonb`)
    .orderBy('instance_id');

/** Whom this company leads now. It never has two groups. */
export async function readLedGroup(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  atTick: string,
): Promise<LedGroup | undefined> {
  const rows = await selectLedOrders(transaction, worldId, companyId).execute();
  for (const { profile, state } of rows.map(readEscort)) {
    const { people, travelMode } = escortedPeople(profile, state, companyId, atTick);
    if (people.length > 0)
      return {
        instanceId: profile.instanceId,
        people,
        ...(travelMode && { travelMode }),
        ownFood: profile.escort!.ownFood,
      };
  }
  return undefined;
}

/** Every convoy on its way, with the company that leads it. The state of its people is not checked. */
export async function listLedConvoys(executor: Kysely<DatabaseSchema>, worldId: string) {
  const rows = await executor
    .selectFrom('ordinary_contracts')
    .select(['instance_id', sql<string | null>`state #>> '{custody,0,companyId}'`.as('company_id')])
    .where('world_id', '=', worldId)
    .where('instance_id', 'like', CONVOYS)
    .where('wallet_q', '>', '0')
    .orderBy('instance_id')
    .execute();
  return rows.flatMap(({ instance_id: orderId, company_id: companyId }) =>
    companyId === null ? [] : [{ orderId, companyId }],
  );
}

/** A command locks its order before its company, so a battle has to do the same. */
export async function lockLedOrders(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyIds: readonly string[],
): Promise<void> {
  for (const companyId of companyIds)
    await selectLedOrders(transaction, worldId, companyId).forUpdate().execute();
}

/**
 * Who of the group did not live through a battle on the way. Enemies let go of those who
 * surrendered only when the company has won. Without anybody left the order is over at once.
 * The caller holds the locks of the order and of the company. Returns the lost.
 */
export async function settleEscortedPeople(
  transaction: Transaction<DatabaseSchema>,
  battle: {
    readonly worldId: string;
    readonly companyId: string;
    readonly encounterId: string;
    readonly units: BattleState['units'];
    readonly won: boolean;
    readonly atTick: string;
  },
): Promise<readonly string[]> {
  const { worldId, companyId, encounterId, units, won, atTick } = battle;
  const fallen = units
    .filter(({ status }) => status === 'dead' || (status === 'surrendered' && !won))
    .map(({ id }): string => id);
  const lost: string[] = [];
  for (const row of await selectLedOrders(transaction, worldId, companyId).execute()) {
    const { profile, state } = readEscort(row);
    const next = loseEscortedPeople(profile, state, fallen, {
      companyId,
      sourceEventId: `escort-battle:${encounterId}`,
      atTick,
    });
    if (next === state) continue;
    const isOver = next.outcome !== null;
    await transaction
      .updateTable('ordinary_contracts')
      .set({ revision: next.revision, state: next, ...(isOver && { wallet_q: '0' }) })
      .where('world_id', '=', worldId)
      .where('instance_id', '=', profile.instanceId)
      .execute();
    if (isOver)
      await recordJobExpiry(transaction, worldId, {
        instanceId: profile.instanceId,
        companyId,
        atTick,
      });
    lost.push(...lostSince(state, next));
  }
  return lost;
}

const lostSince = (before: OrdinaryContractState, after: OrdinaryContractState) =>
  (after.lostPeople ?? []).slice(before.lostPeople?.length ?? 0).map(({ personId }) => personId);
