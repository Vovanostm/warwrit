import { expect, it } from 'vitest';
import {
  COMPANY_CATALOGUE,
  isNamedItemShape,
  isRolledNamedItem,
  rollNamedItem,
  type NamedItem,
} from '../index.js';

const better = COMPANY_CATALOGUE.items.filter(({ tier }) => tier !== undefined);

it('rolls the same two bonuses for the same world, foe and item', () => {
  expect(better).toHaveLength(11);
  expect(rollNamedItem('world', 'foe-1', 'war-axe')).toMatchInlineSnapshot(`
    {
      "bonuses": {
        "armorDamagePercent": 19,
        "damage": 2,
      },
      "nameId": "empty-sleeve",
    }
  `);
  expect(rollNamedItem('world', 'foe-1', 'plate-coat')).toMatchInlineSnapshot(`
    {
      "bonuses": {
        "armorPointsPercent": 15,
        "burdenPercent": -32,
      },
      "nameId": "spare-shirt",
    }
  `);
  const seen = new Set<string>();
  for (const { id } of better)
    for (let foe = 0; foe < 200; foe += 1) {
      const named = rollNamedItem('world', `foe-${foe}`, id)!;
      expect(named).toEqual(rollNamedItem('world', `foe-${foe}`, id));
      expect(Object.keys(named.bonuses)).toHaveLength(2);
      expect(isNamedItemShape(id, named)).toBe(true);
      seen.add(named.nameId);
    }
  expect(seen.size).toBe(24);
  expect(rollNamedItem('world', 'foe-1', 'sword')).toBeUndefined();
});

it('refuses a name or bonuses that the foe did not roll', () => {
  const named = rollNamedItem('world', 'foe-1', 'mail-coat')!;
  const mail = { definitionId: 'mail-coat', named };
  expect(isRolledNamedItem('world', 'foe-1', mail)).toBe(true);
  expect(isRolledNamedItem('world', 'foe-2', mail)).toBe(false);
  expect(isRolledNamedItem('other', 'foe-1', mail)).toBe(false);
  const points = named.bonuses.armorPointsPercent!;
  const tampered: NamedItem = {
    ...named,
    bonuses: { ...named.bonuses, armorPointsPercent: points === 20 ? 19 : points + 1 },
  };
  // Within the allowed range, so only the recomputed roll can tell.
  expect(isNamedItemShape('mail-coat', tampered)).toBe(true);
  expect(isRolledNamedItem('world', 'foe-1', { ...mail, named: tampered })).toBe(false);
});

it.each([
  ['more than the range', 'war-axe', { damage: 5, staminaCost: -2 }],
  ['one bonus', 'war-axe', { damage: 4 }],
  ['three bonuses', 'war-axe', { damage: 4, staminaCost: -2, armorDamagePercent: 15 }],
  ['an accuracy bonus', 'war-axe', { damage: 4, accuracy: 3 }],
  ['armour bonuses on a weapon', 'war-axe', { armorPointsPercent: 10, burdenPercent: -30 }],
  ['ordinary gear', 'sword', { damage: 4, staminaCost: -2 }],
])('refuses a stored name with %s', (_, definitionId, bonuses) => {
  expect(isNamedItemShape(definitionId, { nameId: 'old-debt', bonuses })).toBe(false);
});
