import type { StaticSpriteArt } from './sprite-art-types.js';

/** Each frame keeps the same projected body scale even as the knees and torso bend. */
export const ochreSwordActions = {
  windup: {
    facing: 'RIGHT',
    id: 'W01-windup',
    url: new URL(
      '../../../../assets/art/combat/ink-roster-motion-2026-11-28/windup.webp',
      import.meta.url,
    ).href,
    width: 439,
    height: 811,
    bodyHeight: 717,
    footX: 188,
    footY: 800,
    visibleBounds: [4, 4, 431, 803],
  },
  strike: {
    facing: 'RIGHT',
    id: 'W01-strike',
    url: new URL(
      '../../../../assets/art/combat/ink-roster-motion-2026-11-28/strike.webp',
      import.meta.url,
    ).href,
    width: 632,
    height: 697,
    bodyHeight: 717,
    footX: 264,
    footY: 686,
    visibleBounds: [4, 4, 624, 689],
  },
  evade: {
    facing: 'RIGHT',
    id: 'W01-evade',
    url: new URL(
      '../../../../assets/art/combat/ink-roster-motion-2026-11-28/evade.webp',
      import.meta.url,
    ).href,
    width: 478,
    height: 606,
    bodyHeight: 717,
    footX: 225,
    footY: 595,
    visibleBounds: [4, 4, 470, 598],
  },
} satisfies Record<'windup' | 'strike' | 'evade', StaticSpriteArt>;
