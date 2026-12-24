import type { SettlementSituationDto } from '@warwrit/protocol';

/** Each settlement as the subject of a sentence and as a place where something happens. */
const PLACES: Readonly<Record<string, { readonly name: string; readonly inside: string }>> = {
  'severny-dvor': { name: 'Северный Двор', inside: 'В Северном Дворе' },
  'kamenny-brod': { name: 'Каменный Брод', inside: 'В Каменном Броде' },
  'tikhaya-gat': { name: 'Тихая Гать', inside: 'В Тихой Гати' },
  bereznyak: { name: 'Березняк', inside: 'В Березняке' },
};

const lasts = (daysLeft: number) =>
  daysLeft <= 1 ? 'до конца игрового дня' : `ещё ${daysLeft} игровых дня`;

interface Words {
  readonly title: string;
  /** What the captain should know while standing here. */
  readonly here: (daysLeft: number) => string;
  /** The same from afar, after the name of the place. */
  readonly rumour: string;
}

const WORDS: Readonly<Record<SettlementSituationDto['kind'], Words>> = {
  EVE: {
    title: 'Завтра ждут набега',
    here: () =>
      'Люди прячут скот и запирают двери. Хлеб дороже на четверть, и сегодня никто не уйдёт с вами. Если кто-то возьмёт заказ на это логово или очистит его, набега не будет.',
    rumour: 'завтра ждут набега. Хлеб дороже, нанять никого нельзя.',
  },
  ROBBED: {
    title: 'После набега',
    here: (daysLeft) => `Кладовые разграбили. Все товары дороже на четверть, ${lasts(daysLeft)}.`,
    rumour: 'разграбили кладовые. Все товары дороже.',
  },
};

/** What troubles this settlement now, and what is heard from the others. */
export function SettlementNews(props: {
  readonly situations: readonly SettlementSituationDto[];
  readonly siteId: string;
}) {
  const here = props.situations.filter(({ siteId }) => siteId === props.siteId);
  const elsewhere = props.situations.filter(
    ({ siteId }) => siteId !== props.siteId && PLACES[siteId],
  );
  if (!PLACES[props.siteId] || props.situations.length === 0) return null;
  return (
    <section aria-label="Новости поселений">
      {here.map(({ kind, daysLeft }) => (
        <div key={kind}>
          <h3 className="panel-subtitle">{WORDS[kind].title}</h3>
          <p>{WORDS[kind].here(daysLeft)}</p>
        </div>
      ))}
      {elsewhere.length > 0 && (
        <>
          <h3 className="panel-subtitle">Слышно от возчиков</h3>
          <ul>
            {elsewhere.map(({ kind, siteId }) => (
              <li key={`${siteId}:${kind}`}>
                {PLACES[siteId]!.inside} {WORDS[kind].rumour}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
