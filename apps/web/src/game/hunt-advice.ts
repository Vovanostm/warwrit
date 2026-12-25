import type { FirstHuntContractViewDto, HuntLairDto } from '@warwrit/protocol';

/**
 * How many fighters a battle job asks for. Taken from automated battles with
 * opening equipment, plus a trained fourth fighter: the smallest party that won
 * at least four times in five. See docs/work-packages/PUBLIC-TEST.md, section 5.
 * The server sends the advice for lairs, which grow, and for heavy orders.
 * Measure again after changing enemies, equipment or combat rules.
 */
const TWO = 'Хватит двоих бойцов.';
const THREE = 'Нужны трое бойцов.';
const FOUR = 'Нужны четверо бойцов или помощь второго отряда.';
const FOUR_ARMORED =
  'Нужны четверо бойцов, на каждом доспех не хуже кожаного. Или помощь второго отряда.';
const TWO_COMPANIES_ARMORED =
  'Одному отряду, скорее всего, не победить. Нужна помощь второго, и у всех бойцов доспехи не хуже кожаных.';
const TWO_COMPANIES = 'Одному отряду, скорее всего, не победить. Нужна помощь второго.';

const HUNT_ADVICE: Readonly<Record<string, string>> = {
  'ci.m1.mill-beast.01': TWO,
  'ci.m1.not-one-pack.01': TWO,
  'ci.m1.wolf-trail.01': THREE,
  'ci.m1.toll-post.01': THREE,
  'ci.m1.sheepfold.01': FOUR,
  'ci.m1.raid-camp.01': FOUR,
  'ci.m1.whose-wolves.01': TWO_COMPANIES,
  'ci.m1.raider-standard.01': TWO_COMPANIES,
  'ci.m1.river-camp.01': TWO_COMPANIES,
  'ci.m1.bounty-severny-dvor.01': TWO,
  'ci.m1.bounty-severny-dvor.02': THREE,
  'ci.m1.bounty-severny-dvor.03': THREE,
  'ci.m1.bounty-bereznyak.01': TWO,
  'ci.m1.bounty-bereznyak.02': TWO,
  'ci.m1.bounty-bereznyak.03': TWO,
  'ci.m1.bounty-tikhaya-gat.01': THREE,
  'ci.m1.bounty-tikhaya-gat.02': THREE,
  'ci.m1.bounty-tikhaya-gat.03': THREE,
  'ci.m1.bounty-kamenny-brod.01': THREE,
  'ci.m1.bounty-kamenny-brod.02': THREE,
  'ci.m1.bounty-kamenny-brod.03': THREE,
};

const LAIR_ADVICE = { TWO, THREE, FOUR, FOUR_ARMORED, TWO_COMPANIES, TWO_COMPANIES_ARMORED };

/** The same words for a band on the road, where no second company can join the fight. */
export const bandAdviceText = (advice: HuntLairDto['advice']): string =>
  advice === 'FOUR' ? 'Нужны четверо бойцов.' : LAIR_ADVICE[advice];

type AdvisedHunt = Pick<FirstHuntContractViewDto, 'instanceId' | 'lair' | 'heavy'>;

export function huntAdvice({ instanceId, lair, heavy }: AdvisedHunt): string | undefined {
  const sent = (lair ?? heavy)?.advice;
  return sent ? LAIR_ADVICE[sent] : HUNT_ADVICE[instanceId];
}

/** Easier jobs come first on the board; a job without a measurement goes last. */
export function huntDifficulty(hunt: AdvisedHunt): number {
  const step = Object.values(LAIR_ADVICE).indexOf(huntAdvice(hunt) ?? '');
  return step === -1 ? Number.MAX_SAFE_INTEGER : step;
}
