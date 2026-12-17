import { creatureArt } from './creature-art.js';
import { fighterPortraitBounds, hasFighterPortrait } from './fighter-portraits.js';
import { inkRoster, inkSpriteId } from './ink-roster.js';
import type { Unit } from './battle-presentation.js';
import {
  isLoadoutFighter,
  loadoutFighters,
  readyLoadoutArt,
  type FighterSkin,
} from './fighter-loadouts.js';

export interface StaticSpriteArt {
  readonly facing: 'LEFT' | 'RIGHT' | 'FRONT';
  readonly id: string;
  readonly url: string;
  /** Gallery measurements in source pixels. Body height excludes weapons and canvas margin. */
  readonly width: number;
  readonly height: number;
  readonly bodyHeight: number;
  readonly portraitBounds?: readonly [number, number, number, number];
  readonly footX: number;
  readonly footY: number;
  /** Opaque art bounds plus a small source-pixel safety margin; UI never crops anatomy. */
  readonly visibleBounds: readonly [number, number, number, number];
}

export type Facing = -1 | 1;

/** Horizontal scale relative to the source drawing, never the previous frame. */
export function spriteMirror(art: StaticSpriteArt, face?: Facing): Facing {
  if (!face || art.facing === 'FRONT') return 1;
  return (art.facing === 'LEFT') === (face === -1) ? 1 : -1;
}

export function spriteScale(art: StaticSpriteArt): number {
  if (art.id.startsWith('W')) return (1.4 * 0.82) / art.bodyHeight;
  const id = art.id.split('-', 1)[0]!;
  const body = ({ B001: 0.73, B053: 1.62, B002: 1.62 } as Record<string, number>)[id] ?? 1.23;
  return (body * 0.82) / art.bodyHeight;
}

export function spriteVisibleExtents(art: StaticSpriteArt) {
  const [left, top, width, height] = art.visibleBounds;
  return [left, top, left + width, top + height] as const;
}

export function spriteGeometry(art: StaticSpriteArt, scale = 1) {
  const factor = spriteScale(art) * scale;
  const width = art.width * factor;
  const [left, top, right, bottom] = spriteVisibleExtents(art);
  return {
    width,
    height: art.height * factor,
    anchorX: (art.footX / art.width - 0.5) * width,
    footY: (art.footY - art.height / 2) * factor,
    corners: [left, right].flatMap((x) =>
      [top, bottom, art.footY].map((y) => ({
        x: (x - art.footX) * factor,
        up: (art.footY - y) * factor,
      })),
    ),
  };
}

const art = {
  ...inkRoster,
  W13: readyLoadoutArt('W13', 'sword-shield')!,
  W14: readyLoadoutArt('W14', 'raider')!,
  W15: readyLoadoutArt('W15', 'raider')!,
  W03: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/w03/sprite.png',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1171,
    footX: 642.75,
    footY: 1153.5,
    visibleBounds: [297, 43, 931, 1185],
  },
  W06: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/w06/sprite.png',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1173,
    footX: 656.5,
    footY: 1149,
    visibleBounds: [326, 33, 621, 1186],
  },
  W07: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/w07/sprite.png',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 1157,
    footX: 658,
    footY: 1155,
    visibleBounds: [320, 50, 650, 1170],
  },
  W09: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/w09/sprite.png',
      import.meta.url,
    ).href,
    width: 1145,
    height: 1374,
    bodyHeight: 958,
    footX: 556.75,
    footY: 1190.5,
    visibleBounds: [135, 152, 929, 1092],
  },
  W10: {
    facing: 'RIGHT',
    url: new URL(
      '../../../../assets/art/combat/stage1-2026-10-09/roster/w10/sprite.png',
      import.meta.url,
    ).href,
    width: 1254,
    height: 1254,
    bodyHeight: 904,
    footX: 614,
    footY: 955,
    visibleBounds: [289, 51, 816, 911],
  },
  ...creatureArt,
} satisfies Record<string, Omit<StaticSpriteArt, 'id'>>;

type SpriteId = keyof typeof art;

// First entry is the ordinary campaign weapon. Lab profiles can refine its silhouette.
const weaponProfiles: Readonly<
  Record<Exclude<NonNullable<Unit['weaponId']>, 'fists'>, readonly string[]>
> = {
  'sword-shield': ['W01', 'W10', 'W11'],
  raider: ['W02', 'W06', 'W12'],
  'great-weapon': ['W03', 'W07'],
  spear: ['W04', 'W04P', 'W09'],
  bow: ['W05', 'W08'],
};

const UNARMED_W01: StaticSpriteArt = {
  id: 'W01-unarmed',
  facing: 'RIGHT',
  url: new URL(
    '../../../../assets/art/combat/stage1-2026-10-09/roster/w01-unarmed/sprite.png',
    import.meta.url,
  ).href,
  width: 1240,
  height: 1269,
  bodyHeight: 1241,
  footX: 639,
  footY: 1207.5,
  visibleBounds: [284, 14, 685, 1249],
};

