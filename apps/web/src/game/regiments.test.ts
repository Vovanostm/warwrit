import type { SettlementSituationDto, SiegeDto, WorldLabCartographyDto } from '@warwrit/protocol';
import { expect, it } from 'vitest';

import { roadPeopleName, standingRegiments } from './regiments.js';

const point = { xMicroFp: '65536', zMicroFp: '0' };
const known = ['severny-dvor', 'tikhaya-gat'].map((siteId) => ({
  siteId,
  point,
})) as unknown as WorldLabCartographyDto['sites'];
const siege: SiegeDto = {
  siteId: 'tikhaya-gat',
  deeds: { zhitnoe: 0, polesye: 0 },
  parcelsFrom: {},
  fightsFrom: {},
  camps: { zhitnoe: { xFp: 2, zFp: -1 }, polesye: { xFp: 0, zFp: 3 } },
};
const news: readonly SettlementSituationDto[] = [
  { kind: 'OCCUPIED', siteId: 'severny-dvor', daysLeft: 8, side: 'polesye' },
  { kind: 'SIEGE', siteId: 'tikhaya-gat', daysLeft: 4 },
  { kind: 'WAR_COMES', siteId: 'kamenny-brod', daysLeft: 4 },
];

it('puts both camps and the garrison where the news says they stand', () => {
  expect(standingRegiments(news, siege, known)).toEqual([
    { side: 'polesye', siteId: 'severny-dvor', stands: 'QUARTERS', point },
    {
      side: 'zhitnoe',
      siteId: 'tikhaya-gat',
      stands: 'CAMP',
      point: { xMicroFp: '131072', zMicroFp: '-65536' },
    },
    {
      side: 'polesye',
      siteId: 'tikhaya-gat',
      stands: 'CAMP',
      point: { xMicroFp: '0', zMicroFp: '196608' },
    },
  ]);
});

it('keeps a settlement that the player does not know off the map', () => {
  expect(standingRegiments(news, siege, [])).toEqual([]);
});

it('tells the soldiers of a duchy from the town watch', () => {
  expect(roadPeopleName({ kind: 'REGIMENT', side: 'polesye' })).toBe('Полесский дозор');
  expect(roadPeopleName({ kind: 'PATROL' })).toBe('Дозор');
});
