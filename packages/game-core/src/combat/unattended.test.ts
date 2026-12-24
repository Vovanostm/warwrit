import { describe, expect, it } from 'vitest';

import {
  advanceCombatAutoplay,
  applyCombatCommand,
  bandHunt,
  battleId,
  chooseUnattendedCommand,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  sideId,
  startBattleV3,
  unitId,
  type BandGround,
  type BattleSetupV3,
  type BattleState,
  type CombatCommand,
} from '../index.js';

const allied = sideId('allied');
const hostile = sideId('hostile');
const capabilities = { move: true, attack: true, defend: true, retreat: true };

/** The opening company meets the two axemen in the open. */
function meeting(fighters: number, ground: BandGround, seed: number): BattleSetupV3 {
  const hunt = bandHunt({ bandId: 'south-road', day: 1 }, ground);
  return {
    schemaVersion: 3,
    battleId: battleId(`band-${fighters}-${ground}-${seed}`),
    rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
    seed,
    map: hunt.combatMap,
    sides: [
      { id: allied, retreatHexes: hunt.retreatHexes.allied },
      { id: hostile, retreatHexes: hunt.retreatHexes.hostile },
    ],
    parties: [
      { id: 'company', sideId: allied, kind: 'player', controllerId: 'company' },
      { id: 'foes', sideId: hostile, kind: 'npc' },
    ],
    units: [
      ...Array.from({ length: fighters }, (_, index) => {
        const armor = index === 0 ? 60 : 40;
        return {
          id: unitId(`fighter-${index}`),
          partyId: 'company',
          sideId: allied,
          position: hunt.alliedSlots[index]!,
          weaponId: 'sword-shield' as const,
          attributes: {
            health: 60,
            armor,
            stamina: 80,
            initiative: 40,
            accuracy: 20,
            defense: 5,
            morale: 100,
          },
          initialPools: { health: 60, armor, stamina: 80, morale: 50 },
          capabilities,
          skillRanks: {},
          moralePolicy: 'human' as const,
        };
      }),
      ...hunt.hostiles.map((foe, index) => ({
        id: unitId(foe.entityId),
        partyId: 'foes',
        sideId: hostile,
        position: hunt.hostileSlots![index]!,
        weaponId: foe.weaponId,
        attributes: foe.attributes,
        initialPools: foe.initialPools,
        capabilities,
        skillRanks: {},
        moralePolicy: 'human' as const,
      })),
    ],
  };
}

function fight(setup: BattleSetupV3, choose: (state: BattleState) => CombatCommand): BattleState {
  let state = startBattleV3(setup).state;
  while (state.status === 'active') {
    const actor = state.units.find(({ id }) => id === state.activation!.unitId)!;
    if (actor.sideId === hostile) {
      state = advanceCombatAutoplay(state).state;
      continue;
    }
    const applied = applyCombatCommand(state, choose(state));
    if (!applied.ok) throw new Error(applied.error.message);
    state = applied.state;
  }
  return state;
}
const fighters = (state: BattleState) =>
  state.units.filter((unit) => unit.sideId === allied).map(({ status }) => status);
const seeds = Array.from({ length: 12 }, (_, index) => (index + 1) * 7919);

describe('a company without its player', () => {
  it.each<BandGround>(['ROAD', 'WOOD', 'BANK'])(
    'leaves two enemies on %s when it is one man strong',
    (ground) => {
      for (const seed of seeds)
        expect(fighters(fight(meeting(1, ground, seed), chooseUnattendedCommand))).toEqual([
          'retreated',
        ]);
    },
  );

  it('fights on an even footing, and always the same way', () => {
    const ends = seeds.map((seed) => fight(meeting(2, 'WOOD', seed), chooseUnattendedCommand));
    const won = ends.filter((end) => fighters(end).includes('active'));
    expect(won.length).toBeGreaterThan(seeds.length / 2);
    expect(fight(meeting(2, 'WOOD', seeds[0]!), chooseUnattendedCommand)).toEqual(ends[0]);
  });

  it('sends the last one away when his comrade has fallen', () => {
    const { state } = startBattleV3(meeting(2, 'ROAD', 1));
    const actorId = state.activation!.unitId;
    const alone: BattleState = {
      ...state,
      units: state.units.map((unit) =>
        unit.sideId === allied && unit.id !== actorId
          ? { ...unit, status: 'dead', health: 0 }
          : unit,
      ),
    };
    expect(chooseUnattendedCommand(state).commandId).not.toContain('retreat');
    expect(chooseUnattendedCommand(alone)).toMatchObject({ type: 'move', actorId });
    expect(chooseUnattendedCommand(alone).commandId).toContain('retreat');
  });
});
