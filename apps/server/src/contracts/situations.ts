import {
  endsWithDelivery,
  ORDER_SETTLEMENT_IDS,
  repeatOrderId,
  ROBBED_DAYS,
  situationByTurn,
  situationOrder,
  warSituations,
  type OrderSettlementId,
  type Situation,
} from '@warwrit/game-core';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { readRobbedSites, readSitesBeforeRaid } from './lairs.js';
import { readSiegeDeeds } from './war.js';

const isSettlement = (siteId: string): siteId is OrderSettlementId =>
  ORDER_SETTLEMENT_IDS.some((known) => known === siteId);

/** The misfortunes among these that a company has already ended with a delivery. */
async function readRelieved(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  situations: readonly Situation[],
): Promise<ReadonlySet<Situation>> {
  const orders = new Map(
    situations.filter(endsWithDelivery).map((situation) => {
      return [repeatOrderId(situationOrder(situation)!) as string, situation] as const;
    }),
  );
  if (orders.size === 0) return new Set();
  const delivered = await executor
    .selectFrom('ordinary_contracts')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where('instance_id', 'in', [...orders.keys()])
    .where(sql`state -> 'outcome' ->> 'kind'`, '=', 'SUCCESS')
    .execute();
  return new Set(delivered.map((row) => orders.get(row.instance_id)!));
}

/** What happens in the settlements on this campaign day. Everybody hears the same news. */
export async function readSituations(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly Situation[]> {
  const robbed = await readRobbedSites(executor, worldId, today - ROBBED_DAYS + 1);
  const waiting = await readSitesBeforeRaid(executor, worldId, today);
  const byTurn = situationByTurn(today);
  const situations = [
    ...waiting.filter(isSettlement).map((siteId): Situation => ({
      kind: 'EVE',
      siteId,
      firstDay: today,
      lastDay: today,
    })),
    ...robbed.flatMap(({ siteId, day }): Situation[] =>
      isSettlement(siteId)
        ? [{ kind: 'ROBBED', siteId, firstDay: day, lastDay: day + ROBBED_DAYS - 1 }]
        : [],
    ),
    ...(byTurn ? [byTurn] : []),
    ...warSituations(today, await readSiegeDeeds(executor, worldId, today)),
  ];
  const relieved = await readRelieved(executor, worldId, situations);
  return situations.filter((situation) => !relieved.has(situation));
}

export async function readLocalSituations(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  siteId: string,
  today: number,
): Promise<readonly Situation[]> {
  return (await readSituations(executor, worldId, today)).filter(
    (situation) => situation.siteId === siteId,
  );
}
