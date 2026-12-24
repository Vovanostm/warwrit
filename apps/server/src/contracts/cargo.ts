import { sql, type Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';

/** Does this company have somebody's parcel in its wagon, also one that it has to bring back? */
export async function carriesParcel(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
): Promise<boolean> {
  const held = JSON.stringify({ cargoCustody: [{ companyId }] });
  const parcel = await transaction
    .selectFrom('ordinary_contracts')
    .select('instance_id')
    .where('world_id', '=', worldId)
    .where(sql<boolean>`state @> ${held}::jsonb`)
    .limit(1)
    .executeTakeFirst();
  return parcel !== undefined;
}
