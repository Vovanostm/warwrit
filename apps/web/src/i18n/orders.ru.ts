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
    issuer: 'Тихон Бортник, староста',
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
      delivered: 'Фрол накидывает одну овчину на плечи, остальные уносит сторожам.',
    },
    bereznyak: {
      title: 'Овёс за колесо',
      brief:
        'Мужики в Березняке опять сделали мне колесо. Обещал за него мешок овса. Отдайте Тихону, он сам разделит.',
      cargo: 'мешок овса',
      carry: 'овёс',
      collected: 'Ерёма завязывает мешок и ставит его к вашим ногам.',
      delivered: 'Тихон пересыпает овёс из ладони в ладонь. — Сухой. Сегодня и поделим.',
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
      delivered: 'Ерёма лижет палец, пробует соль и платит вам за дорогу.',
    },
    'tikhaya-gat': {
      title: 'Масло для фонаря',
      brief:
        'Фонарь у переправы горит всю ночь, масла на него не напасёшься. Отнесите Фролу кувшин. Сколько в нём весу, я записал.',
      cargo: 'кувшин масла',
      carry: 'масло',
      collected: 'Нил забивает пробку поглубже и отдаёт кувшин.',
      delivered: 'Фрол взвешивает кувшин в руке. — На три ночи хватит.',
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
      title: 'Долг за канат',
      brief:
        'Нил дал мне взаймы на новый канат, я отдаю понемногу. Деньги в ларце, ларец заперт, ключ у Нила. Донесите как есть.',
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
      delivered: 'Ерёма растягивает сеть, считает дыры и уносит её к загону.',
    },
    bereznyak: {
      title: 'Рыба для Березняка',
      brief:
        'Своей рыбы в Березняке нет, Тихон просит нашу. Корзину я завязал крепко. Развяжете в дороге, половины не донесёте.',
      cargo: 'корзина копчёной рыбы',
      carry: 'рыбу',
      collected: 'Фрол проверяет узел на корзине и отдаёт её вам.',
      delivered: 'Тихон развязывает корзину при вас и считает рыбу. Вся на месте.',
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
      delivered: 'Ерёма стучит по ободу и катит колесо к телеге.',
    },
    'kamenny-brod': {
      title: 'Бочонок мёда',
      brief:
        'Вот мёд для Нила. Бочонок полный, крышку я сам забил. Несите крышкой вверх. Потечёт, до самого города рукава не отлепите.',
      cargo: 'бочонок мёда',
      carry: 'мёд',
      collected: 'Тихон вытирает бочонок рукавом и отдаёт вам.',
      delivered: 'Нил обходит бочонок кругом и ищет потёки. Сухо.',
    },
    'tikhaya-gat': {
      title: 'Дёготь для лодок',
      brief:
        'Рыбаки смолят лодки, Фрол опять просит дёготь. Ведро я закрыл, но пахнуть от вас будет до самой реки.',
      cargo: 'ведро дёгтя',
      carry: 'дёготь',
      collected: 'Тихон отдаёт ведро и вытирает руки о штаны.',
      delivered: 'Фрол морщится и выносит ведро за дверь.',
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
    terms: `Отнесите ${carry} ${receiver.to} ${receiver.house}. Там же вам заплатят. Если откажетесь или опоздаете, ${sender.site} это запомнят, а ${carry} придётся вернуть ${sender.to} без оплаты.`,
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
