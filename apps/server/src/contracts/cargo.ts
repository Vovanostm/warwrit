import { sql, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { readLedGroup } from './escorts.js';

/** What makes people of the road look at a company twice. */
export interface CompanyLoad {
  /** Somebody's parcel is in its wagon, also one that it has to bring back. */
  readonly carriesParcel: boolean;
  /** It leads people to another settlement. */
  readonly leadsPeople: boolean;
}

export async function readCompanyLoad(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  atTick: string,
): Promise<CompanyLoad> {
  const held = JSON.stringify({ cargoCustody: [{ companyId }] });
  const parcel = await transaction
    .selectFrom('ordinary_contracts')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where(sql<boolean>`state @> ${held}::jsonb`)
    .limit(1)
    .executeTakeFirst();
  const group = await readLedGroup(transaction, worldId, companyId, atTick);
  return { carriesParcel: parcel !== undefined, leadsPeople: group !== undefined };
}

/** Bands notice such a company from farther away and chase it for longer. */
export async function isWorthRobbing(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  atTick: string,
): Promise<boolean> {
  const { carriesParcel, leadsPeople } = await readCompanyLoad(
    transaction,
    worldId,
    companyId,
    atTick,
  );
  return carriesParcel || leadsPeople;
}
