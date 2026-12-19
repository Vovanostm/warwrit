import { compileRoadWatch, roadWatchAt, sightHasCell, worldSightIndex } from '@warwrit/game-core';
import type { WorldSurroundingsDto } from '@warwrit/protocol';
import { navigationField, sightField } from '../world-lab/cartography-field.js';

let shifts: ReturnType<typeof compileRoadWatch> | undefined;

/** Use only the requesting party's current visibility, never its chart or explored cells. */
export function visibleRoadGroups(
  visible: string,
  elapsedMs: number,
): NonNullable<WorldSurroundingsDto['roadSightings']> {
  const mask = Buffer.from(visible, 'base64');
  shifts ??= compileRoadWatch(navigationField);
  return roadWatchAt(shifts, elapsedMs)
    .filter(({ point }) =>
      sightHasCell(
        mask,
        worldSightIndex(sightField, {
          xFp: Number(point.xMicroFp) / 65_536,
          zFp: Number(point.zMicroFp) / 65_536,
        }),
      ),
    )
    .map(({ id, kind, point, state }) => ({
      id: kind === 'PATROL' ? id : 'group-v1',
      kind: kind === 'PATROL' ? 'PATROL' : 'ARMED_GROUP',
      point,
      state,
    }));
}
