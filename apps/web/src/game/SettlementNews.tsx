import type { SettlementSituationDto } from '@warwrit/protocol';

/** Each settlement as the subject of a sentence and as a place where something happens. */
const PLACES: Readonly<
  Record<string, { readonly name: string; readonly inside: string; readonly waits: string }>
> = {
  'severny-dvor': { name: 'Северный Двор', inside: 'В Северном Дворе', waits: 'Ерёма' },
  'kamenny-brod': { name: 'Каменный Брод', inside: 'В Каменном Броде', waits: 'Нил' },
  'tikhaya-gat': { name: 'Тихая Гать', inside: 'В Тихой Гати', waits: 'Фрол' },
  bereznyak: { name: 'Березняк', inside: 'В Березняке', waits: 'Тихон' },
};

const lasts = (daysLeft: number) =>
  daysLeft <= 1 ? 'до конца игрового дня' : `ещё ${daysLeft} игровых дня, считая сегодняшний`;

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
      'Люди прячут скот и запирают двери. Хлеб дороже на четверть, и сегодня никто не уйдёт с вами. Логово рядом, заказ на него дают здесь. Пока кто-то держит заказ, набега не будет. Совсем не будет, если логово очистят.',
    rumour: 'завтра ждут набега. Хлеб дороже, нанять никого нельзя.',
  },
  ROBBED: {
    title: 'После набега',
    here: (daysLeft) => `Людям не хватает еды. Все товары дороже на четверть, ${lasts(daysLeft)}.`,
    rumour: 'людям не хватает еды после набега. Все товары дороже.',
  },
  PLAGUE: {
    title: 'Болеет скот',
    here: (daysLeft) =>
      `Коров забивают раньше, чем они падают сами. Хлеб дороже в полтора раза, ${lasts(daysLeft)}.`,
    rumour: 'болеет скот. Хлеб дороже в полтора раза.',
  },
  RECRUITERS: {
    title: 'Приехали вербовщики',
    here: (daysLeft) =>
      `Они обещают деньги вперёд и новые сапоги. Кто согласен уйти с вами, просит за наём в полтора раза больше, ${lasts(daysLeft)}.`,
    rumour: 'сидят вербовщики. Нанять человека там дороже.',
  },
  FAIR: {
    title: 'Ярмарка',
    here: (daysLeft) =>
      `Торгуют прямо с телег. Все товары дешевле на пятую часть, ${lasts(daysLeft)}.`,
    rumour: 'ярмарка. Все товары дешевле.',
  },
};

/** What the delivery is, for the sentence about who pays for it. */
const HELP: Readonly<Record<SettlementSituationDto['kind'], string>> = {
  EVE: 'поможет',
  ROBBED: 'доставит помощь',
  PLAGUE: 'доставит лекарство для скота',
  RECRUITERS: 'поможет избавиться от вербовщиков',
  FAIR: 'отвезёт товар на ярмарку',
};

/** Who pays for a delivery that helps, and where to find them. */
function help(kind: SettlementSituationDto['kind'], from: string, siteId: string): string {
  const { inside, waits } = PLACES[from]!;
  const where = from === siteId ? 'здесь' : inside.replace(/^В/, 'в');
  return `${waits} ${where} заплатит тому, кто ${HELP[kind]}.`;
}

/** What happens in this settlement now, and what is heard from the others. */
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
      {here.map(({ kind, daysLeft, helpFrom }) => (
        <div key={kind}>
          <h3 className="panel-subtitle">{WORDS[kind].title}</h3>
          <p>{WORDS[kind].here(daysLeft)}</p>
          {helpFrom && PLACES[helpFrom] && <p>{help(kind, helpFrom, props.siteId)}</p>}
        </div>
      ))}
      {elsewhere.length > 0 && (
        <>
          <h3 className="panel-subtitle">Что слышно из других мест</h3>
          {elsewhere.map(({ kind, siteId, helpFrom }) => (
            <details key={`${siteId}:${kind}`} className="local-group">
              <summary>
                <strong>{PLACES[siteId]!.name}:</strong> {WORDS[kind].title.toLowerCase()}
              </summary>
              <p>
                {PLACES[siteId]!.inside} {WORDS[kind].rumour}
                {helpFrom && PLACES[helpFrom] && ` ${help(kind, helpFrom, props.siteId)}`}
              </p>
            </details>
          ))}
        </>
      )}
    </section>
  );
}
