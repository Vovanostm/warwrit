import type { CompanyFieldGuideResponseDto, CompanyFieldGuideSpeciesId } from '@warwrit/protocol';
import type { CompanyCombatAggregateState } from '@warwrit/game-core';

const SPECIES_BY_HUNT = new Map<string, CompanyFieldGuideSpeciesId>([
  ['ci.m1.wolf-trail.01', 'wolf'],
  ['ci.m1.sheepfold.01', 'wolf'],
  ['ci.m1.not-one-pack.01', 'wolf'],
  ['ci.m1.whose-wolves.01', 'wolf'],
  ['ci.m1.mill-beast.01', 'mill-beast'],
]);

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
    const species = SPECIES_BY_HUNT.get(admission.instanceId);
    if (species) speciesByEncounter.set(admission.encounterId, species);
  }
  const counts = new Map<CompanyFieldGuideSpeciesId, number>();
  for (const species of speciesByEncounter.values())
    counts.set(species, (counts.get(species) ?? 0) + 1);
  return {
    companyId: state.economy.lifecycle.companyId,
    entries: (['wolf', 'mill-beast'] as const).flatMap((speciesId) => {
      const encounterCount = counts.get(speciesId);
      return encounterCount ? [{ speciesId, encounterCount }] : [];
    }),
  };
}
