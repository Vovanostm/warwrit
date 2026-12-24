import {
  campaignDay,
  countSiegeDeeds,
  readRepeatOrder,
  repeatOrderId,
  SIEGES,
  siegeOfDay,
  siegeOrdersUntil,
  siegeWinner,
  type SiegeDeeds,
  type WarSide,
} from '@warwrit/game-core';
import type { OrdinaryContractDto, SiegeDto } from '@warwrit/protocol';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

/** What companies delivered in every siege so far. The saved orders are the only record of it. */
export async function readSiegeDeeds(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly SiegeDeeds[]> {
  const orders = siegeOrdersUntil(today).map(repeatOrderId);
  if (orders.length === 0) return countSiegeDeeds([]);
  const delivered = await executor
    .selectFrom('ordinary_contracts')
    .select(['instance_id', sql<string>`state -> 'outcome' ->> 'atTick'`.as('at_tick')])
    .where('world_id', '=', worldId)
    .where('instance_id', 'in', orders)
    .where(sql`state -> 'outcome' ->> 'kind'`, '=', 'SUCCESS')
    .execute();
  return countSiegeDeeds(
    delivered.map((row) => {
      const { side, day } = readRepeatOrder(row.instance_id)!;
      return { side: side!, askedOnDay: day, doneOnDay: campaignDay(row.at_tick) };
    }),
  );
}

/** Whom this company serves in the siege of this day. An order given up binds nobody. */
export async function readServedSide(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  companyId: string,
  today: number,
): Promise<WarSide | undefined> {
  const siege = siegeOfDay(today);
  if (siege === undefined) return undefined;
  const signed = await executor
    .selectFrom('ordinary_contracts')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where(
      'instance_id',
      'in',
      siegeOrdersUntil(today)
        .filter(({ day }) => siegeOfDay(day) === siege)
        .map(repeatOrderId),
    )
    .where(sql`state ->> 'ownerCompanyId'`, '=', companyId)
    .limit(1)
    .executeTakeFirst();
  return signed && readRepeatOrder(signed.instance_id)!.side;
}

/** The scales of the siege that goes on today, as every company sees them. */
export function projectSiege(
  today: number,
  deeds: readonly SiegeDeeds[],
  yourSide: WarSide | undefined,
  contracts: readonly OrdinaryContractDto[],
): SiegeDto | undefined {
  const siege = siegeOfDay(today);
  if (siege === undefined) return undefined;
  const winner = siegeWinner(siege, deeds[siege]!);
  const parcels = contracts.flatMap(({ instanceId, state }) => {
    const order = state === 'OFFERED' ? readRepeatOrder(instanceId) : undefined;
    return order?.side ? [[order.side, order.from] as const] : [];
  });
  const { siteId, ahead } = SIEGES[siege]!;
  return {
    siteId,
    deeds: deeds[siege]!,
    ...(ahead && { ahead }),
    ...(winner && { winner }),
    ...(yourSide && { yourSide }),
    parcelsFrom: Object.fromEntries(parcels),
  };
}
