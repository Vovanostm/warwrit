import { COMPANY_CATALOGUE, COMPANY_RULES } from './definitions.js';
import type { Membership } from './model.js';
import { isExactInteger, moneyQ } from './values.js';

/**
 * A recruit's visible past and the hidden side of the same person.
 *
 * Released numbers never change: a finished battle is projected again from the stored IDs and
 * must give the same result. Changed terms or effects need a new ID.
 */
interface Background {
  readonly id: string;
  readonly skills: Readonly<Record<string, number>>;
  readonly signingCrowns: number;
  readonly dailyWageMilli: string;
}
const background = (
  id: string,
  skills: Background['skills'],
  signingCrowns: number,
  dailyWageCrowns: number,
): Background => ({ id, skills, signingCrowns, dailyWageMilli: `${dailyWageCrowns}000` });

export const BACKGROUNDS: readonly Background[] = Object.freeze([
  background('runaway-serf', { heavy: 2, defense: 2 }, 20, 7),
  background('shepherd', { archery: 3, defense: 2 }, 30, 8),
  background('scribe', { scholarship: 6, leadership: 3 }, 35, 8),
  background('boatman', { polearms: 4, defense: 3 }, 40, 9),
  background('deserter', { polearms: 6, defense: 4 }, 45, 10),
  background('hunter', { archery: 6, defense: 2 }, 60, 10),
  background('blacksmith', { heavy: 6, defense: 3 }, 65, 11),
  background('healer', { medicine: 6, scholarship: 2 }, 70, 12),
  background('town-guard', { blades: 5, defense: 6 }, 80, 13),
  background('old-mercenary', { blades: 8, defense: 7 }, 120, 16),
]);
/** People from before the pasts, and a story recruit whose terms are written in his story. */
const PLAIN_TERMS = { signingCrowns: 50, dailyWageMilli: '10000' } as const;

export function backgroundOf(originId: string): Background | undefined {
  return BACKGROUNDS.find((entry) => entry.id === originId);
}

const crownsQ = (crowns: number) =>
  (BigInt(crowns) * BigInt(COMPANY_RULES.moneyQPerCrown)).toString();

/** The past alone sets the price, so the price gives no hidden fact away. */
export function recruitTerms(originId: string) {
  const { signingCrowns, dailyWageMilli } = backgroundOf(originId) ?? PLAIN_TERMS;
  return {
    signingQ: moneyQ(crownsQ(signingCrowns)),
    dailyWageMilli,
    tryoutQ: moneyQ(crownsQ(Math.max(5, signingCrowns / 5))),
  };
}

type TraitNumber =
  'accuracy' | 'initiative' | 'defense' | 'health' | 'startingMorale' | 'practicePercent';
interface Trait {
  readonly id: string;
  readonly effect: Readonly<Partial<Record<TraitNumber, number>>>;
}
/** Each row is one pair of opposites. A person has at most one trait from a row. */
const TRAIT_PAIRS: readonly (readonly [Trait, Trait])[] = [
  [
    { id: 'trait-sharp-sighted', effect: { accuracy: 4 } },
    { id: 'trait-weak-sighted', effect: { accuracy: -4 } },
  ],
  [
    { id: 'trait-nimble', effect: { initiative: 4 } },
    { id: 'trait-slow-to-rise', effect: { initiative: -4 } },
  ],
  [
    { id: 'trait-evasive', effect: { defense: 3 } },
    { id: 'trait-clumsy', effect: { defense: -3 } },
  ],
  [
    { id: 'trait-hardy', effect: { health: 8 } },
    { id: 'trait-sickly', effect: { health: -8 } },
  ],
  [
    { id: 'trait-steadfast', effect: { startingMorale: 10 } },
    { id: 'trait-fearful', effect: { startingMorale: -10 } },
  ],
  [
    { id: 'trait-quick-learner', effect: { practicePercent: 15 } },
    { id: 'trait-slow-learner', effect: { practicePercent: -15 } },
  ],
];
const TRAITS = new Map(TRAIT_PAIRS.flat().map((trait) => [trait.id, trait]));
export const TRAIT_IDS: readonly string[] = Object.freeze([...TRAITS.keys()]);

export interface Talent {
  readonly skillId: string;
  readonly stars: 1 | 2 | 3;
}
const TALENT_PERCENT = { 1: 125, 2: 150, 3: 200 } as const;
const skillIds = COMPANY_CATALOGUE.skills.filter(({ enabled }) => enabled).map(({ id }) => id);
/** The stored label of a talent, for example `talent-archery-2`. */
const TALENTS = new Map<string, Talent>(
  skillIds.flatMap((skillId) =>
    ([1, 2, 3] as const).map((stars) => [`talent-${skillId}-${stars}`, { skillId, stars }]),
  ),
);

