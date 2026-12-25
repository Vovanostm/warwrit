import { describe, expect, it } from 'vitest';

import type { CompanyCombatAggregateState } from '../company/combat-aggregate.js';
import { bandInstanceId } from '../world/band-hunts.js';
import {
  GOAL_IDS,
  goalPoints,
  goalProgress,
  isGoalPossible,
  offeredGoals,
  type GoalFacts,
  type GoalId,
} from './goals.js';
import { companyRenown } from './standing.js';

const item = (definitionId: string, characterId: string | null, more: object = {}) => ({
  definitionId,
  owner: { kind: 'COMPANY', id: 'ours' },
  tombstone: null,
  equipped: characterId === null ? null : { characterId, slots: ['BODY'] },
  ...more,
});

/** Only the parts of a company that a goal looks at. */
const companyWith = (items: readonly object[], crowns: readonly number[] = [0]) =>
  ({
    economy: {
      lifecycle: {
        companyId: 'ours',
        memberships: ['a', 'b', 'c', 'd'].map((characterId) => ({ characterId, endedAt: null })),
      },
      physical: { items },
      finance: {
        wallets: [
          ...crowns.map((sum) => ({ owner: { kind: 'COMPANY' }, cashQ: `${sum}999999` })),
          { owner: { kind: 'CHARACTER' }, cashQ: '9000000000' },
        ],
      },
    },
  }) as unknown as CompanyCombatAggregateState;

const nothing: GoalFacts = { wonFights: [], paidJobs: [], company: companyWith([]) };
const fight = (instanceId: string, atNight = false, peopleLost = 0) => ({
  instanceId,
  atNight,
  peopleLost,
});
const job = (instanceId: string, siteId: string | null = null) => ({ instanceId, siteId });
const reaches = (goalId: GoalId, facts: Partial<GoalFacts>) => {
  const { done, needed } = goalProgress(goalId, { ...nothing, ...facts });
  return done === needed;
};

