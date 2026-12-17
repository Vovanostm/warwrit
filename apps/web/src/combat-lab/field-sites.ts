import {
  COMBAT_LAB_EXIT_EDGES,
  type CombatLabExits,
  type CombatLabFieldRecipe,
  type CombatLabObstacle,
} from '@warwrit/protocol';

type Location = CombatLabFieldRecipe['location'];
type Relief = CombatLabFieldRecipe['relief'];
type LegacyLocation = 'mill' | 'wood' | 'ford' | 'field';
export type NewLocation = Exclude<Location, LegacyLocation>;
type Gate = readonly [name: string, firstRow: number];
type Landmark = readonly [kind: CombatLabObstacle, q: number, r: number];
type SitePlan = {
  name: string;
  titles: Record<Relief, string>;
  route: string;
  gates: readonly [Gate, Gate];
  landmarks: readonly Landmark[];
  bend: number;
};

export const sitePlans = {
  gat: {
    name: 'Тихая Гать',
    titles: {
      ridge: 'Брёвна через топь',
      hollow: 'Заводь у мостков',
      knolls: 'Островки за настилом',
    },
    route: 'По брёвнам можно пересечь топь. По обе стороны настила сапоги вязнут в иле.',
    gates: [
      ['Мостки перевозчика', 5],
      ['Тропа в камышах', 5],
    ],
    landmarks: [
      ['skiff', 2, 8],
      ['timber', 6, 2],
      ['stump', 10, 8],
    ],
    bend: 0.35,
  },
  chapel: {
    name: 'Двор часовни',
    titles: {
      ridge: 'Паперть над двором',
      hollow: 'Проезд у часовни',
      knolls: 'По обе стороны паперти',
    },
    route:
      'От калитки к большим воротам двор пересекает мощёная дорожка. С паперти виден весь проход.',
    gates: [
      ['Калитка у часовни', 1],
      ['Большие ворота', 9],
    ],
    landmarks: [
      ['boulder', 4, 8],
      ['cart', 10, 3],
      ['fence', 7, 8],
    ],
    bend: 0.8,
  },
  bridge: {
    name: 'Под Каменным мостом',
    titles: { ridge: 'Насыпь у моста', hollow: 'Проход под аркой', knolls: 'Между устоями' },
    route:
      'Под насыпью тянется узкая полоса песка. Возле шалашей к воде можно спуститься в обход уступа.',
    gates: [
      ['Шалаши под аркой', 5],
      ['Съезд с насыпи', 8],
    ],
    landmarks: [
      ['shelter', 2, 8],
      ['sacks', 4, 8],
      ['boulder', 10, 3],
      ['timber', 7, 2],
    ],
    bend: -1.2,
  },
  willows: {
    name: 'Старый брод у ив',
    titles: { ridge: 'Галечная коса', hollow: 'Протоки под ивами', knolls: 'Две отмели' },
    route:
      'Светлая полоса гальки ведёт между протоками. Сойти с неё можно, но идти по илу медленнее.',
    gates: [
      ['Тропа под ивами', 1],
      ['Дальний берег', 8],
    ],
    landmarks: [
      ['boulder', 4, 7],
      ['stump', 2, 4],
      ['boulder', 9, 2],
      ['skiff', 12, 5],
    ],
    bend: -0.55,
  },
  spring: {
    name: 'Овраг над родником',
    titles: { ridge: 'Бровка над родником', hollow: 'По дну оврага', knolls: 'Два склона у ключа' },
    route: 'По дну оврага тропа огибает крутой склон. Сверху к роднику ведут два пологих спуска.',
    gates: [
      ['Тропа у родника', 2],
      ['Выход в березняк', 6],
    ],
    landmarks: [
      ['birch', 6, 8],
      ['stump', 3, 6],
      ['boulder', 10, 2],
    ],
    bend: 1.8,
  },
  granary: {
    name: 'Амбар Кондрата',
    titles: { ridge: 'Помост у амбара', hollow: 'Тележная колея', knolls: 'Валы у гумна' },
    route:
      'У помоста сложены мешки. Телегу можно обойти по утоптанному проезду, который выводит на дорогу.',
    gates: [
      ['Сходни у амбара', 4],
      ['Тележная дорога', 2],
    ],
    landmarks: [
      ['sacks', 3, 8],
      ['sacks', 5, 8],
      ['cart', 9, 5],
      ['timber', 12, 7],
    ],
    bend: -0.75,
  },
  fold: {
    name: 'Овечий загон',
    titles: { ridge: 'Выгон над загоном', hollow: 'Проход в плетне', knolls: 'Пригорки у кошары' },
    route:
      'Две линии плетня сходятся у прогона. Через разрыв между ними можно пройти к дальней изгороди.',
    gates: [
      ['Верхняя калитка', 8],
      ['Прогон к дороге', 4],
    ],
    landmarks: [
      ['hurdle', 4, 5],
      ['hurdle', 5, 4],
      ['hurdle', 6, 3],
      ['hurdle', 8, 8],
      ['hurdle', 9, 7],
      ['hurdle', 10, 6],
    ],
    bend: -1.35,
  },
  camp: {
    name: 'Старая стоянка',
    titles: {
      ridge: 'Стоянка на уступе',
      hollow: 'Ложбина у стоянки',
      knolls: 'Два бугра у брода',
    },
    route:
      'От навеса тропа раздваивается. Один рукав огибает высокий бугор, другой спускается к воде.',
    gates: [
      ['Лесная тропа', 7],
      ['Береговая тропа', 2],
    ],
    landmarks: [
      ['shelter', 3, 8],
      ['timber', 5, 8],
      ['stump', 11, 3],
      ['birch', 7, 1],
    ],
    bend: 1.25,
  },
} as const satisfies Record<NewLocation, SitePlan>;