const creatureNames: ReadonlyArray<readonly [RegExp, SpriteId]> = [
  [/wolf|волк/i, 'B001'],
  [/bear|медвед/i, 'B002'],
  [/boar|вепр/i, 'B003'],
  [/grave.?beast|могильн.*звер/i, 'B017'],
  [/grave.?warden|могильн.*сторож/i, 'B019'],
  [/hanging|висельн/i, 'B023'],
  [/reed|камыш/i, 'B025'],
  [/shore|берегов/i, 'B030'],
  [/hollow.?voice|пустоголос/i, 'B037'],
  [/mill|мельнич/i, 'B053'],
];

const UNKNOWN_COMBATANT: StaticSpriteArt = {
  id: 'unknown-combatant',
  facing: 'FRONT',
  url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 256 512%22%3E%3Cpath fill=%22%231d201f%22 stroke=%22%23b4a990%22 stroke-width=%228%22 d=%22M128 22c-39 0-65 34-65 76s26 73 65 73 65-31 65-73-26-76-65-76Zm-75 180L20 440h66l16-109 11 159h43l11-159 16 109h66l-33-238-39-28H99Z%22/%3E%3C/svg%3E',
  width: 256,
  height: 512,
  bodyHeight: 418,
  footX: 128,
  footY: 486,
  visibleBounds: [16, 16, 240, 496],
};

export function fighterSkinForUnit(unit: Unit): FighterSkin | undefined {
  if (unit.visualKind === 'unknown' || unit.visualKind === 'creature') return undefined;
  if (unit.fighterSkin) return unit.fighterSkin;
  if (unit.profileId === 'W13') return 'W13';
  if (unit.profileId === 'W15') return unit.sex !== 'female' ? 'W15' : undefined;
  if (unit.profileId === 'W14' && (!unit.weaponId || unit.weaponId === 'raider')) return 'W14';
  if (unit.profileId === 'W10')
    return unit.sex !== 'female' && (!unit.weaponId || unit.weaponId === 'sword-shield')
      ? 'W10'
      : undefined;
  const id = unit.profileId && inkSpriteId(unit.profileId, unit.id, unit.sex);
  return id && isLoadoutFighter(id) ? id : undefined;
}

export function portraitForFighter(skin: FighterSkin): StaticSpriteArt {
  return { ...art[skin], id: skin, portraitBounds: fighterPortraitBounds(skin) };
}

export function portraitForUnit(unit: Unit): StaticSpriteArt {
  const skin = fighterSkinForUnit(unit);
  if (skin) return portraitForFighter(skin);
  const sprite = spriteForUnit(unit);
  // Fixed legacy profiles may resolve an identity from their weapon.
  return hasFighterPortrait(sprite.id) ? portraitForFighter(sprite.id) : sprite;
}

export function spriteForUnit(unit: Unit): StaticSpriteArt {
  const profile = unit.profileId;
  if (unit.visualKind === 'unknown') return UNKNOWN_COMBATANT;
  if (unit.visualKind === 'creature' || profile?.startsWith('B')) {
    const identity = `${unit.name ?? ''} ${unit.id}`;
    const creature = profile ?? identity.toUpperCase().match(/\bB\d{3}\b/)?.[0];
    const id =
      creature && Object.hasOwn(art, creature) && creature.startsWith('B')
        ? (creature as SpriteId)
        : (creatureNames.find(([pattern]) => pattern.test(identity))?.[1] ?? 'B001');
    return { id, ...art[id] };
  }
  if (unit.sex !== undefined && unit.sex !== 'male' && unit.sex !== 'female')
    return UNKNOWN_COMBATANT;
  const skin = fighterSkinForUnit(unit);
  if (skin) {
    const weapon = unit.weaponId ?? (skin === 'W10' ? 'sword-shield' : undefined);
    const equipped = weapon && readyLoadoutArt(skin, weapon);
    if (equipped) return equipped;
    // Legacy scenario JSON can equip a loadout before a matching drawing exists.
    if (!isLoadoutFighter(skin) || !unit.weaponId || unit.weaponId === loadoutFighters[skin].weapon)
      return { ...art[skin], id: skin };
  }
  if (unit.weaponId === 'fists') return unit.sex === 'female' ? UNKNOWN_COMBATANT : UNARMED_W01;
  const compatible = unit.weaponId && weaponProfiles[unit.weaponId];
  const equipment =
    compatible && (!profile || !compatible.includes(profile)) ? compatible[0] : profile;
  if (!equipment) return UNKNOWN_COMBATANT;
  const id = inkSpriteId(equipment, unit.id, unit.sex);
  if (id) return { id, ...inkRoster[id] };
  if (unit.sex !== 'female' && ['W03', 'W06', 'W07', 'W09'].includes(equipment)) {
    return { id: equipment, ...art[equipment as SpriteId] };
  }
  return UNKNOWN_COMBATANT;
}
