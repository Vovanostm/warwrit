/** Who sends and who receives in each settlement, in the forms the lines below need. */
const PEOPLE = {
  'severny-dvor': {
    who: 'Ерёма',
    issuer: 'Ерёма, возчик',
    of: 'Ерёмы',
    to: 'Ерёме',
    house: 'в дом старейшины Северного Двора',
    site: 'в Северном Дворе',
    from: 'из Северного Двора',
  },
  'kamenny-brod': {
    who: 'Нил',
    issuer: 'Нил Безмен, городской кладовщик',
    of: 'Нила',
    to: 'Нилу',
    house: 'на базар Каменного Брода',
    site: 'в Каменном Броде',
    from: 'из Каменного Брода',
  },
  'tikhaya-gat': {
    who: 'Фрол',
    issuer: 'Фрол Звонарь, смотритель',
    of: 'Фрола',
    to: 'Фролу',
    house: 'в трактир Тихой Гати',
    site: 'в Тихой Гати',
    from: 'из Тихой Гати',
  },
  bereznyak: {
    who: 'Тихон',
    issuer: 'Тихон Бортник, староста Березняка',
    of: 'Тихона',
    to: 'Тихону',
    house: 'в дом старейшины Березняка',
    site: 'в Березняке',
    from: 'из Березняка',
  },
} as const;

type Settlement = keyof typeof PEOPLE;

interface OrderText {
  readonly title: string;
  readonly brief: string;
  /** The parcel as it is listed with the company, and what a captain is told to carry. */
  readonly cargo: string;
  readonly carry: string;
  readonly collected: string;
  readonly delivered: string;
}

/** Each comes back every third day, so none tells of something that happens only once. */
const ORDERS: Readonly<Record<Settlement, Readonly<Partial<Record<Settlement, OrderText>>>>> = {
  'severny-dvor': {
    'kamenny-brod': {
      title: 'Три головки сыра',
      brief:
        'Нил на базаре ждёт мой сыр, а телега опять без колеса. Три головки и на плече унесёте. По дороге не отрезайте, он их взвесит.',
      cargo: 'три головки сыра',
      carry: 'сыр',
      collected: 'Ерёма заворачивает сыр в чистую холстину.',
      delivered: 'Нил кладёт сыр на весы, хмыкает и отсчитывает деньги.',
    },
    'tikhaya-gat': {
      title: 'Овчины для сторожей',
      brief:
        'У Фрола ночью сторожат переправу, а от воды холодом тянет. Просит ещё овчин. Мне овец одних не оставить, отнесите вы.',
      cargo: 'связка овчин',
      carry: 'овчины',
      collected: 'Ерёма увязывает овчины верёвкой.',
      delivered: 'Фрол накидывает одну овчину на плечи и отдаёт деньги.',
    },
    bereznyak: {
      title: 'Овёс за колесо',
      brief:
        'Мужики в Березняке опять поставили мне колесо. Обещал за него мешок овса. Отдайте Тихону, он сам разделит.',
      cargo: 'мешок овса',
      carry: 'овёс',
      collected: 'Ерёма завязывает мешок и ставит его к вашим ногам.',
      delivered: 'Тихон запускает руку в овёс, нюхает и отдаёт деньги.',
    },
  },
  'kamenny-brod': {
    'severny-dvor': {
      title: 'Забытая соль',
      brief:
        'Ерёма опять уехал без соли. Деньги отдал, а мешок вот он, стоит. Отнесите в Северный Двор, пока не отсырел.',
      cargo: 'мешок соли',
      carry: 'соль',
      collected: 'Нил ставит в книге крестик и отдаёт мешок.',
      delivered: 'Ерёма лижет палец, пробует соль и отдаёт деньги.',
    },
    'tikhaya-gat': {
      title: 'Масло для фонаря',
      brief:
        'Фонарь у переправы горит всю ночь, масла на него не напасёшься. Отнесите Фролу кувшин. Сколько в нём весу, я записал.',
      cargo: 'кувшин масла',
      carry: 'кувшин',
      collected: 'Нил забивает пробку поглубже и отдаёт кувшин.',
      delivered: 'Фрол взвешивает кувшин в руке и отдаёт деньги.',
    },
    bereznyak: {
      title: 'Пустые бочонки',
      brief:
        'Тихон прислал мёд и ждёт бочонки назад. Без них нового мёда не даст. Бочонки лёгкие, только греметь будут всю дорогу.',
      cargo: 'пустые бочонки',
      carry: 'бочонки',
      collected: 'Нил связывает бочонки по два, чтобы легче было нести.',
      delivered: 'Тихон нюхает каждый бочонок и только потом платит.',
    },
  },
  'tikhaya-gat': {
    'kamenny-brod': {
      title: 'Выручка с переправы',
      brief:
        'Город берёт долю с каждой переправы. Она в ларце, ларец заперт, ключ у Нила. Донесите как есть.',
      cargo: 'запертый ларец',
      carry: 'ларец',
      collected: 'Фрол дёргает крышку ларца. Заперто.',
      delivered: 'Нил отпирает ларец, дважды пересчитывает монеты и платит вам.',
    },
    'severny-dvor': {
      title: 'Старые сети',
      brief:
        'Ерёма обтягивает загон старыми сетями, а волки их рвут. Просит ещё. У нас такого добра хватает, отнесите ему связку.',
      cargo: 'связка старых сетей',
      carry: 'сети',
      collected: 'Фрол сворачивает сети. От них пахнет тиной.',
      delivered: 'Ерёма растягивает сеть, считает дыры и отдаёт деньги.',
    },
    bereznyak: {
      title: 'Рыба для Березняка',
      brief:
        'Своей рыбы в Березняке нет, Тихон просит нашу. Корзину я завязал крепко. Развяжете в дороге, половины не донесёте.',
      cargo: 'корзина копчёной рыбы',
      carry: 'корзину',
      collected: 'Фрол отдаёт корзину. От неё пахнет дымом.',
      delivered: 'Тихон развязывает корзину при вас, считает рыбу и платит.',
    },
  },
  bereznyak: {
    'severny-dvor': {
      title: 'Колесо для Ерёмы',
      brief:
        'Ерёма опять колесо сломал. Мужики сделали новое, дубовое. Тяжёлое, зато по дороге можно катить.',
      cargo: 'дубовое колесо',
      carry: 'колесо',
      collected: 'Тихон выкатывает колесо из-под навеса.',
      delivered: 'Ерёма стучит по ободу и отдаёт деньги.',
    },
    'kamenny-brod': {
      title: 'Бочонок мёда',
      brief:
        'Нил на базаре ждёт мёд. Бочонок полный, крышку я сам забил. Будете в дороге пробовать, он по весу заметит.',
      cargo: 'бочонок мёда',
      carry: 'бочонок',
      collected: 'Тихон вытирает бочонок рукавом и отдаёт вам.',
      delivered: 'Нил ставит бочонок на весы. Вес сходится, и он платит.',
    },
    'tikhaya-gat': {
      title: 'Дёготь для лодок',
      brief:
        'Рыбаки смолят лодки, Фрол опять просит дёготь. Ведро я закрыл, но пахнуть от вас будет до самой реки.',
      cargo: 'ведро дёгтя',
      carry: 'ведро',
      collected: 'Тихон закрывает ведро и вытирает руки о штаны.',
      delivered: 'Фрол ставит ведро подальше от двери и отдаёт деньги.',
    },
  },
};

