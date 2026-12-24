import type { SettlementSituationDto, SiegeDto } from '@warwrit/protocol';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { SettlementNews } from './SettlementNews.js';

const situations: readonly SettlementSituationDto[] = [
  { kind: 'EVE', siteId: 'tikhaya-gat', daysLeft: 1 },
  { kind: 'ROBBED', siteId: 'kamenny-brod', daysLeft: 2 },
];
const news = (siteId: string, heard = situations) =>
  renderToStaticMarkup(<SettlementNews situations={heard} siteId={siteId} />);

it('tells what happens here and what is heard from the other settlements', () => {
  const gat = news('tikhaya-gat');
  expect(gat).toContain('Завтра ждут набега');
  expect(gat).toContain('сегодня никто не уйдёт с вами');
  expect(gat).toContain('В Каменном Броде людям не хватает еды после набега');
  expect(news('kamenny-brod')).toContain(
    'дороже на четверть, ещё 2 игровых дня, считая сегодняшний',
  );
  expect(news('kamenny-brod', [{ ...situations[1]!, daysLeft: 1 }])).toContain(
    'до конца игрового дня',
  );
});

it('names who pays for help, here or in another settlement', () => {
  const letter = { kind: 'RECRUITERS', siteId: 'bereznyak', daysLeft: 3, helpFrom: 'bereznyak' };
  expect(news('bereznyak', [letter as SettlementSituationDto])).toContain(
    'Тихон здесь заплатит тому, кто поможет избавиться от вербовщиков.',
  );
  const fair = { kind: 'FAIR', siteId: 'bereznyak', daysLeft: 3, helpFrom: 'kamenny-brod' };
  const pays = 'Нил в Каменном Броде заплатит тому, кто отвезёт товар на ярмарку.';
  expect(news('bereznyak', [fair as SettlementSituationDto])).toContain(pays);
  expect(news('severny-dvor', [fair as SettlementSituationDto])).toContain(
    `В Березняке ярмарка. Все товары дешевле. ${pays}`,
  );
  expect(news('kamenny-brod', [fair as SettlementSituationDto])).toContain('Нил здесь заплатит');
});

it('stays silent where nobody brings news and when there are none', () => {
  expect(news('bereznyak', [])).toBe('');
  expect(news('porechye-atlas-site-06')).toBe('');
});

it('shows the scales of a siege, here and from afar, and where to help', () => {
  const siege: SiegeDto = {
    siteId: 'severny-dvor',
    deeds: { zhitnoe: 0, polesye: 0 },
    ahead: 'polesye',
    winner: 'polesye',
    parcelsFrom: { zhitnoe: 'kamenny-brod', polesye: 'bereznyak' },
    fightsFrom: { zhitnoe: 'kamenny-brod' },
    camps: { zhitnoe: { xFp: -48, zFp: 1111 }, polesye: { xFp: -437, zFp: 1123 } },
  };
  const war: readonly SettlementSituationDto[] = [
    { kind: 'SIEGE', siteId: 'severny-dvor', daysLeft: 4 },
    { kind: 'WAR_COMES', siteId: 'tikhaya-gat', daysLeft: 4 },
  ];
  const told = (siteId: string, change: Partial<SiegeDto> = {}) =>
    renderToStaticMarkup(
      <SettlementNews situations={war} siege={{ ...siege, ...change }} siteId={siteId} />,
    );
  const north = told('severny-dvor');
  expect(north).toContain('Если ничего не изменится, Северный Двор займёт полесский полк.');
  expect(north).toContain('За полесский полк можно поработать в Березняке: Тихон даст посылку.');
  expect(north).toContain(
    'За житный полк можно поработать в Каменном Броде: Нил даст посылку, Гордей наймёт на бой.',
  );
  expect(north).toContain('Отряды ещё никому не помогли.');
  expect(told('bereznyak', { fightsFrom: { polesye: 'bereznyak' } })).toContain(
    'можно поработать здесь: Тихон даст посылку или наймёт на бой.',
  );
  // Nobody signs on in Северный Двор and nobody sells gear there, so nothing is said of either.
  expect(north).not.toContain('никто не уйдёт с вами');
  expect(north).not.toContain('остальные товары');
  expect(north).toContain('Осада начнётся через 4 игровых дня');

  const city = told('kamenny-brod', { yourSide: 'zhitnoe', deeds: { zhitnoe: 3, polesye: 0 } });
  expect(city).toContain('Вы служите житному полку, пока идёт эта осада.');
  expect(city).toContain('Отряды уже помогли житному полку на 3 шага.');
  expect(city).toContain('можно поработать здесь: Нил даст посылку, Гордей наймёт на бой.');
  expect(city).not.toContain('Тихон');
  const idle = { parcelsFrom: {}, fightsFrom: {} };
  expect(told('kamenny-brod', { yourSide: 'zhitnoe', ...idle })).toContain(
    'Сегодня работы для него больше нет.',
  );
  const { winner: _, ...even } = siege;
  expect(
    renderToStaticMarkup(
      <SettlementNews
        situations={war}
        siege={{ ...even, deeds: { zhitnoe: 1, polesye: 0 }, ...idle }}
        siteId="bereznyak"
      />,
    ),
  ).toMatch(/Силы равны.*Сегодня всю работу уже разобрали/s);
});

it('names the regiment that holds a settlement and who can send it home', () => {
  const held = { kind: 'OCCUPIED', siteId: 'tikhaya-gat', daysLeft: 8, side: 'zhitnoe' } as const;
  expect(news('tikhaya-gat', [held])).toContain('Здесь стоит житный полк.');
  expect(news('tikhaya-gat', [held])).toContain('ещё 8 игровых дней, считая сегодняшний');
  expect(news('bereznyak', [{ ...held, helpFrom: 'kamenny-brod' }])).toContain(
    'Гордей в Каменном Броде заплатит тому, кто прогонит этот полк.',
  );
  const leaving = { ...held, kind: 'LEAVING', daysLeft: 3, helpFrom: 'kamenny-brod' } as const;
  expect(news('bereznyak', [leaving])).toContain(
    'Нил в Каменном Броде заплатит тому, кто доставит полку приказ уйти.',
  );
});
