import { fighterIdentityHash } from './ink-roster.js';
import { creatureArt } from './creature-art.js';
import geometry from '../../../../assets/art/combat/fighter-loadouts/geometry.json';
import type { AttackTechnique, DrawnPose } from './battle-motion.js';
import type { Unit } from './battle-presentation.js';
import type { StaticSpriteArt } from './sprite-art-types.js';
import { ochreSwordActions } from './sword-action-art.js';
import { fixedFighters, loadoutFighters } from './fighter-catalog.js';
import type { FighterSkin, LoadoutFighter } from './fighter-catalog.js';

export { fixedFighters, loadoutFighters } from './fighter-catalog.js';
export type { FighterSkin, LoadoutFighter } from './fighter-catalog.js';

type Weapon = NonNullable<Unit['weaponId']>;
// These ordered pools bind saved character IDs to art across encounters and releases.
const maleCompanySkins = ['W01S', 'W05'] as const;
const femaleCompanySkins = ['W04F', 'W05F', 'W08'] as const;

export function companyFighterSkin(
  {
    characterId,
    sex,
    appearance,
  }: { characterId?: string; sex?: string | undefined; appearance?: LoadoutFighter | undefined },
  founder = false,
): LoadoutFighter | undefined {
  if (appearance && isLoadoutFighter(appearance)) return appearance;
  if (sex !== 'male' && sex !== 'female') return undefined;
  if (founder) return sex === 'male' ? 'W01' : 'W01F';
  if (!characterId) return undefined;
  const skins = sex === 'male' ? maleCompanySkins : femaleCompanySkins;
  return skins[fighterIdentityHash(characterId) % skins.length];
}

export const isLoadoutFighter = (id: string): id is LoadoutFighter =>
  Object.hasOwn(loadoutFighters, id);
export const loadoutWeapons = [
  'sword-shield',
  'spear',
  'bow',
  'raider',
  'great-weapon',
  'fists',
] as const;

const images = import.meta.glob<string>(
  '../../../../assets/art/combat/fighter-loadouts/frames/*.webp',
  { eager: true, query: '?url', import: 'default' },
);
const art = Object.fromEntries(
  Object.entries(geometry).map(([name, frame]) => {
    const url = images[`../../../../assets/art/combat/fighter-loadouts/frames/${name}.webp`]!;
    const skin = name.split('-', 1)[0]!;
    const [left, top, width, height] = frame.visibleBounds;
    return [
      name,
      {
        ...frame,
        id: name,
        url,
        // Creature sheets follow their standing art. Human sheets are authored right.
        facing: Object.hasOwn(creatureArt, skin)
          ? creatureArt[skin as keyof typeof creatureArt].facing
          : 'RIGHT',
        visibleBounds: [left!, top!, width!, height!],
      },
    ];
  }),
) as Readonly<Partial<Record<string, StaticSpriteArt>>>;

export function readyLoadoutArt(skin: FighterSkin, weapon: Weapon) {
  const ready = art[`${skin}-${weapon}-ready`];
  return ready && { ...ready, id: skin };
}

export function fighterWeapons(skin: FighterSkin): readonly Weapon[] {
  if (!isLoadoutFighter(skin)) return [fixedFighters[skin].weapon];
  return loadoutWeapons.filter(
    (weapon) => weapon === loadoutFighters[skin].weapon || readyLoadoutArt(skin, weapon),
  );
}

function actionPrefix(skin: string, weapon: Weapon) {
  return `${skin}-${skin.startsWith('B') ? 'natural' : weapon}-`;
}

export function actionLoadoutArt(
  skin: string,
  weapon: Weapon,
  pose: DrawnPose,
  technique?: AttackTechnique,
): StaticSpriteArt | undefined {
  const prefix = actionPrefix(skin, weapon);
  if (pose === 'low-strike')
    return art[`${prefix}low-strike`] ?? actionLoadoutArt(skin, weapon, 'strike', technique);
  const techniqueDrawing = technique && art[`${prefix}${technique}-${pose}`];
  if (techniqueDrawing) return techniqueDrawing;
  const drawing = art[`${prefix}${pose}`];
  if (drawing) return drawing;
  if (skin === 'W01' && weapon === 'sword-shield') {
    if (pose === 'brace') return ochreSwordActions.evade;
    if (pose === 'windup' || pose === 'strike' || pose === 'evade') return ochreSwordActions[pose];
  }
  return undefined;
}

export function loadoutActionFrames(skin: string, weapon: Weapon): StaticSpriteArt[] {
  const prefix = actionPrefix(skin, weapon);
  const frames = Object.values(art).filter(
    (drawing): drawing is StaticSpriteArt =>
      !!drawing && drawing.id.startsWith(prefix) && drawing.id !== `${prefix}ready`,
  );
  if (skin === 'W01' && weapon === 'sword-shield') frames.push(...Object.values(ochreSwordActions));
  return frames;
}
