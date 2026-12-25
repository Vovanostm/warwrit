import { describe, expect, it } from 'vitest';
import {
  FIRST_HUNT_ALLIED_SLOTS,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  advanceCombatAutoplay,
  applyCombatCommand,
  bandHunt,
  battleId,
  chooseUnattendedCommand,
  commandId,
  createHexagon,
  hexDistance,
  isGuarded,
  previewCombatAttacks,
  previewCombatMovementAttacks,
  replayCombat,
  sideId,
  startBattleV3,
  survivesFall,
  unitId,
  type BandGround,
  type BattleSetupV3,
  type BattleState,
  type CombatCommand,
  type Hex,
} from '../index.js';

const allied = sideId('allied');
const hostile = sideId('hostile');
type Unit = BattleSetupV3['units'][number];

const able = { move: true, attack: true, defend: true, retreat: true };
const walking = { ...able, attack: false };
const carried = { move: false, attack: false, defend: true, retreat: false };

const fighter = (number: number, position: Hex): Unit => {
  const armor = number === 1 ? 60 : 40;
  return {
    id: unitId(`fighter-${number}`),
    partyId: 'company',
    sideId: allied,
    position,
    weaponId: 'sword-shield',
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
    capabilities: able,
    skillRanks: {},
    moralePolicy: 'human',
  };
};

const person = (number: number, position: Hex, capabilities = walking): Unit => ({
  ...fighter(number, position),
  id: unitId(`person-${number}`),
  partyId: 'people',
  weaponId: 'fists',
  attributes: {
    health: 50,
    armor: 0,
    stamina: 80,
    initiative: 30,
    accuracy: 0,
    defense: 5,
    morale: 100,
  },
  initialPools: { health: 50, armor: 0, stamina: 80, morale: 60 },
  capabilities,
});

const raider = (number: number, position: Hex): Unit => ({
  ...fighter(number, position),
  id: unitId(`raider-${number}`),
  partyId: 'foes',
  sideId: hostile,
  weaponId: 'raider',
});

const PARTIES: BattleSetupV3['parties'] = [
  { id: 'company', sideId: allied, kind: 'player', controllerId: 'company' },
  { id: 'people', sideId: allied, kind: 'npc' },
  { id: 'foes', sideId: hostile, kind: 'npc' },
];

const field = (...units: Unit[]): BattleSetupV3 => ({
  schemaVersion: 3,
  battleId: battleId('shelter'),
  rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  seed: 11,
  map: { hexes: createHexagon(4), blocked: [], tiles: [] },
  sides: [
    { id: allied, retreatHexes: createHexagon(4).filter(({ q }) => q === -4) },
    { id: hostile, retreatHexes: createHexagon(4).filter(({ q }) => q === 4) },
  ],
  parties: PARTIES,
  units,
});

const unit = (state: BattleState, id: string) => state.units.find((entry) => entry.id === id)!;
const withStatus = (
  state: BattleState,
  status: 'dead' | 'retreated',
  ...ids: string[]
): BattleState => ({
  ...state,
  units: state.units.map((entry) =>
    ids.includes(entry.id) ? { ...entry, status, ...(status === 'dead' && { health: 0 }) } : entry,
  ),
});

/** Everybody before this unit stands still. */
function waitFor(state: BattleState, id: string): BattleState {
  while (state.activation!.unitId !== id) {
    const waited = applyCombatCommand(state, {
      type: 'wait',
      commandId: commandId(`w${state.revision}`),
      activationId: state.activation!.id,
      actorId: state.activation!.unitId,
    });
    if (!waited.ok) throw new Error(waited.error.code);
    state = waited.state;
  }
  return state;
}

/** One whole activation of a person by the rules. */
const act = (state: BattleState, id: string) =>
  advanceCombatAutoplay(waitFor(state, id), 'activation');

const canStrike = (state: BattleState, foeId: string, targetId: string): boolean => {
  const turn = waitFor(state, foeId);
  return (
    previewCombatAttacks(turn).some((attack) => attack.targetId === targetId) ||
    previewCombatMovementAttacks(turn).some(({ attackTargetIdsAfter }) =>
      attackTargetIdsAfter?.some((id) => id === targetId),
    )
  );
};

