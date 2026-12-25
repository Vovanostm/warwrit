import { describe, expect, it } from 'vitest';
import {
  canPerform,
  canonicalJson,
  projectCharacterCombat,
  validatePhysicalState,
} from '@warwrit/game-core';
import type { CompanyEconomyState, EquipmentSlot, NamedItem } from '@warwrit/game-core';
import { economy } from './company-economy-fixture.js';
import {
  addContainer,
  addItem,
  addVitals,
  container,
  item,
  visibleCharacter,
  withLoadedConditions,
} from './company-physical-fixture.js';

const root = (state: CompanyEconomyState) => state as Required<CompanyEconomyState>;
function character(
  state: CompanyEconomyState,
  skills: Readonly<Record<string, number>>,
  perks: readonly string[] = [],
) {
  return visibleCharacter(state, 'worker-0', (entry) => ({
    ...entry,
    skills: { ...entry.skills, ...skills },
    perks: [...perks],
  }));
}
function equip(
  state: CompanyEconomyState,
  definitionId: string,
  itemId: string,
  slots: readonly EquipmentSlot[],
  currentCondition?: number,
  maximumCondition?: number,
) {
  const carrier = { kind: 'CHARACTER' as const, id: 'worker-0' };
  const containerId = 'combat-pack';
  let next = state;
  if (!next.physical!.containers.some((entry) => entry.containerId === containerId))
    next = addContainer(next, container(containerId, carrier, 30000, carrier), false);
  const value = item(
    itemId,
    definitionId,
    { kind: 'COMPANY', id: next.lifecycle.companyId },
    containerId,
    1,
    currentCondition,
    maximumCondition,
  );
  return addItem(
    next,
    { ...value, equipped: { characterId: 'worker-0', slots: [...slots] } },
    false,
  );
}
function vitals(state: CompanyEconomyState, health: number, stamina: number) {
  return addVitals(
    state,
    {
      characterId: 'worker-0',
      sourceId: 'combat-vitals',
      maximumHealth: 100,
      currentHealth: health,
      healthCarry: '0',
      maximumStamina: 100,
      currentStamina: stamina,
      staminaCarry: '0',
    },
    false,
  );
}

