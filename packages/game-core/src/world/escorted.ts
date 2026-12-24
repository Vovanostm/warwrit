import type { EncounterWorldParticipant } from '../company/encounter-binding.js';
import type { OrdinaryCustodyTravelMode } from '../contracts/ordinary.js';

const pools = { health: 45, armor: 0, stamina: 90, morale: 45 };

/** Somebody without weapons and armour whom a company protects in battle. */
export const escortedInBattle = (travelMode?: OrdinaryCustodyTravelMode) =>
  ({
    weaponId: 'fists',
    attributes: { ...pools, accuracy: 0, defense: 5, initiative: 90 },
    initialPools: pools,
    moralePolicy: 'human',
    guarded: travelMode === 'STRETCHER' ? 'CARRIED' : 'WALKING',
  }) satisfies Partial<EncounterWorldParticipant>;
