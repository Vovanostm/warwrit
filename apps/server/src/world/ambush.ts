import {
  ambushFor,
  ambushHunt,
  isAtAmbush,
  type Ambush,
  type PointMicroFp,
} from '@warwrit/game-core';
import type { Kysely, Transaction } from 'kysely';

import { listLedConvoys, readLedGroup } from '../contracts/escorts.js';
import {
  ensureHuntGenesisInTransaction,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';
import type { DatabaseSchema } from '../db/database.js';
import { startRoadBattle } from './band-battle.js';
import { bandCountry } from './band-store.js';
import { readWorldClock, type WorldClockReading } from './clock.js';
import { companyPosition, hasCamp, lockCompany } from './road-company.js';
import { grantTruce, hasTruce, readRoadStatus, type RoadStatus } from './road-status.js';

type Executor = Kysely<DatabaseSchema> | Transaction<DatabaseSchema>;

interface Convoy {
  readonly worldId: string;
  readonly orderId: string;
  readonly companyId: string;
  readonly ambush: Ambush;
}

const reaches = (ambush: Ambush, point: PointMicroFp) => isAtAmbush(bandCountry, ambush, point);

/** They wait once. Whatever came of the battle, the rest of the way is free of them. */
async function hasSprung(executor: Executor, { worldId, ambush }: Convoy): Promise<boolean> {
  const admission = await executor
    .selectFrom('encounter_admissions')
    .select('encounter_id')
    .where('world_id', '=', worldId)
    .where('instance_id', '=', ambushHunt(ambush).instanceId)
    .executeTakeFirst();
  return admission !== undefined;
}

/** Peace after a battle or a refusal holds here too, so nobody has to fight twice in a row. */
const leaveAlone = (
  transaction: Transaction<DatabaseSchema>,
  { worldId, companyId }: Convoy,
  { nowMs }: WorldClockReading,
) => grantTruce(transaction, worldId, companyId, { reason: 'REFUSED', fromMs: nowMs });

/** Everything is read again under the locks: the company may have moved, arrived or lost them. */
async function spring(
  transaction: Transaction<DatabaseSchema>,
  convoy: Convoy,
  now: Date,
): Promise<void> {
  const { worldId, orderId, companyId, ambush } = convoy;
  const company = await lockCompany(transaction, worldId, companyId);
  if (!company || hasCamp(company.state)) return;
  const clock = await readWorldClock(transaction, worldId, now, true);
  const status = await readRoadStatus(transaction, worldId, companyId, true);
  const point = companyPosition(company.state, company.route)?.(clock.nowMs);
  if (!status || hasTruce(status, clock.nowMs) || !point || !reaches(ambush, point)) return;
  const led = await readLedGroup(transaction, worldId, companyId, clock.tick);
  if (led?.instanceId !== orderId || (await hasSprung(transaction, convoy))) return;
  const battle = await startRoadBattle(
    transaction,
    worldId,
    (ground) => ambushHunt(ambush, ground),
    { company, contactMs: clock.nowMs },
    clock,
    now,
  );
  if (!battle) await leaveAlone(transaction, convoy, clock);
}

/**
 * Stop every convoy that has come far enough. Those who wait enter the world first, away from
 * the locks of a battle. While no convoy is on its way this is one small read.
 */
export async function springAmbushes(
  database: Kysely<DatabaseSchema>,
  worldId: string,
  world: { readonly clock: WorldClockReading; readonly abroad: readonly RoadStatus[] },
  onError: (error: unknown) => void,
  now: () => Date,
): Promise<void> {
  if (world.abroad.length === 0) return;
  for (const { orderId, companyId } of await listLedConvoys(database, worldId)) {
    const ambush = ambushFor(orderId);
    const status = world.abroad.find((other) => other.company_id === companyId);
    if (!ambush || !status || hasTruce(status, world.clock.nowMs)) continue;
    if (!reaches(ambush, { xMicroFp: status.x_micro_fp, zMicroFp: status.z_micro_fp })) continue;
    const convoy = { worldId, orderId, companyId, ambush };
    try {
      if (await hasSprung(database, convoy)) continue;
      const profile = ambushHunt(ambush);
      await database.transaction().execute(async (transaction) => {
        if (!(await selectHuntWorldRow(transaction, worldId, profile, false)))
          await ensureHuntGenesisInTransaction(transaction, worldId, profile);
      });
      await database.transaction().execute((transaction) => spring(transaction, convoy, now()));
    } catch (error) {
      onError(error);
      // Otherwise it would fail every second.
      await database
        .transaction()
        .execute(async (transaction) =>
          leaveAlone(transaction, convoy, await readWorldClock(transaction, worldId, now())),
        );
    }
  }
}
