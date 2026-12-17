import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { CompanySummaryDto } from '@warwrit/protocol';
import { FighterSkills } from './FighterSkills.js';

type Fighter = CompanySummaryDto['characters'][number];
const fighter: Fighter = {
  characterId: 'mora',
  name: 'Мора',
  nicknameTextKey: null,
  knownStatus: 'AVAILABLE',
  perkIds: [],
  skills: [
    { skillId: 'blades', level: 25 },
    { skillId: 'defense', level: 7 },
  ],
  lastBattlePractice: [
    { skillId: 'blades', levelBefore: 24, levelAfter: 25 },
    { skillId: 'defense', levelBefore: 7, levelAfter: 7 },
  ],
};
const render = (member: Fighter, fallen = false, inTown = false) =>
  renderToStaticMarkup(
    <FighterSkills
      fighter={member}
      fallen={fallen}
      active
      onVisitWatch={inTown ? () => {} : undefined}
    />,
  );

it('shows only observed levels, distinguishes practice from growth and never infers eligibility', () => {
  const html = render(fighter);
  expect(html).toContain('24 → 25');
  expect(html).toContain('практика без повышения уровня');
  expect(html).toContain('Каменный Брод');
  expect(html).not.toContain('<button');
  expect(html).not.toContain('Стрельба');
  expect(render({ ...fighter, skills: [] })).toBe('');
  expect(render({ ...fighter, skills: [{ skillId: 'leadership', level: 3 }] })).not.toContain(
    'Клинки',
  );
});

it('links to an offered choice and local teaching only for the appropriate state', () => {
  const candidate: Fighter = {
    ...fighter,
    perkChoices: [
      {
        skillId: 'blades',
        milestone: 25,
        perkId: 'blades-25-a',
        effect: { attribute: 'accuracy', value: 3 },
      },
    ],
  };
  const html = render(candidate, false, true);
  expect(html).toContain('Сравнить специализации');
  expect(html).toContain('Обучение → Караульня');
  expect(render(candidate, true, true)).not.toMatch(/<button|Последний бой/);
  expect(render({ ...fighter, knownStatus: 'OUT_OF_CONTACT' }, false, true)).not.toContain(
    'Обучение →',
  );
  expect(render({ ...fighter, perkIds: ['blades-25-b'] })).toContain('Выбрана инициатива');
});

it('reports the milestone in levels without exposing any choice from an older observation', () => {
  const { lastBattlePractice: _report, ...previous } = fighter;
  const html = render({ ...previous, skills: [{ skillId: 'blades', level: 18 }] });
  expect(html).toContain('Пройдено 18 из 25 уровней.');
  expect(html).not.toMatch(/Последний бой|Сравнить специализации|%/);
});
