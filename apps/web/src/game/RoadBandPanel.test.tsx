import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { RoadBandDto, SeenBandDto, WorldFreeMovementV2ResponseDto } from '@warwrit/protocol';

import { bandDescription, bandLabel, RoadBandPanel } from './RoadBandPanel.js';

const point = { xMicroFp: '6553600', zMicroFp: '-6553600' };
const axemen: SeenBandDto = {
  bandId: 'south-road',
  foes: [{ kind: 'AXEMAN', count: 2 }],
  advice: 'TWO',
  point,
  moving: true,
  distanceFp: 281,
  busy: false,
  pursuing: false,
  attacked: false,
};
const wolves: SeenBandDto = {
  ...axemen,
  bandId: 'grey-pack',
  foes: [{ kind: 'WOLF', count: 3 }],
  advice: 'THREE',
  distanceFp: 422,
};
const road: RoadBandDto = {
  carriesParcel: false,
  leadsPeople: false,
  schemaVersion: 1,
  serverTimeMs: '0',
  bands: [axemen],
  pursued: false,
  truce: null,
  encounterId: null,
  lastBattle: null,
};
const show = (
  change: Partial<RoadBandDto>,
  mode: WorldFreeMovementV2ResponseDto['mode'] = 'STATIONARY_TERRAIN',
) =>
  renderToStaticMarkup(
    <RoadBandPanel
      road={{ ...road, ...change }}
      nowMs={0}
      movement={{ mode, point } as WorldFreeMovementV2ResponseDto}
      canOrder
      refuge={undefined}
      message={undefined}
      onRefuge={() => undefined}
      onAttack={() => undefined}
      loot={() => null}
    />,
  );

it('tells a player who has just come back that he has time to look around', () => {
  const truce = { reason: 'RETURN', untilMs: '60000' } as const;
  expect(show({ truce })).toContain(
    'Есть время осмотреться: вас не тронут ещё 1 мин 00 с, если не нападёте сами.',
  );
  expect(show({ truce, bands: [] })).toContain('Есть время осмотреться.');
  // Nobody is in danger in a village or at the mill, so there it says nothing.
  expect(show({ truce, bands: [] }, 'STATIONARY_SITE')).toBe('');
  expect(show({ truce }, 'STATIONARY_SITE')).toContain('Здесь вас не тронут.');
});

it('sends a beaten company away from an enemy who is leaving too', () => {
  const lost = show({
    lastBattle: { instanceId: 'ci.m1.band-south-road.4', won: false },
    truce: { reason: 'RETREAT', untilMs: '600000' },
  });
  expect(lost).toContain('Враг уходит. Вас не тронут ещё 10 мин 00 с. Уведите отряд подальше.');
});

it('says what a parcel does to people, and that wolves do not want it', () => {
  const carriesParcel = true;
  expect(show({ carriesParcel })).toContain('вы везёте посылку, и её заметят издалека');
  expect(show({ carriesParcel, bands: [wolves] })).not.toContain('посылку');
  expect(show({ leadsPeople: true })).toContain('с вами люди под охраной, и вас заметят издалека');
  const chase = { pursued: true, bands: [{ ...axemen, pursuing: true }] };
  expect(show(chase)).toContain('дольше двух минут');
  expect(show({ ...chase, carriesParcel })).toContain('дольше трёх минут');
});

it('does not promise a free road to a winner who stays there', () => {
  const lastBattle = { instanceId: 'ci.m1.band-south-road.4', won: true };
  expect(show({ lastBattle, bands: [] })).toContain('На другой день могут прийти новые.');
  const met = show({ lastBattle });
  expect(met).toContain('до них шагов 180');
  expect(met).toContain('Напасть первыми');
});

const text = (html: string) => html.replaceAll(/<[^>]+>/gu, ' ').replaceAll(/\s+/gu, ' ');

