import type { FighterSkin } from './fighter-loadouts.js';

// Mark the stable portrait drawing once in source pixels, independent of stance or equipment.
// [head centre X, crown Y (including hair or helmet), chin Y]. Check with preview-battle-icons.mjs.
const heads = {
  W01: [750, 52, 237],
  W01F: [687, 67, 255],
  W01S: [799, 62, 241],
  W02: [799, 61, 240],
  W03: [671, 50, 253],
  W04: [617, 71, 237],
  W04F: [638, 97, 253],
  W04P: [550, 109, 266],
  W05: [548, 205, 381],
  W05F: [634, 90, 281],
  W06: [671, 44, 238],
  W07: [704, 56, 263],
  W08: [675, 39, 232],
  W09: [564, 279, 450],
  W10: [683, 55, 223],
  W11: [767, 38, 235],
  W12: [712, 41, 237],
  W13: [135, 4, 70],
  W14: [138, 4, 79],
  W15: [96, 4, 57],
} satisfies Record<FighterSkin, [number, number, number]>;

export function hasFighterPortrait(id: string): id is FighterSkin {
  return Object.hasOwn(heads, id);
}

export function fighterPortraitBounds(id: FighterSkin) {
  return portraitCrop(...heads[id]);
}

export function portraitCrop(x: number, crown: number, chin: number) {
  // Leave 9% above the crown, then fit the head and the top of the shoulders.
  const size = Math.round((chin - crown) * 2.25);
  return [Math.round(x - size / 2), crown - Math.round(size * 0.09), size, size] as const;
}
