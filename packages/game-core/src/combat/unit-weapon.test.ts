import { describe, expect, it } from 'vitest';
import {
  COMPANY_CATALOGUE,
  HUNT_PROFILES,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  advanceCombatAutoplay,
  applyCombatCommand,
  battleId,
  canonicalCombatState,
  commandId,
  createHexagon,
  previewCombatAttacks,
  replayCombat,
  sideId,
  startBattleV3,
  unitId,
  type BattleSetupV3,
  type BattleState,
  type CombatUnitWeapon,
} from '../index.js';
import { sha256Hex } from '../company/digest.js';

const allied = sideId('allied');
const hostile = sideId('hostile');
const capabilities = { move: true, attack: true, defend: true, retreat: true };
const axe = COMPANY_CATALOGUE.items.find(({ id }) => id === 'war-axe')!.weaponNumbers!;

type Unit = BattleSetupV3['units'][number];

/** Three opening fighters at the river camp, exactly as such a fight was stored before. */
function riverCamp(): BattleSetupV3 {
  const hunt = HUNT_PROFILES.find(({ instanceId }) => instanceId === 'ci.m1.river-camp.01')!;
  const fighter = (id: string, weaponId: Unit['weaponId'], armor: number, defense: number) => ({
    id: unitId(id),
    partyId: 'company',
    sideId: allied,
    position: hunt.alliedSlots[['leader', 'front', 'reach'].indexOf(id)]!,
    weaponId,
    attributes: {
      health: 60,
      armor,
      stamina: 80,
      initiative: 40,
      accuracy: 20,
      defense,
      morale: 100,
    },
    initialPools: { health: 60, armor, stamina: 80, morale: 50 },
    capabilities,
    skillRanks: {},
    moralePolicy: 'human' as const,
  });
  return {
    schemaVersion: 3,
    battleId: battleId('gear-ci.m1.river-camp.01'),
    rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
    seed: 7,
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
      fighter('leader', 'sword-shield', 60, 5),
      fighter('front', 'sword-shield', 40, 6),
      fighter('reach', 'spear', 40, 5),
      ...hunt.hostiles.map((foe) => ({
        id: unitId(foe.entityId),
        partyId: 'foes',
        sideId: hostile,
        position: foe.position,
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

function withWeapon(setup: BattleSetupV3, weapon: unknown): BattleSetupV3 {
  const [first, ...rest] = setup.units;
  return { ...setup, units: [{ ...first!, weapon: weapon as CombatUnitWeapon }, ...rest] };
}

/** An axeman beside a defender who has just raised a guard. */
function againstGuard(defender: Unit['weaponId'], weapon?: CombatUnitWeapon): BattleState {
  const base = riverCamp();
  const [axeman, guard] = base.units;
  let { state } = startBattleV3({
    ...base,
    map: { hexes: createHexagon(2), blocked: [], tiles: [] },
    sides: [
      { id: allied, retreatHexes: [{ q: -2, r: 0 }] },
      { id: hostile, retreatHexes: [{ q: 2, r: 0 }] },
    ],
    units: [
      {
        ...axeman!,
        weaponId: 'raider',
        ...(weapon ? { weapon } : {}),
        position: { q: 0, r: 0 },
        attributes: { ...axeman!.attributes, accuracy: 95, initiative: 1 },
      },
      {
        ...guard!,
        id: unitId('guard'),
        partyId: 'foes',
        sideId: hostile,
        weaponId: defender,
        position: { q: 1, r: 0 },
        attributes: { ...guard!.attributes, armor: 10 },
        initialPools: { ...guard!.initialPools, armor: 10 },
      },
    ],
  });
  for (const type of ['defend', 'wait'] as const) {
    if (state.activation!.unitId !== unitId('guard')) break;
    const result = applyCombatCommand(state, {
      type,
      commandId: commandId(type),
      actorId: unitId('guard'),
      activationId: state.activation!.id,
    });
    if (!result.ok) throw new Error(result.error.code);
    state = result.state;
  }
  expect(state.units.find(({ id }) => id === unitId('guard'))!.guarding).toBe(true);
  return state;
}

describe('item weapon numbers', () => {
  it('keeps every byte of a v7 battle stored without them', () => {
    // Digests recorded at 5cf87007, before the optional field existed.
    const setup = riverCamp();
    const started = startBattleV3(setup);
    expect(sha256Hex(canonicalCombatState(started.state))).toBe(
      '902eb7efcb32c613f0c6ee40172f0f55918701656b9c7f455a282ac824152609',
    );
    const { commands } = advanceCombatAutoplay(started.state, 'resolved');
    const replay = replayCombat({ schemaVersion: 3, setup, commands });
    expect(sha256Hex(canonicalCombatState(replay.state))).toBe(
      '1a6934077c4b17117d626b8e9b4b312e3e2b9e01397ab22e035a11d827d13afe',
    );
    expect(sha256Hex(JSON.stringify(replay.events))).toBe(
      'bce9d788a157440ef404667b12db6103502a587049cfcad6337b65fd6d1ff984',
    );
  });

  it('replays a battle fought with them and keeps them in the canonical state', () => {
    const setup = withWeapon({ ...riverCamp() }, { ...axe, baseDamage: 40, damageVariance: 0 });
    const started = startBattleV3(setup);
    const fought = advanceCombatAutoplay(started.state, 'resolved');
    const replay = replayCombat({ schemaVersion: 3, setup, commands: fought.commands });
    expect(canonicalCombatState(replay.state)).toBe(canonicalCombatState(fought.state));
    expect(canonicalCombatState(started.state)).toContain('"baseDamage":40');
    expect(canonicalCombatState(started.state)).not.toBe(
      canonicalCombatState(startBattleV3(riverCamp()).state),
    );
  });

  it.each([
    ['a missing number', { ...axe, baseDamage: undefined }],
    ['an unknown field', { ...axe, accuracyModifier: 50 }],
    ['too much damage', { ...axe, baseDamage: 61 }],
    ['a free blow', { ...axe, actionPointCost: 0 }],
    ['a false trait', { ...axe, ignoresShieldGuard: false }],
  ])('refuses %s', (_, weapon) => {
    expect(() => startBattleV3(withWeapon(riverCamp(), weapon))).toThrow(
      'Invalid item weapon numbers',
    );
  });

  it('refuses them in the older ruleset', () => {
    expect(() =>
      startBattleV3({
        ...withWeapon(riverCamp(), axe),
        rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      }),
    ).toThrow('Item weapon numbers require bridge-v7');
  });

  it.each([
    ['a war axe ignores a raised shield', 'sword-shield', { ...axe, damageVariance: 0 }, 22],
    ['a guard without a shield still softens it', 'spear', { ...axe, damageVariance: 0 }, 16],
    [
      'other weapons are softened by the shield',
      'sword-shield',
      { ...axe, damageVariance: 0, ignoresShieldGuard: undefined },
      16,
    ],
  ] as const)('%s, and the forecast equals the blow', (_, defender, numbers, rawDamage) => {
    const { ignoresShieldGuard, ...plain } = numbers;
    const weapon = ignoresShieldGuard ? { ...plain, ignoresShieldGuard } : plain;
    const state = againstGuard(defender, weapon);
    const forecast = previewCombatAttacks(state)[0]!;
    const blow = Array.from({ length: 40 }, (_unused, index) =>
      applyCombatCommand(
        { ...state, random: { ...state.random, value: index * 7919 + 1 } },
        {
          type: 'attack',
          commandId: commandId('blow'),
          actorId: state.activation!.unitId,
          activationId: state.activation!.id,
          targetId: unitId('guard'),
        },
      ),
    ).flatMap((result) =>
      result.ok ? result.events.filter((event) => event.type === 'unit.damaged') : [],
    )[0]!;
    expect(blow.rawDamage).toBe(rawDamage);
    expect(forecast.actionPointCost).toBe(weapon.actionPointCost);
    expect(forecast.damage).toEqual({
      health: { minimum: blow.healthDamage, maximum: blow.healthDamage },
      armor: { minimum: blow.armorDamage, maximum: blow.armorDamage },
    });
  });
});
