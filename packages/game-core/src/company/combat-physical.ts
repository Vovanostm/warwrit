import { canonicalJson } from './input.js';
import type { BattleState } from '../combat/types.js';
import { projectCharacterCombatWithMorale } from './combat-morale.js';
import { validateCombatReceiptJournal } from './combat-receipts.js';
import type { CombatReceiptJournal } from './combat-receipts.js';
import type { FrozenEncounterBinding } from './encounter-binding.js';
import type { MaterializedCompanyState } from './physical-root-types.js';
import { physicalVitals, requirePhysical, validatePhysicalState } from './physical-state.js';

export interface PreparedCombatPhysicalEffects {
  readonly status: 'PREPARED';
  readonly root: MaterializedCompanyState;
  readonly bindingId: string;
  readonly companyId: string;
  readonly worldId: string;
  readonly sourceReceiptIds: readonly string[];
  readonly sourceEventIds: readonly string[];
  readonly proposedLastAppliedRevision: number;
}

/**
 * What a lost battle armour total does to each piece, listed from the body to the head: the
 * body armour takes every blow until nothing of it is left. Foes wear theirs down the same way.
 */
export function wearArmorPieces(conditions: readonly number[], loss: number): readonly number[] {
  let remainingLoss = loss;
  const worn = conditions.map((condition) => {
    const taken = Math.min(condition, remainingLoss);
    remainingLoss -= taken;
    return condition - taken;
  });
  requirePhysical(remainingLoss === 0, 'INVALID_SOURCE');
  return worn;
}

// Anchor both receipt paths to the pre-initiative quote. The first activation
// can already have recovered stamina. A lethal hit always consumes all health.
function lastingPools(
  binding: FrozenEncounterBinding,
  participant: FrozenEncounterBinding['participants'][number],
  unit: Pick<BattleState['units'][number], 'health' | 'stamina'>,
) {
  if (binding.schemaVersion === 1)
    return { currentHealth: unit.health, currentStamina: unit.stamina };
  const { vitals, projection } = participant;
  const healthReserve = vitals.currentHealth - projection.current.health;
  const staminaReserve = vitals.currentStamina - projection.current.stamina;
  requirePhysical(
    binding.schemaVersion === 2 &&
      (projection.schemaVersion === 6 || projection.schemaVersion === 7) &&
      projection.current.health === Math.min(vitals.currentHealth, projection.attributes.health) &&
      projection.current.stamina === Math.min(vitals.currentStamina, projection.attributes.stamina),
    'INVALID_SOURCE',
  );
  return {
    currentHealth: unit.health === 0 ? 0 : healthReserve + unit.health,
    currentStamina: staminaReserve + unit.stamina,
  };
}

