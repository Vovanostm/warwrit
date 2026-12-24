import { WAR_SIDES } from '@warwrit/protocol';
import type { SettlementSituationDto, SiegeDto, WarSideDto } from '@warwrit/protocol';

/** Each settlement as the subject of a sentence and as a place where something happens. */
const PLACES: Readonly<
  Record<
    string,
    {
      readonly name: string;
      readonly inside: string;
      /** Who hands out parcels, and who hires for a fight. */
      readonly waits: string;
      readonly hires: string;
      /** As something that a regiment takes. */
      readonly taken: string;
    }
  >
> = {
  'severny-dvor': {
    name: 'Северный Двор',
    inside: 'В Северном Дворе',
    waits: 'Ерёма',
    hires: 'Ерёма',
    taken: 'Северный Двор',
  },
  'kamenny-brod': {
    name: 'Каменный Брод',
    inside: 'В Каменном Броде',
    waits: 'Нил',
    hires: 'Гордей',
    taken: 'Каменный Брод',
  },
  'tikhaya-gat': {
    name: 'Тихая Гать',
    inside: 'В Тихой Гати',
    waits: 'Фрол',
    hires: 'Фрол',
    taken: 'Тихую Гать',
  },
  bereznyak: {
    name: 'Березняк',
    inside: 'В Березняке',
    waits: 'Тихон',
    hires: 'Тихон',
    taken: 'Березняк',
  },
};

const dayRule = new Intl.PluralRules('ru-RU');
const daysText = (days: number) => {
  const words = { one: 'игровой день', few: 'игровых дня' } as Readonly<Record<string, string>>;
  return `${days} ${words[dayRule.select(days)] ?? 'игровых дней'}`;
};

const lasts = (daysLeft: number) =>
  daysLeft <= 1 ? 'до конца игрового дня' : `ещё ${daysText(daysLeft)}, считая сегодняшний`;

const REGIMENTS: Readonly<Record<WarSideDto, { readonly who: string; readonly to: string }>> = {
  zhitnoe: { who: 'житный полк', to: 'житному полку' },
  polesye: { who: 'полесский полк', to: 'полесскому полку' },
};

interface Scene {
  readonly daysLeft: number;
  /** Where nobody signs on, the price of hiring is no news. */
  readonly hires: boolean;
  /** Weapons, armour and kits are sold in the city alone. */
  readonly sellsGear: boolean;
  /** The regiment that holds the settlement. */
  readonly regiment: string;
}

interface Words {
  readonly title: string;
  /** What the captain should know while standing here. */
  readonly here: (scene: Scene) => string;
  /** The same from afar, after the name of the place. */
  readonly rumour: (scene: Scene) => string;
}

const siegeBegins = (daysLeft: number) =>
  daysLeft <= 1 ? 'начнётся завтра' : `начнётся через ${daysText(daysLeft)}`;

