import geometry from '../../../../assets/art/combat/fighter-loadouts/geometry.json';
import type { AttackTechnique, DrawnPose } from './battle-motion.js';
import type { Unit } from './battle-presentation.js';
import type { StaticSpriteArt } from './sprite-art.js';
import { ochreSwordActions } from './sword-action-art.js';

export const fighterSkinNames = {
  W01: 'Боец в охристом кафтане',
  W01F: 'Седая наёмница',
  W01S: 'Боец в синем кафтане',
  W04F: 'Копейщица в синем кафтане',
  W05F: 'Лучница в капюшоне',
} as const;
type Weapon = NonNullable<Unit['weaponId']>;
export const fixedFighters = {
  W02: { name: 'Топорщик со щитом', weapon: 'raider', weaponName: 'Топор и щит' },
  W03: { name: 'Боец с двуручным топором', weapon: 'great-weapon', weaponName: 'Двуручный топор' },
  W04: { name: 'Седой копейщик', weapon: 'spear', weaponName: 'Копьё' },
  W04P: { name: 'Копейщик в рыжем кафтане', weapon: 'spear', weaponName: 'Копьё' },
  W05: { name: 'Рыжий лучник', weapon: 'bow', weaponName: 'Лук' },
  W06: { name: 'Боец с ножом', weapon: 'raider', weaponName: 'Нож' },
  W07: { name: 'Боец с молотом', weapon: 'great-weapon', weaponName: 'Молот' },
  W08: { name: 'Арбалетчица с косой', weapon: 'bow', weaponName: 'Арбалет' },
  W09: { name: 'Алебардщик в шлеме', weapon: 'spear', weaponName: 'Алебарда' },
  W10: { name: 'Командир в стёганом кафтане', weapon: 'sword-shield', weaponName: 'Меч и щит' },
  W11: { name: 'Седой боец с булавой', weapon: 'sword-shield', weaponName: 'Булава и щит' },
  W12: { name: 'Боец с фальшионом', weapon: 'raider', weaponName: 'Фальшион' },
} as const satisfies Readonly<Record<string, { name: string; weapon: Weapon; weaponName: string }>>;
export type LoadoutFighter = keyof typeof fighterSkinNames;
export type FighterSkin = LoadoutFighter | keyof typeof fixedFighters;
export const isLoadoutFighter = (id: string): id is LoadoutFighter =>
  Object.hasOwn(fighterSkinNames, id);

export function fixedFighter(id: FighterSkin) {
  return isLoadoutFighter(id) ? undefined : fixedFighters[id];
}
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
      {
        ...frame,
        id: name,
        url,
        facing: name.startsWith('B001-') ? 'LEFT' : 'RIGHT',
        visibleBounds: [left!, top!, width!, height!],
      },
    ];
  }),
) as Readonly<Partial<Record<string, StaticSpriteArt>>>;

export function readyLoadoutArt(skin: FighterSkin, weapon: Weapon) {
  const ready = art[`${skin}-${weapon}-ready`];
  return ready && { ...ready, id: skin };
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
