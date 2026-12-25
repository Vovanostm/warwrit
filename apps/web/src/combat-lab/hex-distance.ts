import type { CombatLabHex } from '@warwrit/protocol';

export const hexDistance = (a: CombatLabHex, b: CombatLabHex) =>
  Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