/** Apply only the pool and armor delta between two adjacent, already-verified kernel states. */
export function applyCombatPhysicalReceipt(
  root: MaterializedCompanyState,
  binding: FrozenEncounterBinding,
  companyId: string,
  before: BattleState,
  after: BattleState,
): MaterializedCompanyState {
  requirePhysical(
    root.lifecycle.companyId === companyId &&
      root.lifecycle.worldId === binding.worldId &&
      before.battleId === binding.setup.battleId &&
      after.battleId === binding.setup.battleId &&
      after.revision === before.revision + 1,
    'INVALID_SOURCE',
  );
  let physical = root.physical;
  const participants = binding.participants.filter((entry) => entry.companyId === companyId);
  requirePhysical(participants.length > 0, 'INVALID_SOURCE');
  for (const participant of participants) {
    const unitBefore = before.units.find((entry) => entry.id === participant.unitId);
    const unitAfter = after.units.find((entry) => entry.id === participant.unitId);
    requirePhysical(unitBefore && unitAfter, 'INVALID_SOURCE');
    const characterId = participant.projection.characterId;
    const character = root.lifecycle.characters.find(
      (entry) => entry.identity.characterId === characterId,
    );
    requirePhysical(character, 'INVALID_SOURCE');
    if (character.presence.availability === 'DEAD') {
      requirePhysical(unitBefore.health === 0 && unitAfter.health === 0, 'INVALID_SOURCE');
      continue;
    }
    const vitals = physicalVitals(physical, characterId);
    const prior = lastingPools(binding, participant, unitBefore);
    const next = lastingPools(binding, participant, unitAfter);
    requirePhysical(
      vitals.currentHealth === prior.currentHealth &&
        vitals.currentStamina === prior.currentStamina &&
        next.currentHealth <= vitals.maximumHealth &&
        next.currentStamina <= vitals.maximumStamina,
      'INVALID_SOURCE',
    );
    physical = {
      ...physical,
      vitals: physical.vitals.map((entry) =>
        entry.characterId === characterId ? { ...entry, ...next } : entry,
      ),
    };

    requirePhysical(unitAfter.armor <= unitBefore.armor, 'INVALID_SOURCE');
    const armor = participant.projection.armor
      .filter((entry) => entry.slot === 'BODY' || entry.slot === 'HEAD')
      .toSorted((a, b) => (a.slot === b.slot ? 0 : a.slot === 'BODY' ? -1 : 1));
    requirePhysical(
      armor.reduce((sum, entry) => {
        const item = physical.items.find((candidate) => candidate.itemId === entry.itemId);
        requirePhysical(
          item &&
            item.tombstone === null &&
            item.equipped?.characterId === characterId &&
            item.definitionId === entry.definitionId,
          'INVALID_SOURCE',
        );
        return sum + item.currentCondition;
      }, 0) === unitBefore.armor,
      'INVALID_SOURCE',
    );
    const pieces = armor.map((entry) =>
      physical.items.find((candidate) => candidate.itemId === entry.itemId)!,
    );
    const worn = wearArmorPieces(
      pieces.map((item) => item.currentCondition),
      unitBefore.armor - unitAfter.armor,
    );
    const replacements = new Map(pieces.map((item, index) => [item.itemId, worn[index]!]));
    if (replacements.size)
      physical = {
        ...physical,
        items: physical.items.map((item) => {
          const currentCondition = replacements.get(item.itemId);
          return currentCondition === undefined ? item : { ...item, currentCondition };
        }),
      };
  }
  return { ...root, physical };
}

/** Apply the first activation using the policy frozen at admission. */
export function applyCombatInitialReceipt(
  root: MaterializedCompanyState,
  binding: FrozenEncounterBinding,
  companyId: string,
): MaterializedCompanyState {
  requirePhysical(
    root.lifecycle.companyId === companyId && root.lifecycle.worldId === binding.worldId,
    'INVALID_SOURCE',
  );
  let physical = root.physical;
  for (const participant of binding.participants.filter((entry) => entry.companyId === companyId)) {
    const unit = binding.initial.state.units.find((entry) => entry.id === participant.unitId);
    requirePhysical(unit, 'INVALID_SOURCE');
    const vitals = physicalVitals(physical, participant.projection.characterId);
    const next = lastingPools(binding, participant, unit);
    requirePhysical(
      canonicalJson(vitals) === canonicalJson(participant.vitals) &&
        next.currentHealth <= vitals.maximumHealth &&
        next.currentStamina <= vitals.maximumStamina,
      'INVALID_SOURCE',
    );
    physical = {
      ...physical,
      vitals: physical.vitals.map((entry) =>
        entry.characterId === participant.projection.characterId ? { ...entry, ...next } : entry,
      ),
    };
  }
  validatePhysicalState({ ...root, physical });
  return { ...root, physical };
}

