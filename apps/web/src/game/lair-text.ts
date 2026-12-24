import type { FirstHuntContractViewDto, HuntLairDto } from '@warwrit/protocol';
import { lookup } from '../i18n/index.js';

type Foe = HuntLairDto['foes'][number];

const PEOPLE = ['', 'один', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро'];
const WEAPONS: Readonly<Record<Exclude<Foe['kind'], 'WOLF'>, readonly [string, string]>> = {
  AXEMAN: ['с топором', 'с топорами'],
  HEAVY: ['с двуручным мечом', 'с двуручными мечами'],
  ARCHER: ['с луком', 'с луками'],
};
const list = new Intl.ListFormat('ru-RU');
const dayRule = new Intl.PluralRules('ru-RU');

const people = (count: number) => PEOPLE[count] ?? String(count);

function foesText(foes: readonly Foe[]) {
  const total = people(foes.reduce((sum, { count }) => sum + count, 0));
  const armed = foes.flatMap(({ kind, count }) =>
    kind === 'WOLF' ? [] : [`${people(count)} ${WEAPONS[kind][count === 1 ? 0 : 1]}`],
  );
  return armed.length ? `Налётчиков ${total}: ${list.format(armed)}.` : `Волков ${total}.`;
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
