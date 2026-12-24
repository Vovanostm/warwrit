import { describe, expect, it } from 'vitest';
import {
  LINING_IDS,
  canonicalJson,
  equipmentSaleQuote,
  itemBurden,
  liningOffers,
  parseCompanyCommand,
  prepareArmorLining,
  projectCharacterCombat,
  readCompanyCombatAggregateState,
  supplySpendableCashQ,
  validatePhysicalState,
} from '@warwrit/game-core';
import type {
  CompanyEconomyState,
  ItemInstance,
  LiningId,
  MaterializedCompanyState,
} from '@warwrit/game-core';
import { createCompanyCombatAggregateFixture } from './company-combat-aggregate-fixture.js';
import { command, economy } from './company-economy-fixture.js';
import { addContainer, addItem, addVitals, container, item } from './company-physical-fixture.js';

const market = { kind: 'AT' as const, siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const company = { kind: 'COMPANY' as const, id: 'company' };
const crowns = (sum: number) => `${sum}000000`;
const shop = {
  worldId: 'world',
  siteId: 'kamenny-brod',
  revision: '4',
  rations: 300,
  herbalistMedicalUnits: 12,
  repairUnits: 240,
  chapelCashQ: '0',
  cashQ: crowns(150),
};

type Facts = Partial<ItemInstance>;
const coatOf = (facts: Facts) => ({ definitionId: 'leather-coat', ...facts });

/** Two fighters at the market. The first wears the coat, the wagon holds the parts. */
function atMarket(coat: Facts, parts: readonly string[], cash = 100): MaterializedCompanyState {
  const maximum = coat.maximumCondition ?? 60;
  let state: CompanyEconomyState = economy([1n, 1n], BigInt(crowns(cash)), 0);
  const location = market;
  state = {
    ...state,
    lifecycle: {
      ...state.lifecycle,
      parties: [{ partyId: 'party', location }],
      characters: state.lifecycle.characters.map((person) => ({
        ...person,
        presence: { ...person.presence, location },
      })),
    },
    finance: {
      ...state.finance,
      wallets: state.finance.wallets.map((wallet) => ({ ...wallet, location })),
    },
  };
  const wagon = container('wagon', company, 90000, { kind: 'PARTY', id: 'party' });
  state = addContainer(state, { ...wagon, kind: 'PARTY_SUPPLY', location });
  for (const id of ['worker-0', 'worker-1']) {
    const holder = { kind: 'CHARACTER' as const, id };
    state = addContainer(state, { ...container(`pack-${id}`, holder, 30000, holder), location });
  }
  state = addItem(state, {
    ...item('coat', 'leather-coat', company, 'pack-worker-0', 1, maximum, maximum),
    equipped: { characterId: 'worker-0', slots: ['BODY'] },
    ...coat,
  });
  state = addItem(state, {
    ...item('axe', 'raider-weapon', company, 'pack-worker-0'),
    equipped: { characterId: 'worker-0', slots: ['MAIN_HAND'] },
  });
  parts.forEach((definitionId, index) => {
    // One of them lies in a pack, and the master takes that one as well.
    const where = index === 0 ? 'pack-worker-1' : 'wagon';
    state = addItem(state, item(`part-${index}`, definitionId, company, where));
  });
  state = addVitals(state, {
    characterId: 'worker-0',
    sourceId: 'vitals',
    maximumHealth: 100,
    currentHealth: 60,
    healthCarry: '0',
    maximumStamina: 100,
    currentStamina: 100,
    staminaCarry: '0',
  });
  return state as MaterializedCompanyState;
}

function order(
  root: MaterializedCompanyState,
  liningId: LiningId,
  payload: object = {},
  counter = shop,
) {
  const parsed = parseCompanyCommand(
    command(root, 'LineArmor', {
      siteId: 'kamenny-brod',
      itemId: 'coat',
      liningId,
      shopRevision: '4',
      ...payload,
    }),
  );
  if (!parsed.ok || parsed.command.type !== 'LineArmor') throw new Error('Invalid fixture command');
  return prepareArmorLining(root, parsed.command, counter);
}
function lined(root: MaterializedCompanyState, liningId: LiningId) {
  const result = order(root, liningId);
  if (result.kind !== 'PREPARED') throw new Error(result.code);
  validatePhysicalState(result.next);
  return result;
}
const coatIn = (root: MaterializedCompanyState) =>
  root.physical.items.find(({ itemId }) => itemId === 'coat')!;
const fighter = (root: MaterializedCompanyState) =>
  projectCharacterCombat(root, 'worker-0', 7).attributes;

describe('linings', () => {
  it.each([
    ['wolf-fur', 'wolf-hide', 3, 15, { armor: 60, burden: 1, defense: 0 }],
    ['boar-leather', 'boar-hide', 3, 25, { armor: 70, burden: 4, defense: 0 }],
    ['grave-leather', 'grave-hide', 3, 30, { armor: 65, burden: 2, defense: 0 }],
    ['bear-fur', 'bear-hide', 1, 40, { armor: 80, burden: 6, defense: 0 }],
    ['bone-charm', 'old-bone', 3, 40, { armor: 60, burden: 4, defense: 3 }],
  ] as const)('%s takes its parts and money and changes the next fight', (...row) => {
    const [liningId, partId, needed, price, after] = row;
    const before = atMarket({}, Array<string>(needed + 1).fill(partId));
    const stored = canonicalJson(before);
    const plain = fighter(before);
    expect(liningOffers(before).find((offer) => offer.liningId === liningId)).toMatchObject({
      priceQ: crowns(price),
      partId,
      needed,
      held: needed + 1,
      coats: [{ coat: { itemId: 'coat' }, lined: { maximumCondition: after.armor } }],
    });

    const { next, shop: counter, costQ } = lined(before, liningId);
    expect(costQ).toBe(crowns(price));
    expect(supplySpendableCashQ(next, 'kamenny-brod')).toBe(crowns(100 - price));
    expect(counter).toEqual({ ...shop, revision: '5', cashQ: crowns(150 + price) });
    expect(liningOffers(next).find((offer) => offer.liningId === liningId)).toMatchObject({
      held: 1,
      coats: [{ lined: 'SAME_LINING' }],
    });
    expect(coatIn(next)).toEqual({
      ...coatIn(before),
      lining: liningId,
      currentCondition: after.armor,
      maximumCondition: after.armor,
    });
    // The helmet, the weapon and the perks play no part, so only the coat explains these numbers.
    expect(fighter(next)).toEqual({
      ...plain,
      armor: after.armor,
      stamina: 80 - after.burden,
      initiative: 40 - Math.floor(after.burden / 2),
      defense: plain.defense + after.defense,
    });
    // Everything else, and the company as it was stored, stays byte for byte.
    const others = ({ physical }: MaterializedCompanyState) =>
      physical.items.filter(({ definitionId }) => ![partId, 'leather-coat'].includes(definitionId));
    expect(canonicalJson(others(next))).toBe(canonicalJson(others(before)));
    expect(canonicalJson(before)).toBe(stored);
  });

  it('adds whole points to a named coat and never makes a burden negative', () => {
    const named = {
      nameId: 'oak-door',
      bonuses: { armorPointsPercent: 10, burdenPercent: -50 },
    } as const;
    const mail = { definitionId: 'mail-coat', named, maximumCondition: 93 };
    const hides = ['boar-hide', 'boar-hide', 'boar-hide', 'wolf-hide', 'wolf-hide', 'wolf-hide'];
    const start = atMarket({ ...mail, currentCondition: 93 }, hides);
    expect(coatIn(lined(start, 'boar-leather').next)).toMatchObject({ maximumCondition: 103 });
    expect(itemBurden(lined(start, 'wolf-fur').lined)).toBe(2);
    expect(itemBurden(coatOf({ named, lining: 'wolf-fur' }))).toBe(0);
    expect(itemBurden(coatOf({ named, lining: 'bear-fur' }))).toBe(4);
  });

  it('keeps the wear, loses the old lining and never leaves less than nothing', () => {
    const wolves = ['wolf-hide', 'wolf-hide', 'wolf-hide'];
    const worn = atMarket({ currentCondition: 35 }, ['bear-hide', ...wolves]);
    const bear = lined(worn, 'bear-fur').next;
    expect(coatIn(bear)).toMatchObject({ currentCondition: 55, maximumCondition: 80 });

    const beaten = {
      ...bear,
      physical: {
        ...bear.physical,
        items: bear.physical.items.map((entry) =>
          entry.itemId === 'coat' ? { ...entry, currentCondition: 12 } : entry,
        ),
      },
    };
    const wolf = lined(beaten, 'wolf-fur').next;
    expect(coatIn(wolf)).toMatchObject({
      lining: 'wolf-fur',
      currentCondition: 0,
      maximumCondition: 60,
    });
    expect(liningOffers(wolf).find(({ liningId }) => liningId === 'bear-fur')).toMatchObject({
      held: 0,
    });
  });

  it('takes from a stack only what it needs', () => {
    const root = atMarket({}, ['boar-hide']);
    const items = root.physical.items.map((entry) =>
      entry.itemId === 'part-0' ? { ...entry, quantity: 5 } : entry,
    );
    const result = order({ ...root, physical: { ...root.physical, items } }, 'boar-leather');
    if (result.kind !== 'PREPARED') throw new Error(result.code);
    expect(result.next.physical.items.find(({ itemId }) => itemId === 'part-0')).toMatchObject({
      quantity: 2,
      tombstone: null,
    });
  });

  it('refuses without any effect', () => {
    const hides = (id: string, count = 3) => Array<string>(count).fill(id);
    const ready = atMarket({}, hides('boar-hide'));
    const person = (
      root: MaterializedCompanyState,
      id: string,
      presence: Partial<(typeof root.lifecycle.characters)[number]['presence']>,
    ): MaterializedCompanyState => ({
      ...root,
      lifecycle: {
        ...root.lifecycle,
        characters: root.lifecycle.characters.map((entry) =>
          entry.identity.characterId === id
            ? { ...entry, presence: { ...entry.presence, ...presence } }
            : entry,
        ),
      },
    });
    const elsewhere = { kind: 'AT' as const, siteId: 'bereznyak', areaId: 'bereznyak-square' };
    const foreign = { owner: { kind: 'CHARACTER' as const, id: 'worker-0' } };
    const padded = { definitionId: 'padded-coat', maximumCondition: 40, currentCondition: 40 };
    const again = lined(atMarket({}, hides('boar-hide', 6)), 'boar-leather').next;
    const cases: readonly [string, MaterializedCompanyState, LiningId, string, object?][] = [
      ['two hides', atMarket({}, hides('boar-hide', 2)), 'boar-leather', 'INSUFFICIENT_ITEMS'],
      [
        'a hide away',
        person(ready, 'worker-1', { fieldPartyId: null }),
        'boar-leather',
        'INSUFFICIENT_ITEMS',
      ],
      ['24 crowns', atMarket({}, hides('boar-hide'), 24), 'boar-leather', 'INSUFFICIENT_FUNDS'],
      ['an old counter', ready, 'boar-leather', 'STALE_REVISION', { shopRevision: '3' }],
      [
        'another town',
        ready,
        'boar-leather',
        'CONTACT_OR_ACCESS_REQUIRED',
        { siteId: 'bereznyak' },
      ],
      ['no such coat', ready, 'boar-leather', 'CONTACT_OR_ACCESS_REQUIRED', { itemId: 'theirs' }],
      ['not a coat', ready, 'boar-leather', 'CONTACT_OR_ACCESS_REQUIRED', { itemId: 'axe' }],
      [
        'not ours',
        atMarket(foreign, hides('boar-hide')),
        'boar-leather',
        'CONTACT_OR_ACCESS_REQUIRED',
      ],
      [
        'its wearer left',
        person(ready, 'worker-0', { fieldPartyId: null }),
        'boar-leather',
        'CONTACT_OR_ACCESS_REQUIRED',
      ],
      [
        'its wearer elsewhere',
        person(ready, 'worker-0', { location: elsewhere }),
        'boar-leather',
        'CONTACT_OR_ACCESS_REQUIRED',
      ],
      [
        'a fight',
        person(ready, 'worker-1', { encounterBindingId: 'fight' as never }),
        'boar-leather',
        'CONTACT_OR_ACCESS_REQUIRED',
      ],
      ['no burden', atMarket(padded, hides('wolf-hide')), 'wolf-fur', 'UNSUPPORTED_ACTION'],
    ];
    for (const [name, root, liningId, code, payload] of cases) {
      const before = canonicalJson(root);
      expect(order(root, liningId, payload), name).toEqual({ kind: 'REJECTED', code });
      expect(canonicalJson(root), name).toBe(before);
    }
    const counter = { ...shop, revision: '5' };
    expect(order(again, 'boar-leather', { shopRevision: '5' }, counter)).toMatchObject({
      code: 'UNSUPPORTED_ACTION',
    });
    // The lining it carries does not count: under it a padded coat still weighs on nobody.
    const bear = lined(atMarket(padded, ['bear-hide', ...hides('wolf-hide')]), 'bear-fur').next;
    expect(order(bear, 'wolf-fur', { shopRevision: '5' }, counter)).toMatchObject({
      code: 'UNSUPPORTED_ACTION',
    });
  });

  it('is read back from a stored company only on a coat and with its exact points', () => {
    const { state } = createCompanyCombatAggregateFixture();
    const { physical, lifecycle } = state.economy;
    const stored = (facts: object) =>
      JSON.parse(
        JSON.stringify({
          ...state,
          economy: {
            ...state.economy,
            physical: {
              ...physical,
              items: [
                ...physical!.items,
                {
                  ...item(
                    'spare',
                    'mail-coat',
                    { kind: 'COMPANY', id: lifecycle.companyId },
                    physical!.containers[0]!.containerId,
                    1,
                    40,
                    85,
                  ),
                  ...facts,
                },
              ],
            },
          },
        }),
      ) as unknown;
    const spare = (facts: object) =>
      readCompanyCombatAggregateState(stored(facts)).economy.physical!.items.at(-1);
    expect(spare({})).not.toHaveProperty('lining');
    for (const [lining, maximumCondition] of [
      ['wolf-fur', 85],
      ['bear-fur', 105],
    ] as const)
      expect(spare({ lining, maximumCondition })).toMatchObject({ lining, maximumCondition });
    for (const wrong of [
      { lining: 'bear-fur' },
      { lining: 'cat-fur' },
      { lining: null },
      { lining: 'wolf-fur', definitionId: 'mail-helmet', maximumCondition: 45 },
      { lining: 'wolf-fur', definitionId: 'war-axe' },
    ])
      expect(() => spare(wrong), JSON.stringify(wrong)).toThrow();
  });

  it('sells spare parts, and a lined coat for the coat alone', () => {
    const price = (definitionId: string, facts: Facts = {}) =>
      equipmentSaleQuote({ definitionId, currentCondition: 1, maximumCondition: 1, ...facts });
    expect(
      ['wolf-hide', 'boar-hide', 'grave-hide', 'bear-hide', 'old-bone'].map((id) => price(id)),
    ).toEqual([3, 5, 5, 25, 6].map(crowns));
    for (const liningId of LINING_IDS)
      for (const currentCondition of [60, 25, 0]) {
        const root = atMarket({ currentCondition }, [
          ...Array<string>(3).fill(
            liningOffers(atMarket({}, [])).find((offer) => offer.liningId === liningId)!.partId,
          ),
        ]);
        expect(equipmentSaleQuote(lined(root, liningId).lined), liningId).toBe(
          equipmentSaleQuote(coatIn(root)),
        );
      }
  });
});
