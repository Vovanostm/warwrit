// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { CompanyOpeningOptionsResponseDto } from '@warwrit/protocol';
import { CompanyOpening } from './CompanyOpening.js';

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  root = undefined;
  container?.remove();
  container = undefined;
  vi.unstubAllGlobals();
});

it('explains the leadership trade-off and points to the Path equipment shortcut', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const opening: CompanyOpeningOptionsResponseDto['opening'] = {
    candidateSetId: 'options-one',
    companyId: 'company-one',
    origin: { id: 'origin-one', label: 'Начало' },
    culture: { id: 'north', label: 'Северяне' },
    homeland: { id: 'severny-dvor', label: 'Северный Двор' },
    familyStory: { id: 'no-present-kin', label: 'Без близких' },
    bannerId: 'banner-one',
    leaderDefaults: {
      sex: 'male',
      birthCultureId: 'north',
      birthplaceId: 'severny-dvor',
      originId: 'origin-one',
      speciesId: 'human',
      bornAt: '0',
    },
    startingAssets: {
      crowns: 900,
      signingCrowns: 50,
      rations: 30,
      dailyWageMilli: '10000',
      leaderGearIds: ['sword', 'shield'],
    },
    candidates: [
      {
        characterId: 'rell',
        templateId: 'front',
        name: 'Релл',
        sex: 'male',
        gearIds: ['sword', 'shield'],
      },
      { characterId: 'mora', templateId: 'reach', name: 'Мора', sex: 'female', gearIds: ['spear'] },
      { characterId: 'kest', templateId: 'support', name: 'Кест', sex: 'male' },
    ],
    selection: { minCount: 1, maxCount: 2 },
    availability: { allCanonicalPlayerChoicesOpen: false },
  };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const render = (pendingAttempt: boolean, offer = opening) =>
    act(async () =>
      root?.render(
        <CompanyOpening
          opening={offer}
          accountId="account-one"
          pendingAttempt={pendingAttempt}
          onRetryPending={vi.fn()}
          onCreate={vi.fn()}
        />,
      ),
    );

  await render(false);
  const quote = () => [...container!.querySelectorAll('dd')].map((item) => item.textContent);
  expect(container.querySelector('.opening-loadout')?.textContent).toContain('Меч · Щит');
  expect(container.textContent).toContain('+5 к защите');
  expect(container.textContent).toContain('Бьёт копьём на две клетки');
  expect(container.textContent).toContain('Умеет лечить раны');
  expect(quote()).toEqual(['0 кр.', '900 кр.', '0 кр.', '—']);
  const choices = container.querySelectorAll<HTMLInputElement>('.candidate-choice input');
  await act(async () => choices[0]?.click());
  expect(container.textContent).toContain('Вдвоём в бою лидерство не развить.');
  expect(container.textContent).toContain('Ещё одного бойца можно поискать в трактире.');
  expect(quote()).toEqual(['50 кр.', '850 кр.', '10 кр.', 'на 15 дн.']);
  await act(async () => choices[1]?.click());
  expect(container.textContent).toContain('Если оба спутника атакуют в одном бою');
  expect(quote()).toEqual(['100 кр.', '800 кр.', '20 кр.', 'на 10 дн.']);
  await act(async () => choices[0]?.click());
  expect(container.textContent).toContain('Вдвоём в бою лидерство не развить.');
  expect(container.textContent).not.toContain('Если оба спутника');
  expect(container.textContent).toContain('«Путь» → «Снарядить отряд»');
  expect(quote()).toEqual(['50 кр.', '850 кр.', '10 кр.', 'на 15 дн.']);
  const revised = {
    ...opening,
    startingAssets: { ...opening.startingAssets!, dailyWageMilli: '12501' },
  };
  await render(false, revised);
  expect(choices[1]?.checked).toBe(false);
  expect(container.textContent).toContain('12,501 кр. в день');
  await act(async () => choices[0]?.click());
  await act(async () => choices[1]?.click());
  expect(quote()).toEqual(['100 кр.', '800 кр.', '25,002 кр.', 'на 10 дн.']);
  await render(false, {
    ...opening,
    candidates: opening.candidates.map((candidate) => ({ ...candidate, gearIds: ['sword'] })),
    startingAssets: { crowns: 900, signingCrowns: 50, rations: 30 },
  });
  expect(container.textContent).not.toContain('+5 к защите');
  expect(container.textContent).not.toContain('Бьёт копьём');
  expect(quote()).toEqual(['0 кр.', '900 кр.', '—']);
  expect(container.textContent).not.toContain('Жалованье за день');
  expect(container.querySelector('.opening-loadout')).toBeNull();
  await render(true);
  expect(quote()).toEqual([]);
  expect(container.querySelector('.opening-loadout')).toBeNull();
  expect(container.textContent).toContain('Повторить сохранение компании');
});
