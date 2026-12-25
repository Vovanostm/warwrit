import type { StaticSpriteArt } from './sprite-art-types.js';

import geometry from '../../../../assets/art/combat/fighter-loadouts/geometry.json';

function naturalStance(id: 'B004' | 'B007') {
  const frame = geometry[`${id}-natural-ready`];
  return {
    ...frame,
    facing: 'RIGHT' as const,
    visibleBounds: frame.visibleBounds as [number, number, number, number],
    url: new URL(
      `../../../../assets/art/combat/fighter-loadouts/frames/${id}-natural-ready.webp`,
      import.meta.url,
    ).href,
  };
}

// Alpha bounds at >=25% opacity provide a provisional body height and foot baseline.
export const creatureArt = {
  B001: {
    facing: 'LEFT',
    url: new URL('../../../../assets/art/m1/battle/unit-wolf.webp', import.meta.url).href,
    width: 512,
    height: 512,
    bodyHeight: 293,
    footX: 259,
    footY: 491,
    visibleBounds: [43, 192, 432, 304],
  },
  B002: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b002/sprite.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 951,
    footX: 634.5,
    footY: 1121,
    visibleBounds: [62, 163, 1146, 964],
  },
  B003: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b003/sprite.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1024,
    footX: 635.5,
    footY: 1164,
    visibleBounds: [53, 133, 1164, 1037],
  },
  B004: naturalStance('B004'),
  B007: naturalStance('B007'),
  B017: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b017/sprite.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 950,
    footX: 641,
    footY: 1134,
    visibleBounds: [66, 177, 1150, 963],
  },
  B019: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b019/sprite.webp',
      import.meta.url,
    ).href,
    width: 1145,
    height: 1374,
    bodyHeight: 1260,
    footX: 674.5,
    footY: 1327,
    visibleBounds: [290, 60, 769, 1274],
  },
  B023: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b023/sprite-v3.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1243,
    footX: 690.5,
    footY: 1253,
    visibleBounds: [285, 3, 812, 1251],
  },
  B025: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b025/sprite.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1204,
    footX: 698.5,
    footY: 1236,
    visibleBounds: [335, 26, 727, 1217],
  },
  B030: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b030/sprite-v3.webp',
      import.meta.url,
    ).href,
    width: 1222,
    height: 1287,
    bodyHeight: 1192,
    footX: 613.5,
    footY: 1241,
    visibleBounds: [32, 43, 1163, 1204],
  },
  B037: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b037/sprite-v2.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 804,
    footX: 688.5,
    footY: 1175,
    visibleBounds: [228, 364, 921, 818],
  },
  B053: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/b053/sprite.webp',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1206,
    footX: 632.5,
    footY: 1226,
    visibleBounds: [11, 13, 1243, 1220],
  },
} satisfies Record<string, Omit<StaticSpriteArt, 'id'>>;
