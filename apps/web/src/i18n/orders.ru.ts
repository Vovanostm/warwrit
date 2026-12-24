import { RELIEF_ORDERS, type ReliefOrderName } from '@warwrit/protocol';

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

/** Help for a settlement: the same event comes back there, so these repeat as well. */
const RELIEF: Readonly<Record<ReliefOrderName, OrderText>> = {
  'robbed-severny-dvor': {
    title: 'Еда для соседей',
    brief:
      'После набега в Северном Дворе доедают последнее. Мы собрали, кто что мог: крупу, сушёные грибы, хлеб. Отнесите узел Ерёме.',
    cargo: 'узел с едой',
    carry: 'узел',
    collected: 'Тихон затягивает узел и суёт сверху ещё один хлеб.',
    delivered: 'Ерёма развязывает узел на столе и зовёт соседей. Лавку снова открывают.',
  },
  'robbed-kamenny-brod': {
    title: 'Рыба для пустых лавок',
    brief:
      'В городе разграбили лавки, Нил сидит без товара. Я засолил для него бочку рыбы. Раньше городские нос воротили, теперь съедят.',
    cargo: 'бочка солёной рыбы',
    carry: 'рыбу',
    collected: 'Фрол стучит по обручу и катит бочку к вам.',
    delivered: 'Нил ставит бочку у самого входа. За рыбой сразу встаёт очередь.',
  },
  'robbed-tikhaya-gat': {
    title: 'Котёл для трактира',
    brief:
      'После набега в Тихой Гати варят на всё село, одного котла мало. Вот второй, в нём крупа и соль. Отнесите Фролу. Отдаст, когда сможет, я записал.',
    cargo: 'котёл с крупой',
    carry: 'котёл',
    collected: 'Нил привязывает крышку верёвкой, чтобы крупа не высыпалась.',
    delivered: 'Фрол вешает котёл над огнём. — Зовите всех, на всех хватит.',
  },
  'robbed-bereznyak': {
    title: 'Мука для Березняка',
    brief:
      'После набега у Тихона пустая кладовая. Он чинил мне телегу в долг, теперь моя очередь. Отнесите ему мешок муки.',
    cargo: 'мешок муки',
    carry: 'муку',
    collected: 'Ерёма отряхивает мешок и помогает поднять его на плечо.',
    delivered: 'Тихон сам несёт муку в кладовую и вешает на дверь новый замок.',
  },
  'plague-severny-dvor': {
    title: 'Отвар для коров',
    brief:
      'В Северном Дворе коровы ложатся и не встают. Агафья сварила отвар. Отнесите Ерёме кувшин и скажите, чтобы поил и здоровых.',
    cargo: 'кувшин отвара',
    carry: 'отвар',
    collected: 'Тихон обматывает кувшин тряпкой, чтобы не разбился.',
    delivered: 'Ерёма уходит в хлев и долго не выходит. Потом слышно, как мычит корова.',
  },
  'plague-kamenny-brod': {
    title: 'Отвар для городского скота',
    brief:
      'В городе боятся покупать мясо: в загонах у рынка падает скот. Агафья сварила целый бочонок отвара. Отнесите Нилу, он раздаст.',
    cargo: 'бочонок отвара',
    carry: 'отвар',
    collected: 'Тихон забивает крышку и нюхает пальцы. — Горький. Значит, поможет.',
    delivered: 'Нил зовёт пастухов с вёдрами и каждому наливает поровну.',
  },
  'plague-tikhaya-gat': {
    title: 'Травы для больного скота',
    brief:
      'У Фрола коровы напились стоячей воды и не встают. Агафья дала травы, их надо заварить на месте. Донесите сухими.',
    cargo: 'мешок сухих трав',
    carry: 'травы',
    collected: 'Тихон прячет мешок с травами в другой, промасленный.',
    delivered: 'Фрол высыпает травы в кипяток и сам пробует первую ложку.',
  },
  'plague-bereznyak': {
    title: 'Травы от купцов',
    brief:
      'У Тихона падает скот, а свои травы Агафья уже раздала. Я нашёл такие же у купцов. Отнесите, пока не поздно.',
    cargo: 'связки купленных трав',
    carry: 'травы',
    collected: 'Нил пересчитывает связки и записывает цену каждой.',
    delivered: 'Тихон сразу отправляет мальчишку с травами к Агафье.',
  },
  'recruiters-severny-dvor': {
    title: 'Письмо с крестиками',
    brief:
      'Вербовщики ходят по дворам и суют парням деньги. Мы написали в город жалобу. Расписались двое, остальные поставили крестики. Отдайте письмо Нилу.',
    cargo: 'письмо с подписями',
    carry: 'письмо',
    collected: 'Ерёма дует на чернила и складывает письмо вчетверо.',
    delivered: 'Нил читает письмо и сам несёт его в караульню. Стражники седлают коней.',
  },
  'recruiters-kamenny-brod': {
    title: 'Лодка для вербовщиков',
    brief:
      'Вербовщики сидят в трактире, ждут лодку и переманивают моих грузчиков. Отнесите Фролу деньги за перевоз, пусть скорее увозит этих людей.',
    cargo: 'кошель за перевоз',
    carry: 'кошель',
    collected: 'Нил пересчитывает монеты и туго затягивает шнурок.',
    delivered: 'Фрол прячет кошель и отправляет лодку в город.',
  },
  'recruiters-tikhaya-gat': {
    title: 'Чужая печать',
    brief:
      'Вербовщики поят рыбаков, утром никто не проверил сети. Одну их бумагу я забрал, печать на ней странная. Покажите Нилу.',
    cargo: 'бумага с печатью',
    carry: 'бумагу',
    collected: 'Фрол достаёт бумагу из-за пазухи и ещё раз смотрит на печать.',
    delivered: 'Нил подносит печать к свету. — Подделка. С такой бумагой вербовать нельзя.',
  },
  'recruiters-bereznyak': {
    title: 'Письмо с именами',
    brief:
      'Вербовщики уже увели троих и обещают сапоги остальным. Я записал, кого увели. Отнесите Нилу. Вербовать у нас город не разрешал.',
    cargo: 'письмо с именами',
    carry: 'письмо',
    collected: 'Тихон дописывает ещё одно имя и отдаёт письмо.',
    delivered: 'Нил читает имена вслух и передаёт письмо Гордею. Тот отправляет стражу в Березняк.',
  },
  'fair-severny-dvor': {
    title: 'Рыба на ярмарку',
    brief:
      'В Северном Дворе ярмарка, а мне отсюда не уйти. Отнесите Ерёме вяленую рыбу. Рядом с его хлебом её быстро разберут.',
    cargo: 'связка вяленой рыбы',
    carry: 'рыбу',
    collected: 'Фрол снимает рыбу с верёвки и связывает по десять штук.',
    delivered: 'Ерёма вешает рыбу над прилавком. Первую связку сразу покупают.',
  },
  'fair-kamenny-brod': {
    title: 'Короб пирогов',
    brief:
      'У Нила ярмарка, а какая ярмарка без пирогов. Напекли полный короб, с капустой и с рыбой. Отнесите, пока не зачерствели.',
    cargo: 'короб пирогов',
    carry: 'пироги',
    collected: 'Ерёма накрывает пироги полотенцем и завязывает короб.',
    delivered: 'Нил пробует один пирог, кивает и ставит короб на прилавок.',
  },
  'fair-tikhaya-gat': {
    title: 'Ложки и миски',
    brief:
      'Наши всю зиму резали ложки и миски, а ярмарка в Тихой Гати. Отнесите мешок Фролу, он торговаться умеет.',
    cargo: 'мешок деревянной посуды',
    carry: 'посуду',
    collected: 'Тихон встряхивает мешок. Посуда гремит, но цела.',
    delivered: 'Фрол раскладывает миски на досках и сразу просит за них вдвое.',
  },
  'fair-bereznyak': {
    title: 'Ленты и бусы',
    brief:
      'В Березняке ярмарка. Купцы оставили у меня короб лент и бус, в городе их уже не берут. Отнесите Тихону, там разберут.',
    cargo: 'короб лент и бус',
    carry: 'короб',
    collected: 'Нил вытирает с короба пыль и отдаёт его вам.',
    delivered: 'Тихон открывает короб, и вокруг сразу становится тесно.',
  },
};