it.each<[SeenBandDto['foes'], SeenBandDto['advice'] | undefined, readonly string[], string]>([
  [
    [
      { kind: 'AXEMAN', count: 1 },
      { kind: 'ARCHER', count: 1 },
    ],
    'TWO',
    [
      'Видны вооружённые люди',
      'Двое: один с топором и один с луком. До них шагов 180.',
      'Хватит двоих бойцов.',
    ],
    'Двое вооружённых · в пути',
  ],
  [
    [
      { kind: 'DESERTER', count: 1 },
      { kind: 'AXEMAN', count: 1 },
    ],
    'THREE',
    ['Двое: дезертир с мечом и щитом и налётчик с топором.', 'Нужны трое бойцов.'],
    'Двое вооружённых · в пути',
  ],
  [
    [
      { kind: 'AXEMAN', count: 2 },
      { kind: 'ARCHER', count: 1 },
    ],
    'FOUR',
    // No second company can join a fight on the road, so nobody advises to look for one.
    ['Трое: двое с топорами и один с луком.', 'Нужны четверо бойцов. За вами'],
    'Трое вооружённых · в пути',
  ],
  [
    [{ kind: 'ARCHER', count: 1 }],
    undefined,
    ['Виден человек с луком', 'Один с луком, до него шагов 180.'],
    'Один с луком · в пути',
  ],
  [
    [{ kind: 'DESERTER', count: 1 }],
    undefined,
    ['Виден дезертир с мечом и щитом', 'Дезертир с мечом и щитом, до него шагов 180.'],
    'Дезертир с мечом и щитом · в пути',
  ],
  [
    [{ kind: 'WOLF', count: 3 }],
    'THREE',
    ['Видны волки', 'Три волка, до них шагов 180.', 'Нужны трое бойцов.'],
    'Три волка · в пути',
  ],
  [
    [{ kind: 'WOLF', count: 1 }],
    undefined,
    ['Виден волк', 'Волк, до него шагов 180.'],
    'Волк · в пути',
  ],
])('names everybody who can walk on a road: %j', (foes, advice, lines, label) => {
  const { advice: _advice, ...rest } = axemen;
  const band: SeenBandDto = { ...rest, foes, ...(advice && { advice }) };
  const shown = text(show({ bands: [band] }));
  for (const line of lines) expect(shown).toContain(line);
  expect(bandLabel(band)).toBe(label);
  expect(foes.some(({ kind }) => kind === 'WOLF') && /люд|воор/iu.test(shown)).toBe(false);
});

it('speaks of the pack that is hunting the company and only then of the others', () => {
  const pursuing = { ...wolves, pursuing: true };
  const chase = text(show({ pursued: true, bands: [axemen, pursuing] }));
  expect(chase).toContain('Три волка, до них шагов 270.');
  expect(chase).toContain('дольше минуты гнаться не станут');
  expect(chase).toContain('Видны и другие. Двое с топорами, до них шагов 180.');
  expect(bandDescription(pursuing)).toBe('Три волка · идут за вами');
  // The people in sight are not the ones who hide in the wood.
  const hidden = text(show({ pursued: true, bands: [axemen] }));
  expect(hidden).toContain('погоню не видно');
  expect(hidden).toContain('Видны и другие. Двое с топорами');
  expect(hidden).toContain('дольше двух минут');
});

it('tells a winner whose people he has beaten, and nothing about a lair that is gone', () => {
  const won = (instanceId: string, from?: 'bridge' | 'graves') =>
    text(show({ bands: [], lastBattle: { instanceId, won: true, ...(from && { from }) } }));
  const people = won('ci.m1.band-wood-road.bridge.4', 'bridge');
  expect(people).toContain('Этот враг больше не нападёт.');
  expect(people).not.toContain('На другой день');
  expect(people).toContain(
    'Их лагерь на Караульном мосту, место отмечено на карте. Избавиться от него просит Тихон Бортник из Березняка.',
  );
  expect(won('ci.m1.band-grey-pack.graves.4', 'graves')).toContain(
    'Эти волки больше не нападут. Стая живёт у Братских ям, место отмечено на карте. Избавиться от неё просит Фрол Звонарь из Тихой Гати.',
  );
  expect(won('ci.m1.band-wood-road.bridge.4')).not.toMatch(/лагерь|карте/u);
});
