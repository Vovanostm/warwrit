import { randomUUID } from 'node:crypto';
import {
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULESET_ID,
  campaignTick,
  canonicalJson,
  parseCompanyCommand,
  prepareCompanyEconomy,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  FoodFulfillmentEvidence,
  MaterializedCompanyState,
} from '@warwrit/game-core';

/**
 * Close the old food and payroll interval before a purchase changes the company. Bought food
 * cannot feed the past, and spent money cannot dodge a wage already earned.
 */
export function settleElapsedInterval(
  state: CompanyCombatAggregateState,
  tick: string,
  physicalFacts: readonly FoodFulfillmentEvidence[],
): MaterializedCompanyState | undefined {
  const { lifecycle } = state.economy;
  const { worldId, companyId } = lifecycle;
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: randomUUID(),
    worldId,
    companyId,
    actorRef: { kind: 'SYSTEM', id: 'supply-clock' },
    expectedRevision: lifecycle.revision,
    campaignTick: tick,
    rulesetId: COMPANY_RULESET_ID,
    sourceEventId: randomUUID(),
    type: 'AdvanceCampaign',
    payload: { toTick: tick, authoritativeInputs: [] },
  });
  if (!parsed.ok) throw new Error('Invalid supply clock command');
  const timed = prepareCompanyEconomy(state.economy, parsed.command, {
    worldId,
    companyId,
    principal: { kind: 'SYSTEM', id: 'supply-clock' },
    publicRevision: lifecycle.knowledge.revision,
    canonicalRevision: lifecycle.revision,
    atTick: campaignTick(tick),
    internalGrant: {
      commandId: parsed.command.commandId,
      sourceEventId: parsed.command.sourceEventId!,
      canonicalRequest: canonicalJson(parsed.command),
    },
    completeGraph: true,
    contactIds: [],
    facts: [],
    financeFacts: [],
    physicalFacts,
    practiceFacts: [],
  });
  return timed.kind === 'PREPARED' && timed.receipt.requirements.length === 0 && timed.next.physical
    ? { ...timed.next, physical: timed.next.physical }
    : undefined;
}
