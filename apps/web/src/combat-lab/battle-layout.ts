import type { Unit } from './battle-presentation.js';
import { HEX_RADIUS, hexToWorld } from '../renderer/hex-projection.js';
import type { CombatLabHex } from '@warwrit/protocol';

/** Presentation only: canonical hex coordinates, occupancy and distances never change. */
export const BATTLE_LAYOUT = { spacing: 2.6, heightStep: 0.28 } as const;
export const BATTLE_HEX_RADIUS = HEX_RADIUS * BATTLE_LAYOUT.spacing;
export const battleHexToWorld = ({ q, r }: CombatLabHex) => hexToWorld(q, r, BATTLE_LAYOUT.spacing);

export function nearestOpponent(actor: Unit, units: readonly Unit[]) {
  let nearest: Unit | undefined;
  let nearestDistance = Infinity;
  for (const unit of units) {
    if (unit.status !== 'active' || unit.incapacitated || unit.sideId === actor.sideId) continue;
    // Squared centre distance in axial coordinates. Exact ties keep roster order.
    const q = unit.position.q - actor.position.q;
    const r = unit.position.r - actor.position.r;
    const distance = q * q + q * r + r * r;
    if (distance < nearestDistance) {
      nearest = unit;
      nearestDistance = distance;
    }
  }
  return nearest;
}
