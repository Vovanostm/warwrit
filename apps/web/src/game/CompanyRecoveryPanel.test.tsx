// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { CompanyRecoveryPanel } from './CompanyRecoveryPanel.js';
import { readCompanyRosterAttempt } from './company-roster-attempt.js';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';

let root: Root | undefined;
let container: HTMLDivElement | undefined;
afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('retains a lost assignment across remount and refuses an opposite order until exact retry', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const scope = { accountId: 'account-one', companyId: 'company-one' };
  const company: CompanySummaryDto = {
    companyId: scope.companyId,
    revision: '7',
    companyPresentation: null,
    leaderId: 'mora',
    runStatus: 'ACTIVE',
    characters: [
      {
        characterId: 'mora',
        name: 'Мора',
        nicknameTextKey: null,
        perkIds: [],
        knownStatus: 'AVAILABLE',
      },
    ],
  };
  const holdings: CompanyHoldingsDto = {
    cashQ: '0',
    wallets: [],
    items: [],
    fieldCamp: false,
    wagesOwedQ: '0',
    wagesDueQ: '0',
    people: [
      {
        characterId: 'mora',
        fallen: false,
        currentHealth: 17,
        currentMorale: 0,
        maximumHealth: 100,
        currentStamina: 80,
        maximumStamina: 100,
        conditions: ['severe-stable-wound', 'severe-stable-wound'],
        recovery: {
          assignment: 'FIELD',
          canRest: true,
          canReturnToField: false,
          forecast: { ticks: 57, food: { newRations: 0, sufficient: true } },
        },
      },
    ],
  };
  const onRefresh = vi.fn();
  const bodies: string[] = [];
  vi.stubGlobal('fetch', async (_input: string, init?: RequestInit) => {
    const body = String(init?.body);
    expect(readCompanyRosterAttempt(window.sessionStorage, scope, 'SetAssignment')?.body).toBe(
      body,
    );
    bodies.push(body);
    if (bodies.length === 1) throw new Error('lost reply');
    const command = JSON.parse(body) as { commandId: string };
    return Response.json({ commandId: command.commandId, ok: true, publicRevision: '8' });
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <CompanyRecoveryPanel
        accountId={scope.accountId}
        company={company}
        msPerTick={21600}
        holdings={holdings}
        onRefresh={onRefresh}
      />,
    ),
  );
  const button = (label: string) =>
    [...container!.querySelectorAll('button')].find(
      (entry) => entry.textContent?.trim() === label,
    )!;
  expect(container.textContent).toContain('Мораль 0 · возможна паника');
  expect(container.textContent).toContain('Разбейте лагерь');
  expect(container.textContent).toContain('Потребуется около 20 мин 31 с отдыха.');
  expect(container.textContent).toContain('Тяжёлая рана × 2');
  expect(container.textContent).toContain('Новых пайков потребуется на весь отряд — 0.');
  await act(async () => button('Назначить отдых').click());
  expect(bodies).toHaveLength(1);
  await act(async () => root?.unmount());
  root = createRoot(container);
  const recovering: CompanyHoldingsDto = {
    ...holdings,
    fieldCamp: true,
    people: holdings.people.map((person) => ({
      ...person,
      currentMorale: 20,
      recovery: {
        assignment: 'RECOVERY',
        canRest: false,
        canReturnToField: true,
        forecast: { ticks: 10, food: { newRations: 2, sufficient: false } },
      },
    })),
  };
  await act(async () =>
    root?.render(
      <CompanyRecoveryPanel
        accountId={scope.accountId}
        company={{ ...company, revision: '99' }}
        msPerTick={21600}
        holdings={recovering}
        onRefresh={onRefresh}
      />,
    ),
  );
  expect(container.textContent).toContain('Мораль 20 · возможна паника');
  expect(container.textContent).toContain('по 10 единиц морали за день');
  expect(container.textContent).not.toContain('Разбейте лагерь');
  expect(container.textContent).toContain('Осталось около 3 мин 36 с отдыха.');
  expect(container.textContent).toContain('Новых пайков потребуется на весь отряд — 2.');
  expect(container.textContent).toContain('Доступной еды на этот срок не хватит.');
  expect(button('Вернуть в строй').disabled).toBe(true);
  expect(container.textContent).toContain('Мора · назначить отдых');
  expect(container.textContent).toContain('отдых прервётся');
  await act(async () => button('Вернуть в строй').click());
  expect(bodies).toHaveLength(1);
  await act(async () => button('Повторить то же назначение').click());
  expect(bodies).toEqual([bodies[0], bodies[0]]);
  expect(JSON.parse(bodies[0]!)).toMatchObject({
    expectedPublicRevision: '7',
    payload: { characterId: 'mora', assignment: 'RECOVERY' },
  });
  expect(readCompanyRosterAttempt(window.sessionStorage, scope, 'SetAssignment')).toBeUndefined();
  expect(onRefresh).toHaveBeenCalledTimes(1);
  await act(async () => button('Вернуть в строй').click());
  expect(JSON.parse(bodies[2]!)).toMatchObject({
    expectedPublicRevision: '99',
    payload: { assignment: 'FIELD' },
  });
});

