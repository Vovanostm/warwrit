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
  expect(html).toContain('опыт получен, уровень прежний');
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
  const chosen = render({ ...fighter, perkIds: ['blades-25-b'] });
  expect(chosen).toContain('Выбрана инициатива.');
  expect(chosen).toContain('только с клинком в руках');
});

it('announces permanent technique offers in the modern roster, even alongside a passive fork', () => {
  const withTree = (member: Fighter) =>
    renderToStaticMarkup(
      <FighterSkills
        fighter={member}
        fallen={false}
        active
        onVisitWatch={undefined}
        onDevelop={() => undefined}
      />,
    );
  const technique = {
    skillId: 'defense',
    milestone: 3,
    perkId: 'v3-technique-shield-brace',
    effect: { attribute: 'shield-brace', value: 1 },
  } as const;
  const techniqueOnly = withTree({ ...fighter, perkChoices: [technique] });
  expect(techniqueOnly).toContain('Навыки · можно выбрать один приём навсегда');
  expect(techniqueOnly).toContain('Открыть выбор приёма');
  expect(techniqueOnly).not.toContain('Сравнить специализации');

  const mixed = withTree({
    ...fighter,
    perkChoices: [
      technique,
      {
        skillId: 'blades',
        milestone: 25,
        perkId: 'blades-25-a',
        effect: { attribute: 'accuracy', value: 3 },
      },
    ],
  });
  expect(mixed).toContain('Навыки · можно выбрать один приём навсегда');
  expect(mixed).toContain('Открыть выбор приёма');
  expect(mixed).not.toContain('Сравнить специализации');
});

it('reports the milestone in levels without exposing any choice from an older observation', () => {
  const { lastBattlePractice: _report, ...previous } = fighter;
  const html = render({ ...previous, skills: [{ skillId: 'blades', level: 18 }] });
  expect(html).toContain('Уровень 18');
  expect(html).toContain('На 25-м уровне можно выбрать точность или инициативу.');
  expect(html).not.toMatch(/Последний бой|Сравнить специализации|%/);
});

it('keeps skills with their levels across scrambled observations and preserves unknown rows', () => {
  const skills = [
    'leadership',
    'medicine',
    'defense',
    'archery',
    'future',
    'blades',
    'scholarship',
    'heavy',
    'polearms',
  ].map((skillId, level) => ({ skillId, level }));
  const html = render({ ...fighter, skills });
  const labels = [...html.matchAll(/<span>([^<]+)<\/span><span>Уровень (\d+)<\/span>/gu)].map(
    ([, name, level]) => [name, level],
  );
  expect(labels).toEqual([
    ['Клинки', '5'],
    ['Древковое оружие', '8'],
    ['Тяжёлое оружие', '7'],
    ['Стрельба', '3'],
    ['Защита', '2'],
    ['Лидерство', '0'],
    ['Медицина', '1'],
    ['Учёность', '6'],
    ['future', '4'],
  ]);
  expect(skills[0]?.skillId).toBe('leadership');
  expect(html).toContain('хотя бы двое его подчинённых.');
  expect(render(fighter)).not.toContain('Профессии');
});