/** `traitIds` holds the traits of a person and the label of the talent. */
export function traitsOf(traitIds: readonly string[] | undefined) {
  return {
    traitIds: (traitIds ?? []).filter((id) => TRAITS.has(id)),
    talent: (traitIds ?? []).map((id) => TALENTS.get(id)).find((talent) => talent !== undefined),
  };
}

/** One or two traits that do not contradict each other, and at most one talent. */
export function areTraitIds(value: unknown): value is readonly string[] {
  if (!Array.isArray(value)) return false;
  const rows = value
    .filter((id) => !TALENTS.has(id as string))
    .map((id) => TRAIT_PAIRS.findIndex((pair) => pair.some((trait) => trait.id === id)));
  return (
    rows.length >= 1 &&
    rows.length <= 2 &&
    value.length - rows.length <= 1 &&
    !rows.includes(-1) &&
    new Set(rows).size === rows.length
  );
}

/** What a person's traits add to one number; 0 for a person without traits. */
export function traitBonus(traitIds: readonly string[] | undefined, number: TraitNumber): number {
  return (traitIds ?? []).reduce((sum, id) => sum + (TRAITS.get(id)?.effect[number] ?? 0), 0);
}

/** Uniform whole number from 0 up to, but not including, `size`. The adapter owns randomness. */
export type Roll = (size: number) => number;

const pick = <T>(entries: readonly T[], roll: Roll): T => entries[roll(entries.length)]!;

/** Drawn once for a new person and stored with them. */
export function drawTraitIds(originId: string, roll: Roll): readonly string[] {
  const first = pick(TRAIT_PAIRS, roll);
  const pairs =
    roll(100) < 60
      ? [first]
      : [
          first,
          pick(
            TRAIT_PAIRS.filter((pair) => pair !== first),
            roll,
          ),
        ];
  const own = Object.keys(backgroundOf(originId)?.skills ?? {});
  const fits = roll(3) < 2;
  const skillId = pick(
    skillIds.filter((id) => own.includes(id) === fits),
    roll,
  );
  const star = roll(100);
  return [
    ...pairs.map((pair) => pick(pair, roll).id),
    `talent-${skillId}-${star < 60 ? 1 : star < 90 ? 2 : 3}`,
  ];
}

/** Practice speed by skill, in basis points, from the traits and the talent. */
export function aptitudesFor(traitIds: readonly string[]): Record<string, number> {
  const { talent } = traitsOf(traitIds);
  const everything = 100 + traitBonus(traitIds, 'practicePercent');
  return Object.fromEntries(
    skillIds.map((id) => [
      id,
      everything * (talent?.skillId === id ? TALENT_PERCENT[talent.stars] : 100),
    ]),
  );
}

/** Time or fights still needed; either one is enough. */
export interface UntilLearned {
  readonly battles: number;
  readonly ticks: string;
}
const LEARNED_AFTER = { traits: { battles: 1, days: 3 }, talent: { battles: 3, days: 7 } } as const;

/**
 * What living beside a person has shown so far. Derived from two facts that are never trimmed:
 * finished battles and terms of service. `null` means the company knows it already.
 */
export function untilTraitsLearned(
  memberships: readonly Membership[],
  battles: readonly {
    readonly dispositions: readonly { readonly characterId: string; readonly status: string }[];
  }[],
  characterId: string,
  atTick: string,
): { readonly traits: UntilLearned | null; readonly talent: UntilLearned | null } {
  const survived = battles.filter((battle) =>
    battle.dispositions.some(
      (entry) => entry.characterId === characterId && entry.status === 'PRESENT',
    ),
  ).length;
  const now = isExactInteger(atTick) ? BigInt(atTick) : 0n;
  const served = memberships
    .filter((membership) => membership.characterId === characterId)
    .reduce((sum, { startedAt, endedAt }) => {
      const ticks = BigInt(endedAt ?? now) - BigInt(startedAt);
      return ticks > 0n ? sum + ticks : sum;
    }, 0n);
  const left = (after: { readonly battles: number; readonly days: number }) => {
    const ticks = BigInt(after.days) * BigInt(COMPANY_RULES.ticksPerDay) - served;
    return survived >= after.battles || ticks <= 0n
      ? null
      : { battles: after.battles - survived, ticks: ticks.toString() };
  };
  return { traits: left(LEARNED_AFTER.traits), talent: left(LEARNED_AFTER.talent) };
}