const WORDS: Readonly<Record<SettlementSituationDto['kind'], Words>> = {
  EVE: {
    title: 'Завтра ждут набега',
    here: () =>
      'Люди прячут скот и запирают двери. Хлеб дороже на четверть, и сегодня никто не уйдёт с вами. Логово рядом, заказ на него дают здесь. Пока кто-то держит заказ, набега не будет. Совсем не будет, если логово очистят.',
    rumour: () => 'завтра ждут набега. Хлеб дороже, нанять никого нельзя.',
  },
  ROBBED: {
    title: 'После набега',
    here: ({ daysLeft }) =>
      `Людям не хватает еды. Все товары дороже на четверть, ${lasts(daysLeft)}.`,
    rumour: () => 'людям не хватает еды после набега. Все товары дороже.',
  },
  PLAGUE: {
    title: 'Болеет скот',
    here: ({ daysLeft }) =>
      `Коров забивают раньше, чем они падают сами. Хлеб дороже в полтора раза, ${lasts(daysLeft)}.`,
    rumour: () => 'болеет скот. Хлеб дороже в полтора раза.',
  },
  RECRUITERS: {
    title: 'Приехали вербовщики',
    here: ({ daysLeft }) =>
      `Они обещают деньги вперёд и новые сапоги. Кто согласен уйти с вами, просит за наём в полтора раза больше, ${lasts(daysLeft)}.`,
    rumour: () => 'сидят вербовщики. Нанять человека там дороже.',
  },
  FAIR: {
    title: 'Ярмарка',
    here: ({ daysLeft }) =>
      `Торгуют прямо с телег. Все товары дешевле на пятую часть, ${lasts(daysLeft)}.`,
    rumour: () => 'ярмарка. Все товары дешевле.',
  },
  WAR_COMES: {
    title: 'Сюда идут полки',
    here: ({ daysLeft, hires }) =>
      `Житное и Полесское герцогства хотят занять это место. Осада ${siegeBegins(daysLeft)}. Хлеб прячут, он дороже на четверть.${hires ? ' Люди боятся вербовщиков и просят за наём на четверть меньше. Во время осады с вами уже никто не уйдёт.' : ''}`,
    rumour: ({ daysLeft, hires }) =>
      `ждут полков двух герцогств. Осада ${siegeBegins(daysLeft)}. Хлеб дороже${hires ? ', а наём дешевле' : ''}.`,
  },
  SIEGE: {
    title: 'Осада',
    here: ({ daysLeft, hires, sellsGear }) =>
      `Костры двух полков горят у самых домов. Хлеб дороже в полтора раза${sellsGear ? ', остальные товары на четверть' : ''}${hires ? ', и никто не уйдёт с вами' : ''}, ${lasts(daysLeft)}.`,
    rumour: ({ daysLeft, hires }) =>
      `идёт осада, ${lasts(daysLeft)}. Хлеб дороже в полтора раза${hires ? ', нанять никого нельзя' : ''}.`,
  },
  OCCUPIED: {
    title: 'Чужой полк',
    here: ({ daysLeft, hires, regiment }) =>
      `Здесь стоит ${regiment}. Солдаты живут в чужих домах и едят чужой хлеб. Он дороже на четверть${hires ? ', а за наём просят в полтора раза больше: всех сманивают вербовщики' : ''}, ${lasts(daysLeft)}.`,
    rumour: ({ hires, regiment }) => `стоит ${regiment}. Хлеб дороже${hires ? ', наём тоже' : ''}.`,
  },
  LEAVING: {
    title: 'Полк не спешит уходить',
    here: ({ daysLeft, sellsGear, regiment }) =>
      `Полки уводят по домам, но здесь ещё стоит ${regiment}. Хлеб дороже на четверть${sellsGear ? ', зато солдаты распродают добычу, и остальные товары на десятую часть дешевле' : ''}, ${lasts(daysLeft)}.`,
    rumour: ({ regiment }) => `ещё стоит ${regiment}. Хлеб дороже.`,
  },
};

/** What the work is, for the sentence about who pays for it. */
const HELP: Readonly<Record<SettlementSituationDto['kind'], string>> = {
  EVE: 'поможет',
  ROBBED: 'доставит помощь',
  PLAGUE: 'доставит лекарство для скота',
  RECRUITERS: 'поможет избавиться от вербовщиков',
  FAIR: 'отвезёт товар на ярмарку',
  WAR_COMES: 'поможет',
  SIEGE: 'поможет',
  OCCUPIED: 'прогонит этот полк',
  LEAVING: 'доставит полку приказ уйти',
};

/** Another settlement or this one, inside a sentence. */
const whereFrom = (from: string, siteId: string) =>
  from === siteId ? 'здесь' : PLACES[from]!.inside.replace(/^В/, 'в');

/** Who pays for the work that helps. Only a garrison has to be fought. */
function help(kind: SettlementSituationDto['kind'], from: string, siteId: string) {
  const { waits, hires } = PLACES[from]!;
  return `${kind === 'OCCUPIED' ? hires : waits} ${whereFrom(from, siteId)} заплатит тому, кто ${HELP[kind]}.`;
}

const stepsText = (steps: number) => {
  const words = { one: 'шаг', few: 'шага' } as Readonly<Record<string, string>>;
  return `${steps} ${words[dayRule.select(steps)] ?? 'шагов'}`;
};

