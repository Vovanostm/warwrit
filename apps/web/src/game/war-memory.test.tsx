import type { WarMemoryDto } from '@warwrit/protocol';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { CompanyWar, WarNews } from './WarMemory.js';

const text = (markup: string) => markup.replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ');
const memory: WarMemoryDto = {
  isFreshNews: true,
  pastSieges: [
    {
      siteId: 'severny-dvor',
      winner: 'polesye',
      freedBy: 'YOU',
      yourSide: 'zhitnoe',
      yourSteps: 3,
    },
    { siteId: 'tikhaya-gat', winner: 'zhitnoe' },
    { siteId: 'kamenny-brod' },
  ],
};

it('tells everybody who took what, and which duchy holds more at the end', () => {
  const news = text(renderToStaticMarkup(<WarNews memory={memory} />));
  expect(news).toContain('Северный Двор занял полесский полк, но вы его выбили.');
  expect(news).toContain('Тихую Гать занял житный полк. Каменный Брод не занял никто.');
  expect(news).toContain('Верх взяло Житное герцогство.');
  const [north, ...others] = memory.pastSieges;
  const stranger = [{ ...north!, freedBy: undefined }, ...others] as WarMemoryDto['pastSieges'];
  expect(
    text(renderToStaticMarkup(<WarNews memory={{ ...memory, pastSieges: stranger }} />)),
  ).toContain('Ни одно герцогство не взяло верх.');
  expect(renderToStaticMarkup(<WarNews memory={{ ...memory, isFreshNews: false }} />)).toBe('');
});

it('writes the war into the book of a company that took part, for good', () => {
  const book = text(
    renderToStaticMarkup(<CompanyWar memory={{ ...memory, isFreshNews: false }} />),
  );
  expect(book).toContain('В этой осаде вы помогли житному полку на 3 шага.');
  expect(book.match(/вы помогли/gu)).toHaveLength(1);
  const others = memory.pastSieges.slice(1);
  expect(renderToStaticMarkup(<CompanyWar memory={{ ...memory, pastSieges: others }} />)).toBe('');
});
