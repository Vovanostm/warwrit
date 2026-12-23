import type { EncounterPublicUnitDto } from '@warwrit/protocol';

const HOSTILE_LABELS: Readonly<Record<string, string>> = {
  front: 'Налётчик с топором',
  bow: 'Налётчик-лучник',
  heavy: 'Налётчик с двуручником',
};

const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export type RecognizedWolfPackId = 'bereznyak' | 'krivonos' | 'tikhaya-gat' | 'sheepfold';

// Numbers from 101 up belong to the three bounties fought on the same ground.
const wolfPackMemberPatterns: readonly (readonly [RecognizedWolfPackId, RegExp])[] = [
  ['bereznyak', /^world\.wolf\.bereznyak\.(?:leader\.01|02|03|[1-3]0[12])$/],
  ['krivonos', /^world\.wolf\.krivonos\.(?:leader\.01|02|03)$/],
  ['tikhaya-gat', /^world\.wolf\.tikhaya-gat\.(?:leader\.01|0[2-6])$/],
  ['sheepfold', /^world\.wolf\.sheepfold\.(?:leader\.01|0[2-4]|[1-3]0[1-3])$/],
];

/** Identifies only public members of authored hunt packs. */
export function recognizedWolfPackId(unitId: string): RecognizedWolfPackId | undefined {
  return wolfPackMemberPatterns.find(([, pattern]) => pattern.test(unitId))?.[0];
}

/** Show only names supplied by the owner's company record or established public unit kinds. */
export function encounterUnitLabel(
  unit: Pick<EncounterPublicUnitDto, 'id' | 'sideId'>,
  ourNames: Readonly<Record<string, string>>,
): string {
  const suppliedName = ourNames[unit.id];
  if (suppliedName)
    return uuidPattern.test(suppliedName) ? ownedFighterLabel(unit.id, ourNames) : suppliedName;

  return (
    huntTargetLabel(unit.id) ??
    (unit.id.startsWith('world.wolf.')
      ? unit.id.includes('.leader.')
        ? 'Вожак волков'
        : 'Волк'
      : unit.id.startsWith('world.beast.')
        ? 'Огромный зверь'
        : undefined) ??
    (unit.sideId === 'first-hunt-companies'
      ? 'Боец второй компании'
      : 'Участник без открытого имени')
  );
}

/** Publicly identified hunt targets, shared by battle and world observation labels. */
export function huntTargetLabel(unitId: string): string | undefined {
  if (unitId === 'world.wolf.krivonos.leader.01') return 'Вожак с рваным ухом';
  const role =
    /^world\.raider\.(?:old-mill|toll-post|river-camp|raid-camp)\.(front|bow|heavy)\.\d+$/.exec(
      unitId,
    )?.[1];
  return role ? HOSTILE_LABELS[role] : undefined;
}

function ownedFighterLabel(unitId: string, ourNames: Readonly<Record<string, string>>): string {
  const ordinal = Object.keys(ourNames).indexOf(unitId) + 1;
  return ordinal > 0 ? `Боец вашей компании ${ordinal}` : 'Боец вашей компании';
}
