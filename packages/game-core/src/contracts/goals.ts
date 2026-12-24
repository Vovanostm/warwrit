import type { CompanyCombatAggregateState } from '../company/combat-aggregate.js';
import { activeMembership } from '../company/lifecycle-state.js';
import { readBand } from '../world/band-hunts.js';
import { foeKind } from '../world/bandits.js';
import { readHeavyOrder } from '../world/heavy-orders.js';
import { huntProfile, readLair, WILD_LAIR_PLACE_IDS } from '../world/lairs.js';
import { ORDER_SETTLEMENT_IDS, readRepeatOrder } from './repeat-orders.js';
import { isWarOver } from './war.js';

/** What a company did since it chose its goal, and the company as it is now. */
export interface GoalFacts {
  readonly wonFights: readonly {
    readonly instanceId: string;
    readonly atNight: boolean;
    readonly peopleLost: number;
  }[];
  readonly paidJobs: readonly { readonly instanceId: string; readonly siteId: string | null }[];
  readonly company: CompanyCombatAggregateState;
}

interface Goal {
  /** The renown it brings. It also tells how hard the goal is. */
  readonly points: 5 | 10 | 20;
  readonly needed: number;
  /** A company cannot earn this again: it would still own what it was rewarded for. */
  readonly once?: true;
  /** Offered beside the three others, and only while there is a war to fight in. */
  readonly inWar?: true;
  readonly done: (facts: GoalFacts) => number;
}

type WonFight = GoalFacts['wonFights'][number];

const fights =
  (counts: (fight: WonFight) => boolean): Goal['done'] =>
  ({ wonFights }) =>
    wonFights.filter(counts).length;

const hostilesOf = ({ instanceId }: WonFight) => huntProfile(instanceId)?.hostiles ?? [];

const LEATHER_OR_BETTER: ReadonlySet<string> = new Set(['leather-coat', 'mail-coat', 'plate-coat']);
const MISFORTUNES: ReadonlySet<string | undefined> = new Set([
  'ROBBED',
  'PLAGUE',
  'RECRUITERS',
  'LEAVING',
]);

const ownItems = ({ economy }: CompanyCombatAggregateState) =>
  (economy.physical?.items ?? []).filter(
    ({ owner, tombstone }) =>
      tombstone === null && owner.kind === 'COMPANY' && owner.id === economy.lifecycle.companyId,
  );

