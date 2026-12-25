import type { Transaction } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { isRecord } from '../record-guards.js';

/**
 * What happened to a company on the road while its player was away. The report on his return
 * reads these two events from the book of the company.
 */
export type RoadEvent =
  | {
      readonly type: 'RoadBattleWithoutPlayer';
      readonly encounterId: string;
      readonly instanceId: string;
      readonly won: boolean;
      readonly atTick: string;
      /** Those of the escorted people whom the company could not protect. */
      readonly lostPeople?: readonly string[];
    }
  | {
      readonly type: 'RoadWalkedOn';
      readonly encounterId: string;
      /** How many things of the beaten it took along. */
      readonly taken: number;
      /** Nothing when it had to stay where it fought. */
      readonly siteId: string | null;
    };

/** One of each kind for a battle, however often the server tries. */
export async function recordRoadEvent(
  transaction: Transaction<DatabaseSchema>,
  company: { readonly worldId: string; readonly companyId: string; readonly revision: string },
  event: RoadEvent,
): Promise<void> {
  const { worldId, companyId, revision } = company;
  await transaction
    .insertInto('company_audit_events')
    .values({
      world_id: worldId,
      company_id: companyId,
      revision,
      event_id: `${event.type}:${event.encounterId}`,
      event: { schemaVersion: 1, ...event },
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'company_id', 'event_id']).doNothing())
    .execute();
}

const isTexts = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

export function readRoadEvent(value: unknown): RoadEvent | undefined {
  if (!isRecord(value) || typeof value['encounterId'] !== 'string') return undefined;
  const { type, encounterId, instanceId, won, atTick, lostPeople, taken, siteId } = value;
  if (
    type === 'RoadBattleWithoutPlayer' &&
    typeof instanceId === 'string' &&
    typeof won === 'boolean' &&
    typeof atTick === 'string' &&
    /^(0|[1-9][0-9]*)$/.test(atTick) &&
    (lostPeople === undefined || isTexts(lostPeople))
  )
    return { type, encounterId, instanceId, won, atTick, ...(lostPeople && { lostPeople }) };
  if (
    type === 'RoadWalkedOn' &&
    Number.isSafeInteger(taken) &&
    (siteId === null || typeof siteId === 'string')
  )
    return { type, encounterId, taken: taken as number, siteId };
  return undefined;
}