const legacyGates: Record<LegacyLocation, readonly [Gate, Gate]> = {
  mill: [
    ['Тропа у колеса', 6],
    ['Выезд со двора', 3],
  ],
  wood: [
    ['Берёзовая тропа', 6],
    ['Дальняя просека', 3],
  ],
  ford: [
    ['Тропа вдоль реки', 5],
    ['Сухой берег', 2],
  ],
  field: [
    ['Межевая тропа', 3],
    ['Полевая дорога', 7],
  ],
};

export function isNewLocation(location: Location): location is NewLocation {
  return Object.hasOwn(sitePlans, location);
}

export function fieldExits(location: Location): CombatLabExits {
  const [left, right] = isNewLocation(location) ? sitePlans[location].gates : legacyGates[location];
  const gate = (q: number, [name, r]: Gate) => ({
    name,
    hexes: [
      { q, r },
      { q, r: r + 1 },
    ],
  });
  return {
    human: gate(COMBAT_LAB_EXIT_EDGES.human, left),
    opponent: gate(COMBAT_LAB_EXIT_EDGES.opponent, right),
  };
}

const approachBend = { mill: 0.45, wood: -0.35, ford: 3.5, field: -0.4 };
export const LANE_HALF_WIDTH = 1.1;

/** Continuous centre lines in axial coordinates for both terrain and paint. */
export function fieldLaneRows(location: Location, q: number): readonly number[] {
  const { gates, bend } = isNewLocation(location)
    ? sitePlans[location]
    : { gates: legacyGates[location], bend: approachBend[location] };
  const fraction = q / COMBAT_LAB_EXIT_EDGES.opponent;
  const arc = Math.sin(fraction * Math.PI);
  const middle = gates[0][1] + 0.5 + (gates[1][1] - gates[0][1]) * fraction + bend * arc;
  if (location !== 'camp' || q === 0 || q === COMBAT_LAB_EXIT_EDGES.opponent) return [middle];
  return [middle - 2.4 * arc, middle + 2.4 * arc];
}
