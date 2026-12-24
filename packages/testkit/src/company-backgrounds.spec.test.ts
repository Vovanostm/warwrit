import { describe, expect, it } from 'vitest';
import {
  BACKGROUNDS,
  COMPANY_CATALOGUE,
  COMPANY_RULES,
  M1_DOMAIN_BRIDGE_V5_RULESET_ID,
  TRAIT_IDS,
  aptitudesFor,
  backgroundOf,
  campaignTick,
  createCombatReceiptJournal,
  drawTraitIds,
  prepareCombatPhysicalEffects,
  prepareEncounterBinding,
  projectCharacterCombatWithMorale,
  readCompanyCombatAggregateState,
  recruitTerms,
  traitsOf,
  untilTraitsLearned,
} from '@warwrit/game-core';
import type { MaterializedCompanyState } from '@warwrit/game-core';
import {
  accept,
  createCompanyStateFixture,
  fixture,
  nextDefend,
} from './company-combat-aggregate-fixture.js';

const fighter = 'a-worker-0';
/** The same small generator every time, so the odds below never flake. */
function seededRoll(seed = 1) {
  let state = seed;
  return (size: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * size);
  };
}
function withTraits(traitIds?: readonly unknown[]) {
  const state = createCompanyStateFixture();
  return {
    ...state,
    economy: {
      ...state.economy,
      lifecycle: {
        ...state.economy.lifecycle,
        characters: state.economy.lifecycle.characters.map((character) =>
          character.identity.characterId === fighter && traitIds
            ? { ...character, traitIds: traitIds as readonly string[] }
            : character,
        ),
      },
    },
  };
}
const project = (traitIds?: readonly string[]) =>
  projectCharacterCombatWithMorale(
    withTraits(traitIds).economy as MaterializedCompanyState,
    fighter,
    7,
  );

