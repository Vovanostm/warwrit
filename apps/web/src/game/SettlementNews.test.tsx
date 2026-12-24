import type { SettlementSituationDto } from '@warwrit/protocol';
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