describe('G03 — character/equipment/condition combat projection', () => {
  it.each([
    ['shield-brace', 'sword'],
    ['armor-pressure', 'great-weapon'],
    ['reach-thrust', 'spear'],
    ['aimed-shot', 'bow'],
    ['rally', 'spear'],
  ])('binds %s only to compatible gear in v6', (skill, weapon) => {
    const id = `v3-technique-${skill}`;
    const state = vitals(character(economy([1n]), { defense: 3 }, [id]), 60, 80);
    expect(projectCharacterCombat(root(state), 'worker-0', 6).skillRanks).toEqual({});
    let armed = equip(
      state,
      weapon,
      'weapon',
      weapon === 'sword' ? ['MAIN_HAND'] : ['MAIN_HAND', 'OFF_HAND'],
    );
    if (weapon === 'sword') armed = equip(armed, 'shield', 'shield', ['OFF_HAND']);
    expect(projectCharacterCombat(root(armed), 'worker-0', 5).skillRanks).toEqual({});
    const snapshot = projectCharacterCombat(root(JSON.parse(JSON.stringify(armed))), 'worker-0', 6);
    expect(snapshot.skillRanks).toEqual({ [skill]: 1 });
    expect(snapshot.contributingPerkIds).toEqual([id]);
  });

  it.each([
    ['spear', 'v3-technique-rally', 'v4-polearms-5-reach-thrust', ['reach-thrust', 'rally']],
    ['bow', 'v3-technique-rally', 'v4-archery-5-aimed-shot', ['aimed-shot', 'rally']],
    ['great-weapon', 'v3-technique-rally', 'v4-blades-5-armor-pressure', ['rally']],
    ['great-weapon', 'v3-technique-armor-pressure', 'v4-polearms-5-accuracy', ['armor-pressure']],
  ])('gives a %s fighter the orders that fit it', (weapon, first, second, orders) => {
    const skills = { defense: 5, blades: 5, polearms: 5, archery: 5 };
    let state = vitals(character(economy([1n]), skills, [first, second]), 60, 80);
    state = equip(state, weapon, 'weapon', ['MAIN_HAND', 'OFF_HAND']);
    const snapshot = projectCharacterCombat(root(state), 'worker-0', 7);
    expect(snapshot).toMatchObject({ skillRanks: Object.fromEntries(orders.map((id) => [id, 1])) });
    expect(Object.keys('skillRanks' in snapshot ? snapshot.skillRanks : {})).toHaveLength(
      orders.length,
    );
    // Fights admitted under bridge-v6 keep their single Defense order.
    expect(projectCharacterCombat(root(state), 'worker-0', 6).skillRanks).toEqual({
      [first.slice('v3-technique-'.length)]: 1,
    });
  });

  it.each([
    { coat: 40, stamina: 41, defense: 7, accuracy: 32 },
    { coat: 39, stamina: 40, defense: 12, accuracy: 38 },
  ])(
    'combines old and new skills once on entering battle at $stamina stamina',
    ({ coat, stamina, defense, accuracy }) => {
      let state = character(economy([1n]), { blades: 25, defense: 10 }, [
        'blades-25-b',
        'v2-blades-10-b',
        'v2-blades-15-b',
        'v2-defense-5-b',
      ]);
      state = equip(state, 'sword', 'sword', ['MAIN_HAND']);
      state = equip(state, 'shield', 'shield', ['OFF_HAND']);
      state = equip(state, 'padded-coat', 'coat', ['BODY'], coat, 40);
      state = vitals(state, 60, stamina);
      const snapshot = projectCharacterCombat(root(state), 'worker-0', 6);
      expect(snapshot.attributes).toMatchObject({ accuracy, defense: defense + 2, initiative: 43 });
      expect(snapshot.current.stamina).toBe(stamina);
      expect(
        projectCharacterCombat(root(JSON.parse(JSON.stringify(state))), 'worker-0', 6),
      ).toEqual(snapshot);
    },
  );
  it('projects real gear, skills/perks and an existing wound exactly once without refill', () => {
    let state = character(economy([1n]), { blades: 60, defense: 25 }, [
      'blades-25-a',
      'blades-60-b',
      'defense-25-b',
    ]);
    state = equip(state, 'sword', 'real-sword', ['MAIN_HAND']);
    state = equip(state, 'shield', 'real-shield', ['OFF_HAND']);
    state = equip(state, 'simple-helmet', 'real-helmet', ['HEAD'], 12, 20);
    state = equip(state, 'padded-coat', 'real-coat', ['BODY'], 30, 40);
    state = vitals(state, 45, 90);
    state = withLoadedConditions(state, { 'worker-0': ['severe-stable-wound'] }, 'wound');
    const before = canonicalJson(state);

    const projected = projectCharacterCombat(root(state), 'worker-0');
    expect(projected.weapon).toEqual({
      itemId: 'real-sword',
      requiredOffHandItemId: 'real-shield',
      definitionId: 'sword',
      profileId: 'sword-shield',
      skillId: 'blades',
    });
    expect(projected.armor).toEqual([
      {
        itemId: 'real-coat',
        definitionId: 'padded-coat',
        slot: 'BODY',
        maximumArmor: 40,
        currentArmor: 30,
      },
      {
        itemId: 'real-helmet',
        definitionId: 'simple-helmet',
        slot: 'HEAD',
        maximumArmor: 20,
        currentArmor: 12,
      },
    ]);
    expect(projected.conditionIds).toEqual(['wound-worker-0-0']);
    expect(projected.contributingPerkIds).toEqual(['blades-25-a', 'blades-60-b', 'defense-25-b']);
    expect(projected.attributes).toEqual({
      accuracy: 49,
      armor: 60,
      defense: 11,
      health: 60,
      initiative: 41,
      stamina: 85,
    });
    expect(projected.current).toEqual({ health: 45, armor: 42, stamina: 85 });
    expect(canonicalJson(state)).toBe(before);
  });

  it('keeps a wounded sparse-skill candidate and never invents armor', () => {
    let state = equip(economy([1n]), 'spear', 'real-spear', ['MAIN_HAND', 'OFF_HAND']);
    state = vitals(state, 60, 37);
    state = withLoadedConditions(state, { 'worker-0': ['old-impairment'] }, 'old');

    expect(projectCharacterCombat(root(state), 'worker-0')).toMatchObject({
      weapon: { itemId: 'real-spear', requiredOffHandItemId: null, profileId: 'spear' },
      armor: [],
      conditionIds: ['old-worker-0-0'],
      attributes: {
        accuracy: 20,
        armor: 0,
        defense: 5,
        health: 60,
        initiative: 37,
        stamina: 80,
      },
      current: { health: 60, armor: 0, stamina: 37 },
    });
  });

  it.each([
    ['injury-lost-eye', { accuracy: -10 }, true],
    ['injury-broken-hand', { accuracy: -5 }, true],
    ['injury-limp', { initiative: -12 }, true],
    ['injury-deaf-ear', { initiative: -5 }, true],
    ['injury-stiff-shoulder', { defense: -5 }, true],
    ['injury-bad-ribs', { defense: -3 }, true],
    ['injury-head', {}, false],
  ])('%s changes only its own number', (injury, change, canStudy) => {
    let healthy = equip(character(economy([1n]), { defense: 25 }), 'spear', 'real-spear', [
      'MAIN_HAND',
      'OFF_HAND',
    ]);
    healthy = vitals(healthy, 100, 100);
    const injured = withLoadedConditions(healthy, { 'worker-0': [injury] }, 'lasting');
    const before = projectCharacterCombat(root(healthy), 'worker-0').attributes;
    const expected: Record<string, number> = { ...before };
    for (const [key, amount] of Object.entries(change)) expected[key]! += amount;

    expect(projectCharacterCombat(root(injured), 'worker-0').attributes).toEqual(expected);
    const person = injured.lifecycle.characters.find(
      (entry) => entry.identity.characterId === 'worker-0',
    )!;
    expect(canPerform(person, 'study')).toBe(canStudy);
    expect(canPerform(person, 'travel')).toBe(true);
  });

  it('fails closed rather than creating a weapon or accepting an incomplete loadout', () => {
    expect(() => projectCharacterCombat(root(vitals(economy([1n]), 60, 80)), 'worker-0')).toThrow(
      'INVALID_STATE',
    );
    let state = equip(economy([1n]), 'sword', 'lonely-sword', ['MAIN_HAND']);
    state = vitals(state, 60, 80);
    expect(() => projectCharacterCombat(root(state), 'worker-0')).toThrow('INVALID_STATE');
  });
});

