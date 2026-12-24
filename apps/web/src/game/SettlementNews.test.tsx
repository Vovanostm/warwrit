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
  expect(gat).toContain('В Каменном Броде разграбили кладовые');
  expect(news('kamenny-brod')).toContain('дороже на четверть, ещё 2 игровых дня');
  expect(news('kamenny-brod', [{ ...situations[1]!, daysLeft: 1 }])).toContain(
    'до конца игрового дня',
  );
});

it('stays silent where nobody brings news and when there are none', () => {
  expect(news('bereznyak', [])).toBe('');
  expect(news('porechye-atlas-site-06')).toBe('');
});
