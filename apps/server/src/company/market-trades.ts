import { GEAR_SHOP_SITE, gearShelf, type GearGoodId } from '@warwrit/game-core';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

/**
 * Dated trades at the market of Каменный Брод, from the receipts all companies leave anyway.
 * Trades from before the shop sold gear carry no date and changed no shelf. Migration 0039 has
 * an index for each of these two conditions: change them only together with a new index.
 */
const DATED_TRADE_HERE = sql`
  event ->> 'siteId' = ${sql.lit(GEAR_SHOP_SITE)} and event ->> 'atTick' is not null
`;

export const lastMarketTradeQuery = (worldId: string) => sql<{ readonly at_tick: string }>`
  select event ->> 'atTick' as at_tick
  from company_audit_events
  where world_id = ${worldId} and ${DATED_TRADE_HERE}
    and event ->> 'type' in ('SuppliesPurchased', 'EquipmentSold')
  order by sequence desc
  limit 1
`;

export const gearSalesQuery = (worldId: string, goodIds: readonly GearGoodId[]) => sql<{
  readonly good_id: GearGoodId;
  readonly at_tick: string;
}>`
  select event ->> 'goodId' as good_id, event ->> 'atTick' as at_tick
  from company_audit_events
  where world_id = ${worldId} and ${DATED_TRADE_HERE}
    and event ->> 'type' = 'SuppliesPurchased' and event ->> 'goodId' is not null
    and event ->> 'goodId' = any(${sql.val(goodIds)}::text[])
  order by sequence
`;

/** When anybody last traded at this market. It tells whether today's purse is already open. */
export async function readLastMarketTradeTick(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<string | undefined> {
  return (await lastMarketTradeQuery(worldId).execute(executor)).rows[0]?.at_tick;
}

/** What is left of each of these goods for every company together. */
export async function readGearShelf<T extends GearGoodId>(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  goodIds: readonly T[],
  worldTick: string,
): Promise<Readonly<Record<T, ReturnType<typeof gearShelf>>>> {
  const { rows } = await gearSalesQuery(worldId, goodIds).execute(executor);
  return Object.fromEntries(
    goodIds.map((goodId) => [
      goodId,
      gearShelf(
        goodId,
        rows.filter((sale) => sale.good_id === goodId).map((sale) => sale.at_tick),
        worldTick,
      ),
    ]),
  ) as Record<T, ReturnType<typeof gearShelf>>;
}
