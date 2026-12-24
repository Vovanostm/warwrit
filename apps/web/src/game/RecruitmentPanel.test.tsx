// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { PersonTraitsDto } from '@warwrit/protocol';
import { RecruitmentPanel } from './RecruitmentPanel.js';
import { companyRosterAttemptKey, readCompanyRosterAttempt } from './company-roster-attempt.js';

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  root = undefined;
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

it.each([
  { name: 'Василиса', appearance: 'W16', sex: undefined, portrait: 'W16' },
  { name: 'Ратко', appearance: undefined, sex: 'male', portrait: /^W(01S|05)$/ },
  { name: 'Старое предложение', appearance: undefined, sex: undefined, portrait: null },
])(
  'shows the known portrait for $name and retries the exact hire after remount',
  async ({ name, appearance, sex, portrait }) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const scope = { accountId: 'account-one', companyId: 'company-one' };
    let offers = [
      {
        offerId: 'offer-one',
        offerRevision: '1',
        characterId: 'recruit-1',
        name,
        appearance,
        sex,
        skills: [{ skillId: 'polearms', level: 5 }],
        aptitudes: [],
        health: { current: 100, maximum: 100 },
        stamina: { current: 100, maximum: 100 },
        conditions: [],
        signingQ: '50000000',
        dailyWageMilli: '12501',
        physician: false,
      },
    ];
    const postedBodies: string[] = [];
    const onRefresh = vi.fn();
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (input.includes('/company/recruits/')) return Response.json({ offers });
      if (input !== '/api/company/commands') throw new Error('Unexpected UI request');
      const body = String(init?.body);
      // The durable exact request must exist before transmission, not after failure.
      expect(readCompanyRosterAttempt(window.sessionStorage, scope, 'Recruit')?.body).toBe(body);
      expect(JSON.parse(body)).toHaveProperty('payload.signingQ', '50000000');
      postedBodies.push(body);
      if (postedBodies.length === 1) {
        offers = [];
        throw new Error('Lost reply; commit behavior is proven separately against PostgreSQL');
      }
      const command = JSON.parse(body) as { commandId: string };
      return Response.json({ commandId: command.commandId, ok: true, publicRevision: '8' });
    });
    container = document.createElement('div');
    document.body.append(container);
    const props = {
      apiBaseUrl: '/api',
      ...scope,
      characters: [],
      expectedPublicRevision: '7',
      siteId: 'kamenny-brod',
      onRefresh,
      onUnauthorized: vi.fn(),
    };
    root = createRoot(container);
    await act(async () => root?.render(<RecruitmentPanel {...props} />));
    const hire = [...container.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Нанять →',
    );
    expect(hire).toBeDefined();
    expect(container.textContent).toContain('жалованье 12,501 кр./день');
    const art = container.querySelector('.recruit-offer [data-art]')?.getAttribute('data-art');
    if (portrait) expect(art).toMatch(portrait);
    else expect(art).toBeUndefined();
    await act(async () => hire?.click());
    expect(postedBodies).toHaveLength(1);
    await act(async () => root?.unmount());
    root = createRoot(container);
    // A refreshed company revision must not replace the uncertain request's old revision.
    await act(async () =>
      root?.render(<RecruitmentPanel {...props} expectedPublicRevision="99" />),
    );
    expect(container.textContent).toContain('Свободных наёмников здесь нет.');
    const retry = [...container.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Повторить тот же найм',
    );
    expect(retry).toBeDefined();
    await act(async () => retry?.click());
    expect(postedBodies).toEqual([postedBodies[0], postedBodies[0]]);
    expect(window.sessionStorage.getItem(companyRosterAttemptKey(scope, 'Recruit'))).toBeNull();
    expect(container.textContent).toContain('Найм подтверждён.');
    expect(onRefresh).toHaveBeenCalledOnce();
  },
);

it('shows who can join from the refreshed roster even after the last offer disappears', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', async () => Response.json({ offers: [] }));
  const recruit = {
    characterId: 'recruit-1',
    name: 'Василиса',
    knownStatus: 'AVAILABLE' as const,
    nicknameTextKey: null,
    perkIds: [],
    inFieldParty: false,
    canJoinFieldParty: true,
  };
  const props = {
    apiBaseUrl: '/api',
    accountId: 'account-one',
    companyId: 'company-one',
    expectedPublicRevision: '8',
    siteId: 'kamenny-brod',
    onRefresh: vi.fn(),
    onUnauthorized: vi.fn(),
  };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root?.render(<RecruitmentPanel {...props} characters={[recruit]} />));
  expect(container.textContent).toContain('В резерве — Василиса.');
  expect(container.textContent).toContain('Присоединить к отряду');
  for (const change of [
    { inFieldParty: true },
    { fieldPartyFull: true },
    { knownStatus: 'OUT_OF_CONTACT' as const },
    { canJoinFieldParty: false },
  ]) {
    await act(async () =>
      root?.render(<RecruitmentPanel {...props} characters={[{ ...recruit, ...change }]} />),
    );
    expect(container.textContent).not.toContain('Присоединить к отряду');
  }
  await act(async () => root?.render(<RecruitmentPanel {...props} atCamp characters={[]} />));
  expect(container.textContent).toBe('');
});

