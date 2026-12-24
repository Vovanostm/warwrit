import type { EncounterPublicUnitDto } from '@warwrit/protocol';
import { beastOf } from './beasts.js';

const HOSTILE_LABELS: Readonly<Record<string, string>> = {
  front: 'Налётчик с топором',
  bow: 'Налётчик-лучник',
  heavy: 'Налётчик с двуручником',
  veteran: 'Ветеран налётчиков',
  deserter: 'Дезертир',
  'deserter-archer': 'Дезертир-лучник',
  captain: 'Главарь банды',
};

/** Regular soldiers of a duchy carry the same weapons as these raiders. */
const SOLDIER_LABELS: Readonly<Record<string, string>> = {
  bow: 'Лучник полка',
  veteran: 'Солдат с топором',
  deserter: 'Солдат в кольчуге',
  'deserter-archer': 'Лучник в кольчуге',
  captain: 'Сотник',
};

const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export type RecognizedWolfPackId = 'bereznyak' | 'krivonos' | 'tikhaya-gat' | 'sheepfold';

// Numbers from 101 up belong to the three bounties fought on the same ground,
// and a lair adds the day it opened: world.wolf.lair-pack.12.4.
const wolfPackMemberPatterns: readonly (readonly [RecognizedWolfPackId, RegExp])[] = [
  ['bereznyak', /^world\.wolf\.bereznyak\.(?:leader\.01|02|03|[1-3]0[12])$/],
  ['bereznyak', /^world\.wolf\.lair-meadow\.\d+\.\d$/],
  ['krivonos', /^world\.wolf\.krivonos\.(?:leader\.01|02|03)$/],
  ['krivonos', /^world\.wolf\.lair-stray\.\d+\.\d$/],
  ['tikhaya-gat', /^world\.wolf\.tikhaya-gat\.(?:leader\.01|0[2-6])$/],
  ['tikhaya-gat', /^world\.wolf\.lair-(?:pack|graves)\.\d+\.\d$/],
  ['sheepfold', /^world\.wolf\.sheepfold\.(?:leader\.01|0[2-4]|[1-3]0[1-3])$/],
  ['sheepfold', /^world\.wolf\.lair-(?:night-)?fold\.\d+\.\d$/],
];

/** Identifies only public members of hunt packs, by the ground they are fought on. */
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
    (unit.id.startsWith('world.wolf.') && unit.id.includes('.leader.')
      ? 'Вожак волков'
      : unit.id.startsWith('world.beast.')
        ? 'Огромный зверь'
        : beastOf(unit.id)?.one) ??
    (unit.sideId === 'first-hunt-companies'
      ? 'Боец второй компании'
      : 'Участник без открытого имени')
  );
}

/** Publicly identified hunt targets, shared by battle and world observation labels. */
export function huntTargetLabel(unitId: string): string | undefined {
  if (unitId === 'world.wolf.krivonos.leader.01') return 'Вожак с рваным ухом';
  const role = raiderRole(unitId);
  return role && (isSoldier(unitId) ? SOLDIER_LABELS : HOSTILE_LABELS)[role];
}

/** Those who fight for a duchy, and not for themselves. */
export const isSoldier = (unitId: string) => unitId.startsWith('world.raider.war-');

/** The public ID of a raider says what he fights with. */
export function raiderRole(unitId: string): string | undefined {
  return /^world\.raider\.(?:old-mill|toll-post|river-camp|raid-camp|(?:lair|heavy)-[a-z]+|war-[zp]-[a-z]+|band-[a-z-]+)\.(front|bow|heavy|veteran|deserter|deserter-archer|captain)\.[\d.]+$/.exec(
    unitId,
  )?.[1];
}

function ownedFighterLabel(unitId: string, ourNames: Readonly<Record<string, string>>): string {
  const ordinal = Object.keys(ourNames).indexOf(unitId) + 1;
  return ordinal > 0 ? `Боец вашей компании ${ordinal}` : 'Боец вашей компании';
}
