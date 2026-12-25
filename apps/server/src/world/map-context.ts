import {
  type LifecycleState,
  CONTINUOUS_WORLD_REGION,
  PAINTED_ATLAS_REGION,
} from '@warwrit/game-core';
import { MAIN_WORLD_ID } from '@warwrit/protocol';

/** A distinct world keeps retained legacy coordinates and accepted plans in their original frame. */
export const PAINTED_GAME_WORLD_ID = 'world.porechye.atlas-v1';
export function gameWorldId(map: string | undefined): string {
  if (map === 'painted-atlas') return PAINTED_GAME_WORLD_ID;
  if (map === undefined || map === 'legacy') return MAIN_WORLD_ID;
  throw new Error('WORLD_MAP must be legacy or painted-atlas');
}
export function worldNavigationRegion(worldId: string) {
  return worldId === PAINTED_GAME_WORLD_ID ? PAINTED_ATLAS_REGION : CONTINUOUS_WORLD_REGION;
}

/** Party locations can outlive every member. Private knowledge may lag a death. */
export function fieldPartySize(lifecycle: LifecycleState, partyId: string): number {
  if (lifecycle.company?.runStatus !== 'ACTIVE') return 0;
  return lifecycle.characters.filter(
    ({ presence }) => presence.fieldPartyId === partyId && presence.availability !== 'DEAD',
  ).length;
}

export function stationarySite(lifecycle: LifecycleState | undefined): string | null {
  if (!lifecycle || lifecycle.parties.length !== 1) return null;
  const party = lifecycle.parties[0]!;
  return party.location.kind === 'AT' && fieldPartySize(lifecycle, party.partyId) > 0
    ? party.location.siteId
    : null;
}