describe('pasts, traits and hidden talents', () => {
  it('prices a person by the past alone, inside the existing wage bands', () => {
    expect(BACKGROUNDS).toHaveLength(10);
    for (const { id, dailyWageMilli } of BACKGROUNDS) {
      const terms = recruitTerms(id);
      expect(BigInt(terms.tryoutQ)).toBeGreaterThanOrEqual(5_000_000n);
      for (const { multiplierBps } of COMPANY_RULES.economy.qualificationBands)
        expect((BigInt(dailyWageMilli) * BigInt(multiplierBps)) % 10_000n).toBe(0n);
    }
    expect(recruitTerms('runaway-serf')).toEqual({
      signingQ: '20000000',
      dailyWageMilli: '7000',
      tryoutQ: '5000000',
    });
    expect(recruitTerms('old-mercenary')).toEqual({
      signingQ: '120000000',
      dailyWageMilli: '16000',
      tryoutQ: '24000000',
    });
    // Everybody from before the pasts keeps the old terms.
    expect(recruitTerms('broken-company')).toMatchObject({
      signingQ: '50000000',
      dailyWageMilli: '10000',
    });
  });

  it('draws the published odds and only valid people', () => {
    const roll = seededRoll();
    const people = Array.from({ length: 20_000 }, () => drawTraitIds('shepherd', roll));
    const share = (matches: (ids: ReturnType<typeof traitsOf>) => boolean) =>
      people.filter((ids) => matches(traitsOf(ids))).length / people.length;

    expect(share(({ traitIds }) => traitIds.length === 1)).toBeCloseTo(0.6, 1);
    expect(share(({ traitIds }) => traitIds.length === 2)).toBeCloseTo(0.4, 1);
    for (const [stars, expected] of [0.6, 0.3, 0.1].entries())
      expect(Math.abs(share(({ talent }) => talent?.stars === stars + 1) - expected)).toBeLessThan(
        0.015,
      );
    const own = Object.keys(backgroundOf('shepherd')!.skills);
    expect(
      Math.abs(share(({ talent }) => own.includes(talent?.skillId ?? '')) - 2 / 3),
    ).toBeLessThan(0.015);
    // Every trait and every skill really turns up, and no draw is refused by a save.
    expect(new Set(people.flatMap((ids) => traitsOf(ids).traitIds))).toEqual(new Set(TRAIT_IDS));
    expect(new Set(people.map((ids) => traitsOf(ids).talent?.skillId))).toEqual(
      new Set(COMPANY_CATALOGUE.skills.filter(({ enabled }) => enabled).map(({ id }) => id)),
    );
    for (const ids of new Map(people.map((entry) => [entry.join(), entry])).values())
      expect(() => readCompanyCombatAggregateState(withTraits(ids))).not.toThrow();
  }, 30_000);

  it('leaves a person without traits exactly as before', () => {
    const plain = project();
    expect(plain.attributes).toMatchObject({ health: 60 });
    expect(project([])).toEqual(plain);
    expect(aptitudesFor([])).toEqual(
      Object.fromEntries(
        COMPANY_CATALOGUE.skills.filter(({ enabled }) => enabled).map(({ id }) => [id, 10_000]),
      ),
    );
  });

  it.each([
    ['trait-sharp-sighted', 'accuracy', 4],
    ['trait-weak-sighted', 'accuracy', -4],
    ['trait-nimble', 'initiative', 4],
    ['trait-slow-to-rise', 'initiative', -4],
    ['trait-evasive', 'defense', 3],
    ['trait-clumsy', 'defense', -3],
    ['trait-hardy', 'health', 8],
    ['trait-sickly', 'health', -8],
  ] as const)('%s changes %s by %i and nothing else', (traitId, attribute, change) => {
    const plain = project();
    const changed = project([traitId, 'talent-blades-3']);
    expect(changed.attributes).toEqual({
      ...plain.attributes,
      [attribute]: plain.attributes[attribute] + change,
    });
    expect({ ...changed, attributes: null, current: null }).toEqual({
      ...plain,
      attributes: null,
      current: null,
    });
    expect(changed.current).toEqual({
      ...plain.current,
      // A rested fighter starts the battle with everything the body can hold.
      ...(attribute === 'health' && { health: plain.current.health + change }),
    });
  });

  it.each([
    ['trait-steadfast', 10],
    ['trait-fearful', -10],
  ] as const)('%s changes only the starting morale by %i', (traitId, change) => {
    const plain = project();
    const changed = project([traitId]);
    expect(changed.attributes).toEqual(plain.attributes);
    expect(changed.current).toEqual({
      ...plain.current,
      morale: plain.current.morale + change,
    });
  });

  it('fights with the traits and settles against the very same numbers', () => {
    const plain = fixture();
    const give = (root: MaterializedCompanyState, ...traitIds: string[]) => ({
      ...root,
      lifecycle: {
        ...root.lifecycle,
        characters: root.lifecycle.characters.map((character) =>
          character.identity.characterId === fighter ? { ...character, traitIds } : character,
        ),
      },
    });
    const root = give(plain.root, 'trait-hardy', 'trait-fearful', 'talent-blades-1');
    const sources = [{ ...plain.sources[0]!, root }, plain.sources[1]!];
    const evidence = {
      ...plain.evidence,
      setup: { ...plain.evidence.setup, rulesetId: M1_DOMAIN_BRIDGE_V5_RULESET_ID },
    };
    const binding = prepareEncounterBinding(sources, plain.request, evidence);
    const unit = binding.initial.state.units.find(({ id }) => id === `${fighter}-unit`);
    expect(unit).toMatchObject({ health: 68, morale: 40, attributes: { health: 68 } });
    const journal = createCombatReceiptJournal(binding, root.lifecycle.companyId);
    const f = { ...plain, sources, root, evidence, binding, journal };
    const played = nextDefend(f, accept(f, journal, binding.initial, null));

    expect(prepareCombatPhysicalEffects(root, played).status).toBe('PREPARED');
    // Another trait than the one that fought is a forged person, not a rebalanced one.
    expect(() =>
      prepareCombatPhysicalEffects(give(root, 'trait-sickly', 'trait-fearful'), played),
    ).toThrow('INVALID_SOURCE');
  });

  it('speeds up practice by trait and talent together', () => {
    expect(aptitudesFor(['trait-quick-learner', 'talent-archery-3'])).toMatchObject({
      archery: 23_000,
      blades: 11_500,
    });
    expect(aptitudesFor(['trait-slow-learner', 'talent-archery-1'])).toMatchObject({
      archery: 10_625,
      blades: 8_500,
    });
    expect(aptitudesFor(['trait-hardy', 'talent-archery-2'])).toMatchObject({
      archery: 15_000,
      blades: 10_000,
    });
  });

  it.each([
    ['unknown', ['trait-immortal']],
    ['opposites', ['trait-hardy', 'trait-sickly']],
    ['repeated', ['trait-hardy', 'trait-hardy']],
    ['three traits', ['trait-hardy', 'trait-nimble', 'trait-evasive']],
    ['two talents', ['trait-hardy', 'talent-blades-1', 'talent-heavy-1']],
    ['no traits', []],
    ['not a name', [7]],
  ])('refuses a save with broken traits: %s', (_, traitIds) => {
    expect(() => readCompanyCombatAggregateState(withTraits(traitIds))).toThrow(TypeError);
  });

  it('learns traits after one survived battle or three days, talent after three or seven', () => {
    const state = createCompanyStateFixture().economy.lifecycle;
    const served = state.memberships.filter(({ characterId }) => characterId === fighter);
    const start = BigInt(served[0]!.startedAt);
    const battle = (status: string) => ({ dispositions: [{ characterId: fighter, status }] });
    const after = (days: number, ...battles: string[]) =>
      untilTraitsLearned(
        served,
        battles.map(battle),
        fighter,
        campaignTick((start + BigInt(days * 1000)).toString()),
      );

    expect(after(0)).toEqual({
      traits: { battles: 1, ticks: '3000' },
      talent: { battles: 3, ticks: '7000' },
    });
    expect(after(1, 'DEAD', 'MISSING').traits).toEqual({ battles: 1, ticks: '2000' });
    expect(after(0, 'PRESENT')).toEqual({ traits: null, talent: { battles: 2, ticks: '7000' } });
    expect(after(0, 'PRESENT', 'PRESENT', 'PRESENT').talent).toBeNull();
    expect(after(3).traits).toBeNull();
    expect(after(6).talent).toEqual({ battles: 3, ticks: '1000' });
    expect(after(7).talent).toBeNull();
    // Another person's battles and service prove nothing about this one.
    expect(untilTraitsLearned(served, [battle('PRESENT')], 'stranger', '9000').traits).toEqual({
      battles: 1,
      ticks: '3000',
    });
  });
});