const CATALOGUE = {
  SURVIVORS: { points: 5, needed: 2, done: fights(({ peopleLost }) => peopleLost === 0) },
  FOUR_SETTLEMENTS: {
    points: 5,
    needed: ORDER_SETTLEMENT_IDS.length,
    done: ({ paidJobs }) =>
      ORDER_SETTLEMENT_IDS.filter((site) => paidJobs.some(({ siteId }) => siteId === site)).length,
  },
  GOOD_NEIGHBOURS: {
    points: 5,
    needed: 1,
    done: ({ paidJobs }) =>
      paidJobs.filter(({ instanceId }) => MISFORTUNES.has(readRepeatOrder(instanceId)?.relief))
        .length,
  },
  NIGHT_PACK: {
    points: 5,
    needed: 1,
    done: fights(
      (fight) =>
        fight.atNight &&
        hostilesOf(fight).length > 1 &&
        hostilesOf(fight).every((foe) => foeKind(foe) === 'wolf-fangs'),
    ),
  },
  LEATHER: {
    points: 10,
    needed: 4,
    once: true,
    done: ({ company }) =>
      ownItems(company).filter(
        ({ definitionId, equipped }) =>
          LEATHER_OR_BETTER.has(definitionId) &&
          equipped !== null &&
          activeMembership(company.economy.lifecycle, equipped.characterId) !== undefined,
      ).length,
  },
  ROAD_BAND: {
    points: 10,
    needed: 1,
    done: fights(({ instanceId }) => readBand(instanceId) !== undefined),
  },
  WILD_LAIR: {
    points: 10,
    needed: 1,
    done: fights(({ instanceId }) =>
      WILD_LAIR_PLACE_IDS.some((place) => place === readLair(instanceId)?.place),
    ),
  },
  HEAVY_ORDER: {
    points: 10,
    needed: 1,
    done: ({ paidJobs }) =>
      paidJobs.filter(({ instanceId }) => readHeavyOrder(instanceId) !== undefined).length,
  },
  WAR_FIGHT: {
    points: 10,
    needed: 1,
    inWar: true,
    done: ({ paidJobs }) =>
      paidJobs.filter(({ instanceId }) => readHeavyOrder(instanceId)?.war !== undefined).length,
  },
  OLD_MILL: {
    points: 20,
    needed: 1,
    done: fights(({ instanceId }) => readLair(instanceId)?.place === 'mill'),
  },
  CAPTAIN: {
    points: 20,
    needed: 1,
    done: fights((fight) => hostilesOf(fight).some((foe) => foeKind(foe) === 'captain')),
  },
  NAMED_ITEM: {
    points: 20,
    needed: 1,
    once: true,
    done: ({ company }) => ownItems(company).filter(({ named }) => named !== undefined).length,
  },
  FULL_PURSE: {
    points: 20,
    needed: 2_000,
    once: true,
    done: ({ company }) =>
      Number(
        company.economy.finance.wallets
          .filter(({ owner }) => owner.kind === 'COMPANY')
          .reduce((sum, { cashQ }) => sum + BigInt(cashQ), 0n) / 1_000_000n,
      ),
  },
} as const satisfies Readonly<Record<string, Goal>>;

export type GoalId = keyof typeof CATALOGUE;
const GOALS: Readonly<Record<GoalId, Goal>> = CATALOGUE;
export const GOAL_IDS = Object.freeze(Object.keys(GOALS) as GoalId[]);
const PEACE_GOALS = GOAL_IDS.filter((goalId) => !GOALS[goalId].inWar);

export const isGoalId = (value: string): value is GoalId => Object.hasOwn(GOALS, value);
export const goalPoints = (goalId: GoalId): number => GOALS[goalId].points;

/** Nobody pays for a fight between the duchies once there is peace. */
export const isGoalPossible = (goalId: GoalId, today: number): boolean =>
  !GOALS[goalId].inWar || !isWarOver(today);

export function goalProgress(goalId: GoalId, facts: GoalFacts) {
  const { needed, done } = GOALS[goalId];
  return { done: Math.min(needed, done(facts)), needed };
}

/**
 * An easy goal, a harder and a hard one, the same until one is reached. Every company has its
 * own order. Once fewer than three new ones are left, fights and work can be done again, those
 * from longest ago first. A war adds a fourth goal while it lasts.
 */
export function offeredGoals(
  companyId: string,
  reached: readonly GoalId[],
  isWarAhead = false,
): readonly GoalId[] {
  const seed = [...companyId].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  const tiers = ([5, 10, 20] as const).map((points, index) => {
    const tier = PEACE_GOALS.filter((goalId) => GOALS[goalId].points === points);
    const start = Math.floor(seed / tier.length ** index) % tier.length;
    const turned = [...tier.slice(start), ...tier.slice(0, start)];
    return turned.filter((goalId) => !reached.includes(goalId));
  });
  const firsts = tiers.flatMap((tier) => tier.slice(0, 1));
  const others = tiers.flatMap((tier) => tier.slice(1));
  const again = PEACE_GOALS.filter((goalId) => reached.includes(goalId) && !GOALS[goalId].once);
  const three = [
    ...firsts,
    ...others,
    ...again.toSorted((a, b) => reached.lastIndexOf(a) - reached.lastIndexOf(b)),
  ].slice(0, 3);
  const ofWar = isWarAhead
    ? GOAL_IDS.filter((goalId) => GOALS[goalId].inWar && !reached.includes(goalId))
    : [];
  return [...three, ...ofWar];
}
