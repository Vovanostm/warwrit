import { fighterIdentityHash } from './ink-roster.js';
import { creatureArt } from './creature-art.js';
import geometry from '../../../../assets/art/combat/fighter-loadouts/geometry.json';
import type { AttackTechnique, DrawnPose } from './battle-motion.js';
import type { Unit } from './battle-presentation.js';
import type { StaticSpriteArt } from './sprite-art.js';
import { ochreSwordActions } from './sword-action-art.js';

type Weapon = NonNullable<Unit['weaponId']>;
export const loadoutFighters = {
  W01: { name: 'Боец в охристом кафтане', weapon: 'sword-shield' },
  W01F: { name: 'Седая наёмница', weapon: 'sword-shield' },
  W01S: { name: 'Боец в синем кафтане', weapon: 'sword-shield' },
  W04F: { name: 'Копейщица в синем кафтане', weapon: 'spear' },
  W05: { name: 'Рыжий лучник', weapon: 'bow' },
  W05F: { name: 'Лучница в капюшоне', weapon: 'bow' },
  W08: { name: 'Арбалетчица с косой', weapon: 'bow' },
  W13: { name: 'Наёмница в зелёном кафтане', weapon: 'sword-shield' },
  W16: { name: 'Василиса', weapon: 'spear' },
  W17: { name: 'Мирон', weapon: 'sword-shield' },
  W15: { name: 'Наёмник в сером кафтане', weapon: 'raider' },
} as const satisfies Readonly<Record<string, { name: string; weapon: Weapon }>>;
export const fixedFighters = {
  W02: { name: 'Топорщик со щитом', weapon: 'raider', weaponName: 'Топор и щит' },
  W03: { name: 'Боец с двуручным топором', weapon: 'great-weapon', weaponName: 'Двуручный топор' },
  W04: { name: 'Седой копейщик', weapon: 'spear', weaponName: 'Копьё' },
  W04P: { name: 'Копейщик в рыжем кафтане', weapon: 'spear', weaponName: 'Копьё' },
  W06: { name: 'Боец с ножом', weapon: 'raider', weaponName: 'Нож' },
  W07: { name: 'Боец с молотом', weapon: 'great-weapon', weaponName: 'Молот' },
  W09: { name: 'Алебардщик в шлеме', weapon: 'spear', weaponName: 'Алебарда' },
  W10: { name: 'Командир в стёганом кафтане', weapon: 'sword-shield', weaponName: 'Меч и щит' },
  W11: { name: 'Седой боец с булавой', weapon: 'sword-shield', weaponName: 'Булава и щит' },
  W12: { name: 'Боец с фальшионом', weapon: 'raider', weaponName: 'Фальшион' },
  W14: { name: 'Наёмница с топором и щитом', weapon: 'raider', weaponName: 'Топор и щит' },
} as const satisfies Readonly<Record<string, { name: string; weapon: Weapon; weaponName: string }>>;
export type LoadoutFighter = keyof typeof loadoutFighters;
export type FighterSkin = LoadoutFighter | keyof typeof fixedFighters;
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