function validateCompanyBinding(root: MaterializedCompanyState, journal: CombatReceiptJournal) {
  const { binding, companyId } = journal;
  requirePhysical(
    root.lifecycle.companyId === companyId &&
      root.lifecycle.worldId === binding.worldId &&
      root.lifecycle.campaignTick === binding.atTick &&
      root.finance.processedTick === binding.atTick &&
      root.physical.processedTick === binding.atTick,
    'INVALID_SOURCE',
  );
  validatePhysicalState(root);

  const participants = binding.participants.filter((entry) => entry.companyId === companyId);
  requirePhysical(participants.length > 0, 'INVALID_SOURCE');
  const characterIds = new Set<string>();
  const partyIds = new Set<string>(participants.map((entry) => entry.partyId));
  for (const partyId of partyIds) {
    const party = root.lifecycle.parties.find((entry) => entry.partyId === partyId);
    const actualMembers = root.lifecycle.characters
      .filter((entry) => entry.presence.fieldPartyId === partyId)
      .map((entry) => entry.identity.characterId)
      .sort();
    const boundMembers = participants
      .filter((entry) => entry.partyId === partyId)
      .map((entry) => entry.projection.characterId)
      .sort();
    requirePhysical(
      party &&
        actualMembers.length > 0 &&
        canonicalJson(actualMembers) === canonicalJson(boundMembers),
      'INVALID_SOURCE',
    );
  }
  validateBoundUnits(binding);

  for (const participant of participants) {
    const characterId = participant.projection.characterId;
    requirePhysical(!characterIds.has(characterId), 'INVALID_SOURCE');
    characterIds.add(characterId);
    const character = root.lifecycle.characters.find(
      (entry) => entry.identity.characterId === characterId,
    );
    requirePhysical(
      character?.presence.fieldPartyId === participant.partyId &&
        participant.revision === root.lifecycle.revision &&
        participant.physicalPolicyVersion === root.physical.policyVersion &&
        canonicalJson(
          participant.projection.schemaVersion !== 2
            ? projectCharacterCombatWithMorale(
                root,
                characterId,
                participant.projection.schemaVersion,
              )
            : projectCharacterCombatWithMorale(root, characterId),
        ) === canonicalJson(participant.projection) &&
        canonicalJson(physicalVitals(root.physical, characterId)) ===
          canonicalJson(participant.vitals),
      'INVALID_SOURCE',
    );
    const equipment = root.physical.items
      .filter((item) => item.tombstone === null && item.equipped?.characterId === characterId)
      .toSorted((a, b) => (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0));
    requirePhysical(
      canonicalJson(equipment) === canonicalJson(participant.equipment),
      'INVALID_SOURCE',
    );
  }
}

function validateBoundUnits(binding: FrozenEncounterBinding): void {
  const unitIds = new Set<string>();
  const itemIds = new Set<string>();
  for (const participant of binding.participants) {
    requirePhysical(!unitIds.has(participant.unitId), 'INVALID_SOURCE');
    unitIds.add(participant.unitId);
    const unit = binding.setup.units.find((entry) => entry.id === participant.unitId);
    requirePhysical(
      unit &&
        unit.sideId === participant.sideId &&
        canonicalJson(unit.position) === canonicalJson(participant.position) &&
        unit.weaponId === participant.projection.weapon.profileId &&
        canonicalJson(unit.weapon ?? null) ===
          canonicalJson(
            'numbers' in participant.projection.weapon
              ? participant.projection.weapon.numbers
              : null,
          ) &&
        canonicalJson(unit.capabilities ?? null) ===
          canonicalJson(
            'capabilities' in participant.projection ? participant.projection.capabilities : null,
          ) &&
        canonicalJson(unit.skillRanks ?? null) ===
          canonicalJson(
            'skillRanks' in participant.projection ? participant.projection.skillRanks : null,
          ) &&
        unit.moralePolicy ===
          ('moralePolicy' in participant.projection
            ? participant.projection.moralePolicy
            : undefined) &&
        canonicalJson(unit.attributes) === canonicalJson(participant.projection.attributes) &&
        canonicalJson(unit.initialPools) === canonicalJson(participant.projection.current),
      'INVALID_SOURCE',
    );
    for (const item of participant.equipment) {
      requirePhysical(!itemIds.has(item.itemId), 'INVALID_SOURCE');
      itemIds.add(item.itemId);
    }
  }
}

