import { isRecord, type CompanySummaryDto, type PersonTraitsDto } from '@warwrit/protocol';
import { skillLabel } from './format.js';

/** Male and female form; one form when both read the same. */
type Forms = readonly [male: string, female?: string];

const PASTS: Readonly<Record<string, Forms>> = {
  'runaway-serf': ['беглый холоп', 'беглая холопка'],
  shepherd: ['пастух', 'пастушка'],
  scribe: ['писарь'],
  boatman: ['лодочник', 'лодочница'],
  deserter: ['дезертир'],
  hunter: ['охотник', 'охотница'],
  blacksmith: ['кузнец'],
  healer: ['знахарь', 'знахарка'],
  'town-guard': ['стражник', 'стражница'],
  'old-mercenary': ['старый наёмник', 'старая наёмница'],
};

const TRAITS: Readonly<Record<string, readonly [Forms, effect: string]>> = {
  'trait-sharp-sighted': [['зоркий', 'зоркая'], 'точность +4'],
  'trait-weak-sighted': [['подслеповатый', 'подслеповатая'], 'точность −4'],
  'trait-nimble': [['проворный', 'проворная'], 'инициатива +4'],
  'trait-slow-to-rise': [['тяжёлый на подъём', 'тяжёлая на подъём'], 'инициатива −4'],
  'trait-evasive': [['увёртливый', 'увёртливая'], 'защита +3'],
  'trait-clumsy': [['неуклюжий', 'неуклюжая'], 'защита −3'],
  'trait-hardy': [['двужильный', 'двужильная'], 'здоровье +8'],
  'trait-sickly': [['болезненный', 'болезненная'], 'здоровье −8'],
  'trait-steadfast': [['смелый', 'смелая'], 'мораль в начале боя +10'],
  'trait-fearful': [['пугливый', 'пугливая'], 'мораль в начале боя −10'],
  'trait-quick-learner': [['смекалистый', 'смекалистая'], 'опыт +15%'],
  'trait-slow-learner': [['тугодум'], 'опыт −15%'],
};

const TALENT_SPEED = { 1: 'опыт +25%', 2: 'опыт +50%', 3: 'опыт +100%' } as const;

const plural = new Intl.PluralRules('ru-RU');

function gendered([male, female = male]: Forms, sex?: string) {
  return sex === 'female' ? female : male;
}

function waitLabel({ battles, days }: { readonly battles: number; readonly days: number }) {
  const form = plural.select(days);
  const word = form === 'one' ? 'игровой день' : form === 'few' ? 'игровых дня' : 'игровых дней';
  return `после ${battles === 1 ? 'боя' : `${battles} боёв`} или через ${days} ${word}`;
}

/** The past, character and talent of one person, each named so that none reads as a wound. */
export function PersonTraits(props: {
  readonly person: Pick<CompanySummaryDto['characters'][number], 'backgroundId' | 'traits' | 'sex'>;
  /** What to say about a hidden side: a stranger's is unknown, a companion's shows in time. */
  readonly hidden: 'stranger' | 'companion' | 'silent';
}) {
  const { backgroundId, traits, sex } = props.person;
  if (!backgroundId && !traits) return null;
  const past = backgroundId && (PASTS[backgroundId] ?? [backgroundId]);
  const companion = props.hidden === 'companion';
  return (
    <ul className="person-traits">
      {past && (
        <li>
          <b>Прошлое:</b> {gendered(past, sex)}
        </li>
      )}
      {traits?.traitIds && (
        <li>
          <b>Характер:</b>{' '}
          {traits.traitIds
            .map((id) => {
              const trait = TRAITS[id];
              return trait ? `${gendered(trait[0], sex)} (${trait[1]})` : id;
            })
            .join(', ')}
        </li>
      )}
      {props.hidden === 'stranger' && traits?.traitsAfter && <li>Характер неизвестен</li>}
      {companion && traits?.traitsAfter && (
        <li>
          <b>Характер</b> станет понятен {waitLabel(traits.traitsAfter)}
        </li>
      )}
      {traits?.talent && (
        <li>
          <b>Талант:</b> {skillLabel(traits.talent.skillId).toLowerCase()}{' '}
          {'★'.repeat(traits.talent.stars)} ({TALENT_SPEED[traits.talent.stars]})
        </li>
      )}
      {companion && traits?.talentAfter && (
        <li>
          <b>Талант</b> проявится {waitLabel(traits.talentAfter)}
        </li>
      )}
    </ul>
  );
}

export function isPersonTraits(value: unknown): value is PersonTraitsDto {
  if (!isRecord(value)) return false;
  const { traitIds, talent, traitsAfter, talentAfter } = value;
  return (
    (traitIds === undefined ||
      (Array.isArray(traitIds) && traitIds.every((id) => typeof id === 'string'))) &&
    (talent === undefined ||
      (isRecord(talent) &&
        typeof talent['skillId'] === 'string' &&
        [1, 2, 3].includes(talent['stars'] as number))) &&
    [traitsAfter, talentAfter].every(
      (wait) =>
        wait === undefined ||
        (isRecord(wait) &&
          Number.isSafeInteger(wait['battles']) &&
          Number.isSafeInteger(wait['days'])),
    )
  );
}
