import { describe, expect, it } from 'vitest';
import {
  applyCombatCommand,
  battleId,
  chooseAiCommand,
  chooseTacticalCombatCommand,
  commandId,
  createHexagon,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  previewCombatAttacks,
  previewCombatWeaponReach,
  replayCombat,
  sideId,
  startBattleV3,
  verifyCombatReplay,
  unitId,
  type BattleSetupV3,
  type CombatCommand,
} from '../index.js';

const spearId = unitId('spear');
const targetId = unitId('target');
const screenId = unitId('screen');

function setup(
  rulesetId: BattleSetupV3['rulesetId'],
  options: {
    readonly blocked?: boolean;
    readonly raised?: boolean;
    readonly screen?: boolean;
    readonly adjacent?: boolean;
  } = {},
): BattleSetupV3 {
  const allies = sideId('allies');
  const enemies = sideId('enemies');
  const playerParty = 'player-party';
  const enemyParty = 'enemy-party';
  const units: BattleSetupV3['units'][number][] = [
    {
      id: spearId,
      partyId: playerParty,
      sideId: allies,
      position: { q: 0, r: 0 },
      weaponId: 'spear',
      attributes: {
        health: 80,
        armor: 20,
        stamina: 80,
        initiative: 100,
        accuracy: 20,
        defense: 10,
        morale: 70,
      },
      initialPools: { health: 80, armor: 20, stamina: 80, morale: 70 },
      capabilities: { move: true, attack: true, defend: true, retreat: true },
      skillRanks: {},
      moralePolicy: 'steady',
    },
    {
      id: targetId,
      partyId: enemyParty,
      sideId: enemies,
      position: options.adjacent ? { q: 1, r: 0 } : { q: 2, r: 0 },
      weaponId: 'raider',
      attributes: {
        health: 80,
        armor: 20,
        stamina: 80,
        initiative: 10,
        accuracy: 20,
        defense: 10,
        morale: 70,
      },
      initialPools: { health: 80, armor: 20, stamina: 80, morale: 70 },
      capabilities: { move: true, attack: true, defend: true, retreat: true },
      skillRanks: {},
      moralePolicy: 'steady',
    },
  ];
  if (options.screen)
    units.push({
      ...units[0]!,
      id: screenId,
      position: { q: 1, r: 0 },
      attributes: { ...units[0]!.attributes, initiative: 50 },
      initialPools: { ...units[0]!.initialPools },
    });
  const middle = { q: 1, r: 0 };
  return {
    schemaVersion: 3,
    battleId: battleId(`spear-line-${rulesetId}`),
    rulesetId,
    seed: 19,
    map: {
      hexes: createHexagon(3),
      blocked: options.blocked ? [middle] : [],
      ...(options.raised
        ? { tiles: [{ ...middle, height: 2 as const, terrain: 'plain' as const }] }
        : { tiles: [] }),
    },
    sides: [
      { id: allies, retreatHexes: [{ q: -3, r: 0 }] },
      { id: enemies, retreatHexes: [{ q: 3, r: 0 }] },
    ],
    parties: [
      { id: playerParty, sideId: allies, kind: 'player', controllerId: 'captain' },
      { id: enemyParty, sideId: enemies, kind: 'npc' },
    ],
    units,
  };
}

function attack(state: ReturnType<typeof startBattleV3>['state']): CombatCommand {
  return {
    type: 'attack',
    commandId: commandId(`spear-line-${state.rulesetId}-${state.revision}`),
    actorId: spearId,
    activationId: state.activation!.id,
    targetId,
  };
}

function canAttack(state: ReturnType<typeof startBattleV3>['state']) {
  return previewCombatAttacks(state).some(({ targetId: id }) => id === targetId);
}

describe('bridge-v7 ordinary spear line of sight', () => {
  it('keeps V6 attacks through blocked and raised middle hexes while V7 rejects them atomically', () => {
    for (const options of [{ blocked: true }, { raised: true }] as const) {
      const oldSetup = setup(M1_DOMAIN_BRIDGE_V6_RULESET_ID, options);
      const oldState = startBattleV3(oldSetup).state;
      expect(canAttack(oldState)).toBe(true);
      const oldCommand = attack(oldState);
      const oldAttack = applyCombatCommand(oldState, oldCommand);
      expect(oldAttack.ok).toBe(true);
      expect(
        verifyCombatReplay(
          { schemaVersion: 3, setup: oldSetup, commands: [oldCommand] },
          oldAttack.state,
        ).matches,
      ).toBe(true);

      const newSetup = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID, options);
      const newState = startBattleV3(newSetup).state;
      const before = JSON.stringify(newState);
      expect(canAttack(newState)).toBe(false);
      expect(previewCombatWeaponReach(newState, spearId)?.cells).not.toContainEqual({ q: 2, r: 0 });
      const rejected = applyCombatCommand(newState, attack(newState));
      expect(rejected).toMatchObject({
        ok: false,
        state: newState,
        error: { code: 'BLOCKED_LINE_OF_SIGHT' },
      });
      expect(rejected.state).toBe(newState);
      expect(JSON.stringify(newState)).toBe(before);
    }
  });

  it('allows a clear second-rank thrust past a friendly screen and an adjacent thrust', () => {
    const screenedSetup = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID, { screen: true });
    const screened = startBattleV3(screenedSetup).state;
    expect(canAttack(screened)).toBe(true);
    const screenedAttack = applyCombatCommand(screened, attack(screened));
    expect(screenedAttack.ok).toBe(true);
    if (screenedAttack.ok)
      expect(
        verifyCombatReplay(
          { schemaVersion: 3, setup: screenedSetup, commands: [attack(screened)] },
          screenedAttack.state,
        ).matches,
      ).toBe(true);

    const adjacentSetup = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID, { adjacent: true });
    const adjacent = startBattleV3(adjacentSetup).state;
    expect(canAttack(adjacent)).toBe(true);
    expect(applyCombatCommand(adjacent, attack(adjacent)).ok).toBe(true);
  });

  it('keeps the AI from choosing a spear attack through a blocked line', () => {
    const initial = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID, { blocked: true });
    const aiSetup: BattleSetupV3 = {
      ...initial,
      units: initial.units.map((unit) =>
        unit.id === spearId
          ? { ...unit, sideId: sideId('enemies'), partyId: 'enemy-party' }
          : unit.id === targetId
            ? { ...unit, sideId: sideId('allies'), partyId: 'player-party' }
            : unit,
      ),
      parties: [
        { id: 'enemy-party', sideId: sideId('enemies'), kind: 'npc' },
        { id: 'player-party', sideId: sideId('allies'), kind: 'player', controllerId: 'captain' },
      ],
    };
    const state = startBattleV3(aiSetup).state;
    expect(state.activation?.unitId).toBe(spearId);
    for (const command of [chooseAiCommand(state), chooseTacticalCombatCommand(state)]) {
      expect(command.type).not.toBe('attack');
      expect(applyCombatCommand(state, command).ok).toBe(true);
    }
  });

  it('replays a legal open-line attack with the exact V7 setup', () => {
    const battleSetup = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID);
    const initial = startBattleV3(battleSetup).state;
    const command = attack(initial);
    expect(canAttack(initial)).toBe(true);
    const transition = applyCombatCommand(initial, command);
    expect(transition.ok).toBe(true);
    if (!transition.ok) return;
    const replay = { schemaVersion: 3 as const, setup: battleSetup, commands: [command] };
    expect(replayCombat(replay).commandsApplied).toBe(1);
    expect(verifyCombatReplay(replay, transition.state).matches).toBe(true);
  });
});