function orderLines(from: Settlement, to: Settlement, text: OrderText) {
  const [sender, receiver] = [PEOPLE[from], PEOPLE[to]];
  const { carry } = text;
  const slug = `order-${from}-${to}`;
  const lines: Readonly<Record<string, string>> = {
    title: text.title,
    issuer: sender.issuer,
    brief: text.brief,
    terms: `Отнесите ${carry} ${receiver.to} ${receiver.house}. Там же вам заплатят. Если откажетесь или опоздаете, верните ${carry} ${sender.to} без оплаты.`,
    'step.collect-parcel': `Взять ${carry} у ${sender.of}`,
    'action.collect-parcel': `Взять ${carry} →`,
    'step.deliver-parcel': `Отдать ${carry} ${receiver.to} ${receiver.site}`,
    'action.deliver-parcel': `Отдать ${carry} ${receiver.to} →`,
    'step.return-cargo-after-withdrawal': `Вернуть ${carry} ${sender.to} без оплаты`,
    [`cargo.${slug}.01`]: text.cargo,
    'cargo-return-hint': `Верните ${carry} ${sender.to} ${sender.house}. За возврат не платят.`,
    [`result.${slug}.collected`]: text.collected,
    [`result.${slug}.delivered`]: text.delivered,
    [`result.${slug}.returned`]: `${sender.who} забрал ${carry}. Вы остались без платы.`,
    done: `${receiver.who} получил ${carry} ${sender.from}.`,
  };
  return Object.entries(lines).map(([part, line]) => [`ci.m1.${slug}.${part}`, line] as const);
}

export const ordersRu: ReadonlyMap<string, string> = new Map(
  (Object.keys(PEOPLE) as Settlement[]).flatMap((from) =>
    Object.entries(ORDERS[from]).flatMap(([to, text]) => orderLines(from, to as Settlement, text)),
  ),
);

/** Text of a repeat order. Its day is no part of the words. */
export function orderText(key: string): string | undefined {
  const match = /^contract\.(ci\.m1\.order-[a-z-]+)(?:\.\d+)?\.(.+)$/.exec(key);
  return match ? ordersRu.get(`${match[1]}.${match[2]}`) : undefined;
}
