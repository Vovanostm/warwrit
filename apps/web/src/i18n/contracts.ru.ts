const lukaDeathObserved =
  'В кустах у дороги к броду вы находите Луку мёртвым. Меч он так и не выпустил.';

/**
 * Russian source strings for places, contracts and hunts. Keys come from stable game IDs; style and voices:
 * docs/wiki/world/writing.md and docs/wiki/world/literary-style.md.
 */
export const contractsRu = {
  'place.kamenny-brod.name': 'Каменный Брод',
  'place.kamenny-brod.in': 'в Каменном Броде',
  'place.bereznyak.name': 'Березняк',
  'place.bereznyak.in': 'в Березняке',
  'place.tikhaya-gat.name': 'Тихая Гать',
  'place.tikhaya-gat.in': 'в Тихой Гати',
  'place.severny-dvor.name': 'Северный Двор',
  'place.severny-dvor.in': 'в Северном Дворе',
  'place.staraya-melnitsa.name': 'Старая мельница',
  'place.staraya-melnitsa.in': 'у Старой мельницы',
  'place.porechye-atlas-site-06.name': 'Караульный мост',
  'place.porechye-atlas-site-06.in': 'у Караульного моста',
  'place.porechye-atlas-site-06.look':
    'Деревянный мост на старых опорах. Переправа в Вязове разрушена, поэтому ездят здесь.',
  'place.porechye-atlas-site-07.name': 'Вязов',
  'place.porechye-atlas-site-07.in': 'в Вязове',
  'place.porechye-atlas-site-07.look':
    'Дома без крыш и обвалившийся мост. На тот берег отсюда не перейти.',
  'place.porechye-atlas-site-08.name': 'Земляные редуты',
  'place.porechye-atlas-site-08.in': 'в Земляных редутах',
  'place.porechye-atlas-site-08.look':
    'Низкие старые насыпи. Лежать за ними можно, стоять в рост уже нет.',
  'place.porechye-atlas-site-09.name': 'Братские ямы',
  'place.porechye-atlas-site-09.in': 'у Братских ям',
  'place.porechye-atlas-site-09.look':
    'Неглубокие могилы у реки. Здесь хоронили убитых в битве у брода.',
  'place.porechye-atlas-site-09.night': 'Ночью сюда приходят волки. Лагерь здесь не разбить.',
  'place.porechye-atlas-site-10.name': 'Глинистый берег',
  'place.porechye-atlas-site-10.in': 'на Глинистом берегу',
  'place.porechye-atlas-site-10.look':
    'Река подмыла высокий берег. Из глины торчат доски от старых гробов.',
  'place.porechye-atlas-site-10.night':
    'Ночью здесь ходят те, кого вымыло из могил. Лагерь здесь не разбить.',
  'place.porechye-atlas-site-23.name': 'Пустая мытарня',
  'place.porechye-atlas-site-23.in': 'у Пустой мытарни',
  'place.porechye-atlas-site-23.look':
    'Низкая будка у дороги. Раньше здесь брали пошлину. Рядом лежит брошенный шлагбаум.',

  'area.kamenny-brod-market': 'городской рынок',
  'area.bereznyak-green': 'деревенский луг',
  'area.tikhaya-gat-bank': 'берег',
  'area.severny-dvor-yard': 'двор',
  'area.staraya-melnitsa-yard': 'двор мельницы',
  'area.porechye-atlas-area-06': 'берег у моста',
  'area.porechye-atlas-area-07': 'берег у разрушенного моста',
  'area.porechye-atlas-area-08': 'насыпи',
  'area.porechye-atlas-area-09': 'могилы у реки',
  'area.porechye-atlas-area-10': 'размытый берег',
  'area.porechye-atlas-area-23': 'дорога у будки',

  'contract.ci.m1.toll-post.01.title': 'Плата за проезд',
  'contract.ci.m1.toll-post.01.brief':
    'С воза сена в Березняке берут по кроне. Вчера возчик попросил у меня расписку. А я туда стражу не посылал. Снимите этот пост.',
  'contract.ci.m1.toll-post.01.terms':
    'Их двое. На дороге стоит налётчик с топором. Со склона его прикрывает лучник.',

  'contract.ci.m1.river-camp.01.title': 'Лучники у пристани',
  'contract.ci.m1.river-camp.01.brief':
    'Паромщик вчера причалил с двумя стрелами в борту. Одну выдернул, а вторая так и торчит. Очистите пристань, пока кого-нибудь не убили.',
  'contract.ci.m1.river-camp.01.terms':
    'Двоих лучников прикрывают топорник и боец с двуручным мечом. По сухому берегу идти быстрее. На отмели ноги вязнут в иле.',

  'contract.ci.m1.sheepfold.01.title': 'Волки у овчарни',
  'contract.ci.m1.sheepfold.01.brief':
    'За ночь двух овец утащили. Одну нашли у плетня, от другой только колокольчик остался. Подкараульте стаю у овчарни.',
  'contract.ci.m1.sheepfold.01.terms':
    'Волков четверо. Выходят только ночью. Держите проход в ограде и следите, чтобы стая не обошла вас с боков.',

  'contract.ci.m1.raid-camp.01.title': 'После набата',
  'contract.ci.m1.raid-camp.01.brief':
    'Я в колокол ударил, когда они уже по мосткам шли. Двое резали канат, третий держал паромщика за ворот. Ушли недалеко. Вон, над осокой их знамя торчит. Выбейте их с берега и принесите мне знамя.',
  'contract.ci.m1.raid-camp.01.terms':
    'У двоих топоры, у третьего двуручный меч. Вдоль берега тянется сухой гребень. Внизу, у воды, сапоги вязнут в иле.',

  'contract.ci.m1.bounty-severny-dvor.01.title': 'Двое у плетня',
  'contract.ci.m1.bounty-severny-dvor.01.brief':
    'Вокруг овчарни два волка ходят, прямо днём. Я на них с вилами, а они отошли шагов на десять и сели. Убейте обоих, шкуру несите мне.',
  'contract.ci.m1.bounty-severny-dvor.01.terms':
    'Волков двое. Место здесь же, у овчарни. Ждать ночи не нужно.',
  'contract.ci.m1.bounty-severny-dvor.02.title': 'Яма под плетнём',
  'contract.ci.m1.bounty-severny-dvor.02.brief':
    'Ночью трое подрыли плетень с дальней стороны. Яму я камнем завалил. Утром смотрю, а рядом новая. Подкараульте их, пока до овец не добрались.',
  'contract.ci.m1.bounty-severny-dvor.02.terms':
    'Волков трое. Выходят только ночью. Держите проход в ограде.',
  'contract.ci.m1.bounty-severny-dvor.03.title': 'Пустой загон',
  'contract.ci.m1.bounty-severny-dvor.03.brief':
    'Овец я на ночь в сарай запер. Волки всё равно пришли, всю солому в загоне разрыли. Теперь под дверь копать начнут. Убейте их, а за шкуру заплачу.',
  'contract.ci.m1.bounty-severny-dvor.03.terms':
    'Волков трое. Выходят только ночью. Держите проход в ограде.',
  'contract.ci.m1.bounty-bereznyak.01.title': 'Волки у стогов',
  'contract.ci.m1.bounty-bereznyak.01.brief':
    'У стогов два волка лежат. Косари утром вышли, постояли и домой вернулись. Сено без них само во двор не придёт. Убейте обоих и принесите шкуру.',
  'contract.ci.m1.bounty-bereznyak.01.terms': 'Волков двое. Они на лугу, можно идти днём.',
  'contract.ci.m1.bounty-bereznyak.02.title': 'Цепь на лугу',
  'contract.ci.m1.bounty-bereznyak.02.brief':
    'Ночью дворового пса утащили вместе с цепью. Цепь мы на лугу нашли. Там же двое волков лежали и смотрели, как мы её подбираем. Избавьте нас от них.',
  'contract.ci.m1.bounty-bereznyak.02.terms': 'Волков двое. Они на лугу, можно идти днём.',
  'contract.ci.m1.bounty-bereznyak.03.title': 'Дорога к колодцу',
  'contract.ci.m1.bounty-bereznyak.03.brief':
    'Бабы за водой ходят втроём, с топором. Два волка каждое утро выходят им навстречу. Пока не тронули. Убейте их раньше.',
  'contract.ci.m1.bounty-bereznyak.03.terms': 'Волков двое. Они на лугу, можно идти днём.',
  'contract.ci.m1.bounty-tikhaya-gat.01.title': 'Двое в осоке',
  'contract.ci.m1.bounty-tikhaya-gat.01.brief':
    'В осоке двое с топорами засели. Паромщик пошёл за хворостом, вернулся босой. Над шалашом у них знамя на шесте. Принесите его мне, тогда и поверю, что ушли.',
  'contract.ci.m1.bounty-tikhaya-gat.01.terms':
    'У обоих топоры. Вдоль берега тянется сухой гребень. Внизу, у воды, сапоги вязнут в иле.',
  'contract.ci.m1.bounty-tikhaya-gat.02.title': 'Половина улова',
  'contract.ci.m1.bounty-tikhaya-gat.02.brief':
    'За осокой опять дым. Двое с топорами велели рыбакам половину улова у воды оставлять. Сегодня никто сети не поставил. Прогоните их и принесите знамя.',
  'contract.ci.m1.bounty-tikhaya-gat.02.terms':
    'У обоих топоры. Вдоль берега тянется сухой гребень. Внизу, у воды, сапоги вязнут в иле.',
  'contract.ci.m1.bounty-tikhaya-gat.03.title': 'Чужой фонарь',
  'contract.ci.m1.bounty-tikhaya-gat.03.brief':
    'Двое ночью машут фонарём с берега, будто паром зовут. Паромщик раз причалил, еле веслом отбился. Топоры он разглядел хорошо. Выбейте их и принесите знамя.',
  'contract.ci.m1.bounty-tikhaya-gat.03.terms':
    'У обоих топоры. Вдоль берега тянется сухой гребень. Внизу, у воды, сапоги вязнут в иле.',
  'contract.ci.m1.bounty-kamenny-brod.01.title': 'Возчик без соли',
  'contract.ci.m1.bounty-kamenny-brod.01.brief':
    'У дороги на лугу в Березняке обобрали возчика с солью. Один с топором лошадь остановил, другой со склона стрелу в хомут пустил. Моим от ворот отойти нельзя. Разбейте их и принесите знамя.',
  'contract.ci.m1.bounty-kamenny-brod.01.terms':
    'Их двое. На дороге стоит налётчик с топором. Со склона его прикрывает лучник.',
  'contract.ci.m1.bounty-kamenny-brod.02.title': 'Лошадь у ворот',
  'contract.ci.m1.bounty-kamenny-brod.02.brief':
    'Вечером к воротам лошадь с телегой пришла, без возчика. Потом и сам дошёл, в одной рубахе. Говорит, двое, с топором и с луком, на лугу у Березняка. Знамя принесите мне.',
  'contract.ci.m1.bounty-kamenny-brod.02.terms':
    'Их двое. На дороге стоит налётчик с топором. Со склона его прикрывает лучник.',
  'contract.ci.m1.bounty-kamenny-brod.03.title': 'Стрела в воротах',
  'contract.ci.m1.bounty-kamenny-brod.03.brief':
    'Утром выдернул из ворот стрелу. На ней тряпка, а на тряпке углём: «Стража, сидите дома». Мы и сидим, людей мало. Идите вы. Двое, с топором и с луком, стоят на лугу у Березняка. Принесите их знамя.',
  'contract.ci.m1.bounty-kamenny-brod.03.terms':
    'Их двое. На дороге стоит налётчик с топором. Со склона его прикрывает лучник.',

  'contract.ci.m1.lair-fold.title': 'Волки среди дня',
  'contract.ci.m1.lair-fold.brief':
    'Волки ходят у овчарни среди дня. Овец не выпустить, кормим сеном, а его мало. Перебейте стаю.',
  'contract.ci.m1.lair-fold.terms': 'Ждать ночи не нужно. Держите проход в ограде.',
  'contract.ci.m1.lair-meadow.title': 'Волки под телегой',
  'contract.ci.m1.lair-meadow.brief':
    'На лугу волки, лежат под телегой. Хозяин приходит с кнутом, постоит и уходит. Убейте их.',
  'contract.ci.m1.lair-landing.title': 'Костёр из лодки',
  'contract.ci.m1.lair-landing.brief':
    'Налётчики засели в осоке и жгут наши лодки вместо дров. Последние мы на ночь тащим к домам. Выгоните этих с берега.',
  'contract.ci.m1.lair-landing.terms':
    'Вдоль берега тянется сухой гребень. Внизу, у воды, сапоги вязнут в иле.',
  'contract.ci.m1.lair-gate.title': 'Выкуп за колесо',
  'contract.ci.m1.lair-gate.brief':
    'Налётчики встали у дороги в Березняке. Снимают с телеги колесо и продают его хозяину. Люди с жалобой идут ко мне. Разгоните этих торговцев.',
  'contract.ci.m1.lair-gate.terms': 'Лучник стоит на склоне и прикрывает того, кто на дороге.',
  'contract.ci.m1.lair-ferry.title': 'Паром на том берегу',
  'contract.ci.m1.lair-ferry.brief':
    'Налётчики заняли пристань. Паромщик увёл паром на тот берег и ждёт. На нашем уже очередь из телег. Освободите пристань.',
  'contract.ci.m1.lair-ferry.terms': 'По сухому берегу идти быстрее, на отмели вязнут ноги.',
  'contract.ci.m1.lair-oats.title': 'Вепри в овсе',
  'contract.ci.m1.lair-oats.brief':
    'За лугом у нас овёс, и в нём вепри. Половина уже лежит. Сторож бросил в них камень, теперь сидит на дереве и просит лестницу. Убейте вепрей.',
  'contract.ci.m1.lair-oats.terms':
    'Вепрь опасен с разбега. Подойдите вплотную или выставьте вперёд копьё.',
  'contract.ci.m1.lair-burial.title': 'Кто роет на берегу',
  'contract.ci.m1.lair-burial.brief':
    'Утонувших на переправе мы хороним на берегу. Теперь там кто-то роет. Я думал, волки, пошёл смотреть. Серые, без шерсти, лапы длинные, и от людей не уходят. Перебейте их.',
  'contract.ci.m1.lair-burial.terms':
    'Они едят павших и от этого крепнут. Если боец упал, встаньте на его место, иначе спасать будет некого.',
  'contract.ci.m1.lair-pack.title': 'Волки у сетей',
  'contract.ci.m1.lair-pack.brief':
    'Волки ходят по берегу у самых сетей. Рыбаки за уловом не идут, сидят по домам. Перебейте стаю. Хватит одной шкуры, чтобы люди поверили.',
  'contract.ci.m1.lair-night-fold.title': 'Собака молчит',
  'contract.ci.m1.lair-night-fold.brief':
    'Собака ночью лезет под крыльцо и молчит. Утром я снимаю с плетня волчью шерсть. Овцы пока целы. Подкараульте стаю, как стемнеет.',
  'contract.ci.m1.lair-night-fold.terms': 'Выходят только ночью. Держите проход в ограде.',
  'contract.ci.m1.lair-hives.title': 'Медведь за овчарней',
  'contract.ci.m1.lair-hives.brief':
    'За овчарней у меня стояли семь ульев, медведь оставил три. Вчера пришёл днём, сел между ними и ел. Мы смотрели с крыльца. Убейте его, пока он до овец не дошёл.',
  'contract.ci.m1.lair-hives.terms':
    'Встал на дыбы, значит сейчас ударит. Отойдите или прикройтесь. После удара он открыт, тогда бейте все вместе.',
  'contract.ci.m1.lair-stray.title': 'Покусанное стадо',
  'contract.ci.m1.lair-stray.brief':
    'Наше стадо пасётся на берегу у Тихой Гати. Коровы приходят домой покусанные. Сходите туда и убейте волков.',
  'contract.ci.m1.lair-mill.title': 'Сапоги на продажу',
  'contract.ci.m1.lair-mill.brief':
    'У Старой мельницы засели дезертиры и продают сапоги. Дёшево. Снимают их с мёртвых, могилы там мелкие. Разбейте эту банду.',
  'contract.ci.m1.lair-mill.terms':
    'Дезертира узнаете по кольчуге и шлему. Из войска он уже сбежал. Прижмёте, побежит и от вас.',
  'contract.ci.m1.lair-bridge.title': 'По одному через мост',
  'contract.ci.m1.lair-bridge.brief':
    'Налётчики сидят на Караульном мосту. Пускают по одному и смотрят в мешки. Другой переправы рядом нет, Вязовская разрушена. Прогоните их.',
  'contract.ci.m1.lair-bridge.terms': 'У воды вязко. По сухому берегу дойдёте быстрее.',
  'contract.ci.m1.lair-redoubt.title': 'За старыми насыпями',
  'contract.ci.m1.lair-redoubt.brief':
    'В старых редутах засели налётчики. За насыпью их с дороги не видно, а им видно каждую телегу. Вожу хлеб в обход, полдня теряю. Выгоните их.',
  'contract.ci.m1.lair-redoubt.terms':
    'Посередине насыпь выше остальных. Лезть на неё долго, обойти быстрее.',
  'contract.ci.m1.lair-ruin.title': 'Босиком из Вязова',
  'contract.ci.m1.lair-ruin.brief':
    'У нас живут люди из Вязова. Ходят домой за досками и посудой, а там налётчики. Отбирают всё и отпускают босиком. Выбейте их оттуда.',
  'contract.ci.m1.lair-ruin.terms': 'Идите по сухому гребню вдоль берега. Внизу, у воды, вязко.',
  'contract.ci.m1.lair-graves.title': 'Ночью у Братских ям',
  'contract.ci.m1.lair-graves.brief':
    'В Братских ямах лежат убитые в битве у брода. Закопали их неглубоко, и волки по ночам роют. Убейте стаю, пока она к живым не пришла.',
  'contract.ci.m1.lair-graves.terms':
    'Выходят только ночью. Идти туда весь день: выступите утром, дойдёте к ночи.',
  'contract.ci.m1.lair-tollhouse.title': 'Пошлина лошадьми',
  'contract.ci.m1.lair-tollhouse.brief':
    'В Пустой мытарне сидят дезертиры и собирают пошлину. Прежний сборщик брал деньгами, эти берут лошадьми. Дорога туда дальняя, потому и плачу больше. Разбейте их.',
  'contract.ci.m1.lair-tollhouse.terms': 'Дезертиры в кольчугах. Лучник стоит выше дороги.',
  'contract.ci.m1.lair-clay-bank.title': 'Не при людях',
  'contract.ci.m1.lair-clay-bank.brief':
    'Отойдём, это не при людях. Река размыла старые могилы на Глинистом берегу. Ночью те, кто там лежал, встают и ходят у воды. Одни кости. Я видел сам. Уложите их обратно, заплачу хорошо.',
  'contract.ci.m1.lair-clay-bank.terms':
    'Встают только ночью. Стрелы и копья костям почти не вредят. Берите мечи, топоры и двуручное оружие.',

  'contract.ci.m1.heavy-kamenny-brod-veterans.title': 'Стражники без шлемов',
  'contract.ci.m1.heavy-kamenny-brod-veterans.brief':
    'В Березняке на дороге стоят бывалые бойцы с топорами. Отпущу стражника домой, а назад он приходит пешком и без шлема. Разбейте эту банду.',
  'contract.ci.m1.heavy-kamenny-brod-veterans.terms':
    'Один ветеран стоит на дороге. Второй на склоне, рядом с лучником.',
  'contract.ci.m1.heavy-kamenny-brod-deserters.title': 'Расписка за хлеб',
  'contract.ci.m1.heavy-kamenny-brod-deserters.brief':
    'Дезертиры в Березняке забирают у косарей хлеб, а взамен дают расписку. Заплатит, мол, стража. Разбейте их и принесите знамя. Хлеб я не покупал.',
  'contract.ci.m1.heavy-kamenny-brod-deserters.terms':
    'На всех троих кольчуги, быстро их не свалить. Лучник стоит на пригорке.',
  'contract.ci.m1.heavy-kamenny-brod-captain.title': 'Главарь на дороге',
  'contract.ci.m1.heavy-kamenny-brod-captain.brief':
    'Главарь сам вышел на дорогу в Березняке и берёт с возов плату. Своим людям он денег не доверяет. Правильно делает. Убейте его, знамя принесите.',
  'contract.ci.m1.heavy-kamenny-brod-captain.terms':
    'Главарь в тяжёлом доспехе. Он стоит на склоне рядом с лучником, а на дороге ждёт налётчик с топором.',
  'contract.ci.m1.heavy-tikhaya-gat-captain.title': 'Паром для главаря',
  'contract.ci.m1.heavy-tikhaya-gat-captain.brief':
    'Главарь с дезертирами засел на пристани и требует паром. Паромщик стоит у того берега и притворяется глухим. Выгоните их с пристани.',
  'contract.ci.m1.heavy-tikhaya-gat-captain.terms':
    'Главарь в тяжёлом доспехе, дезертиры в кольчугах. По сухому берегу идти быстрее, на отмели вязнут ноги.',
  'contract.ci.m1.heavy-tikhaya-gat-veterans.title': 'Портянки на сетях',
  'contract.ci.m1.heavy-tikhaya-gat-veterans.brief':
    'У пристани налётчики сушат портянки на наших сетях. Рыбаки подойдут, посмотрят на двуручный меч и уходят. Прогоните этих, а сети оставьте, постираем.',
  'contract.ci.m1.heavy-tikhaya-gat-veterans.terms':
    'По сухому берегу идти быстрее, на отмели вязнут ноги.',
  'contract.ci.m1.heavy-tikhaya-gat-deserters.title': 'Гости к ужину',
  'contract.ci.m1.heavy-tikhaya-gat-deserters.brief':
    'Дезертиры ночуют за осокой, а ужинать ходят к нам. Стучат рукоятью меча, дверь уже треснула. Выгоните их с берега и принесите знамя.',
  'contract.ci.m1.heavy-tikhaya-gat-deserters.terms':
    'На дезертирах кольчуги. Вдоль берега тянется сухой гребень. Внизу, у воды, сапоги вязнут в иле.',
  'contract.ci.m1.heavy-war-zhitnoe-siege-severny-dvor.title': 'Полесские у овчарни',
  'contract.ci.m1.heavy-war-zhitnoe-siege-severny-dvor.brief':
    'Полесские солдаты стоят у овчарни в Северном Дворе и режут овец себе на ужин. Сотник житного полка платит за их знамя. Деньги уже у меня.',
  'contract.ci.m1.heavy-war-zhitnoe-siege-severny-dvor.terms': 'Держите проход в ограде.',
  'contract.ci.m1.heavy-war-polesye-siege-severny-dvor.title': 'Сено для полесских лошадей',
  'contract.ci.m1.heavy-war-polesye-siege-severny-dvor.brief':
    'Житные солдаты засели у овчарни в Северном Дворе и вывозят сено. А полесским лошадям есть нечего. Разбейте житных, сотник уже прислал деньги.',
  'contract.ci.m1.heavy-war-polesye-siege-severny-dvor.terms': 'Держите проход в ограде.',
  'contract.ci.m1.heavy-war-zhitnoe-siege-tikhaya-gat.title': 'Кто режет верёвки',
  'contract.ci.m1.heavy-war-zhitnoe-siege-tikhaya-gat.brief':
    'Житный полк вяжет плоты у Тихой Гати, а полесские солдаты ночью режут верёвки. Стоят там же, на берегу. Сотник платит за их знамя.',
  'contract.ci.m1.heavy-war-zhitnoe-siege-tikhaya-gat.terms':
    'По сухому берегу идти быстрее, на отмели вязнут ноги.',
  'contract.ci.m1.heavy-war-polesye-siege-tikhaya-gat.title': 'Мешки на берегу',
  'contract.ci.m1.heavy-war-polesye-siege-tikhaya-gat.brief':
    'Вожу полесскому полку крупу, а житные солдаты отнимают её на берегу у Тихой Гати. Сотник заплатит, если вы их прогоните. Мешки мне верните, они мои.',
  'contract.ci.m1.heavy-war-polesye-siege-tikhaya-gat.terms':
    'По сухому берегу идти быстрее, на отмели вязнут ноги.',
  'contract.ci.m1.heavy-war-zhitnoe-siege-kamenny-brod.title': 'Хлеб не доехал',
  'contract.ci.m1.heavy-war-zhitnoe-siege-kamenny-brod.brief':
    'Полесские солдаты в Березняке заворачивают телеги с хлебом для житного полка. Сотник третий день ест мою рыбу и злится. Разбейте солдат, он заплатит.',
  'contract.ci.m1.heavy-war-zhitnoe-siege-kamenny-brod.terms':
    'Один стоит на дороге. Второй на склоне, рядом с лучником.',
  'contract.ci.m1.heavy-war-polesye-siege-kamenny-brod.title': 'Чужие овчины',
  'contract.ci.m1.heavy-war-polesye-siege-kamenny-brod.brief':
    'Мы шлём овчины полесскому полку, а в них греются житные солдаты. Стоят на дороге в Березняке и смотрят каждую телегу. Разбейте их, сотник заплатит.',
  'contract.ci.m1.heavy-war-polesye-siege-kamenny-brod.terms':
    'Один стоит на дороге. Второй на склоне, рядом с лучником.',
  'contract.ci.m1.heavy-war-zhitnoe-garrison-severny-dvor.title': 'Сотник в овчарне',
  'contract.ci.m1.heavy-war-zhitnoe-garrison-severny-dvor.brief':
    'Северный Двор занял полесский полк. Сотник стоит у овчарни, Ерёма туда даже за сеном не ходит. Убейте сотника. Платит Житное герцогство.',
  'contract.ci.m1.heavy-war-zhitnoe-garrison-severny-dvor.terms':
    'Сотник в тяжёлом доспехе, солдаты в кольчугах. Держите проход в ограде.',
  'contract.ci.m1.heavy-war-polesye-garrison-severny-dvor.title': 'Овцы на нашем лугу',
  'contract.ci.m1.heavy-war-polesye-garrison-severny-dvor.brief':
    'Житный сотник занял овчарню в Северном Дворе, а овец выгнал. Они пришли к нам и объедают луг. Убейте сотника. Платит Полесское герцогство.',
  'contract.ci.m1.heavy-war-polesye-garrison-severny-dvor.terms':
    'Сотник в тяжёлом доспехе, солдаты в кольчугах. Держите проход в ограде.',
  'contract.ci.m1.heavy-war-zhitnoe-garrison-tikhaya-gat.title': 'Половина улова',
  'contract.ci.m1.heavy-war-zhitnoe-garrison-tikhaya-gat.brief':
    'Полесский сотник стоит у Тихой Гати и берёт с рыбаков половину улова. Фрол прислал жалобу, она пахнет рыбой. Убейте сотника. Платит Житное герцогство.',
  'contract.ci.m1.heavy-war-zhitnoe-garrison-tikhaya-gat.terms':
    'Сотник в тяжёлом доспехе, солдаты в кольчугах. По сухому берегу идти быстрее.',
  'contract.ci.m1.heavy-war-polesye-garrison-tikhaya-gat.title': 'Хлеб даром',
  'contract.ci.m1.heavy-war-polesye-garrison-tikhaya-gat.brief':
    'Житный сотник стоит у Тихой Гати и велел возить ему хлеб даром. Я уже дважды возил. Убейте его. Платит Полесское герцогство.',
  'contract.ci.m1.heavy-war-polesye-garrison-tikhaya-gat.terms':
    'Сотник в тяжёлом доспехе, солдаты в кольчугах. По сухому берегу идти быстрее.',

  'contract.ci.m1.toll-notice.01.title': 'Грамота для косарей',
  'contract.ci.m1.toll-notice.01.issuer': 'Гордей Лапа, десятник стражи',
  'contract.ci.m1.toll-notice.01.brief':
    'Пост сняли, а сена в городе всё нет. Косари боятся, что на обратном пути с них опять возьмут по кроне. Я написал Тихону, что мы за проезд не берём. Пусть прочтёт при всех.',
  'contract.ci.m1.toll-notice.01.terms':
    'Отнесите грамоту Тихону в дом старейшины в Березняке. Срока нет. Если передумаете, верните её Гордею без оплаты.',
  'contract.ci.m1.toll-notice.01.step.collect-parcel': 'Взять грамоту у Гордея',
  'contract.ci.m1.toll-notice.01.action.collect-parcel': 'Взять грамоту →',
  'contract.ci.m1.toll-notice.01.step.deliver-parcel': 'Отдать грамоту Тихону в Березняке',
  'contract.ci.m1.toll-notice.01.action.deliver-parcel': 'Отдать грамоту Тихону →',
  'contract.ci.m1.toll-notice.01.step.return-cargo-after-withdrawal':
    'Вернуть грамоту Гордею без оплаты',
  'contract.ci.m1.toll-notice.01.cargo.toll-notice.01': 'грамота за печатью стражи',
  'contract.ci.m1.toll-notice.01.cargo-return-hint':
    'Верните грамоту Гордею в караульню Каменного Брода. За возврат не платят.',
  'contract.ci.m1.toll-notice.01.result.toll-notice.collected':
    'Гордей оборачивает грамоту промасленной тканью.',
  'contract.ci.m1.toll-notice.01.result.toll-notice.delivered':
    'Тихон срывает печать и зовёт со двора косарей.',
  'contract.ci.m1.toll-notice.01.result.toll-notice.returned':
    'Гордей забрал грамоту. Вы остались без платы.',
  'contract.ci.m1.toll-notice.01.done': 'Тихон получил грамоту Гордея о проезде без пошлины.',

  'contract.ci.m1.river-arrows.01.title': 'Стрелы с парома',
  'contract.ci.m1.river-arrows.01.issuer': 'Фрол Звонарь, смотритель',
  'contract.ci.m1.river-arrows.01.brief':
    'Вторую стрелу из борта вытащили. Гляньте, на обоих наконечниках выбита рыбка. Гордей всех здешних кузнецов знает. Свезите ему, авось скажет, чья работа.',
  'contract.ci.m1.river-arrows.01.terms':
    'Передайте оба наконечника Гордею в караульне Каменного Брода. Срока нет. Если откажетесь, верните свёрток Фролу без оплаты.',
  'contract.ci.m1.river-arrows.01.step.collect-parcel': 'Забрать у Фрола свёрток с наконечниками',
  'contract.ci.m1.river-arrows.01.action.collect-parcel': 'Взять свёрток →',
  'contract.ci.m1.river-arrows.01.step.deliver-parcel':
    'Отдать наконечники Гордею в Каменном Броде',
  'contract.ci.m1.river-arrows.01.action.deliver-parcel': 'Отдать свёрток Гордею →',
  'contract.ci.m1.river-arrows.01.step.return-cargo-after-withdrawal':
    'Вернуть свёрток Фролу без оплаты',
  'contract.ci.m1.river-arrows.01.cargo.river-arrows.01': 'два наконечника в свёртке',
  'contract.ci.m1.river-arrows.01.cargo-return-hint':
    'Верните свёрток Фролу в трактир Тихой Гати. За возврат не платят.',
  'contract.ci.m1.river-arrows.01.result.river-arrows.collected':
    'Фрол заворачивает наконечники в кусок кожи.',
  'contract.ci.m1.river-arrows.01.result.river-arrows.delivered':
    'Гордей подносит железо к окну. «Рыбка в кругу. Такое клеймо ставил мой дядька. Уж лет десять как помер».',
  'contract.ci.m1.river-arrows.01.result.river-arrows.returned':
    'Фрол забрал свёрток. Вы остались без платы.',
  'contract.ci.m1.river-arrows.01.done': 'Гордей узнал на наконечниках клеймо покойного дяди.',

  'contract.ci.m1.fold-bells.01.title': 'Треснувший колокольчик',
  'contract.ci.m1.fold-bells.01.issuer': 'Ерёма, возчик',
  'contract.ci.m1.fold-bells.01.brief':
    'Вот всё, что от Пеструшки осталось. Слышите, как дребезжит? Дайте Нилу на базаре. Пусть подберёт ещё десяток таких же, только целых. Хочу по звону знать, где мои овцы.',
  'contract.ci.m1.fold-bells.01.terms':
    'Отвезите колокольчик Нилу на базар Каменного Брода. Срока нет. Если передумаете, верните его Ерёме без оплаты.',
  'contract.ci.m1.fold-bells.01.step.collect-parcel': 'Взять колокольчик у Ерёмы',
  'contract.ci.m1.fold-bells.01.action.collect-parcel': 'Взять колокольчик →',
  'contract.ci.m1.fold-bells.01.step.deliver-parcel': 'Передать колокольчик Нилу в Каменном Броде',
  'contract.ci.m1.fold-bells.01.action.deliver-parcel': 'Передать колокольчик Нилу →',
  'contract.ci.m1.fold-bells.01.step.return-cargo-after-withdrawal':
    'Вернуть колокольчик Ерёме без оплаты',
  'contract.ci.m1.fold-bells.01.cargo.fold-bells.01': 'треснувший колокольчик',
  'contract.ci.m1.fold-bells.01.cargo-return-hint':
    'Верните колокольчик Ерёме в дом старейшины Северного Двора. За возврат не платят.',
  'contract.ci.m1.fold-bells.01.result.fold-bells.collected':
    'Ерёма снимает колокольчик с оборванного ремешка.',
  'contract.ci.m1.fold-bells.01.result.fold-bells.delivered':
    'Нил берёт колокольчик. «По звону, говоришь? Да я таких в прошлом году сотню продал. Как он своих отличит?»',
  'contract.ci.m1.fold-bells.01.result.fold-bells.returned':
    'Ерёма забрал колокольчик. Вы остались без платы.',
  'contract.ci.m1.fold-bells.01.done': 'Нил получил колокольчик Ерёмы для образца.',

  'contract.ci.m1.ferry-nails.01.title': 'Гвозди для парома',
  'contract.ci.m1.ferry-nails.01.issuer': 'Нил Безмен, городской кладовщик',
  'contract.ci.m1.ferry-nails.01.brief':
    'На пароме доски ходят под ногами. Я отложил для Фрола гвозди. Вам по пути в Тихую Гать?',
  'contract.ci.m1.ferry-nails.01.terms':
    'Заберите гвозди у Нила и отдайте Фролу в трактире Тихой Гати. Срока нет. Если передумаете, верните гвозди Нилу без оплаты.',
  'contract.ci.m1.ferry-nails.01.step.collect-parcel': 'Забрать пакет гвоздей у Нила',
  'contract.ci.m1.ferry-nails.01.action.collect-parcel': 'Забрать пакет →',
  'contract.ci.m1.ferry-nails.01.step.deliver-parcel': 'Передать пакет Фролу в Тихой Гати',
  'contract.ci.m1.ferry-nails.01.action.deliver-parcel': 'Передать пакет Фролу →',
  'contract.ci.m1.ferry-nails.01.step.return-cargo-after-withdrawal':
    'Вернуть пакет Нилу без оплаты',
  'contract.ci.m1.ferry-nails.01.cargo.ferry-nails.01': 'пакет гвоздей',
  'contract.ci.m1.ferry-nails.01.cargo-return-hint':
    'После отказа верните пакет Нилу на базар Каменного Брода. За возврат не платят.',
  'contract.ci.m1.ferry-nails.01.result.ferry-nails.collected': 'Нил отдаёт пакет гвоздей.',
  'contract.ci.m1.ferry-nails.01.result.ferry-nails.delivered':
    'Фрол принимает пакет для починки парома.',
  'contract.ci.m1.ferry-nails.01.result.ferry-nails.returned':
    'Нил забрал пакет. Поручение закрыто без выплаты.',
  'contract.ci.m1.ferry-nails.01.done': 'Фрол получил пакет гвоздей для парома.',

  'contract.ci.m1.watch-letter.01.title': 'Письмо из Тихой Гати',
  'contract.ci.m1.watch-letter.01.issuer': 'Фрол Звонарь, смотритель',
  'contract.ci.m1.watch-letter.01.brief':
    'Гордей просил прислать список возчиков, что переправились за неделю. Я письмо запечатал. Завезёте в караульню?',
  'contract.ci.m1.watch-letter.01.terms':
    'Заберите письмо у Фрола и отдайте Гордею в караульне Каменного Брода. Если откажетесь или опоздаете, верните письмо Фролу без оплаты.',
  'contract.ci.m1.watch-letter.01.step.collect-parcel': 'Забрать письмо у Фрола',
  'contract.ci.m1.watch-letter.01.action.collect-parcel': 'Забрать письмо →',
  'contract.ci.m1.watch-letter.01.step.deliver-parcel': 'Передать письмо Гордею в Каменном Броде',
  'contract.ci.m1.watch-letter.01.action.deliver-parcel': 'Передать письмо Гордею →',
  'contract.ci.m1.watch-letter.01.step.return-cargo-after-withdrawal':
    'Вернуть письмо Фролу без оплаты',
  'contract.ci.m1.watch-letter.01.cargo.watch-letter.01': 'запечатанное письмо',
  'contract.ci.m1.watch-letter.01.cargo-return-hint':
    'После отказа или истечения срока верните письмо Фролу в трактир Тихой Гати. За возврат не платят.',
  'contract.ci.m1.watch-letter.01.result.watch-letter.collected':
    'Фрол отдаёт запечатанное письмо для Гордея.',
  'contract.ci.m1.watch-letter.01.result.watch-letter.delivered':
    'Гордей принимает запечатанное письмо.',
  'contract.ci.m1.watch-letter.01.result.watch-letter.returned':
    'Фрол забрал письмо. Поручение закрыто без выплаты.',
  'contract.ci.m1.watch-letter.01.done': 'Гордей получил письмо из Тихой Гати.',

  'contract.ci.m1.road-tracks.01.title': 'Следы на дороге',
  'contract.ci.m1.road-tracks.01.issuer': 'Евсей Пыжов, писарь',
  'contract.ci.m1.road-tracks.01.brief':
    'По ночам кто-то ходит дорогой на Тихую Гать, без фонаря. Сторож с моста слышал телегу. Купцы ездят днём и платят мостовое. Посмотрите следы на берегу и скажите мне, чьи они.',
  'contract.ci.m1.road-tracks.01.step.inspect-bank': 'Осмотреть берег у Тихой Гати',
  'contract.ci.m1.road-tracks.01.step.report': 'Рассказать Евсею, что нашли',
  'contract.ci.m1.road-tracks.01.finding.inspect-bank':
    'Подкованные сапоги, как у житной пехоты, и колея гружёной телеги. Следы уходят к Старой мельнице.',
  'contract.ci.m1.road-tracks.01.done': 'Евсей записал: ночью дорогой ходят люди в житных сапогах.',

  'contract.ci.m1.missing-herbs.01.title': 'Пропавшие травы',
  'contract.ci.m1.missing-herbs.01.issuer': 'Агафья Сушина, травница',
  'contract.ci.m1.missing-herbs.01.brief':
    'Из сушильни пропали связки тысячелистника — того, что останавливает кровь. Не мыши: мыши верёвку не развязывают. Узнайте, кто взял.',
  'contract.ci.m1.missing-herbs.01.step.stock-record': 'Пересчитать с Агафьей, чего не хватает',
  'contract.ci.m1.missing-herbs.01.step.inspect-green': 'Осмотреть луг (только днём)',
  'contract.ci.m1.missing-herbs.01.step.report': 'Рассказать Агафье',
  'contract.ci.m1.missing-herbs.01.finding.stock-record':
    'Нет шести связок, и все — от крови. Остальное не тронуто.',
  'contract.ci.m1.missing-herbs.01.finding.inspect-green':
    'Свежие срезы у корня, ножом. Тропа уходит к Северному Двору.',
  'contract.ci.m1.missing-herbs.01.condition.inspect-green': 'ночью следов не разглядеть',
  'contract.ci.m1.missing-herbs.01.done': 'Агафья знает: травы унесли в сторону Северного Двора.',

  'contract.ci.m1.cellar-rescue.01.title': 'Пленник в погребе',
  'contract.ci.m1.cellar-rescue.01.issuer': 'Марфа, дочь перевозчика',
  'contract.ci.m1.cellar-rescue.01.brief':
    'Отца держат в погребе у Старой мельницы. Приведите его домой. Денег у меня мало. Лодку отдам, если надо.',
  'contract.ci.m1.cellar-rescue.01.step.release': 'Освободить Демьяна из погреба',
  'contract.ci.m1.cellar-rescue.01.step.deliver': 'Привести Демьяна в Тихую Гать',
  'contract.ci.m1.cellar-rescue.01.finding.release': 'Демьян жив. Идёт сам, только молчит.',
  'contract.ci.m1.cellar-rescue.01.condition.release': 'у мельницы стоит банда',
  'contract.ci.m1.cellar-rescue.01.done': 'Демьян вернулся в Тихую Гать.',

  'contract.ci.m1.man-by-road.01.title': 'Человек на обочине',
  'contract.ci.m1.man-by-road.01.issuer': 'Агафья Сушина, травница',
  'contract.ci.m1.man-by-road.01.brief':
    'У поворота на Березняк лежит человек. То ли подвернул ногу, то ли хуже. Приведите его ко мне.\n\n— Мальчишки видели: живой, просит воды. А мужиков у нас вербовщики увели.\n— Кто заплатит?\n— Он и заплатит. По говору городской, деньги при нём.',
  'contract.ci.m1.man-by-road.01.step.find-sidor': 'Найти человека у поворота на Березняк',
  'contract.ci.m1.man-by-road.01.step.walk-with-stops': 'Вести Сидора с остановками',
  'contract.ci.m1.man-by-road.01.step.rest-with-sidor': 'Остановиться и дать Сидору передохнуть',
  'contract.ci.m1.man-by-road.01.step.continue-after-rest': 'Продолжить путь после отдыха',
  'contract.ci.m1.man-by-road.01.step.fetch-stretcher': 'Взять носилки в Березняке',
  'contract.ci.m1.man-by-road.01.step.load-sidor-on-stretcher': 'Положить Сидора на носилки',
  'contract.ci.m1.man-by-road.01.step.arrive-on-foot': 'Привести Сидора к Агафье',
  'contract.ci.m1.man-by-road.01.step.arrive-on-stretcher': 'Доставить Сидора на носилках к Агафье',
  'contract.ci.m1.man-by-road.01.step.deliver-on-foot-after-exile':
    'Доставить Сидора живым в Березняк',
  'contract.ci.m1.man-by-road.01.step.deliver-on-stretcher-after-exile':
    'Доставить Сидора живым в Березняк на носилках',
  'contract.ci.m1.man-by-road.01.finding.find-sidor':
    'Это бродячий торговец Сидор. Нога распухла, идти может только с опорой. Свой короб с товаром не бросает.',
  'contract.ci.m1.man-by-road.01.condition.continue-after-rest': 'Сидор ещё отдыхает.',
  'contract.ci.m1.man-by-road.01.condition.arrive-on-foot':
    'Агафью выслали; доставьте Сидора в Березняк без неё.',
  'contract.ci.m1.man-by-road.01.condition.arrive-on-stretcher':
    'Агафью выслали; доставьте Сидора в Березняк без неё.',
  'contract.ci.m1.man-by-road.01.condition.deliver-on-foot-after-exile': 'Агафья ещё в Березняке.',
  'contract.ci.m1.man-by-road.01.condition.deliver-on-stretcher-after-exile':
    'Агафья ещё в Березняке.',
  'contract.ci.m1.man-by-road.01.result.man-by-road.exile-delivery':
    'Агафью выслали. Сидор жив и в Березняке. За доставку вам не заплатили.',
  'contract.ci.m1.man-by-road.01.paid':
    'Агафья укладывает Сидора на лавку у печи и заваривает последнюю связку тысячелистника. Сидор отсчитывает вам деньги из короба и засыпает, обняв короб обеими руками.\n\n— Пусть, — говорит Агафья. — Так ему спокойнее.',
  'contract.ci.m1.man-by-road.01.done.unpaid': 'Сидор жив. Его довели до Березняка.',
  'contract.ci.m1.man-by-road.01.done': 'Сидор спит у печи, обняв короб.',

  'contract.ci.m1.lost-scout.01.title': 'Пропавший разведчик',
  'contract.ci.m1.lost-scout.01.issuer': 'Гордей Лапа, десятник стражи',
  'contract.ci.m1.lost-scout.01.brief':
    'Ивашка Рябой не вернулся с бродов у Тихой Гати. Третий день жду. Обыщите берег и верните его в Каменный Брод.',
  'contract.ci.m1.lost-scout.01.step.search': 'Обыскать берег у Тихой Гати',
  'contract.ci.m1.lost-scout.01.step.deliver': 'Привести Ивашку в Каменный Брод',
  'contract.ci.m1.lost-scout.01.finding.search':
    'В камышах лежит Ивашка. Он пробует подтянуть перебитую ногу и хватается за стебли. — Свои били. Куртки Житного герцогства я узнал.',
  'contract.ci.m1.lost-scout.01.done': 'Ивашку принесли в Каменный Брод.',

  'contract.ci.m1.mill-worker.01.title': 'Когда молчит мельница',
  'contract.ci.m1.mill-worker.01.issuer': 'Кондрат Овсяник, староста',
  'contract.ci.m1.mill-worker.01.terms':
    'Приведите Сеньку живым в Северный Двор. Кондрат заплатит в доме старейшины.',
  'contract.ci.m1.mill-worker.01.brief':
    'Сенька пропал у Старой мельницы. Мы держали там рожь, чтобы её не забрали сборщики. Сенька её сторожил. Теперь и ржи нет, и его. Зерно ладно. Вы парня верните.',
  'contract.ci.m1.mill-worker.01.step.inspect-yard': 'Осмотреть двор Старой мельницы',
  'contract.ci.m1.mill-worker.01.step.inspect-yard-at-night':
    'Ночной дозор у мельницы (необязательно)',
  'contract.ci.m1.mill-worker.01.step.ask-keeper':
    'Расспросить Фрола Звонаря в трактире Тихой Гати',
  'contract.ci.m1.mill-worker.01.ask-directions':
    'Старой мельницы пока нет на карте. Спросите дорогу у Фрола.',
  'contract.ci.m1.mill-worker.01.directions':
    'Фрол показал дорогу. Из Тихой Гати идите к мосту. Не переходя реку, сверните на запад. За Братскими ямами увидите сгоревшую мельницу.',
  'contract.ci.m1.mill-worker.01.hunt':
    'Пока зверь жив, Сеньку не вызволить. Об охоте «Ночной зверь у мельницы» спросите Фрола в трактире Тихой Гати. Если зверя уже убили, идите за Сенькой. Коготь нужен только для награды за охоту.',
  'contract.ci.m1.mill-worker.01.to-inn': 'К Фролу в трактир →',
  'contract.ci.m1.mill-worker.01.to-village': 'Выступить к Фролу · Тихая Гать →',
  'contract.ci.m1.mill-worker.01.action.deliver': 'Привести Сеньку к Кондрату',
  'contract.ci.m1.mill-worker.01.step.release': 'Вызволить Сеньку из мельницы',
  'contract.ci.m1.mill-worker.01.step.deliver': 'Привести Сеньку в Северный Двор',
  'contract.ci.m1.mill-worker.01.finding.inspect-yard':
    'Колея гружёной телеги и рассыпанная рожь. Грузили не в одни руки.',
  'contract.ci.m1.mill-worker.01.finding.inspect-yard-at-night': 'У мельницы бродит зверь.',
  'contract.ci.m1.mill-worker.01.condition.inspect-yard-at-night':
    'в дозор можно выйти только ночью, пока зверь у мельницы',
  'contract.ci.m1.mill-worker.01.finding.ask-keeper':
    'Фрол видел ночью: что-то большое, на четырёх, гнало человека к мельнице.',
  'contract.ci.m1.mill-worker.01.finding.release':
    'Сенька жив. Два дня просидел на балке под крышей.',
  'contract.ci.m1.mill-worker.01.condition.release': 'зверь у мельницы ещё жив',
  'contract.ci.m1.mill-worker.01.done': 'Сенька вернулся в Северный Двор.',

  'contract.ci.m1.voice-under-boards.01.title': 'Голос из-под пола',
  'contract.ci.m1.voice-under-boards.01.issuer': 'Василиса, жена Остапа',
  'contract.ci.m1.voice-under-boards.01.brief':
    'Муж пошёл на старую мельницу за железом с колеса. Отвечает из-под пола, выбраться не может. Вытащите его.',
  'contract.ci.m1.voice-under-boards.01.step.inspect-cellar': 'Осмотреть обгоревший пол мельницы',
  'contract.ci.m1.voice-under-boards.01.step.inspect-tracks': 'Осмотреть след у спуска',
  'contract.ci.m1.voice-under-boards.01.step.buy-descent-kit': 'Купить комплект для тихого спуска',
  'contract.ci.m1.voice-under-boards.01.step.release-ostap': 'Убить зверя и вытащить Остапа',
  'contract.ci.m1.voice-under-boards.01.step.release-ostap-quiet':
    'Подпереть балку и спуститься тихо',
  'contract.ci.m1.voice-under-boards.01.step.deliver-ostap':
    'Привести Остапа к Василисе в Тихую Гать',
  'contract.ci.m1.voice-under-boards.01.result.voice-under-boards.cellar':
    'Под обгоревшим полом мельницы погреб. Балка придавила Остапу ногу.',
  'contract.ci.m1.voice-under-boards.01.result.voice-under-boards.tracks':
    'У спуска свежий след: большой, на четырёх лапах.',
  'contract.ci.m1.voice-under-boards.01.result.voice-under-boards.kit-purchased':
    'Отряд купил в Тихой Гати фонарь, верёвку и доски для подпорок. За комплект отдали 15 крон.',
  'contract.ci.m1.voice-under-boards.01.result.voice-under-boards.quiet-release':
    'На свету Остап первым делом оглядывается на мельницу. — А железо? — Железо там и осталось, — отвечает Василиса.',
  'contract.ci.m1.voice-under-boards.01.result.voice-under-boards.delivery':
    'Василиса усаживает Остапа на лавку и только потом бьёт его ладонью по спине, раз и другой. — Потом расскажешь, где был.',
  'contract.ci.m1.voice-under-boards.01.condition.release-ostap': 'зверь у мельницы ещё жив',
  'contract.ci.m1.voice-under-boards.01.condition.release-ostap-quiet':
    'у отряда нет оплаченного комплекта для спуска',
  'contract.ci.m1.voice-under-boards.01.condition.buy-descent-kit':
    'комплектов больше нет в запасе',
  'contract.ci.m1.voice-under-boards.01.done': 'Остап вернулся к Василисе в Тихую Гать.',

  'contract.ci.m1.light-sack.01.title': 'Мешок легче накладной',
  'contract.ci.m1.light-sack.01.issuer': 'Нил Безмен, городской кладовщик',
  'contract.ci.m1.light-sack.01.brief':
    'Каждый мешок ржи из Северного Двора на городских весах на два кило легче, чем в накладной. Узнайте почему.',
  'contract.ci.m1.light-sack.01.step.inspect-granary': 'Осмотреть амбар Северного Двора',
  'contract.ci.m1.light-sack.01.step.ask-gate': 'Расспросить стражу у городских ворот',
  'contract.ci.m1.light-sack.01.step.report': 'Показать Нилу найденные улики',
  'contract.ci.m1.light-sack.01.done': 'Нил переписал накладную по найденным уликам.',
  'contract.ci.m1.light-sack.01.result.light-sack.measure-clue':
    'В Северном Дворе зерно меряют старым ведром с вмятиной на боку.',
  'contract.ci.m1.light-sack.01.result.light-sack.dry-grain-clue': 'Зерно сухое и шуршит.',
  'contract.ci.m1.light-sack.01.result.light-sack.wet-sacks-clue':
    'Телега пришла под дождём, мешки были мокрыми.',
  'contract.ci.m1.light-sack.01.result.light-sack.measure-result':
    'Нил смеётся так, что приходится утирать глаза рукавом. — Мятым ведром! Ладно, перепишу накладную.',
  'contract.ci.m1.light-sack.01.result.light-sack.damp-rye-result':
    'Нил растирает зерно между пальцами и нюхает. — Усушка, — говорит он. — Так сборщику и запишу. Это слово он знает.',

  'contract.ci.m1.two-receipts.01.title': 'Чужая расписка',
  'contract.ci.m1.two-receipts.01.issuer': 'Тихон Бортник, староста',
  'contract.ci.m1.two-receipts.01.brief':
    'Мы отдали сборщику Полесского герцогства шесть мешков налога, у меня есть расписка. А он говорит, что ничего не получал. Узнайте, кто врёт.\n\n— Мешки грузил я сам. Шесть штук.\n— Кому отдали?\n— Человеку с бляхой сборщика. Бляха старая, край отбит.',
  'contract.ci.m1.two-receipts.01.terms':
    'Проверьте расписку. Когда узнаете, кто забрал рожь, вернитесь к Тихону в Березняк.',
  'contract.ci.m1.two-receipts.01.step.inspect-receipt': 'Проверить печать на расписке',
  'contract.ci.m1.two-receipts.01.step.ask-ledger': 'Сверить расписку с книгой сборщика',
  'contract.ci.m1.two-receipts.01.step.ask-gordey': 'Расспросить Гордея Лапу о бляхе',
  'contract.ci.m1.two-receipts.01.step.report-tikhon': 'Рассказать только Тихону',
  'contract.ci.m1.two-receipts.01.step.report-both': 'Рассказать и Тихону, и сборщику',
  'contract.ci.m1.two-receipts.01.done.report-tikhon':
    'О поддельной расписке вы сказали только Тихону. Березняк по-прежнему должен шесть мешков ржи.',
  'contract.ci.m1.two-receipts.01.done.report-both':
    'Тихон и сборщик знают, кто забрал рожь. Сборщик всё равно требует шесть мешков до первого снега.',
  'contract.ci.m1.two-receipts.01.result.two-receipts.smudged-seal':
    'Печать на расписке смазана, букв не разобрать. Книга сборщика у писаря на базаре в Каменном Броде.',
  'contract.ci.m1.two-receipts.01.result.two-receipts.empty-ledger':
    'Писарь перелистывает книгу. «Березняк в этом году не платил. В книге пусто».',
  'contract.ci.m1.two-receipts.01.result.two-receipts.stolen-badge':
    'Гордей Лапа говорит: «Бляху с отбитым краем люди Обуха забрали у сборщика, которого ограбили осенью».',
  'contract.ci.m1.two-receipts.01.result.two-receipts.tikhon-only':
    'Тихон разглаживает расписку на колене, будто от этого она станет настоящей. — Значит, рожь у Обуха. А платить опять нам.',
  'contract.ci.m1.two-receipts.01.result.two-receipts.tikhon-and-collector':
    'Сборщик слушает про Обуха, не поднимая головы от книги. — Это ваше дело. Шесть мешков — до первого снега.',

  'contract.ci.m1.empty-watch-record.01.title': 'Четыре мешка ржи',
  'contract.ci.m1.empty-watch-record.01.issuer': 'Евсей Пыжов, писарь',
  'contract.ci.m1.empty-watch-record.01.brief':
    'За три ночи из амбара вынесли четыре мешка ржи. В книге караула всё тихо. Книга у меня, сторож на мосту. Узнайте, куда делась рожь.',
  'contract.ci.m1.empty-watch-record.01.step.read-watch-log': 'Сверить журнал караула',
  'contract.ci.m1.empty-watch-record.01.step.ask-bridge-watchman': 'Расспросить сторожа на мосту',
  'contract.ci.m1.empty-watch-record.01.step.find-camp': 'Спуститься под мост',
  'contract.ci.m1.empty-watch-record.01.step.inspect-sack': 'Проверить клеймо на мешке',
  'contract.ci.m1.empty-watch-record.01.step.show-sack': 'Показать Прокопу мешок с клеймом',
  'contract.ci.m1.empty-watch-record.01.step.ask-prokop':
    'Спросить Прокопа, когда он успел в обход',
  'contract.ci.m1.empty-watch-record.01.step.hand-sack-to-evsey': 'Отдать мешок Евсею',
  'contract.ci.m1.empty-watch-record.01.step.throw-sack-in-river': 'Бросить мешок в реку',
  'contract.ci.m1.empty-watch-record.01.step.ask-prokop-about-old-ford': 'Старый брод у ив',
  'contract.ci.m1.empty-watch-record.01.done': 'Евсей закрыл дело о пропавшей ржи.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.watch-log':
    'Три ночи подряд одна запись: «В полночь обошёл амбар. Всё цело». Под каждой — Прокоп Сенцов.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.bridge-witness':
    '— В полночь? Прокоп как раз мимо меня шёл. Все три ночи. Сворачивал вниз, под мост.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.refugee-camp':
    'Под мостом в шалашах живут семь семей из Полесского герцогства. У входа в один из шалашей сушится пустой мешок.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.city-marked-sack':
    'На мешковине у шва — клеймо городского амбара. В складке осталось несколько зёрен ржи.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.prokop-confession':
    'Прокоп признаётся: «Носил рожь семьям под мостом. Четыре мешка за три ночи. В обход не ходил — не успевал. Скажете Евсею — меня посадят под замок, а их выгонят за реку. Решайте сами».',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.sack-handed-over':
    'Евсей кладёт мешок на стол, разглаживает клеймо ладонью и долго, красиво выводит в книге имя Прокопа. — Распишитесь вот тут.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.proof-destroyed-immediate':
    'Мешок раздувается на воде. У самой опоры он набирает воду и тонет. Без клейма Евсей не заплатит.',
  'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.old-ford-revealed':
    'Через несколько дней Прокоп сам находит вас у моста. — Беженцы с того берега ходят старым бродом у ив. Там никто не сторожит. Говорит и уходит, не дожидаясь ответа.',
  'contract.ci.m1.empty-watch-record.01.world.camp-removed':
    'Через два дня под мостом остаются только чёрные круги от костров.',
  'contract.ci.m1.empty-watch-record.01.world.camp-present':
    'Под мостом шалаши. В них живут семь семей с того берега, из Полесского герцогства.',
  'contract.ci.m1.empty-watch-record.01.world.watchman-in-custody': 'Прокопа посадили под замок.',
  'contract.ci.m1.empty-watch-record.01.world.watchman-on-duty': 'Прокоп остаётся на службе.',
  'contract.ci.m1.empty-watch-record.01.report.handed-over':
    'Мешок отдали Евсею. Прокоп под замком.',
  'contract.ci.m1.empty-watch-record.01.report.proof-destroyed':
    'Мешок бросили в реку. Деньги остались в казне, шалаши стоят.',
  'contract.ci.m1.empty-watch-record.01.report.camp-removed': 'Шалаши убрали через два дня.',
  'contract.ci.m1.empty-watch-record.01.report.old-ford-revealed':
    'Через несколько дней Прокоп рассказал о старом броде у ив.',

  'contract.ci.m1.tracks-over-tracks.01.title': 'Свежие следы на дороге',
  'contract.ci.m1.tracks-over-tracks.01.issuer': 'Гордей Лапа, десятник стражи',
  'contract.ci.m1.tracks-over-tracks.01.brief':
    'На дороге рядом со старыми следами банды Обуха появились свежие. Это наши косари или снова бандиты? Косари ждут ответа.',
  'contract.ci.m1.tracks-over-tracks.01.step.follow-mowers': 'Осмотреть свежие следы на лугу',
  'contract.ci.m1.tracks-over-tracks.01.step.inspect-old-stand': 'Проверить старую стоянку у брода',
  'contract.ci.m1.tracks-over-tracks.01.step.report-tracks': 'Доложить Гордею о свежих следах',
  'contract.ci.m1.tracks-over-tracks.01.step.report-no-findings':
    'Доложить Гордею, что следов не нашли',
  'contract.ci.m1.tracks-over-tracks.01.done': 'Гордей решил, пускать ли косарей на луг.',
  'contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.kosars-fresh-traces':
    'На краю луга скошена полоса на пробу. Трава ещё не завяла.',
  'contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.bandits-fresh-traces':
    'Поверх следов лаптей отпечатались вчерашние подкованные сапоги, как в старых следах банды.',
  'contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.old-stand':
    'Стоянка у брода старая, зола холодная.',
  'contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.kosars-report':
    'Гордей тут же посылает за старшим косарём. — Свои это. Завтра выходите.',
  'contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.bandits-report':
    'Гордей долго молчит. — Косарей держу дома. Вы кому-нибудь ещё сказали?',
  'contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.no-findings':
    '— Никого не встретили — это про вас, а не про дорогу, — говорит Гордей.',

  'contract.ci.m1.not-one-pack.01.title': 'Вожак с рваным ухом',
  'contract.ci.m1.not-one-pack.01.brief':
    'Волки опять ходят к моему пастбищу. Это не та стая, что у Тихона: у вожака рваное ухо. Убейте их.',
  'contract.ci.m1.not-one-pack.01.wrong-hide':
    'Савва смотрит на шкуры и качает головой. — Ухо целое. Не мои это волки.',
  'contract.ci.m1.not-one-pack.01.paid':
    'Савва переворачивает шкуру вожака и трогает пальцем рваное ухо. — Он. Завтра опять погоню коров на Тихонов луг.',

  'contract.ci.m1.foul-well.01.title': 'Грязный колодец',
  'contract.ci.m1.foul-well.01.issuer': 'Отец Никон, священник часовни',
  'contract.ci.m1.foul-well.01.brief':
    'В Березняке трое заболели после воды из колодца. Травница что-то шепчет над водой. Узнайте, что она туда подсыпает.\n\n— Шепчет над ведром и крестится не по-нашему. Я сам видел.\n— Думаете, яд?\n— Не знаю, как это у них называется. Узнайте.',
  'contract.ci.m1.foul-well.01.step.inspect-well': 'Осмотреть колодец и воду',
  'contract.ci.m1.foul-well.01.step.ask-aghafya': 'Расспросить Агафью Сушину',
  'contract.ci.m1.foul-well.01.step.search-ravine': 'Осмотреть овраг над родником',
  'contract.ci.m1.foul-well.01.step.ask-frol': 'Расспросить Фрола Звонаря',
  'contract.ci.m1.foul-well.01.step.tell-nikon-about-ravine': 'Рассказать Никону про овраг',
  'contract.ci.m1.foul-well.01.step.name-aghafya': 'Назвать Никону Агафью',
  'contract.ci.m1.foul-well.01.done.tell-nikon-about-ravine':
    'Вы рассказали Никону о могилах над родником.',
  'contract.ci.m1.foul-well.01.done.name-aghafya': 'Вы назвали Никону Агафью.',
  'contract.ci.m1.foul-well.01.result.foul-well.well':
    'У воды сладковатый запах. Выше родника, в овраге, просела земля.',
  'contract.ci.m1.foul-well.01.result.foul-well.aghafya':
    '«Шепчу, да. Так бабушка шептала. От шёпота вода не портится».',
  'contract.ci.m1.foul-well.01.result.foul-well.graves':
    'В овраге кости и обрывки солдатских курток. Закопаны неглубоко.',
  'contract.ci.m1.foul-well.01.result.foul-well.frol':
    '«Мы их туда и носили после битвы. Отец Никон сказал, что земля там освящена».',
  'contract.ci.m1.foul-well.01.result.foul-well.truth-ending':
    'Отец Никон выслушивает вас до конца и только потом снимает ладонь с книги.\n\n— Вы на мёртвых наговариваете. Платить не за что.\n\nС тех пор в часовне за перевязку ваших людей просят вдвое. Агафья уже договаривается с мужиками: новый колодец будут копать у её огорода.\n\n— Подальше от святой земли, — говорит она.',
  'contract.ci.m1.foul-well.01.result.foul-well.accusation-ending':
    'Никон отсчитывает деньги медленно, по одной монете.\n\n— Так я и думал. Ступайте с богом.',
  'contract.ci.m1.foul-well.01.report.truth': 'Вы рассказали Никону об овраге. Выплаты нет.',
  'contract.ci.m1.foul-well.01.report.accusation':
    'Никон заплатил за имя Агафьи; травница изгнана.',
  'contract.ci.m1.foul-well.01.world.herbalist-stays': 'Агафья Сушина остаётся в Березняке.',
  'contract.ci.m1.foul-well.01.world.herbalist-exiled':
    'Дверь сарая, где Агафья сушила травы, заколочена крест-накрест. Пучки тысячелистника так и висят под крышей.',
  'contract.ci.m1.foul-well.01.world.care-price-doubled':
    'В часовне за перевязку теперь просят вдвое.',
  'contract.ci.m1.foul-well.01.world.care-price-normal': 'Цена перевязки в часовне не изменилась.',
  'contract.ci.m1.foul-well.01.world.herbs-available': 'У торговца по-прежнему есть травы Агафьи.',
  'contract.ci.m1.foul-well.01.world.herbs-removed': 'Травы Агафьи сняли с продажи.',
  'contract.ci.m1.foul-well.01.report.truth-reported':
    'Вы рассказали отцу Никону про овраг. Он не заплатил. В часовне перевязки теперь стоят вдвое дороже.',
  'contract.ci.m1.foul-well.01.report.aghafya-accused': 'Никон заплатил за имя Агафьи.',
  'contract.ci.m1.foul-well.01.report.herbalist-exiled':
    'Через неделю дверь сарая Агафьи заколотили. Её травы сняли с продажи.',

  'contract.ci.m1.dragged-sack.01.title': 'Мешок у дороги',
  'contract.ci.m1.dragged-sack.01.issuer': 'Ерёма, возчик',
  'contract.ci.m1.dragged-sack.01.brief':
    'Найдите мешок муки у Каменного Брода и отнесите Ерёме в дом старейшины в Северном Дворе.',
  'contract.ci.m1.dragged-sack.01.scene':
    '— Вёз муку из Каменного Брода. Дома пересчитал мешки, одного нет.\n— Где потерял?\n— Знал бы где, сам бы подобрал. Мне к обеду опять в город. Поищите у Брода, я из своих заплачу.',
  'contract.ci.m1.dragged-sack.01.terms':
    'Отнесите мешок Ерёме в дом старейшины в Северном Дворе. Если опоздаете, он заберёт муку без платы.',
  'contract.ci.m1.dragged-sack.01.step.trace-flour': 'Проследить полосу муки',
  'contract.ci.m1.dragged-sack.01.step.find-boys': 'Осмотреть ивы у развилки',
  'contract.ci.m1.dragged-sack.01.step.leave-flour': 'Оставить мальчишкам по шапке муки',
  'contract.ci.m1.dragged-sack.01.step.return-full-sack': 'Вернуть Ерёме полный мешок',
  'contract.ci.m1.dragged-sack.01.step.return-short-sack': 'Отнести Ерёме оставшуюся муку',
  'contract.ci.m1.dragged-sack.01.step.return-cargo-after-withdrawal':
    'Вернуть мешок заказчику без выплаты',
  'contract.ci.m1.dragged-sack.01.cargo-return-hint': 'Отнесите мешок заказчику в Северный Двор.',
  'contract.ci.m1.dragged-sack.01.done': 'Ерёма снова повёз муку в город.',
  'contract.ci.m1.dragged-sack.01.result.dragged-sack.flour-trail':
    'Из угла мешка сыпалась мука: белая полоса тянется от города и обрывается на развилке у ив. Колесо прыгает на корнях; на земле осталось белое пятно. От него к ивам мешок волокли по траве. Рядом две пары детских следов.',
  'contract.ci.m1.dragged-sack.01.result.dragged-sack.boys-found':
    'В ивах двое мальчишек, белые от муки, насыпают её в шапки. — Он сам упал, — говорит старший. — Значит, ничей.',
  'contract.ci.m1.dragged-sack.01.result.dragged-sack.flour-shared':
    'Младший провожает вас до развилки и уже там говорит: — А дядька ваш спал. Лошадь сама его везла, мы видели.',
  'contract.ci.m1.dragged-sack.01.result.dragged-sack.returned-full':
    'Старший молча вытряхивает свою шапку обратно в мешок. Ерёма находит дыру в углу и долго на неё смотрит. — Мыши, — говорит он. — Так старосте и скажу.',
  'contract.ci.m1.dragged-sack.01.result.dragged-sack.returned-short':
    'Ерёма отдаёт деньги и не торгуется.',
  'contract.ci.m1.dragged-sack.01.result.dragged-sack.returned-after-withdrawal':
    'Ерёма забирает мешок. Платить он не будет: вы отказались от поручения.',
  'contract.ci.m1.dragged-sack.01.world.grain-full': 'В амбар вернули целый мешок муки.',
  'contract.ci.m1.dragged-sack.01.world.grain-short':
    'В амбар вернули не всю муку: мальчишкам оставили по шапке.',
  'contract.ci.m1.dragged-sack.01.world.yerema-slept':
    'Вы знаете: Ерёма заснул на телеге. Лошадь сама довезла его домой.',
  'contract.ci.m1.dragged-sack.01.cargo.dragged-sack.01': 'мешок с мукой',
  'contract.ci.m1.stretcher-and-sword.01.title': 'Девочка в синем платке',
  'contract.ci.m1.stretcher-and-sword.01.issuer': 'Пелагея',
  'contract.ci.m1.stretcher-and-sword.01.brief':
    'Настя, ей семь лет, ушла за хворостом к броду и третий день не возвращается. Найдите её.\n\n— Мы звали её до темноты. Никто не ответил.\n— Как её узнать?\n— На ней мой синий платок. Такого больше ни у кого нет.\n\nКондрат: — Верните девочку. Заплачу я и запишу Пелагее в долг.',
  'contract.ci.m1.stretcher-and-sword.01.step.search-road': 'Обыскать дорогу к броду',
  'contract.ci.m1.stretcher-and-sword.01.step.carry-both': 'Нести обоих',
  'contract.ci.m1.stretcher-and-sword.01.cost.carry-both':
    'Сперва поднимите Луку, потом Настю. С носилками идти в два с лишним раза дольше. На двоих — два рациона в день.',
  'contract.ci.m1.stretcher-and-sword.01.cost.take-only-nastya':
    'Обычный шаг. На Настю уйдёт один рацион в день. Раненый Лука останется у брода.',
  'contract.ci.m1.stretcher-and-sword.01.step.pick-up-nastya': 'Поднять Настю на носилки',
  'contract.ci.m1.stretcher-and-sword.01.step.take-only-nastya': 'Взять только Настю',
  'contract.ci.m1.stretcher-and-sword.01.step.deliver-nastya': 'Передать Настю Пелагее',
  'contract.ci.m1.stretcher-and-sword.01.step.deliver-luka': 'Отнести Луку к нашему костру',
  'contract.ci.m1.stretcher-and-sword.01.step.deliver-only-nastya': 'Передать Настю Пелагее',
  'contract.ci.m1.stretcher-and-sword.01.step.inspect-return-road': 'Поискать Луку у брода',
  'contract.ci.m1.stretcher-and-sword.01.step.inspect-luka-at-camp': 'Оглядеться у костра',
  'contract.ci.m1.stretcher-and-sword.01.condition.inspect-luka-at-camp':
    'Загляните к костру в Северном Дворе через три дня после возвращения.',
  'contract.ci.m1.stretcher-and-sword.01.done':
    'Настя дома. Кондрат записал плату за её спасение в долг Пелагее.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.child-and-luka-found':
    'На дороге к броду раненый ополченец из Полесского герцогства несёт девочку в синем платке. У Насти жар, она почти не открывает глаза. Раненый называет себя Лукой.\n\n— Я нёс её к людям. Дальше идти не могу.\n— В деревню мне нельзя, там повесят. Возьмите её.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.carry-both':
    'Вы укладываете Луку на носилки.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.nastya-recovered':
    'Настя на вторых носилках.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.take-only-nastya':
    'Вы берёте Настю на руки. Лука остаётся у брода.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.nastya-delivered':
    'Пелагея забирает Настю и только потом замечает чужака на носилках. — А это кто?',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.both-delivered':
    'Лука остаётся у костра. Кондрат отсчитывает деньги и записывает их Пелагее в долг.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.luka-recruit-offer':
    'Через несколько дней Лука садится к вашему костру, не спрашивая, и кладёт меч на землю рукоятью к вам. — Домой мне дороги нет. А вам, я смотрю, люди нужны. Ест он молча и быстро, как едят в отряде.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.only-nastya-delivered':
    'Пелагея прижимает дочь к себе и никак не может развязать на ней свой синий платок. — Живая, — повторяет она. — Живая.\n\nКондрат платит вам и записывает сумму в долг Пелагее.',
  'contract.ci.m1.stretcher-and-sword.01.result.stretcher-and-sword.luka-death-observed':
    lukaDeathObserved,
  'contract.ci.m1.stretcher-and-sword.01.report.luka-rescued':
    'Пелагея забирает Настю и замечает чужака на носилках.',
  'contract.ci.m1.stretcher-and-sword.01.report.nastya-only':
    'Пелагея прижимает дочь к себе и никак не может развязать на ней синий платок. — Живая, — повторяет она. — Живая.',
  'contract.ci.m1.stretcher-and-sword.01.report.luka-death-observed': lukaDeathObserved,
  'contract.ci.m1.stretcher-and-sword.01.report.luka-recruit-offer':
    'Через несколько дней Лука садится к вашему костру, не спрашивая, и кладёт меч на землю рукоятью к вам. — Домой мне дороги нет. А вам, я смотрю, люди нужны.',

  'contract.ci.m1.raider-standard.01.title': 'Знамя Харитона Обуха',
  'contract.ci.m1.raider-standard.01.brief':
    'У мельницы стоит банда Харитона Обуха под обрезанным житным знаменем. Принесите знамя. Головы не надо — знамя.',
  'contract.ci.m1.raider-standard.01.terms':
    'Их трое. У одного топор, у другого двуручный меч, третий стреляет из лука.',
  'contract.ci.m1.wolf-trail.01.title': 'Волчья тропа',
  'contract.ci.m1.wolf-trail.01.brief':
    'После сражения волки людей не боятся: наелись там, у брода. Принесите шкуру вожака — пусть все увидят.',
  'contract.hunt.payment-rule': 'Всю награду получает один отряд — тот, что принёс трофей.',
  'contract.hunt.helper-awaited': 'Отряд «{company}» ещё не готов к бою. Можно начать без него.',
  'contract.hunt.helper-ready': 'Отряд «{company}» готов к бою.',
  'contract.hunt.started-without-you':
    'Вас не дождались: бой начался без вашего отряда. Славы вы не потеряли.',
  'contract.lair.growing':
    'Если заказ никто не возьмёт, завтра придёт ещё один и награда вырастет.',
  'contract.lair.raids.band':
    'Больше к ним никто не придёт. Если заказ никто не возьмёт, {when} они ограбят поселение заказчика и уйдут.',
  'contract.lair.raids.pack':
    'Больше волков не станет. Если заказ никто не возьмёт, {when} стая зарежет скот в поселении заказчика и уйдёт.',
  'contract.lair.raids.boars':
    'Больше вепрей не придёт. Если заказ никто не возьмёт, {when} они вытопчут огороды в поселении заказчика и уйдут.',
  'contract.lair.raids.grave-beasts':
    'Больше их не станет. Если заказ никто не возьмёт, {when} звери зарежут скот в поселении заказчика и уйдут.',
  'contract.lair.raids.bear':
    'Если заказ никто не возьмёт, {when} медведь разорит кладовые в поселении заказчика и уйдёт.',
  'contract.lair.raids.bones':
    'Больше никто не встанет. Если заказ никто не возьмёт, {when} они сами лягут обратно в глину.',
  'contract.lair.open-reward':
    'Награда открыта для всех. Пока вы не вступили в бой, заказ может забрать другой отряд.',
  'contract.lair.taken': 'Заказ взял другой отряд. Пока он не в бою, вы можете забрать заказ себе.',
  'contract.lair.taken-over':
    'Ваш заказ перехватил другой отряд. Награда всё ещё открыта. Вернуть заказ можно у заказчика или на месте боя.',
  'contract.lair.free-again':
    'Заказ снова свободен, награда открыта. Возьмите его у заказчика или прямо на месте боя.',
  'contract.lair.fighting':
    'Там сейчас бьётся другой отряд. Если он проиграет, награда снова откроется.',
  'contract.lair.won': 'Другой отряд победил и забирает трофей. Этот заказ закрыт.',
  'contract.lair.grown':
    'Заказ не принят: пока вы договаривались, врагов стало больше. Прочтите новые условия.',
  'contract.lair.watches.wood-road':
    'Их люди ходят и по дороге между Березняком и Северным Двором. Победите здесь, и дорога освободится.',
  'contract.lair.watches.mill-road':
    'Их люди ходят и по дороге от Каменного Брода к Старой мельнице. Победите здесь, и дорога освободится.',
  'contract.lair.watches.river-road':
    'Их люди ходят и по полевой дороге к западу от Тихой Гати. Победите здесь, и дорога освободится.',
  'contract.lair.watches.grey-pack':
    'Ночью часть стаи ходит по лесу к югу от Старой мельницы. Победите здесь, и волки оттуда уйдут.',
  'contract.heavy.helper': 'Славой рискует только тот, кто взял заказ. Помощник её не теряет.',
  'contract.heavy.personal':
    'Это личный заказ: перехватить его нельзя, помочь может один отряд. До конца срока нужно победить, знамя можно принести и позже. Отказ отнимет 2 очка славы, опоздание 3, и здесь это запомнят.',
  'contract.heavy.changed':
    'Заказ не принят: пока вы договаривались, заказчик передумал. Прочтите новые условия.',
  'contract.heavy.unknown-company':
    'Заказ не принят: об отряде ещё мало слышали. Такую работу дают только известным отрядам.',
  'contract.heavy.distrust': 'Заказ не принят: вы слишком часто подводили здешних заказчиков.',
  'contract.heavy.war-siege':
    'Если победите до конца осады, это поможет полку как две посылки. Пока она идёт, другой полк вас не наймёт.',
  'contract.heavy.war-garrison':
    'После победы полк уйдёт из поселения. Пока идёт нынешняя осада, другой полк вас не наймёт.',
  'contract.heavy.expired': 'Срок вышел. За этот заказ уже не заплатят.',
  'contract.heavy.expiry-cost': 'Отряд потерял 3 очка славы, и заказчик помнит об опоздании.',
  'contract.heavy.leaving-costs': 'Отказ отнимет 2 очка славы, и заказчик это запомнит.',
  'contract.heavy.leaving-closes': 'Другим отрядам этот заказ уже не дадут.',
  'contract.ci.m1.mill-beast.01.title': 'Ночной зверь у мельницы',
  'contract.ci.m1.mill-beast.01.brief':
    'После сражения у брода оно и пришло. Раньше у мельницы только совы были. Там много закопано, неглубоко. Убейте его и принесите коготь.',
  'contract.ci.m1.whose-wolves.01.title': 'Чьи волки',
  'contract.ci.m1.whose-wolves.01.brief':
    'С осени у мостков в Тихой Гати держится стая. Задрали двух наших ярок. Сходите туда, перебейте волков. За шкуры заплачу.',
  'contract.ci.m1.whose-wolves.01.terms': 'В стае шесть волков.',
  'contract.ci.m1.whose-wolves.01.paid':
    'Кондрат долго щупает мех, пересчитывает шкуры и отдаёт деньги, не глядя на вас. — Шесть волков, — говорит он. — А овец было две.',
  'contract.ci.m1.whose-wolves.01.spared':
    '— Волков ему жалко, — говорит Кондрат. — А моих овец не жалко. Он отворачивается к амбару. — Работу ищите в другом месте.',
  'contract.ci.m1.whose-wolves.01.report.pack-killed': 'Кондрат заплатил за волчьи шкуры.',
  'contract.ci.m1.whose-wolves.01.report.pack-spared':
    'Вы рассказали Кондрату про Ефима. За волков он не заплатил.',
  'contract.ci.m1.whose-wolves.01.report.raid':
    'Через неделю над Тихой Гатью всю ночь звонил колокол. Утром на мостках нашли следы подкованных сапог.',

  'npc.city-watch-contact.kamenny-brod.01': 'Гордей Лапа, десятник стражи',
  'npc.kondrat-ovsyanik.severny-dvor.01': 'Кондрат Овсяник, староста Северного Двора',
  'npc.woodland-village-caller.bereznyak.01': 'Тихон Бортник, староста Березняка',
  'npc.woodland-village-caller.savva-krivonos.01': 'Савва Кривонос, сосед Тихона Бортника',
  'npc.local-warning-keeper.tikhaya-gat.01': 'Фрол Звонарь, смотритель Тихой Гати',
  'npc.northern-grain-hauler.severny-dvor.01': 'Ерёма, возчик Северного Двора',

  'person.cellar-captive.01': 'Демьян Перевозчик',
  'person.sidor': 'Сидор',
  'person.luka.01': 'Лука',
  'person.nastya.01': 'Настя',
  'person.lost-scout.01': 'Ивашка Рябой, ранен',
  'person.mill-worker.01': 'Сенька',
  'person.ostap': 'Остап',
} as const;

/** Additional scenes authored in Russian for the campaign. */
export const contractScenesRu: Readonly<Partial<Record<string, string>>> = {
  'contract.ci.m1.lost-scout.01.scene':
    'Гордей расправляет карту и прижимает край ладонью.\n— Вот броды. Ивашка бы сам вернулся. У него здесь мать.\n— Почему берег не обыскали?\n— С ворот людей не сниму. Дойдёте до воды, загляните в камыши.',
  'contract.ci.m1.lost-scout.01.terms': 'Принесите Ивашку живым в караульню Каменного Брода.',
  'contract.ci.m1.lost-scout.01.action.deliver': 'Передать Ивашку Гордею',
  'contract.ci.m1.lost-scout.01.finding.deliver':
    'Гордей подхватывает Ивашку под плечи. — Ногу придержите. Ивашка, это я. Дальше свои донесут.',
};
