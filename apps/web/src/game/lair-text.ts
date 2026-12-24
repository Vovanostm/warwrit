import type { FirstHuntContractViewDto, HuntLairDto } from '@warwrit/protocol';
import { lookup } from '../i18n/index.js';

type Foe = HuntLairDto['foes'][number];

const PEOPLE = ['', 'один', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро'];
/** Who they are and what they hold: one of them, then several. */
const ARMED: Readonly<
  Record<Exclude<Foe['kind'], 'WOLF'>, readonly [string, string, string, string]>
> = {
  AXEMAN: ['налётчик', 'с топором', 'налётчиков', 'с топорами'],
  HEAVY: ['налётчик', 'с двуручным мечом', 'налётчиков', 'с двуручными мечами'],
  ARCHER: ['налётчик', 'с луком', 'налётчиков', 'с луками'],
  VETERAN: ['ветеран', 'с боевым топором', 'ветеранов', 'с боевыми топорами'],
  DESERTER: ['дезертир', 'с мечом и щитом', 'дезертиров', 'с мечами и щитами'],
  DESERTER_ARCHER: ['дезертир', 'с луком', 'дезертиров', 'с луками'],
  CAPTAIN: ['главарь', 'с двуручником', 'главарей', 'с двуручниками'],
};
const list = new Intl.ListFormat('ru-RU');
const dayRule = new Intl.PluralRules('ru-RU');

const people = (count: number) => PEOPLE[count] ?? String(count);

export function foesText(foes: readonly Foe[]) {
  const total = people(foes.reduce((sum, { count }) => sum + count, 0));
  const deserters = foes.some(({ kind }) => kind === 'DESERTER');
  const armed = foes.flatMap(({ kind, count }) => {
    if (kind === 'WOLF') return [];
    const [one, weapon, many, weapons] = ARMED[kind];
    // «Налётчиков двое: один с топором». The heading has already named them.
    if (one === 'налётчик' && !deserters)
      return [`${people(count)} ${count === 1 ? weapon : weapons}`];
    return [count === 1 ? `${one} ${weapon}` : `${people(count)} ${many} ${weapons}`];
  });
  if (!armed.length) return `Волков ${total}.`;
  // «Налётчиков двое, оба с топорами», not «двое: двое».
  if (foes.length === 1 && foes[0]!.count > 1 && !deserters)
    return `Налётчиков ${total}, ${foes[0]!.count === 2 ? 'оба' : 'все'} ${ARMED[foes[0]!.kind as Exclude<Foe['kind'], 'WOLF'>][3]}.`;
  return `${deserters ? 'Врагов' : 'Налётчиков'} ${total}: ${list.format(armed)}.`;
}

function ageText(days: number) {
  if (days === 0) return 'Пришли сегодня.';
  if (days === 1) return 'Пришли вчера.';
  const rule = dayRule.select(days);
  return `Они здесь уже ${days} ${rule === 'one' ? 'день' : rule === 'few' ? 'дня' : 'дней'}.`;
}

/** How many foes came, how long ago, and what waiting costs. */
export function lairFacts({ foes, days, growing }: HuntLairDto): string {
  return [
    foesText(foes),
    ageText(days),
    ...(growing ? [lookup('contract.lair.growing')] : []),
  ].join(' ');
}

/** What a company without a seat should know about somebody else's work at a lair. */
export function lairOutsiderNote({
  lair,
  knownState,
}: Pick<FirstHuntContractViewDto, 'lair' | 'knownState'>): string | undefined {
  if (!lair) return undefined;
  switch (knownState) {
    case 'OFFERED':
      return lair.takenOver ? lookup('contract.lair.free-again') : undefined;
    case 'ACTIVE':
      return lookup(lair.takenOver ? 'contract.lair.taken-over' : 'contract.lair.taken');
    case 'ENCOUNTER_ACTIVE':
      return lookup('contract.lair.fighting');
    default:
      return lookup('contract.lair.won');
  }
}
