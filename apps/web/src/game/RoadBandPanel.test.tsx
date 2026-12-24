import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { RoadBandDto, WorldFreeMovementV2ResponseDto } from '@warwrit/protocol';

import { RoadBandPanel } from './RoadBandPanel.js';

const point = { xMicroFp: '6553600', zMicroFp: '-6553600' };
const road: RoadBandDto = {
  schemaVersion: 1,
  serverTimeMs: '0',
  band: {
    bandId: 'south-road',
    kind: 'AXEMEN',
    count: 2,
    point,
    moving: true,
    distanceFp: 281,
    busy: false,
  },
  pursued: false,
  attacking: false,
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
  expect(show({ truce, band: null })).toContain('Есть время осмотреться.');
  // Nobody is in danger in a village or at the mill, so there it says nothing.
  expect(show({ truce, band: null }, 'STATIONARY_SITE')).toBe('');
  expect(show({ truce }, 'STATIONARY_SITE')).toContain('Здесь вас не тронут.');
});

it('sends a beaten company away from an enemy who is leaving too', () => {
  const lost = show({
    lastBattle: { instanceId: 'ci.m1.band-south-road.4', won: false },
    truce: { reason: 'RETREAT', untilMs: '600000' },
  });
  expect(lost).toContain('Враг уходит. Вас не тронут ещё 10 мин 00 с. Уведите отряд подальше.');
});

it('does not promise a free road to a winner who stays there', () => {
  const lastBattle = { instanceId: 'ci.m1.band-south-road.4', won: true };
  expect(show({ lastBattle, band: null })).toContain('На другой день могут прийти новые.');
  const met = show({ lastBattle });
  expect(met).toContain('до них шагов 180');
  expect(met).toContain('Напасть первыми');
});
