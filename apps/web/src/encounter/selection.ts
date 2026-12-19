/** Keep visual inspection independent from the currently authorized command actor. */
export function inspectEncounterUnit(unitId: string, authorizedActorId: string | null) {
  return {
    inspectedUnitId: unitId,
    commandUnitId: unitId === authorizedActorId ? unitId : undefined,
  };
}