/** G07 physical pool/armor candidate only; G08-G10 own conditions, outcomes and cursor. */
export function prepareCombatPhysicalEffects(
  initialRoot: MaterializedCompanyState,
  journal: CombatReceiptJournal,
): PreparedCombatPhysicalEffects {
  // This history check assumes journal provenance was authenticated by the G06 adapter/storage boundary.
  const validated = validateCombatReceiptJournal(journal);
  requirePhysical(validated.receipts.length > 0, 'INVALID_SOURCE');
  // The canonical root is validated below; share its unaffected immutable state rather than
  // imposing the external-evidence serializer's per-value size limit on the whole root.
  const root = initialRoot;
  validateCompanyBinding(root, validated);

  const finalState = validated.receipts.at(-1)?.transition.state ?? validated.binding.initial.state;
  const participantByUnit = new Map(
    validated.binding.participants
      .filter((participant) => participant.companyId === validated.companyId)
      .map((participant) => [participant.unitId, participant]),
  );
  let physical = root.physical;
  for (const [unitId, participant] of participantByUnit) {
    const unit = finalState.units.find((entry) => entry.id === unitId);
    requirePhysical(unit, 'INVALID_SOURCE');

    const characterId = participant.projection.characterId;
    const vitals = physicalVitals(physical, characterId);
    const next = lastingPools(validated.binding, participant, unit);
    physical = {
      ...physical,
      vitals: physical.vitals.map((entry) =>
        entry.characterId === characterId ? { ...entry, ...next } : entry,
      ),
    };

    const initialArmor = participant.projection.current.armor;
    const armorLoss = initialArmor - unit.armor;
    requirePhysical(armorLoss >= 0, 'INVALID_SOURCE');
    const armor = participant.projection.armor
      .filter((entry) => entry.slot === 'BODY' || entry.slot === 'HEAD')
      .toSorted((a, b) => (a.slot === b.slot ? 0 : a.slot === 'BODY' ? -1 : 1));
    const pieces = armor.map((entry) => {
      const item = physical.items.find((candidate) => candidate.itemId === entry.itemId);
      requirePhysical(
        item &&
          item.tombstone === null &&
          item.equipped?.characterId === characterId &&
          item.equipped.slots.length === 1 &&
          item.equipped.slots[0] === entry.slot &&
          item.definitionId === entry.definitionId &&
          item.maximumCondition === entry.maximumArmor &&
          item.currentCondition === entry.currentArmor,
        'INVALID_SOURCE',
      );
      return item;
    });
    const worn = wearArmorPieces(
      pieces.map((item) => item.currentCondition),
      armorLoss,
    );
    const replacements = new Map(pieces.map((item, index) => [item.itemId, worn[index]!]));
    if (replacements.size) {
      physical = {
        ...physical,
        items: physical.items.map((item) => {
          const currentCondition = replacements.get(item.itemId);
          return currentCondition === undefined ? item : { ...item, currentCondition };
        }),
      };
    }
    // `vitals` is read above to ensure every bound character has a canonical pool.
    requirePhysical(
      next.currentHealth <= vitals.maximumHealth && next.currentStamina <= vitals.maximumStamina,
      'INVALID_SOURCE',
    );
  }

  const candidate = Object.freeze({ ...root, physical });
  validatePhysicalState(candidate);
  const sourceReceiptIds = Object.freeze(
    validated.receipts.map((entry) => entry.request.payload.receiptId),
  );
  const sourceEventIds = Object.freeze(validated.receipts.flatMap((entry) => entry.sourceEventIds));
  return Object.freeze({
    status: 'PREPARED' as const,
    root: candidate,
    bindingId: validated.binding.bindingId,
    companyId: validated.companyId,
    worldId: validated.binding.worldId,
    sourceReceiptIds,
    sourceEventIds,
    proposedLastAppliedRevision: validated.proposedLastAppliedRevision,
  });
}