describe('people under protection', () => {
  it('step out of reach and stand right behind the fighters', () => {
    const { state } = startBattleV3(
      field(
        fighter(1, { q: 0, r: 0 }),
        fighter(2, { q: 0, r: -1 }),
        person(1, { q: 0, r: 1 }),
        raider(1, { q: 2, r: -1 }),
      ),
    );
    expect(canStrike(state, 'raider-1', 'person-1')).toBe(true);
    const { state: safe, commands } = act(state, 'person-1');
    expect(commands.map(({ type }) => type)).toEqual(['move', 'defend']);
    expect(canStrike(safe, 'raider-1', 'person-1')).toBe(false);
    const { position } = unit(safe, 'person-1');
    expect(hexDistance(position, unit(safe, 'fighter-1').position)).toBe(1);
    // The place is still the best one, so nobody walks to and fro.
    expect(act(safe, 'person-1').commands.map(({ type }) => type)).toEqual(['defend']);
  });

  it('leave the side of a fighter whom the foes come round', () => {
    const { state } = startBattleV3(
      field(
        fighter(1, { q: 0, r: 0 }),
        person(1, { q: -1, r: 0 }),
        raider(1, { q: 1, r: 0 }),
        raider(2, { q: 0, r: 1 }),
      ),
    );
    expect(canStrike(state, 'raider-2', 'person-1')).toBe(true);
    const { state: safe } = act(state, 'person-1');
    for (const foe of ['raider-1', 'raider-2'])
      expect(canStrike(safe, foe, 'person-1')).toBe(false);
    const { position } = unit(safe, 'person-1');
    expect(hexDistance(position, unit(safe, 'fighter-1').position)).toBe(2);
  });

  it('are told from a fighter who has lost the use of his arms', () => {
    const { state } = startBattleV3(
      field(
        { ...fighter(1, { q: 0, r: 0 }), capabilities: walking },
        fighter(2, { q: 0, r: -1 }),
        person(1, { q: -1, r: 0 }),
        raider(1, { q: 2, r: -1 }),
      ),
    );
    expect(state.units.filter((entry) => isGuarded(state, entry)).map(({ id }) => id)).toEqual([
      'person-1',
    ]);
  });

  it('leave the field after the first fighter has left and after the last one has fallen', () => {
    const { state } = startBattleV3(
      field(
        fighter(1, { q: 0, r: 0 }),
        fighter(2, { q: 0, r: -1 }),
        person(1, { q: -1, r: 1 }),
        person(2, { q: -1, r: 0 }, carried),
        raider(1, { q: 3, r: -1 }),
      ),
    );
    const turn = waitFor(state, 'person-1');
    expect(act(turn, 'person-1').state.units.every(({ status }) => status === 'active')).toBe(true);
    for (const without of [
      withStatus(turn, 'retreated', 'fighter-1'),
      withStatus(turn, 'dead', 'fighter-1', 'fighter-2'),
    ]) {
      const gone = act(without, 'person-1');
      expect(gone.commands.map(({ type }) => type)).toEqual(['move', 'retreat']);
      expect(unit(gone.state, 'person-1').status).toBe('retreated');
      // Somebody on a stretcher is still there, so the battle goes on without a fighter.
      expect(gone.state.status).toBe('active');
      expect(act(gone.state, 'person-2').commands.map(({ type }) => type)).toEqual(['defend']);
    }
  });

  it('do not hold the field for a fallen fighter', () => {
    const lost = (id: string): BattleState => ({
      ...withStatus(
        startBattleV3(
          field(
            fighter(1, { q: 0, r: 0 }),
            fighter(2, { q: 0, r: -1 }),
            person(1, { q: -1, r: 0 }),
            raider(1, { q: 1, r: 0 }),
          ),
        ).state,
        'dead',
        'fighter-1',
        'raider-1',
        id,
      ),
      status: 'resolved',
      activation: null,
      outcome: { reason: 'last-side-standing', winnerSideId: allied },
    });
    const found = (id: string) =>
      Array.from({ length: 40 }, (_, index) =>
        survivesFall({ ...lost(id), battleId: battleId(`fall-${index}`) }, 'fighter-1'),
      );
    expect(found('fighter-2')).not.toContain(true);
    expect(found('person-1')).toContain(true);
  });

  it('do not keep a lonely fighter without his player in the fight', () => {
    const { state } = startBattleV3(
      field(
        fighter(1, { q: 0, r: 0 }),
        person(1, { q: -1, r: 0 }),
        person(2, { q: -1, r: 1 }),
        raider(1, { q: 3, r: -1 }),
        raider(2, { q: 3, r: 0 }),
      ),
    );
    expect(chooseUnattendedCommand(waitFor(state, 'fighter-1')).commandId).toContain('retreat');
  });
});

/** Three fighters of the opening company meet the two axemen with a merchant and a driver. */
function meeting(ground: BandGround, seed: number, capabilities = walking): BattleSetupV3 {
  const hunt = bandHunt({ bandId: 'south-road', day: 1 }, ground);
  const [first, second, third] = FIRST_HUNT_ALLIED_SLOTS;
  const [behind, nextBehind] = FIRST_HUNT_ALLIED_SLOTS.slice(6);
  return {
    ...field(),
    battleId: battleId(`escort-${ground}-${seed}`),
    seed,
    map: hunt.combatMap,
    sides: [
      { id: allied, retreatHexes: hunt.retreatHexes.allied },
      { id: hostile, retreatHexes: hunt.retreatHexes.hostile },
    ],
    units: [
      fighter(1, first!),
      fighter(2, second!),
      fighter(3, third!),
      person(1, behind!, capabilities),
      person(2, nextBehind!, capabilities),
      ...hunt.hostiles.map((foe, index) => ({
        ...raider(index + 1, hunt.hostileSlots![index]!),
        attributes: foe.attributes,
        initialPools: foe.initialPools,
      })),
    ],
  };
}

describe('a band that meets a company with people', () => {
  it.each<BandGround>(['ROAD', 'WOOD', 'BANK'])(
    'is fought to the end on %s, and always the same way',
    (ground) => {
      for (let seed = 1; seed <= 20; seed += 1) {
        const setup = meeting(ground, seed * 7919);
        const { state, commands, stoppedBecause } = advanceCombatAutoplay(
          startBattleV3(setup).state,
          'resolved',
        );
        expect(stoppedBecause).toBe('resolved');
        const perActivation = new Map<string, CombatCommand[]>();
        for (const command of commands)
          if (command.actorId.startsWith('person'))
            perActivation.set(command.activationId, [
              ...(perActivation.get(command.activationId) ?? []),
              command,
            ]);
        expect(Math.max(...[...perActivation.values()].map(({ length }) => length))).toBeLessThan(
          6,
        );
        expect(replayCombat({ schemaVersion: 3, setup, commands }).state).toEqual(state);
      }
    },
  );

  it('finds people on stretchers where they were put down', () => {
    const setup = meeting('ROAD', 7919, carried);
    const { state } = advanceCombatAutoplay(startBattleV3(setup).state, 'resolved');
    for (const id of ['person-1', 'person-2']) {
      expect(unit(state, id).position).toEqual(
        setup.units.find((entry) => entry.id === id)!.position,
      );
      expect(unit(state, id).status).not.toBe('retreated');
    }
  });
});