it('offers one trip to a known shared wallet site without auto-start or posting', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const company: CompanySummaryDto = {
    companyId: 'company-one',
    revision: '7',
    companyPresentation: null,
    leaderId: 'mora',
    runStatus: 'ACTIVE',
    characters: ['mora', 'zoya'].map((characterId) => ({
      characterId,
      name: characterId === 'mora' ? 'Мора' : 'Зоя',
      nicknameTextKey: null,
      perkIds: [],
      knownStatus: 'AVAILABLE' as const,
    })),
  };
  const holdings: CompanyHoldingsDto = {
    cashQ: '0',
    wallets: [],
    items: [],
    fieldCamp: false,
    wagesOwedQ: '0',
    wagesDueQ: '0',
    people: ['mora', 'zoya'].map((characterId) => ({
      characterId,
      fallen: false,
      currentHealth: 17,
      maximumHealth: 100,
      currentStamina: 80,
      maximumStamina: 100,
      conditions: ['severe-stable-wound', 'severe-stable-wound'],
      recovery: {
        assignment: 'FIELD' as const,
        canRest: false,
        canReturnToField: false,
        requiredWalletSiteId: 'kamenny-brod',
        forecast: { ticks: 57, food: { newRations: 0, sufficient: true } },
      },
    })),
  };
  const start = vi.fn();
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const render = (sites: Set<string>, currentSiteId = 'severny-dvor', people = holdings.people) =>
    act(async () =>
      root!.render(
        <CompanyRecoveryPanel
          accountId="account-one"
          company={company}
          holdings={{ ...holdings, people }}
          currentSiteId={currentSiteId}
          objectiveTravel={{ sites, start }}
          msPerTick={21600}
          onRefresh={() => {}}
        />,
      ),
    );
  const charted = new Set(['kamenny-brod']);
  await render(charted);
  expect(container.textContent?.split('Тяжёлая рана × 2')).toHaveLength(3);
  const travelButtons = () =>
    [...container!.querySelectorAll('button')].filter(
      (button) => button.textContent?.trim() === 'Выступить · Каменный Брод →',
    );
  expect(start).not.toHaveBeenCalled();
  expect(travelButtons()).toHaveLength(1);
  expect(container.textContent).toContain('Выносливость 80/100');
  await act(async () => travelButtons()[0]!.click());
  expect(start).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledWith('kamenny-brod');
  expect(fetchMock).not.toHaveBeenCalled();

  await render(new Set());
  expect(travelButtons()).toHaveLength(0);
  await render(charted, 'kamenny-brod');
  expect(travelButtons()).toHaveLength(0);
  await render(
    charted,
    'severny-dvor',
    holdings.people.map((person) => ({
      ...person,
      currentHealth: 100,
      conditions: [],
    })),
  );
  expect(container.textContent).toContain('Выносливость 80/100');
  expect(travelButtons()).toHaveLength(0);
  expect(start).toHaveBeenCalledOnce();
  expect(fetchMock).not.toHaveBeenCalled();
});
