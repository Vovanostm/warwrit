import type { CompanyFieldGuideResponseDto, CompanyFieldGuideSpeciesId } from '@warwrit/protocol';
import { huntProfile, type CompanyCombatAggregateState } from '@warwrit/game-core';

/** A beast is known by what it fights with. In this order it stands in the guide. */
const SPECIES: readonly (readonly [weaponItemId: string, CompanyFieldGuideSpeciesId])[] = [
  ['wolf-fangs', 'wolf'],
  ['boar-tusks', 'boar'],
  ['grave-claws', 'grave-beast'],
  ['bear-claws', 'bear'],
  ['bare-bones', 'bones'],
  ['beast-claws', 'mill-beast'],
];

function speciesOfHunt(instanceId: string): CompanyFieldGuideSpeciesId | undefined {
  const foes = huntProfile(instanceId)?.hostiles ?? [];
  return SPECIES.find(
    ([weapon]) => foes.length > 0 && foes.every(({ weaponItemId }) => weaponItemId === weapon),
  )?.[1];
}

export interface FieldGuideAdmission {
  readonly encounterId: string;
  readonly instanceId: string;
}

export function companyFieldGuideEncounterIds(state: CompanyCombatAggregateState): string[] {
  const encounterIds = new Set(
    state.encounter.completed.flatMap((entry) => {
      const match = /^encounter:([^:]+):terminal$/u.exec(entry.terminalSourceEventId);
      return match ? [match[1]!] : [];
    }),
  );
  if (state.encounter.active) encounterIds.add(state.encounter.active.binding.setup.battleId);
  return [...encounterIds];
}

export function projectCompanyFieldGuide(
  state: CompanyCombatAggregateState,
  admissions: readonly FieldGuideAdmission[],
): CompanyFieldGuideResponseDto {
  const speciesByEncounter = new Map<string, CompanyFieldGuideSpeciesId>();
  const admittedEncounterIds = new Set(companyFieldGuideEncounterIds(state));
  for (const admission of admissions) {
    if (!admittedEncounterIds.has(admission.encounterId)) continue;
    const species = speciesOfHunt(admission.instanceId);
    if (species) speciesByEncounter.set(admission.encounterId, species);
  }
  const counts = new Map<CompanyFieldGuideSpeciesId, number>();
  for (const species of speciesByEncounter.values())
    counts.set(species, (counts.get(species) ?? 0) + 1);
  return {
    companyId: state.economy.lifecycle.companyId,
    entries: SPECIES.flatMap(([, speciesId]) => {
      const encounterCount = counts.get(speciesId);
      return encounterCount ? [{ speciesId, encounterCount }] : [];
    }),
  };
}
