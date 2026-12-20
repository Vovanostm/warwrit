import { describe, expect, it } from 'vitest';

import {
  areBattleSpawnsConnected,
  canonicalJson,
  hexDistance,
  hexKey,
  prototypeLineOfSight,
  prototypeMovementStep,
  type BattleState,
} from '../index.js';
import { validateCombatTiles } from '../combat/setup-validation.js';
import { FIRST_HUNT_COMBAT_MAP } from './population.js';
import { HUNT_PROFILES } from './hunts.js';
import { HUNT_BATTLEFIELD_MAPS_V1 } from './hunt-terrain.js';

describe('versioned campaign hunt terrain', () => {
  it('gives each hunt a connected authored field with open alternate lanes', () => {
    const serialized = new Set<string>();

    for (const profile of HUNT_PROFILES) {
      expect(() => validateCombatTiles(profile.combatMap), profile.instanceId).not.toThrow();
      serialized.add(canonicalJson(profile.combatMap));
      const positions = [
        ...profile.alliedSlots,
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

    expect(serialized.size).toBe(HUNT_PROFILES.length);
  });

  it('can intercept every survivor even when the entire company withdrew', () => {
    for (const profile of HUNT_PROFILES) {
      const slots = profile.repeatHostileSlots;
      if (!slots) continue;
      expect(slots.length, profile.instanceId).toBeGreaterThanOrEqual(profile.hostiles.length);
      const occupied = new Set(
        [
          ...profile.alliedSlots,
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

  it('places the last fleeing wolf at the footbridge within reach of both front fighters', () => {
    const profile = HUNT_PROFILES.find((hunt) => hunt.instanceId === 'ci.m1.whose-wolves.01')!;
    const lastWolf = profile.repeatHostileSlots![0]!;
    expect(profile.alliedSlots.slice(0, 2).map((slot) => hexDistance(slot, lastWolf))).toEqual([
      1, 1,
    ]);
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