it('shows the hidden side of a stranger after a paid tryout whose reply was lost', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const scope = { accountId: 'account-one', companyId: 'company-one' };
  const stranger = {
    offerId: 'offer-one',
    offerRevision: '1',
    characterId: 'recruit-1',
    name: 'Веда',
    sex: 'female',
    backgroundId: 'hunter',
    traits: {
      traitsAfter: { battles: 1, days: 3 },
      talentAfter: { battles: 3, days: 7 },
    } as PersonTraitsDto,
    tryoutQ: '12000000' as string | undefined,
    skills: [
      { skillId: 'archery', level: 6 },
      { skillId: 'defense', level: 2 },
    ],
    aptitudes: [],
    health: { current: 100, maximum: 100 },
    stamina: { current: 100, maximum: 100 },
    conditions: [],
    signingQ: '60000000',
    dailyWageMilli: '10000',
    physician: false,
  };
  let offer = stranger;
  let reply: 'refuse' | 'lose' | 'accept' = 'refuse';
  let eve = false;
  const posted: { body: string; type: string }[] = [];
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    if (input.includes('/company/recruits/'))
      return Response.json({ offers: [offer], ...(eve && { closedBeforeRaid: true }) });
    const body = String(init?.body);
    const command = JSON.parse(body) as { commandId: string; type: string };
    posted.push({ body, type: command.type });
    if (reply === 'lose') throw new Error('Lost reply');
    if (reply === 'refuse')
      return Response.json(
        {
          commandId: command.commandId,
          ok: false,
          code: 'INSUFFICIENT_FUNDS',
          publicRevision: '7',
        },
        { status: 409 },
      );
    offer = {
      ...stranger,
      traits: { traitIds: ['trait-fearful'], talent: { skillId: 'archery', stars: 3 } },
      tryoutQ: undefined,
    };
    return Response.json({ commandId: command.commandId, ok: true, publicRevision: '8' });
  });
  container = document.createElement('div');
  document.body.append(container);
  const panel = container;
  const button = (label: string) =>
    [...panel.querySelectorAll('button')].find((entry) => entry.textContent?.trim() === label);
  const facts = () =>
    [...panel.querySelectorAll('.person-traits li')].map((line) => line.textContent);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <RecruitmentPanel
        apiBaseUrl="/api"
        {...scope}
        characters={[]}
        expectedPublicRevision="7"
        siteId="bereznyak"
        onRefresh={vi.fn()}
        onUnauthorized={vi.fn()}
      />,
    ),
  );
  expect(facts()).toEqual(['Прошлое: охотница', 'Характер неизвестен']);
  expect(panel.textContent).toContain('Стрельба 6 · Защита 2');

  await act(async () => button('Проверить в деле · 12 кр.')?.click());
  expect(panel.textContent).toContain('в казне не хватает денег');

  reply = 'lose';
  await act(async () => button('Проверить в деле · 12 кр.')?.click());
  expect(button('Нанять →')?.disabled).toBe(true);
  reply = 'accept';
  await act(async () => button('Повторить ту же проверку')?.click());
  expect(posted.map(({ type }) => type)).toEqual(Array(3).fill('TryOutRecruit'));
  expect(posted[2]?.body).toBe(posted[1]?.body);
  expect(facts()).toEqual([
    'Прошлое: охотница',
    'Характер: пугливая (мораль в начале боя −10)',
    'Талант: стрельба ★★★ (опыт +100%)',
  ]);
  expect(panel.textContent).not.toContain('Проверить в деле');
  expect(button('Нанять →')?.disabled).toBe(false);

  // The day changed, and now the village waits for a raid.
  eve = true;
  reply = 'refuse';
  await act(async () => button('Нанять →')?.click());
  expect(panel.textContent).toContain('Завтра здесь ждут набега');
  expect(button('Нанять →')?.disabled).toBe(true);
});
