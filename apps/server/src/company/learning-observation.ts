import { randomUUID } from 'node:crypto';
import {
  canonicalJson,
  companySourceKey,
  type CommandOf,
  type CompanyCombatAggregateState,
} from '@warwrit/game-core';
import type { Transaction } from 'kysely';
import type { DatabaseSchema } from '../db/database.js';
import { prepareCourseAdvance } from './courses.js';
import { updateCompanyAggregateWithReceipt } from './repository.js';
import { prepareStationaryFoodFacts } from './travel-food.js';

export async function commitLearningObservation(
  transaction: Transaction<DatabaseSchema>,
  state: CompanyCombatAggregateState,
  command: CommandOf<'AdvanceCampaign'>,
  kind: 'COURSE_OBSERVATION' | 'RETRAINING_OBSERVATION',
) {
  const {
    commandId,
    payload: { toTick },
  } = command;
  const food = prepareStationaryFoodFacts(state, toTick, commandId, { allowShortfall: true });
  if (food.kind !== 'PREPARED') return undefined;
  const prepared = prepareCourseAdvance({
    state,
    command,
    physicalFacts: food.facts,
  });
  if (prepared.kind !== 'PREPARED') return undefined;
  const next = prepared.next;
  const response = {
    commandId,
    ok: true as const,
    publicRevision: next.economy.lifecycle.knowledge.revision,
  };
  const sourceKey = companySourceKey(command);
  if (sourceKey === null) return undefined;
  await updateCompanyAggregateWithReceipt(
    transaction,
    state.economy.lifecycle.revision,
    next.economy.lifecycle.revision,
    next,
    {
      command,
      receipt: {
        receiptId: randomUUID(),
        commandId,
        sourceKey,
        requestKey: canonicalJson({ kind, commandId, toTick }),
        response,
        resultingRevision: next.economy.lifecycle.revision,
      },
      auditEvents: prepared.events.map((event) => ({
        eventId: (event as { readonly id?: string }).id ?? randomUUID(),
        revision: next.economy.lifecycle.revision,
        event,
      })),
    },
  );
  return next;
}
