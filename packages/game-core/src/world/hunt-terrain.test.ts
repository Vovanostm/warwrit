import { assert, describe, expect, it } from 'vitest';

import {
  applyCombatCommand,
  areBattleSpawnsConnected,
  battleId,
  canonicalJson,
  chooseTacticalCombatCommand,
  choosePanicCombatCommand,
  commandId,
  hexKey,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  prototypeLineOfSight,
  prototypeMovementStep,
  sideId,
  startBattleV3,
  unitId,
  previewCombatAttacks,
  previewCombatMovement,
  type BattleState,
} from '../index.js';
import {
  COMBAT_V3_SCHEMA_VERSION,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  type BattleSetupV3,
} from '../combat/setup-v3.js';
import { validateCombatTiles } from '../combat/setup-validation.js';
import { FIRST_HUNT_ALLIED_SLOTS, FIRST_HUNT_COMBAT_MAP } from './population.js';
import { HUNT_PROFILES } from './hunts.js';
import { HUNT_BATTLEFIELD_MAPS_V1 } from './hunt-terrain.js';

const whoseWolves = HUNT_PROFILES.find((hunt) => hunt.instanceId === 'ci.m1.whose-wolves.01')!;
const sheepfold = HUNT_PROFILES.find((hunt) => hunt.instanceId === 'ci.m1.sheepfold.01')!;
const alliedSideId = sideId('whose-wolves-allied');
const hostileSideId = sideId('whose-wolves-hostiles');

function pursuitSetup(
  fighterCount: number,
  wolfCount: number,
  profile: typeof whoseWolves,
  rulesetId: BattleSetupV3['rulesetId'],
  pack: 'fleeing' | 'attacking',
): BattleSetupV3 {
  const alliedSlots = profile.repeatAlliedSlots!;
  const hostileSlots = profile.repeatHostileSlots!;
  return {
    schemaVersion: COMBAT_V3_SCHEMA_VERSION,
    battleId: battleId(`${profile.instanceId}-pursuit-${fighterCount}-${wolfCount}-${rulesetId}`),
    rulesetId,
    seed: 912,
    map: profile.combatMap,
    sides: [
      { id: alliedSideId, retreatHexes: profile.retreatHexes.allied },
      { id: hostileSideId, retreatHexes: profile.retreatHexes.hostile },
    ],
    parties: [
      {
        id: 'pursuit-company',
        sideId: alliedSideId,
        kind: 'player',
        controllerId: 'company-owner',
      },
      { id: 'pursuit-wolves', sideId: hostileSideId, kind: 'npc' },
    ],
    units: [
      ...Array.from({ length: fighterCount }, (_, index) => ({
        id: unitId(`pursuit-fighter-${index + 1}`),
        sideId: alliedSideId,
        partyId: 'pursuit-company',
        position: alliedSlots[index]!,
        weaponId: 'sword-shield' as const,
        attributes: {
          health: 100,
          armor: 20,
          stamina: 90,
          initiative: 40,
          accuracy: 80,
          defense: 10,
          morale: 70,
        },
        initialPools: { health: 100, armor: 20, stamina: 90, morale: 70 },
        capabilities: { move: true, attack: true, defend: true, retreat: true },
        skillRanks: {},
        moralePolicy: 'human' as const,
      })),
      ...Array.from({ length: wolfCount }, (_, index) => {
        const hostile = profile.hostiles[index]!;
        return {
          id: unitId(hostile.entityId),
          sideId: hostileSideId,
          partyId: 'pursuit-wolves',
          position: hostileSlots[index]!,
          weaponId: hostile.weaponId,
          attributes: hostile.attributes,
          initialPools:
            pack === 'fleeing'
              ? { ...hostile.initialPools, stamina: 61, morale: 0 }
              : hostile.initialPools,
          capabilities: { move: true, attack: true, defend: true, retreat: true },
          skillRanks: {},
          moralePolicy: 'beast' as const,
        };
      }),
    ],
  };
}

