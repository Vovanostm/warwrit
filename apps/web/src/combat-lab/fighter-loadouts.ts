import geometry from '../../../../assets/art/combat/fighter-loadouts/geometry.json';
import type { DrawnPose } from './battle-motion.js';
import type { Unit } from './battle-presentation.js';
import type { StaticSpriteArt } from './sprite-art.js';
import { ochreSwordActions } from './sword-action-art.js';

export const fighterSkinNames = {
  W01: 'Боец в охристом кафтане',
  W01F: 'Седая наёмница',
  W01S: 'Боец в синем кафтане',
  W04F: 'Копейщица в синем кафтане',
} as const;
export type FighterSkin = keyof typeof fighterSkinNames;
export const isFighterSkin = (id: string): id is FighterSkin => Object.hasOwn(fighterSkinNames, id);
type Weapon = NonNullable<Unit['weaponId']>;
type AnimatedFighter = FighterSkin | 'W08';
export const isAnimatedFighter = (id: string): id is AnimatedFighter =>
  id === 'W08' || isFighterSkin(id);
const images = import.meta.glob<string>(
  '../../../../assets/art/combat/fighter-loadouts/frames/*.webp',
  { eager: true, query: '?url', import: 'default' },
);
const art = Object.fromEntries(
  Object.entries(geometry).map(([name, frame]) => {
    const url = images[`../../../../assets/art/combat/fighter-loadouts/frames/${name}.webp`]!;
    const [left, top, width, height] = frame.visibleBounds;
    return [
      name,
      { ...frame, id: name, url, facing: 'RIGHT', visibleBounds: [left!, top!, width!, height!] },
    ];
  }),
) as Readonly<Partial<Record<string, StaticSpriteArt>>>;

export function readyLoadoutArt(skin: FighterSkin, weapon: Weapon) {
  const ready = art[`${skin}-${weapon}-ready`];
  return ready && { ...ready, id: skin };
}

export function actionLoadoutArt(
  skin: AnimatedFighter,
  weapon: Weapon,
  pose: DrawnPose,
): StaticSpriteArt | undefined {
  if (skin === 'W01' && weapon === 'sword-shield') {
    if (pose === 'brace') return ochreSwordActions.evade;
    if (pose === 'windup' || pose === 'strike' || pose === 'evade') return ochreSwordActions[pose];
  }
  return art[`${skin}-${weapon}-${pose}`];
}

export function loadoutActionFrames(skin: AnimatedFighter, weapon: Weapon): StaticSpriteArt[] {
  return [
    ...new Set(
      (
        [
          'windup',
          'strike',
          'recover',
          'draw',
          'release',
          'hit',
          'evade',
          'brace',
          'rally',
        ] as const
      ).flatMap((pose) => actionLoadoutArt(skin, weapon, pose) ?? []),
    ),
  ];
}
