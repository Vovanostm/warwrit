import type { CompanyCombatAggregateState, HuntProfile } from '@warwrit/game-core';
import type { Transaction } from 'kysely';

import { prepareStationaryFoodFacts } from '../company/travel-food.js';
import type { DatabaseSchema } from '../db/database.js';
import { fieldPartySize } from '../world/map-context.js';

const partySize = ({ economy: { lifecycle } }: CompanyCombatAggregateState) =>
  lifecycle.parties[0] ? fieldPartySize(lifecycle, lifecycle.parties[0].partyId) : 0;

/**
 * Whether a battle can start with the helper right now. A company that confirmed and then left,
 * changed, ran out of food or grew too large to fit beside the owner would hold the job up as
 * surely as one that never came.
 */
export function isHelperReady(input: {
  readonly profile: HuntProfile;
  readonly owner: CompanyCombatAggregateState;
  readonly helper: CompanyCombatAggregateState;
  /** The company revision that the helper confirmed for this attempt. */
  readonly confirmedRevision: string | undefined;
  readonly helperAtObjective: boolean;
  readonly tick: string;
}): boolean {
  const { profile, owner, helper, confirmedRevision, helperAtObjective, tick } = input;
  return (
    helperAtObjective &&
    confirmedRevision === helper.economy.lifecycle.knowledge.revision &&
    partySize(owner) + partySize(helper) <= profile.alliedSlots.length &&
    prepareStationaryFoodFacts(helper, tick, 'hunt-helper-forecast', { allowShortfall: false })
      .kind === 'PREPARED'
  );
}

const leftHelperEventId = (instanceId: string) => `hunt-started-without-helper:${instanceId}`;

/** Tells a helper that did not come why it has no place in the hunt any more. */
export async function recordLeftHelper(
  transaction: Transaction<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly companyRevision: string;
    readonly instanceId: string;
  },
): Promise<void> {
  const { worldId, companyId, companyRevision, instanceId } = input;
  await transaction
    .insertInto('company_audit_events')
    .values({
      world_id: worldId,
      company_id: companyId,
      revision: companyRevision,
      event_id: leftHelperEventId(instanceId),
      event: { schemaVersion: 1, type: 'HuntStartedWithoutHelper', instanceId },
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'company_id', 'event_id']).doNothing())
    .execute();
}

export async function wasHelperLeft(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
  instanceId: string,
): Promise<boolean> {
  const event = await transaction
    .selectFrom('company_audit_events')
    .select('event_id')
    .where('world_id', '=', worldId)
    .where('company_id', '=', companyId)
    .where('event_id', '=', leftHelperEventId(instanceId))
    .executeTakeFirst();
  return event !== undefined;
}