function firstCompanyTurn(setup: BattleSetupV3) {
  let { state } = startBattleV3(setup);
  const acted = new Set<string>();
  while (state.activation) {
    const actor = state.units.find(({ id }) => id === state.activation?.unitId)!;
    if (actor.sideId === alliedSideId) break;
    expect(state.round).toBe(1);
    acted.add(actor.id);
    const fleeing = setup.units.find(({ id }) => id === actor.id)!.initialPools?.morale === 0;
    if (fleeing) expect(actor.morale).toBe(0);
    const command = fleeing ? choosePanicCombatCommand(state) : chooseTacticalCombatCommand(state);
    assert.isDefined(command);
    if (fleeing) expect(command.type).toBe('flee');
    const result = applyCombatCommand(state, command);
    assert.isTrue(result.ok);
    state = result.state;
  }
  expect(acted.size).toBe(setup.units.filter((unit) => unit.sideId === hostileSideId).length);
  assert.isNotNull(state.activation);
  return state;
}

function firstPursuitFlight(fighterCount: number, wolfCount: number) {
  return firstCompanyTurn(
    pursuitSetup(fighterCount, wolfCount, whoseWolves, M1_DOMAIN_BRIDGE_V6_RULESET_ID, 'fleeing'),
  );
}

describe('versioned campaign hunt terrain', () => {
  it('gives each hunt a connected authored field with open alternate lanes', () => {
    const serialized = new Set<string>();

    for (const profile of HUNT_PROFILES) {
      expect(() => validateCombatTiles(profile.combatMap), profile.instanceId).not.toThrow();
      serialized.add(canonicalJson(profile.combatMap));
      const positions = [
        ...profile.alliedSlots,
        ...(profile.repeatAlliedSlots ?? []),
        ...profile.hostiles.map(({ position }) => position),
        ...(profile.repeatHostileSlots ?? []),
        ...profile.retreatHexes.allied,
        ...profile.retreatHexes.hostile,
      ];
      expect(areBattleSpawnsConnected(profile.combatMap, positions), profile.instanceId).toBe(true);
      expect(profile.combatMap.tiles?.length ?? 0, profile.instanceId).toBeGreaterThan(0);
      expect(profile.combatMap.tiles?.length, profile.instanceId).toBe(
        profile.combatMap.hexes.length,
      );
      expect(profile.combatMap.tiles?.map(hexKey), profile.instanceId).toEqual(
        profile.combatMap.hexes.map(hexKey),
      );
      for (const blocked of profile.combatMap.blocked) {
        expect(profile.combatMap.tiles?.some((tile) => hexKey(tile) === hexKey(blocked))).toBe(
          true,
        );
      }
      expect(
        profile.combatMap.tiles?.some(({ height, terrain }) => height === 0 && terrain === 'plain'),
        profile.instanceId,
      ).toBe(true);
      expect(
        profile.combatMap.tiles?.some(({ height }) => height === 1),
        profile.instanceId,
      ).toBe(true);
      expect(
        profile.combatMap.tiles?.some(({ height }) => height === 2),
        profile.instanceId,
      ).toBe(true);
      expect(
        (profile.combatMap.tiles ?? []).filter(({ terrain }) => terrain === 'mud').length,
      ).toBeLessThanOrEqual(3);
    }

    // Bounties return to fields the authored jobs already use.
    expect(serialized.size).toBe(HUNT_PROFILES.filter((profile) => !profile.bounty).length);
  });

  it('can intercept every survivor even when the entire company withdrew', () => {
    for (const profile of HUNT_PROFILES) {
      const slots = profile.repeatHostileSlots;
      if (!slots) continue;
      expect(slots.length, profile.instanceId).toBeGreaterThanOrEqual(profile.hostiles.length);
      const occupied = new Set(
        [
          ...(profile.repeatAlliedSlots ?? profile.alliedSlots),
          ...profile.retreatHexes.allied,
          ...profile.retreatHexes.hostile,
          ...profile.combatMap.blocked,
        ].map(hexKey),
      );
      for (const slot of slots) {
        expect(occupied.has(hexKey(slot)), profile.instanceId).toBe(false);
        occupied.add(hexKey(slot));
      }
    }
  });

  it('keeps the unopened deployment and stages the pursuit line at the footbridge', () => {
    expect(whoseWolves.alliedSlots).toEqual(FIRST_HUNT_ALLIED_SLOTS);
    expect(whoseWolves.hostiles.map(({ position }) => position)).toEqual([
      { q: 2, r: 0 },
      { q: 2, r: -1 },
      { q: 2, r: -2 },
      { q: 3, r: -3 },
      { q: 3, r: -2 },
      { q: 3, r: -1 },
    ]);
    const repeatAlliedSlots = whoseWolves.repeatAlliedSlots ?? [];
    expect(repeatAlliedSlots.map(hexKey).toSorted()).toEqual(
      FIRST_HUNT_ALLIED_SLOTS.map(hexKey).toSorted(),
    );
    expect(whoseWolves.repeatHostileSlots?.slice(0, 2)).toEqual([
      { q: -2, r: 2 },
      { q: -2, r: 3 },
    ]);
    expect(whoseWolves.repeatHostileSlots).toHaveLength(6);
  });

  it('keeps the first sheepfold deployment and reorders only the nine repeat slots', () => {
    expect(sheepfold.alliedSlots).toEqual(FIRST_HUNT_ALLIED_SLOTS);
    expect(sheepfold.repeatAlliedSlots).toHaveLength(9);
    expect(sheepfold.repeatAlliedSlots?.map(hexKey).toSorted()).toEqual(
      FIRST_HUNT_ALLIED_SLOTS.map(hexKey).toSorted(),
    );
    expect(sheepfold.repeatAlliedSlots?.[0]).toEqual({ q: -2, r: 0 });
  });

  it.each([
    [1, 3],
    [1, 4],
    [2, 3],
    [2, 4],
    [3, 3],
    [3, 4],
  ])('leaves %i fighter(s) a way out after %i sheepfold wolves act', (fighterCount, wolfCount) => {
    const state = firstCompanyTurn(
      pursuitSetup(fighterCount, wolfCount, sheepfold, M1_DOMAIN_BRIDGE_V7_RULESET_ID, 'attacking'),
    );
    const activation = state.activation!;
    const exit = previewCombatMovement(state).find(({ to }) =>
      sheepfold.retreatHexes.allied.some((hex) => hexKey(hex) === hexKey(to)),
    );
    assert.isDefined(exit, 'Expected a legal step to the edge');
    const threatened = (exit.reactions?.length ?? 0) > 0;
    if (fighterCount === 1) expect(threatened).toBe(true);
    const step = applyCombatCommand(state, {
      type: 'move',
      commandId: commandId('sheepfold-withdraw'),
      actorId: activation.unitId,
      activationId: activation.id,
      to: exit.to,
    });
    assert.isTrue(step.ok);
    expect(
      step.events.some(
        (event) => event.type === 'attack.resolved' && event.targetId === activation.unitId,
      ),
    ).toBe(threatened);
  });

  it.each([
    { fighterCount: 1, wolfCount: 1 },
    { fighterCount: 1, wolfCount: 2 },
    { fighterCount: 2, wolfCount: 1 },
    { fighterCount: 2, wolfCount: 2 },
    { fighterCount: 3, wolfCount: 1 },
    { fighterCount: 3, wolfCount: 2 },
  ])(
    'lets $fighterCount fighter(s) move and strike after $wolfCount panicked wolf(s) flee',
    ({ fighterCount, wolfCount }) => {
      let state = firstPursuitFlight(fighterCount, wolfCount);
      const activation = state.activation!;
      const actorId = activation.unitId;
      const step = previewCombatMovement(state).find(
        ({ to }) => hexKey(to) === hexKey({ q: 0, r: 0 }),
      );
      assert.isDefined(step, 'Expected a legal step to the middle of the bank');

      const moved = applyCombatCommand(state, {
        type: 'move',
        commandId: commandId(`footbridge-step-${fighterCount}-${wolfCount}-${state.revision}`),
        actorId,
        activationId: activation.id,
        to: step.to,
      });
      assert.isTrue(moved.ok, 'Expected legal step to succeed');
      state = moved.state;

      const attack = previewCombatAttacks(state).find((candidate) => {
        const target = state.units.find(({ id }) => id === candidate.targetId);
        return (
          target?.sideId === hostileSideId && hexKey(target.position) === hexKey({ q: 0, r: 1 })
        );
      });
      assert.isDefined(attack, 'Expected a normal melee attack at the footbridge');
      const struck = applyCombatCommand(state, {
        type: 'attack',
        commandId: commandId(`footbridge-strike-${fighterCount}-${wolfCount}-${state.revision}`),
        actorId,
        activationId: state.activation!.id,
        targetId: attack.targetId,
      });
      assert.isTrue(struck.ok, 'Expected the normal melee attack to be accepted');
    },
  );

  it('lets a panicked wolf leave when the fighter waits', () => {
    let state = firstPursuitFlight(1, 1);
    const wolfId = state.units.find(({ sideId: unitSide }) => unitSide === hostileSideId)!.id;
    const activation = state.activation!;
    const waited = applyCombatCommand(state, {
      type: 'wait',
      commandId: commandId('wait-after-first-wolf-flight'),
      actorId: activation.unitId,
      activationId: activation.id,
    });
    assert.isTrue(waited.ok, 'Expected wait to advance the turn');
    state = waited.state;
    expect(state.activation?.unitId).toBe(wolfId);
    const flee = choosePanicCombatCommand(state);
    assert.isDefined(flee, 'Expected the panicked wolf to flee again');
    expect(flee.type).toBe('flee');
    const escaped = applyCombatCommand(state, flee);
    assert.isTrue(escaped.ok, 'Expected the second flight to resolve');
    expect(escaped.state.units.find(({ id }) => id === wolfId)?.status).toBe('retreated');
  });

  it('keeps proofs, living enemies and budgets separate across jobs, including shared issuers', () => {
    const ids = HUNT_PROFILES.flatMap((profile) => [
      profile.instanceId,
      profile.profileId,
      profile.walletId,
      profile.proofId,
      ...profile.hostiles.map((enemy) => enemy.entityId),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const profile of HUNT_PROFILES) {
      expect(BigInt(profile.genesisWalletQ)).toBeGreaterThanOrEqual(BigInt(profile.rewardQ));
      for (const enemy of profile.hostiles)
        expect(enemy.initialPools.armor).toBe(enemy.armorCondition);
    }
  });

  it('opens three bounties at each of four sites for 560 crowns, the first by day at home', () => {
    const bounties = HUNT_PROFILES.filter((profile) => profile.bounty);
    expect(bounties).toHaveLength(12);
    expect(bounties.reduce((sum, { genesisWalletQ }) => sum + BigInt(genesisWalletQ), 0n)).toBe(
      560_000_000n,
    );
    for (const { instanceId, rewardQ, genesisWalletQ, bounty } of bounties) {
      const generation = Number(instanceId.at(-1));
      const opening = instanceId === 'ci.m1.bounty-severny-dvor.01';
      expect(genesisWalletQ).toBe(rewardQ);
      expect(bounty).toEqual({
        opensAtTick: opening ? '0' : String(generation * 3000),
        previousInstanceId: generation === 1 ? null : `${instanceId.slice(0, -1)}${generation - 1}`,
      });
    }
    expect(bounties[0]).toMatchObject({
      instanceId: 'ci.m1.bounty-severny-dvor.01',
      nightOnly: false,
      issuerLocation: { siteId: 'severny-dvor' },
      objectiveLocation: { siteId: 'severny-dvor' },
    });
  });

  it('preserves flat movement for the original map alongside the new climb', () => {
    const from = { q: -1, r: -1 };
    const to = { q: -1, r: 0 };
    const saved = JSON.parse(JSON.stringify(FIRST_HUNT_COMBAT_MAP)) as BattleState['map'];
    const step = (map: BattleState['map']) =>
      prototypeMovementStep({ map } as BattleState, from, to);
    expect(step(saved)).toEqual({ actionPointCost: 1, staminaCost: 4, fire: false });
    expect(step(HUNT_BATTLEFIELD_MAPS_V1.raiderStandard)).toEqual({
      actionPointCost: 2,
      staminaCost: 8,
      fire: false,
    });
    expect(saved).toEqual(FIRST_HUNT_COMBAT_MAP);
  });

  it('charges terrain movement and lets a ridge alter bow sight', () => {
    const wolfMap = HUNT_BATTLEFIELD_MAPS_V1.whoseWolves;
    const state = { map: wolfMap } as unknown as BattleState;
    expect(prototypeMovementStep(state, { q: 0, r: 0 }, { q: 0, r: 1 })).toEqual({
      actionPointCost: 2,
      staminaCost: 5,
      fire: false,
    });

    const ridgeMap = HUNT_BATTLEFIELD_MAPS_V1.notOnePack;
    const ridgeState = { map: ridgeMap } as unknown as BattleState;
    expect(prototypeLineOfSight(ridgeState, { q: -2, r: 0 }, { q: 2, r: 0 })).toBe(false);
    expect(prototypeLineOfSight(ridgeState, { q: -2, r: -1 }, { q: 2, r: -1 })).toBe(true);

    expect(wolfMap.hexes.map(hexKey)).toEqual(ridgeMap.hexes.map(hexKey));
  });
});