describe('gear with numbers of its own', () => {
  const project = (state: CompanyEconomyState) => {
    const projection = projectCharacterCombat(root(vitals(state, 60, 100)), 'worker-0', 7);
    if (projection.schemaVersion !== 7) throw new Error('Expected a bridge-v7 projection');
    return projection;
  };
  function armed(weapon: string) {
    const twoHands = !['sword', 'knight-sword', 'raider-weapon', 'war-axe'].includes(weapon);
    const state = equip(
      character(economy([1n]), {}),
      weapon,
      'weapon',
      twoHands ? ['MAIN_HAND', 'OFF_HAND'] : ['MAIN_HAND'],
    );
    return weapon.includes('sword') && !twoHands
      ? equip(state, 'shield', 'shield', ['OFF_HAND'])
      : state;
  }
  function named(state: CompanyEconomyState, itemId: string, value: NamedItem) {
    return {
      ...state,
      physical: {
        ...state.physical!,
        items: state.physical!.items.map((entry) =>
          entry.itemId === itemId ? { ...entry, named: value } : entry,
        ),
      },
    };
  }

  it.each([
    ['war-axe', 'raider-weapon', [3, 14, 24, 4, 20, 110, true]],
    ['war-spear', 'spear', [3, 15, 23, 3, 20, 95]],
    ['knight-sword', 'sword', [3, 12, 26, 4, 25, 85]],
    ['great-sword', 'great-weapon', [4, 20, 36, 5, 40, 140]],
    ['war-bow', 'bow', [4, 18, 22, 4, 30, 80]],
  ] as const)('%s changes only its own battle numbers', (better, ordinary, expected) => {
    const [actionPointCost, staminaCost, baseDamage, damageVariance, penetration, armor, axe] =
      expected;
    const plain = project(armed(ordinary));
    const projection = project(armed(better));
    expect(projection.weapon.numbers).toEqual({
      actionPointCost,
      staminaCost,
      baseDamage,
      damageVariance,
      armorPenetrationPercent: penetration,
      armorDamagePercent: armor,
      ...(axe ? { ignoresShieldGuard: true } : {}),
    });
    expect(plain.weapon).not.toHaveProperty('numbers');
    const { numbers: _numbers, ...weapon } = projection.weapon;
    expect({ ...projection, weapon: { ...weapon, definitionId: ordinary } }).toEqual(plain);
  });

  it.each([
    ['leather-coat', 'BODY', 60, 4],
    ['kettle-helmet', 'HEAD', 30, 1],
    ['mail-coat', 'BODY', 85, 10],
    ['mail-helmet', 'HEAD', 45, 3],
    ['plate-coat', 'BODY', 115, 18],
    ['great-helmet', 'HEAD', 60, 6],
  ] as const)('%s adds points and burden only', (armor, slot, points, burden) => {
    const bare = project(armed('sword'));
    const projection = project(equip(armed('sword'), armor, 'armor', [slot], points - 5, points));
    expect(projection.attributes).toEqual({
      ...bare.attributes,
      armor: points,
      stamina: 80 - burden,
      initiative: 40 - Math.floor(burden / 2),
    });
    expect(projection.current).toEqual({
      ...bare.current,
      armor: points - 5,
      stamina: 80 - burden,
    });
    expect(projection.weapon).toEqual(bare.weapon);
  });

  it('adds up the burden of a whole suit before halving it', () => {
    let state = equip(armed('sword'), 'mail-coat', 'coat', ['BODY'], 85, 85);
    state = equip(state, 'mail-helmet', 'helmet', ['HEAD'], 45, 45);
    expect(project(state).attributes).toMatchObject({ armor: 130, stamina: 67, initiative: 34 });
  });

  it('gives a named item its bonuses and refuses a changed one', () => {
    const axe = named(armed('war-axe'), 'weapon', {
      nameId: 'old-debt',
      bonuses: { damage: 4, staminaCost: -3 },
    });
    expect(project(axe).weapon.numbers).toMatchObject({
      baseDamage: 28,
      staminaCost: 11,
      armorDamagePercent: 110,
    });
    const coat = { nameId: 'oak-door', bonuses: { armorPointsPercent: 10, burdenPercent: -50 } };
    const mail = (maximum: number, value: NamedItem = coat) =>
      named(equip(armed('sword'), 'mail-coat', 'coat', ['BODY'], 50, maximum), 'coat', value);
    expect(project(mail(93)).attributes).toMatchObject({ armor: 93, stamina: 75, initiative: 38 });
    const valid = (state: CompanyEconomyState) => () =>
      validatePhysicalState(root(vitals(state, 60, 100)));
    expect(valid(mail(93))).not.toThrow();
    // Points without the roll, and a roll beyond its range.
    expect(valid(mail(85))).toThrow('INVALID_STATE');
    const forged = { ...coat, bonuses: { armorPointsPercent: 21, burdenPercent: -50 } };
    expect(valid(mail(102, forged))).toThrow('INVALID_STATE');
  });
});

