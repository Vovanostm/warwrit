import { expect, it } from 'vitest';
import { PAINTED_ATLAS_SITES, worldSightCells } from '@warwrit/game-core';
import { sightField, worldSightConditionsAt } from '../world-lab/cartography-field.js';
import { visibleRoadGroups } from './road-sightings.js';

it('withholds hidden road groups, destinations and the private identity of a band', () => {
  const visible = (xFp: number, zFp: number) =>
    Buffer.from(
      worldSightCells(sightField, { xFp, zFp }, worldSightConditionsAt('0', '0')),
    ).toString('base64');
  const ford = PAINTED_ATLAS_SITES.find((site) => site.siteId === 'kamenny-brod')!.anchorFp;
  const band = {
    point: { xMicroFp: String(1911 * 65536), zMicroFp: String(-917 * 65536) },
    moving: true,
  };
  const patrol = visibleRoadGroups(visible(ford.xFp, ford.zFp), 0, [band]);
  expect(patrol).toEqual([
    {
      id: 'watch-v1',
      kind: 'PATROL',
      state: 'MOVING',
      point: {
        xMicroFp: String(ford.xFp * 65536),
        zMicroFp: String(ford.zFp * 65536),
      },
    },
  ]);
  const seen = visibleRoadGroups(visible(1911, -917), 0, [band]);
  expect(seen).toEqual([
    {
      id: 'group-v1',
      kind: 'ARMED_GROUP',
      state: 'MOVING',
      point: {
        xMicroFp: String(1911 * 65536),
        zMicroFp: String(-917 * 65536),
      },
    },
  ]);
  expect(visibleRoadGroups(visible(-2005, 1022), 0, [band])).toEqual([]);
  expect(visibleRoadGroups('', 0, [band])).toEqual([]);
});
