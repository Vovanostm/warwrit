import type { Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import { isAvailableHuntHostile, readSiteHuntStates } from '../contracts/first-hunt-runtime.js';

/** An active enemy can block service even when it is hidden by day. */
export async function localSiteHasHostiles(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  siteId: string,
): Promise<boolean> {
  const hunts = await readSiteHuntStates(transaction, worldId, siteId);
  return hunts.some((hunt) => hunt.hostiles.some(isAvailableHuntHostile));
}