it('projects genuine unarmed wounds without weapon perks, XP identity or free equipment', () => {
  let state = character(economy([1n]), { blades: 100 }, ['blades-25-a']);
  state = vitals(state, 37, 19);
  state = withLoadedConditions(
    state,
    { 'worker-0': ['severe-stable-wound', 'critical-bleed'] },
    'existing',
  );
  const before = canonicalJson(state);
  const projected = projectCharacterCombat(root(state), 'worker-0', 3);
  expect(projected).toMatchObject({
    schemaVersion: 3,
    combatRulesetId: 'm1-domain-bridge-v3',
    weapon: { profileId: 'fists', itemId: null, definitionId: null, skillId: null },
    contributingPerkIds: [],
    capabilities: { move: false, attack: true, defend: true, retreat: false },
    attributes: { accuracy: 16, initiative: 36, health: 60, armor: 0 },
    current: { health: 37, stamina: 19, armor: 0 },
  });
  expect(canonicalJson(state)).toBe(before);
  for (const invalid of [
    equip(state, 'sword', 'missing-shield', ['MAIN_HAND']),
    equip(state, 'spear', 'bad-twohand', ['MAIN_HAND']),
    equip(state, 'shield', 'orphan-shield', ['OFF_HAND']),
  ])
    expect(() => projectCharacterCombat(root(invalid), 'worker-0', 3)).toThrow('INVALID_STATE');
});