/** What the delivery changes for everybody. A fair goes on as it was. */
function reliefEffect(name: ReliefOrderName, settlement: Settlement): string {
  const { site } = PEOPLE[settlement];
  if (name.startsWith('robbed-'))
    return ` Успеете, пока люди не оправились от набега, и товары ${site} сразу подешевеют.`;
  if (name.startsWith('plague-'))
    return ` Успеете, пока скот ещё болеет, и хлеб ${site} сразу подешевеет.`;
  if (name.startsWith('recruiters-'))
    return ` Успеете, пока вербовщики не уехали, и новые люди ${site} снова попросят обычную плату.`;
  return '';
}

function orderLines(slug: string, from: Settlement, to: Settlement, text: OrderText, effect = '') {
  const [sender, receiver] = [PEOPLE[from], PEOPLE[to]];
  const { carry } = text;
  const lines: Readonly<Record<string, string>> = {
    title: text.title,
    issuer: sender.issuer,
    brief: text.brief,
    terms: `Отнесите ${carry} ${receiver.to} ${receiver.house}. Там же вам заплатят.${effect} Если откажетесь или опоздаете, ${sender.site} это запомнят, а ${carry} придётся вернуть ${sender.to} без оплаты.`,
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

const ordersRu: ReadonlyMap<string, string> = new Map(
  (Object.keys(PEOPLE) as Settlement[])
    .flatMap((from) =>
      Object.entries(ORDERS[from]).flatMap(([to, text]) =>
        orderLines(`order-${from}-${to}`, from, to as Settlement, text),
      ),
    )
    .concat(
      (Object.keys(RELIEF) as ReliefOrderName[]).flatMap((name) => {
        const { from, to } = RELIEF_ORDERS[name];
        const troubled = name.startsWith('recruiters-') ? from : to;
        return orderLines(`order-${name}`, from, to, RELIEF[name], reliefEffect(name, troubled));
      }),
    ),
);

/** Text of a repeat order. Its day is no part of the words. */
export function orderText(key: string): string | undefined {
  const match = /^contract\.(ci\.m1\.order-[a-z-]+)(?:\.\d+)?\.(.+)$/.exec(key);
  return match ? ordersRu.get(`${match[1]}.${match[2]}`) : undefined;
}
