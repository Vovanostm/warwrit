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

const countOf = (foes: readonly Foe[]) => foes.reduce((sum, { count }) => sum + count, 0);

/** Each kind with its number and weapon. The heading already says who raiders are. */
function armedText(foes: readonly Foe[]): readonly string[] {
  const deserters = foes.some(({ kind }) => kind === 'DESERTER');
  return foes.flatMap(({ kind, count }) => {
    if (kind === 'WOLF') return [];
    const [one, weapon, many, weapons] = ARMED[kind];
    // «Налётчиков двое: один с топором». The heading has already named them.
    if (one === 'налётчик' && !deserters)
      return [`${people(count)} ${count === 1 ? weapon : weapons}`];
    return [count === 1 ? `${one} ${weapon}` : `${people(count)} ${many} ${weapons}`];
  });
}

export function foesText(foes: readonly Foe[]) {
  const total = people(countOf(foes));
  const deserters = foes.some(({ kind }) => kind === 'DESERTER');
  const armed = armedText(foes);
  if (!armed.length) return `Волков ${total}.`;
  // «Налётчиков двое, оба с топорами», not «двое: двое».
  if (foes.length === 1 && foes[0]!.count > 1 && !deserters)
    return `Налётчиков ${total}, ${foes[0]!.count === 2 ? 'оба' : 'все'} ${ARMED[foes[0]!.kind as Exclude<Foe['kind'], 'WOLF'>][3]}.`;
  return `${deserters ? 'Врагов' : 'Налётчиков'} ${total}: ${list.format(armed)}.`;
}

/** Regular soldiers of a duchy, armed as the strongest raiders are. */
export function soldiersText(foes: readonly Foe[]) {
  const armed = foes.flatMap(({ kind, count }) => {
    if (kind === 'WOLF') return [];
    const [, weapon, , weapons] = ARMED[kind];
    if (kind === 'CAPTAIN') return [`сотник ${weapon}`];
    return [`${people(count)} ${count === 1 ? weapon : weapons}`];
  });
  return `Солдат ${people(countOf(foes))}: ${list.format(armed)}.`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const WOLVES = ['', 'Волк', 'Два волка', 'Три волка'];

export const areWolves = (foes: readonly Foe[]) => foes.every(({ kind }) => kind === 'WOLF');

/** Who walks on the road, for a sentence of its own: «Двое: один с топором и один с луком». */
export function roadFoesText(foes: readonly Foe[]): string {
  const count = countOf(foes);
  if (areWolves(foes)) return WOLVES[count] ?? `Волки: ${count}`;
  const armed = armedText(foes);
  return capital(armed.length > 1 ? `${people(count)}: ${list.format(armed)}` : armed[0]!);
}

/** The same in two or three words, for the map. */
export const shortFoesText = (foes: readonly Foe[]): string =>
  foes.length > 1 ? `${capital(people(countOf(foes)))} вооружённых` : roadFoesText(foes);

/** One of them alone, seen from afar. */
export function loneFoeText([foe]: readonly Foe[]): string {
  if (!foe || foe.kind === 'WOLF') return 'волк';
  const [one, weapon] = ARMED[foe.kind];
  return `${one === 'налётчик' ? 'человек' : one} ${weapon}`;
}

function ageText(days: number) {
  if (days === 0) return 'Пришли сегодня.';
  if (days === 1) return 'Пришли вчера.';
  const rule = dayRule.select(days);
  return `Они здесь уже ${days} ${rule === 'one' ? 'день' : rule === 'few' ? 'дня' : 'дней'}.`;
}

/** How many foes came, how long ago, what waiting costs and which road they make unsafe. */
export function lairFacts({ foes, days, growing, raidsTomorrow, watches }: HuntLairDto): string {
  const raiders = foes[0]?.kind === 'WOLF' ? 'pack' : 'band';
  return [
    foesText(foes),
    ageText(days),
    ...(growing ? [lookup('contract.lair.growing')] : []),
    ...(raidsTomorrow === undefined
      ? []
      : [
          lookup(`contract.lair.raids.${raiders}`).replace(
            '{when}',
            raidsTomorrow ? 'завтра' : 'послезавтра',
          ),
        ]),
    ...(watches ? [lookup(`contract.lair.watches.${watches}`)] : []),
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
