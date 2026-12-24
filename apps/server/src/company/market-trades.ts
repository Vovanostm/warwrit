import { GEAR_GOOD_IDS, GEAR_SHOP_SITE, gearShelf, type GearGoodId } from '@warwrit/game-core';
import { sql, type Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

interface MarketTrade {
  readonly good_id: string | null;
  readonly at_tick: string;
}

/**
 * Every dated trade at the market of Каменный Брод, oldest first, from the receipts all companies
 * leave anyway. Trades from before the shop sold gear carry no date and changed no shelf.
 */
export async function readMarketTrades(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
): Promise<readonly MarketTrade[]> {
  const { rows } = await sql<MarketTrade>`
    select event ->> 'goodId' as good_id, event ->> 'atTick' as at_tick
    from company_audit_events
    where world_id = ${worldId}
      and event ->> 'type' in ('SuppliesPurchased', 'EquipmentSold')
      and event ->> 'siteId' = ${GEAR_SHOP_SITE}
      and event ->> 'atTick' is not null
    order by sequence
  `.execute(executor);
  return rows;
}

export function gearOnShelf(trades: readonly MarketTrade[], worldTick: string) {
  return Object.fromEntries(
    GEAR_GOOD_IDS.map((goodId) => [
      goodId,
      gearShelf(
        goodId,
        trades.filter((trade) => trade.good_id === goodId).map((trade) => trade.at_tick),
        worldTick,
      ),
    ]),
  ) as Record<GearGoodId, ReturnType<typeof gearShelf>>;
}
