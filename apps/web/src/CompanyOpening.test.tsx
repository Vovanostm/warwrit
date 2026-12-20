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
    startingAssets: { crowns: 900, signingCrowns: 50, rations: 30 },
    candidates: [
      { characterId: 'rell', templateId: 'front', name: 'Релл', sex: 'male' },
      { characterId: 'mora', templateId: 'reach', name: 'Мора', sex: 'female' },
    ],
    selection: { minCount: 1, maxCount: 2 },
    availability: { allCanonicalPlayerChoicesOpen: false },
  };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const render = (pendingAttempt: boolean) =>
    act(async () =>
      root?.render(
        <CompanyOpening
          opening={opening}
          accountId="account-one"
          pendingAttempt={pendingAttempt}
          onRetryPending={vi.fn()}
          onCreate={vi.fn()}
        />,
      ),
    );

  await render(false);
  const quote = () => [...container!.querySelectorAll('dd')].map((item) => item.textContent);
  expect(quote()).toEqual(['0 кр.', '900 кр.', '—']);
  const choices = container.querySelectorAll<HTMLInputElement>('.candidate-choice input');
  await act(async () => choices[0]?.click());
  expect(container.textContent).toContain('Вдвоём в бою лидерство не развить.');
  expect(container.textContent).toContain('Ещё одного бойца можно поискать в трактире.');
  expect(quote()).toEqual(['50 кр.', '850 кр.', 'на 15 дн.']);
  await act(async () => choices[1]?.click());
  expect(container.textContent).toContain('Если оба спутника атакуют в одном бою');
  expect(quote()).toEqual(['100 кр.', '800 кр.', 'на 10 дн.']);
  await act(async () => choices[0]?.click());
  expect(container.textContent).toContain('Вдвоём в бою лидерство не развить.');
  expect(container.textContent).not.toContain('Если оба спутника');
  expect(container.textContent).toContain('на вкладке «Путь» откройте «Снарядить отряд»');
  await render(true);
  expect(quote()).toEqual([]);
  expect(container.textContent).toContain('Повторить сохранение компании');
});