/** Who is winning, what that depends on, and where to take work for either side. */
function SiegeScales({ siege, siteId }: { readonly siege: SiegeDto; readonly siteId: string }) {
  const { deeds, ahead, winner, yourSide, parcelsFrom, fightsFrom } = siege;
  const { taken } = PLACES[siege.siteId]!;
  const helped = WAR_SIDES.flatMap((side) =>
    deeds[side] > 0 ? [`${REGIMENTS[side].to} на ${stepsText(deeds[side])}`] : [],
  );
  const work = WAR_SIDES.flatMap((side) => {
    const [parcel, fight] = [parcelsFrom[side], fightsFrom[side]];
    const place = PLACES[parcel ?? fight ?? ''];
    if (!place || (yourSide && yourSide !== side)) return [];
    const { waits, hires } = place;
    const jobs = [parcel && `${waits} даст посылку`, fight && `${hires} наймёт на бой`];
    const offer =
      parcel && fight && waits === hires
        ? `${waits} даст посылку или наймёт на бой`
        : jobs.filter(Boolean).join(', ');
    return [
      `За ${REGIMENTS[side].who} можно поработать ${whereFrom((parcel ?? fight)!, siteId)}: ${offer}.`,
    ];
  });
  return (
    <>
      <p>
        <strong>
          {winner
            ? `Если ничего не изменится, ${taken} займёт ${REGIMENTS[winner].who}.`
            : 'Силы равны. Если ничего не изменится, полки уйдут ни с чем.'}
        </strong>{' '}
        {ahead && `Первым пришёл ${REGIMENTS[ahead].who}, за это у него один шаг. `}
        {helped.length > 0
          ? `Отряды уже помогли ${helped.join(' и ')}.`
          : 'Отряды ещё никому не помогли.'}{' '}
        До конца осады каждая посылка добавит один шаг, а победа в бою — два.
      </p>
      <p>
        {yourSide
          ? `Вы служите ${REGIMENTS[yourSide].to}, пока идёт эта осада. `
          : 'Можно помочь одному полку или не вмешиваться. '}
        {work.length > 0
          ? work.join(' ')
          : `${yourSide ? 'Сегодня работы для него больше нет.' : 'Сегодня всю работу уже разобрали.'} Завтра будет новая, если осада не кончится.`}
      </p>
    </>
  );
}

/** What happens in this settlement now, and what is heard from the others. */
export function SettlementNews(props: {
  readonly situations: readonly SettlementSituationDto[];
  readonly siege?: SiegeDto | undefined;
  readonly siteId: string;
}) {
  const here = props.situations.filter(({ siteId }) => siteId === props.siteId);
  const elsewhere = props.situations.filter(
    ({ siteId }) => siteId !== props.siteId && PLACES[siteId],
  );
  if (!PLACES[props.siteId] || props.situations.length === 0) return null;
  const sceneOf = ({ siteId, daysLeft, side }: SettlementSituationDto): Scene => ({
    daysLeft,
    hires: siteId !== 'severny-dvor',
    sellsGear: siteId === 'kamenny-brod',
    regiment: side ? REGIMENTS[side].who : 'чужой полк',
  });
  const scales = (situation: SettlementSituationDto) =>
    situation.kind === 'SIEGE' &&
    props.siege?.siteId === situation.siteId && (
      <SiegeScales siege={props.siege} siteId={props.siteId} />
    );
  return (
    <section aria-label="Новости поселений">
      {here.map((situation) => {
        const { kind, helpFrom } = situation;
        return (
          <div key={kind}>
            <h3 className="panel-subtitle">{WORDS[kind].title}</h3>
            <p>{WORDS[kind].here(sceneOf(situation))}</p>
            {helpFrom && PLACES[helpFrom] && <p>{help(kind, helpFrom, props.siteId)}</p>}
            {scales(situation)}
          </div>
        );
      })}
      {elsewhere.length > 0 && (
        <>
          <h3 className="panel-subtitle">Что слышно из других мест</h3>
          {elsewhere.map((situation) => {
            const { kind, siteId, helpFrom } = situation;
            return (
              <details key={`${siteId}:${kind}`} className="local-group" open={kind === 'SIEGE'}>
                <summary>
                  <strong>{PLACES[siteId]!.name}:</strong> {WORDS[kind].title.toLowerCase()}
                </summary>
                <p>
                  {PLACES[siteId]!.inside} {WORDS[kind].rumour(sceneOf(situation))}
                  {helpFrom && PLACES[helpFrom] && ` ${help(kind, helpFrom, props.siteId)}`}
                </p>
                {scales(situation)}
              </details>
            );
          })}
        </>
      )}
    </section>
  );
}
