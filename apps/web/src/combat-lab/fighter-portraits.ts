import type { FighterSkin } from './fighter-loadouts.js';

// Mark the stable portrait drawing once in source pixels, independent of stance or equipment.
// [head centre X, crown Y (hair or helmet), visible eye Y, chin Y].
const heads = {
  W01: [750, 52, 159, 237],
  W01F: [687, 73, 192, 266],
  W01S: [799, 62, 160, 237],
  W02: [799, 61, 159, 238],
  W03: [369, 4, 136, 218],
  W04: [617, 71, 161, 237],
  W04F: [638, 100, 193, 253],
  W04P: [550, 109, 193, 260],
  W05: [548, 205, 316, 381],
  W05F: [634, 90, 206, 281],
  W06: [345, 4, 111, 192],
  W07: [704, 59, 184, 263],
  W08: [675, 39, 159, 232],
  W09: [564, 279, 383, 442],
  W10: [683, 55, 180, 236],
  W11: [767, 42, 155, 242],
  W12: [712, 43, 159, 237],
  W13: [135, 4, 39, 70],
  W14: [138, 4, 38, 74],
  W15: [96, 4, 25, 57],
  W16: [119, 4, 37, 67],
  W17: [152, 4, 32, 66],
} satisfies Record<FighterSkin, [number, number, number, number]>;

export function hasFighterPortrait(id: string): id is FighterSkin {
  return Object.hasOwn(heads, id);
}

export function fighterPortraitBounds(id: FighterSkin) {
  return portraitCrop(...heads[id]);
}

export function portraitCrop(x: number, crown: number, eye: number, chin: number) {
  const size = Math.round((chin - crown) * 2.25);
  // Align gazes while protecting tall helmets and short hair from extreme offsets.
  const clearance = Math.max(0.06, Math.min(0.13, 0.34 - (eye - crown) / size));
  return [Math.round(x - size / 2), crown - Math.round(size * clearance), size, size] as const;
}
