// @vitest-environment jsdom
import {
  COMPANY_GOALS,
  WORLD_EXPECTED_COMPANY_ID_HEADER,
  type CompanyGoalsDto,
} from '@warwrit/protocol';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import { CompanyGoals, GoalReminder } from './goals.js';

const offers = [
  { goalId: 'SURVIVORS', points: 5 },
  { goalId: 'WILD_LAIR', points: 10 },
  { goalId: 'FULL_PURSE', points: 20 },
] as const;
const fresh: CompanyGoalsDto = { offers, reached: [] };
const chosen: CompanyGoalsDto = {
  offers,
  reached: ['NIGHT_PACK'],
  current: { goalId: 'SURVIVORS', done: 1, needed: 2 },
};

const remind = (goals: CompanyGoalsDto | undefined) =>
  renderToStaticMarkup(<GoalReminder goals={goals} onOpen={() => undefined} />);

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  vi.unstubAllGlobals();
});

function show(goals: CompanyGoalsDto) {
  const onGoals = vi.fn();
  const host = document.createElement('div');
  root = createRoot(host);
  act(() => root!.render(<CompanyGoals companyId="ours" goals={goals} onGoals={onGoals} />));
  const press = async (text: string) => {
    const button = [...host.querySelectorAll('button')].find(
      (entry) => (entry.getAttribute('aria-label') ?? entry.textContent) === text,
    )!;
    await act(async () => button.click());
  };
  return { host, press, onGoals };
}

it('has words for every goal', () => {
  for (const goalId of COMPANY_GOALS) {
    const panel = renderToStaticMarkup(
      <CompanyGoals
        companyId="ours"
        goals={{ offers: [{ goalId, points: 5 }], reached: [goalId] }}
        onGoals={() => undefined}
      />,
    );
    expect(panel).toMatch(/Награда: 5 очков славы, прозвище «[А-Я][^»]+» и знак на знамени, [а-я]/);
    expect(panel).toMatch(/Вас зовут «[А-Я][^»]+»/);
  }
});

it('reminds of the goal on the way and says what the last one brought', () => {
  expect(remind(undefined)).toBe('');
  expect(remind(fresh)).toContain('У отряда пока нет цели.');
  expect(remind(chosen)).toContain('Цель отряда: вернуться всем, 1 из 2.');
  const reached = remind({ offers, reached: ['NIGHT_PACK', 'SURVIVORS'] });
  expect(reached).toContain('Достигнута цель «Вернуться всем». Вас зовут «Уцелевшие»');
  expect(reached).toContain('Выбрать цель →');
});

it('chooses one of three and tells the server which goal was on the screen', async () => {
  const calls: { readonly url: string; readonly init: RequestInit }[] = [];
  const answers = [
    { status: 200, body: { schemaVersion: 1, ok: true, goals: chosen } },
    { status: 409, body: { schemaVersion: 1, ok: false, goals: fresh } },
    { status: 500, body: { error: 'down' } },
  ];
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const { status, body } = answers.shift()!;
    return new Response(JSON.stringify(body), { status });
  });

  const first = show(fresh);
  expect(first.host.textContent).toContain('Выберите одну из трёх.');
  await first.press('Выбрать цель · Вернуться всем');
  expect(calls[0]!.url).toMatch(/\/company\/goal$/);
  expect(JSON.parse(String(calls[0]!.init.body))).toEqual({
    schemaVersion: 1,
    goalId: 'SURVIVORS',
    insteadOf: null,
  });
  expect(calls[0]!.init.headers).toMatchObject({ [WORLD_EXPECTED_COMPANY_ID_HEADER]: 'ours' });
  expect(first.onGoals).toHaveBeenCalledWith(chosen);
  act(() => root!.unmount());

  const next = show(chosen);
  expect(next.host.textContent).toContain('Вернуться всем · 1 из 2');
  expect(next.host.textContent).toContain('Выигранные бои и выполненная работа пропадут из счёта.');
  expect(next.host.textContent).toContain('На знамени: волчий клык.');
  await next.press('Пока без цели');
  expect(JSON.parse(String(calls[1]!.init.body))).toMatchObject({
    goalId: null,
    insteadOf: 'SURVIVORS',
  });
  expect(next.onGoals).toHaveBeenCalledWith(fresh);
  expect(next.host.textContent).toContain('Цели уже изменились.');
  await next.press('Выбрать цель · Далеко от дома');
  expect(next.host.textContent).toContain('Не удалось записать цель.');
});
