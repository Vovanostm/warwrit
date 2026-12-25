import { describe, expect, it } from 'vitest';

import { sha256Hex } from '../company/digest.js';
import { canonicalJson } from '../company/input.js';
import { isRolledNamedItem, itemMaximumArmor, rollNamedItem } from '../company/named-items.js';
import { bandit, foeGear, foeGearConditions, huntHostiles, isHumanFoe } from './bandits.js';
import { authoredHunt, HUNT_PROFILES } from './hunts.js';
import { huntProfile, LAIR_PLACE_IDS } from './lairs.js';

const captainOf = (birthDay: number) => huntProfile(`ci.m1.lair-mill.${birthDay}.3`)!.hostiles[3]!;

describe('better bandits', () => {
  it('leaves every authored hunt exactly as it was released', () => {
    expect(sha256Hex(canonicalJson(HUNT_PROFILES))).toBe(
      '766a4ed5baf048b7ad21e3b7b5c8243c98e479933a22d19a3271999c1123d7b5',
    );
    for (const { hostiles } of HUNT_PROFILES) {
      expect(huntHostiles('world-1', hostiles)).toEqual(hostiles);
      for (const foe of hostiles)
        expect(foeGear('world-1', foe)).toEqual(
          foe.weaponItemId === 'beast-claws'
            ? undefined
            : foe.weaponItemId === 'wolf-fangs'
              ? [{ definitionId: 'wolf-hide' }]
              : [{ definitionId: foe.weaponItemId }, { definitionId: 'padded-coat' }],
        );
    }
  });

  it('adds up the gear of a foe as it does for people of a company', () => {
    const at = { q: 0, r: 0 };
    const points = [
      bandit('veteran', at),
      bandit('veteran', at, 'kettle-helmet'),
      bandit('deserter', at, 'mail-helmet'),
      bandit('deserter-archer', at, 'mail-helmet'),
      bandit('captain', at, 'great-helmet'),
    ];
    expect(
      points.map(({ attributes: { armor, stamina, initiative } }) => [armor, stamina, initiative]),
    ).toEqual([
      [60, 80, 40],
      [90, 79, 40],
      [130, 67, 34],
      [130, 67, 34],
      [175, 56, 28],
    ]);
    for (const foe of points) {
      expect(isHumanFoe(foe)).toBe(true);
      expect(foe.armorCondition).toBe(foe.attributes.armor);
      expect(foe.initialPools).toEqual({
        health: foe.attributes.health,
        stamina: foe.attributes.stamina,
        armor: foe.attributes.armor,
        morale: foe.attributes.morale,
      });
    }
  });

  it('wears the body armour down before the helmet', () => {
    const [deserter] = huntProfile('ci.m1.lair-mill.1.1')!.hostiles;
    const gear = foeGear('world-1', deserter!)!;
    expect(gear.map(({ definitionId }) => definitionId)).toEqual([
      'knight-sword',
      'mail-coat',
      'mail-helmet',
      'shield',
    ]);
    const conditions = (left: number) => foeGearConditions(gear, deserter!, left);
    expect(conditions(130)).toEqual([10000, 85, 45, 10000]);
    expect(conditions(60)).toEqual([10000, 15, 45, 10000]);
    expect(conditions(20)).toEqual([10000, 0, 20, 10000]);
    expect(conditions(0)).toEqual([10000, 0, 0, 10000]);
    // An authored raider may start with a worn coat.
    const [raider] = authoredHunt('ci.m1.toll-post.01')!.hostiles;
    expect(foeGearConditions(foeGear('world-1', raider!)!, raider!, 17)).toEqual([10000, 17]);
  });

  it('leaves whatever a fresh foe of any lair carries whole', () => {
    // Every battle is joined with this: a beast's hide is no coat, and must not count as one.
    const foes = LAIR_PLACE_IDS.flatMap((place) =>
      [1, 2, 3].flatMap((step) => huntProfile(`ci.m1.lair-${place}.4.${step}`)?.hostiles ?? []),
    );
    expect(new Set(foes.map(({ weaponItemId }) => weaponItemId)).size).toBeGreaterThan(8);
    for (const foe of foes) {
      const gear = foeGear('world-1', foe)!;
      const whole = gear.map((item) => itemMaximumArmor(item) ?? foe.weaponCondition);
      expect(foeGearConditions(gear, foe, foe.attributes.armor), foe.entityId).toEqual(whole);
    }
  });

  it('gives about one captain in three a named sword or plate, and nobody else', () => {
    const days = Array.from({ length: 3000 }, (_, index) => index);
    const named = days.flatMap((day) =>
      foeGear('world-1', captainOf(day))!.filter((item) => item.named),
    );
    const swords = named.filter(({ definitionId }) => definitionId === 'great-sword');
    const plates = named.filter(({ definitionId }) => definitionId === 'plate-coat');
    expect(named.length / days.length).toBeCloseTo(1 / 3, 1);
    expect(swords.length / named.length).toBeCloseTo(1 / 2, 1);
    expect(swords.length + plates.length).toBe(named.length);
    expect(
      days
        .flatMap((day) => huntProfile(`ci.m1.lair-mill.${day}.3`)!.hostiles.slice(0, 3))
        .flatMap((foe) => foeGear('world-1', foe) ?? [])
        .some((item) => item.named),
    ).toBe(false);
  });

  it('counts the bonuses in his own battle and never in the public profile', () => {
    const carrying = (definitionId: string) => {
      for (let day = 0; ; day += 1) {
        const captain = captainOf(day);
        const item = foeGear('world-1', captain)!.find(({ named }) => named);
        if (item?.definitionId === definitionId) return { captain, item };
      }
    };
    const { captain, item: plate } = carrying('plate-coat');
    expect(plate.named).toEqual(rollNamedItem('world-1', captain.entityId, 'plate-coat'));
    expect(isRolledNamedItem('world-1', captain.entityId, plate)).toBe(true);
    const [dressed] = huntHostiles('world-1', [captain]);
    expect(captain.attributes.armor).toBe(175);
    expect(dressed!.attributes.armor).toBeGreaterThanOrEqual(60 + 126);
    expect(dressed!.attributes.stamina).toBeGreaterThan(captain.attributes.stamina);
    expect(dressed!.initialPools.armor).toBe(dressed!.armorCondition);
    expect({ ...dressed, attributes: 0, initialPools: 0, armorCondition: 0 }).toEqual({
      ...captain,
      attributes: 0,
      initialPools: 0,
      armorCondition: 0,
    });

    // The sword changes only the numbers that the battle takes from the item itself.
    const { captain: swordsman } = carrying('great-sword');
    expect(huntHostiles('world-1', [swordsman])).toEqual([swordsman]);
  });
});
