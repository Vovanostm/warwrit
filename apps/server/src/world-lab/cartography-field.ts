import { worldNavigationField } from '../world/navigation-field.js';
import {
  PAINTED_ATLAS_REGION,
  createWorldSightField,
  type PaintedAtlasSite,
  type PointFp,
  type WorldSightConditions,
} from '@warwrit/game-core';

export const navigationField = worldNavigationField(PAINTED_ATLAS_REGION);
export const sightField = createWorldSightField(navigationField);
const LAB_REGION_ID = 'seroe-porechye';
const LAB_GRID_EDITION = `${PAINTED_ATLAS_REGION.mapEdition}.sight-v1`;

export function cartographyIdentity(worldId: string, companyId: string) {
  return {
    worldId,
    companyId,
    regionId: LAB_REGION_ID,
    gridEdition: LAB_GRID_EDITION,
    columns: sightField.columns,
    rows: sightField.rows,
  };
}

// Immutable, provisional lab weather. The browser cannot select past or current conditions.
export function worldSightConditionsAt(epochMs: string, atMs: string): WorldSightConditions {
  const offset = BigInt(atMs) - BigInt(epochMs);
  if (offset < 0n) throw new RangeError('Sight predates world genesis');
  return {
    time: offset % 900_000n < 600_000n ? 'day' : 'night',
    weather: ['clear', 'rain', 'fog'][
      Number((offset / 900_000n) % 3n)
    ] as WorldSightConditions['weather'],
  };
}

/** Exact phase changes; callers bound stationary history to one full weather cycle. */
export function worldSightConditionBoundaries(
  epochMs: string,
  fromMs: string,
  toMs: string,
): readonly string[] {
  const epoch = BigInt(epochMs),
    from = BigInt(fromMs),
    to = BigInt(toMs);
  if (from < epoch || to < from || to - from > 86_400_000n)
    throw new RangeError('Unbounded sight interval');
  const times: string[] = [];
  for (let cycle = (from - epoch) / 900_000n; epoch + cycle * 900_000n <= to; cycle++) {
    for (const offset of [0n, 600_000n]) {
      const at = epoch + cycle * 900_000n + offset;
      if (at > from && at <= to) times.push(at.toString());
    }
  }
  return times;
}

const siteIcons = [
  'village',
  'barn',
  'town',
  'village',
  'mill',
  'bridge',
  'ruins',
  'patrol',
  'burial',
  'water',
  'camp',
  'camp',
  'watchtower',
  'barn',
  'house',
  'livestock',
  'marsh',
  'bridge',
  'wood',
  'quarry',
  'boat',
  'marsh',
  'house',
  'wood',
  'pottery',
  'wood',
  'wildlife',
  'quarry',
  'house',
  'livestock',
  'wagon',
  'watchtower',
  'water',
  'forge',
] as const;
const namedIcons: Readonly<Record<string, string>> = {
  bereznyak: 'village',
  'severny-dvor': 'barn',
  'kamenny-brod': 'town',
  'tikhaya-gat': 'village',
  'staraya-melnitsa': 'mill',
};

export function knownSiteSnapshot(site: PaintedAtlasSite): Readonly<Record<string, unknown>> {
  const numericId = Number(site.siteId.replace('porechye-atlas-site-', ''));
  const icon = namedIcons[site.siteId] ?? siteIcons[numericId - 1];
  if (!icon) throw new TypeError('Missing server site symbol');
  return {
    siteId: site.siteId,
    name: site.name,
    icon,
    point: {
      xMicroFp: String(site.anchorFp.xFp * 65_536),
      zMicroFp: String(site.anchorFp.zFp * 65_536),
    },
  };
}

function distanceToSegment(p: PointFp, a: PointFp, b: PointFp): number {
  const dx = b.xFp - a.xFp,
    dz = b.zFp - a.zFp;
  const t = Math.max(
    0,
    Math.min(1, ((p.xFp - a.xFp) * dx + (p.zFp - a.zFp) * dz) / (dx * dx + dz * dz || 1)),
  );
  return Math.hypot(p.xFp - a.xFp - t * dx, p.zFp - a.zFp - t * dz);
}

/** Coverage of an issued chart: a strip along each road, and the ground around some places. */
export function chartCoverage(
  roads: readonly (readonly PointFp[])[],
  surroundings: readonly { readonly center: PointFp; readonly radiusFp: number }[] = [],
): Uint8Array {
  const coverage = new Uint8Array(Math.ceil((sightField.columns * sightField.rows) / 8));
  for (let index = 0; index < sightField.columns * sightField.rows; index++) {
    const point = {
      xFp: sightField.origin.xFp + ((index % sightField.columns) + 0.5) * sightField.cellSizeFp,
      zFp:
        sightField.origin.zFp +
        (Math.floor(index / sightField.columns) + 0.5) * sightField.cellSizeFp,
    };
    const known =
      surroundings.some(
        ({ center, radiusFp }) =>
          Math.hypot(point.xFp - center.xFp, point.zFp - center.zFp) <= radiusFp,
      ) ||
      roads.some((road) =>
        road.slice(1).some((end, i) => distanceToSegment(point, road[i]!, end) <= 96),
      );
    if (known) coverage[index >>> 3]! |= 1 << (index & 7);
  }
  return coverage;
}
