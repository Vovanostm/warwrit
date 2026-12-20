import { HUNT_PROFILES } from '@warwrit/game-core';
import type { Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import {
  isAvailableHuntHostile,
  readHuntWorldState,
  selectHuntWorldRow,
} from '../contracts/first-hunt-runtime.js';

/** An active enemy can block service even when it is hidden by day. */
export async function localSiteHasHostiles(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  siteId: string,
): Promise<boolean> {
  for (const hunt of HUNT_PROFILES) {
    if (hunt.objectiveLocation.siteId !== siteId) continue;
    const row = await selectHuntWorldRow(transaction, worldId, hunt, false);
    if (!row) continue;
    if (readHuntWorldState(worldId, hunt, row).hostiles.some(isAvailableHuntHostile)) return true;
  }
  return false;
}
