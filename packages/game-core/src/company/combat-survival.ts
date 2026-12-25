import type { BattleState } from '../combat/types.js';
import { COMPANY_CATALOGUE } from './definitions.js';
import { sha256Hex } from './digest.js';
import type { EconomyContext } from './economy-types.js';
import { canonicalJson } from './input.js';
import type { CommandOf } from './lifecycle-types.js';
import { COMPANY_COMMAND_SCHEMA_VERSION, COMPANY_RULESET_ID } from './model.js';
import { applyCondition } from './physical-care.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import { physicalVitals, replaceVitals } from './physical-state.js';
import { PHYSICAL_POLICY_VERSION } from './physical-types.js';

const FALL_SURVIVAL_PERCENT = 50;

const fallRoll = (battleId: string, unitId: string, slice: 0 | 1) =>
  Number.parseInt(
    sha256Hex(canonicalJson(['fall-survival-1', battleId, unitId])).slice(slice * 8, slice * 8 + 8),
    16,
  );

/**
 * Whether a fighter who fell to zero health is found alive. Their own company has to hold the
 * field, and no scavenger may have reached the body. The roll depends on the battle and the fighter alone, so every retry agrees.
 */
export function survivesFall(state: BattleState, unitId: string): boolean {
  const fallen = state.units.find((unit) => unit.id === unitId);
  return (
    state.status === 'resolved' &&
    fallen?.health === 0 &&
    fallen.eaten !== true &&
    state.outcome?.winnerSideId === fallen.sideId &&
    state.units.some(
      (unit) =>
        unit.status === 'active' &&
        (fallen.partyId === undefined
          ? unit.sideId === fallen.sideId
          : unit.partyId === fallen.partyId),
    ) &&
    fallRoll(state.battleId, unitId, 0) % 100 < FALL_SURVIVAL_PERCENT
  );
}

/** The lasting injury of a survivor: one they do not have yet, or none when they have them all. */
export function permanentInjury(
  battleId: string,
  unitId: string,
  heldConditionIds: readonly string[],
): string | undefined {
  const injuries = COMPANY_CATALOGUE.conditions.filter(
    (entry) =>
      entry.category === 'PERMANENT' &&
      entry.careId === undefined &&
      !heldConditionIds.includes(entry.id),
  );
  return injuries[fallRoll(battleId, unitId, 1) % injuries.length]?.id;
}

/** Bring a verified survivor round at one health with their injury. The wound came with the fall. */
export function reviveSurvivor(
  root: MaterializedCompanyState,
  input: {
    readonly battleId: string;
    readonly unitId: string;
    readonly characterId: string;
    readonly heldConditionIds: readonly string[];
    readonly fallSourceEventId: string;
    readonly terminalSourceEventId: string;
  },
  context: EconomyContext,
): MaterializedCompanyState {
  const { characterId, terminalSourceEventId: sourceEventId, fallSourceEventId: causeId } = input;
  const revived = {
    ...root,
    physical: replaceVitals(root.physical, {
      ...physicalVitals(root.physical, characterId),
      currentHealth: 1,
    }),
  };
  const definitionId = permanentInjury(input.battleId, input.unitId, input.heldConditionIds);
  if (definitionId === undefined) return revived;
  const id = `${causeId}:permanent-injury`;
  const command: CommandOf<'ApplyCondition'> = {
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: id,
    worldId: context.worldId,
    companyId: context.companyId,
    actorRef: { kind: 'DOMAIN_RECEIPT', id },
    expectedRevision: context.canonicalRevision,
    campaignTick: context.atTick,
    rulesetId: COMPANY_RULESET_ID,
    sourceEventId,
    type: 'ApplyCondition',
    payload: { receiptId: id, characterId, conditionDefinitionId: definitionId, causeId },
  };
  const { lifecycle, finance, physical } = applyCondition(revived, command, {
    ...context,
    physicalFacts: [
      {
        kind: 'CONDITION_SOURCE',
        version: PHYSICAL_POLICY_VERSION,
        id,
        sourceEventId,
        ordinal: 0,
        worldId: context.worldId,
        companyId: context.companyId,
        revision: context.canonicalRevision,
        atTick: context.atTick,
        characterId,
        definitionId,
        causeId,
        onsetTick: context.atTick,
      },
    ],
  });
  return { lifecycle, finance, physical };
}
