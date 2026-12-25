import { describe, expect, it } from 'vitest';
import {
  applyCombatCommand,
  battleId,
  chooseAiCommand,
  chooseTacticalCombatCommand,
  commandId,
  createHexagon,
  HUNT_PROFILES,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  previewCombatAttacks,
  previewCombatMovementAttacks,
  previewCombatMovement,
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

  it.each(['ci.m1.wolf-trail.01', 'ci.m1.not-one-pack.01'])(
    'can step around cover and thrust with exactly 18 stamina on %s',
    (instanceId) => {
      const hunt = HUNT_PROFILES.find((profile) => profile.instanceId === instanceId)!;
      const base = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID);
      // Isolate a later position opposite the leader, not the initial deployment.
      const to = { q: 1, r: 2 };
      for (const stamina of [17, 18]) {
        const board: BattleSetupV3 = {
          ...base,
          map: hunt.combatMap,
          sides: [
            { id: sideId('allies'), retreatHexes: hunt.retreatHexes.allied },
            { id: sideId('enemies'), retreatHexes: hunt.retreatHexes.hostile },
          ],
          units: base.units.map((unit) =>
            unit.id === spearId
              ? {
                  ...unit,
                  position: { q: 0, r: 2 },
                  initialPools: { ...unit.initialPools, stamina: stamina - 10 },
                }
              : { ...unit, position: hunt.hostiles[0]!.position },
          ),
        };
        const state = startBattleV3(board).state;
        expect(state.units.find(({ id }) => id === spearId)?.stamina).toBe(stamina);
        expect(canAttack(state)).toBe(false);
        expect(applyCombatCommand(state, attack(state))).toMatchObject({
          ok: false,
          error: { code: 'BLOCKED_LINE_OF_SIGHT' },
        });
        expect(previewCombatMovement(state)).toContainEqual(
          expect.objectContaining({ to, actionPointCost: 1, staminaCost: 4 }),
        );
        const predictedStep = previewCombatMovementAttacks(state).find(
          (movement) => movement.to.q === to.q && movement.to.r === to.r,
        );
        expect(predictedStep?.attackAffordableAfter).toBe(stamina === 18);
        if (stamina === 18) expect(predictedStep?.attackTargetIdsAfter).toEqual([targetId]);
        else expect(predictedStep).not.toHaveProperty('attackTargetIdsAfter');
        const step: CombatCommand = {
          type: 'move',
          commandId: commandId('spear-step'),
          actorId: spearId,
          activationId: state.activation!.id,
          to,
        };
        const moved = applyCombatCommand(state, step);
        if (!moved.ok) throw new Error(moved.error.code);
        expect(moved.state.activation?.remainingActionPoints).toBe(3);
        expect(canAttack(moved.state)).toBe(stamina === 18);
        const strike = attack(moved.state);
        const result = applyCombatCommand(moved.state, strike);
        if (stamina === 17) {
          expect(result).toMatchObject({ ok: false, error: { code: 'INSUFFICIENT_STAMINA' } });
          expect(result.state).toBe(moved.state);
          continue;
        }
        expect(result.ok).toBe(true);
        expect(
          verifyCombatReplay(
            { schemaVersion: 3, setup: board, commands: [step, strike] },
            result.state,
          ).matches,
        ).toBe(true);
      }
    },
  );

  it('reports an empty safe reach or all reachable enemies after each destination', () => {
    const emptyBase = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID);
    const emptySetup: BattleSetupV3 = {
      ...emptyBase,
      units: emptyBase.units.map((unit) =>
        unit.id === targetId ? { ...unit, position: { q: 3, r: 0 } } : unit,
      ),
    };
    const emptyState = startBattleV3(emptySetup).state;
    const away = previewCombatMovementAttacks(emptyState).find(
      (movement) => movement.to.q === -1 && movement.to.r === 0,
    );
    expect(away?.attackAffordableAfter).toBe(true);
    expect(away?.attackTargetIdsAfter).toEqual([]);

    const multipleBase = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID);
    const multipleSetup: BattleSetupV3 = {
      ...multipleBase,
      units: [
        ...multipleBase.units,
        {
          ...multipleBase.units[1]!,
          id: unitId('target-two'),
          position: { q: 2, r: 1 },
        },
      ],
    };
    const multipleState = startBattleV3(multipleSetup).state;
    const flank = previewCombatMovementAttacks(multipleState).find(
      (movement) => movement.to.q === 1 && movement.to.r === 0,
    );
    expect(flank?.attackAffordableAfter).toBe(true);
    expect(flank?.attackTargetIdsAfter).toEqual(
      expect.arrayContaining([targetId, unitId('target-two')]),
    );
    expect(flank?.attackTargetIdsAfter).toHaveLength(2);
  });

  it('omits follow-up targets on a lethal fire route', () => {
    const base = setup(M1_DOMAIN_BRIDGE_V7_RULESET_ID);
    const battleSetup: BattleSetupV3 = {
      ...base,
      map: { ...base.map, tiles: [{ q: 1, r: 0, height: 0, terrain: 'fire' }] },
      units: base.units.map((unit) =>
        unit.id === spearId
          ? {
              ...unit,
              attributes: { ...unit.attributes, health: 1 },
              initialPools: { ...unit.initialPools, health: 1 },
            }
          : unit,
      ),
    };
    const state = startBattleV3(battleSetup).state;
    const lethal = previewCombatMovementAttacks(state).find(
      (movement) => movement.to.q === 1 && movement.to.r === 0,
    );
    expect(lethal).toMatchObject({ fireDamage: 1, attackAffordableAfter: true });
    expect(lethal).not.toHaveProperty('attackTargetIdsAfter');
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