describe('goals of a company', () => {
  it('starts every goal at nothing', () => {
    for (const goalId of GOAL_IDS) expect(goalProgress(goalId, nothing).done, goalId).toBe(0);
  });

  it('counts won fights by the place, the hour, the foes and the losses', () => {
    const wolves = 'ci.m1.lair-pack.3.1.2';
    const mill = 'ci.m1.lair-mill.3.1.2';
    const wild = 'ci.m1.lair-bridge.3.1.2';
    const band = bandInstanceId({ bandId: 'wood-road', place: 'bridge', day: 3 });
    const won = (goalId: GoalId, ...wonFights: GoalFacts['wonFights'][number][]) =>
      reaches(goalId, { wonFights });

    expect(won('SURVIVORS', fight(wolves), fight(mill, false, 1))).toBe(false);
    expect(won('SURVIVORS', fight(wolves), fight(mill, false, 1), fight(wild))).toBe(true);
    expect(won('NIGHT_PACK', fight(wolves), fight(mill, true))).toBe(false);
    expect(won('NIGHT_PACK', fight(wolves, true))).toBe(true);
    expect(won('ROAD_BAND', fight(wild), fight(wolves))).toBe(false);
    expect(won('ROAD_BAND', fight(band))).toBe(true);
    expect(won('WILD_LAIR', fight(mill), fight(band))).toBe(false);
    expect(won('WILD_LAIR', fight(wild))).toBe(true);
    expect(won('OLD_MILL', fight(wild))).toBe(false);
    expect(won('OLD_MILL', fight(mill))).toBe(true);
    expect(won('CAPTAIN', fight(mill))).toBe(false);
    expect(won('CAPTAIN', fight('ci.m1.lair-mill.3.3.2'))).toBe(true);
    expect(won('CAPTAIN', fight('ci.m1.heavy-tikhaya-gat-captain.0.2'))).toBe(true);
  });

  it('counts paid jobs by the payer and by what they were for', () => {
    const paid = (goalId: GoalId, ...paidJobs: GoalFacts['paidJobs'][number][]) =>
      reaches(goalId, { paidJobs });
    const three = ['severny-dvor', 'kamenny-brod', 'tikhaya-gat', 'tikhaya-gat', null];
    const round = three.map((siteId) => job('any', siteId));
    expect(paid('FOUR_SETTLEMENTS', ...round)).toBe(false);
    expect(paid('FOUR_SETTLEMENTS', ...round, job('any', 'bereznyak'))).toBe(true);
    // Goods for a fair end nobody's misfortune.
    expect(
      paid(
        'GOOD_NEIGHBOURS',
        job('ci.m1.order-fair-bereznyak.4'),
        job('ci.m1.order-bereznyak-kamenny-brod.4'),
      ),
    ).toBe(false);
    expect(paid('GOOD_NEIGHBOURS', job('ci.m1.order-robbed-bereznyak.4'))).toBe(true);
    expect(paid('HEAVY_ORDER', job('ci.m1.lair-gate.3.1.2'))).toBe(false);
    expect(paid('HEAVY_ORDER', job('ci.m1.heavy-tikhaya-gat-captain.0'))).toBe(true);
  });

  it('looks at what the company wears and owns now', () => {
    const coats = [
      item('leather-coat', 'a'),
      item('mail-coat', 'b'),
      item('plate-coat', 'c'),
      item('padded-coat', 'd'),
      // One in the wagon, one on a person who left and one that belongs to a stranger.
      item('leather-coat', null),
      item('leather-coat', 'left'),
      item('leather-coat', 'd', { owner: { kind: 'COMPANY', id: 'theirs' } }),
    ];
    expect(goalProgress('LEATHER', { ...nothing, company: companyWith(coats) })).toEqual({
      done: 3,
      needed: 4,
    });
    const dressed = companyWith([...coats, item('leather-coat', 'd')]);
    expect(reaches('LEATHER', { company: dressed })).toBe(true);

    const named = item('mail-coat', null, { named: { nameId: 'any', bonuses: {} } });
    expect(reaches('NAMED_ITEM', { company: companyWith([named]) })).toBe(true);
    const broken = { ...named, tombstone: { sourceId: 'any' } };
    expect(reaches('NAMED_ITEM', { company: companyWith([broken]) })).toBe(false);

    expect(reaches('FULL_PURSE', { company: companyWith([], [1_999]) })).toBe(false);
    expect(reaches('FULL_PURSE', { company: companyWith([], [1_500, 499, 1]) })).toBe(true);
  });

  it('offers an easy, a harder and a hard goal until one of them is reached', () => {
    const offers = offeredGoals('company-a', []);
    expect(offers.map(goalPoints)).toEqual([5, 10, 20]);
    const [easy, harder, hard] = offers;
    const next = offeredGoals('company-a', [harder!]);
    expect(next.map(goalPoints)).toEqual([5, 10, 20]);
    expect([next[0], next[2]]).toEqual([easy, hard]);
    expect(next[1]).not.toBe(harder);
    // Another company may start with other goals.
    const first = ['a', 'b', 'c', 'd'].map((id) => offeredGoals(id, [])[0]);
    expect(new Set(first).size).toBe(4);
  });

  it('adds a fight for a duchy while there is a war, and only once', () => {
    const three = offeredGoals('company-a', []);
    expect(offeredGoals('company-a', [], true)).toEqual([...three, 'WAR_FIGHT']);
    expect(offeredGoals('company-a', ['WAR_FIGHT'], true)).toEqual(three);
    expect([35, 36].map((today) => isGoalPossible('WAR_FIGHT', today))).toEqual([true, false]);
    expect(isGoalPossible('OLD_MILL', 36)).toBe(true);
    const paid = (instanceId: string) => reaches('WAR_FIGHT', { paidJobs: [job(instanceId)] });
    expect(paid('ci.m1.heavy-war-zhitnoe-siege-severny-dvor.20.2')).toBe(true);
    expect(paid('ci.m1.heavy-kamenny-brod-deserters.20.2')).toBe(false);
    expect(paid('ci.m1.order-siege-zhitnoe-severny-dvor.20')).toBe(false);
  });

  it('never runs dry and never offers twice what a company still owns', () => {
    const reached: GoalId[] = [];
    for (let turn = 0; turn < 40; turn += 1) {
      const offers = offeredGoals('company-a', reached);
      expect(new Set(offers).size).toBe(3);
      if (reached.length < 10)
        expect(offers.some((goalId) => reached.includes(goalId))).toBe(false);
      reached.push(offers[turn % 3]!);
    }
    expect(new Set(reached)).toEqual(new Set(GOAL_IDS.filter((goalId) => goalId !== 'WAR_FIGHT')));
    for (const once of ['LEATHER', 'NAMED_ITEM', 'FULL_PURSE'] as const)
      expect(reached.filter((goalId) => goalId === once)).toHaveLength(1);
  });

  it('brings renown that stays with the renown for work', () => {
    const goal = { kind: 'GOAL', siteId: null, points: 10 } as const;
    expect(companyRenown([goal]).current.name).toBe('HEARD_OF');
    expect(companyRenown([goal, { kind: 'EXPIRED', siteId: null }]).points).toBe(7);
  });
});
