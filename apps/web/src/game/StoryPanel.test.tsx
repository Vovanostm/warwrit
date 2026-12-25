// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { StoryCommandRequestDto, StoryReadResponseDto } from '@warwrit/protocol';
import { StoryPanel } from './StoryPanel.js';
import { lookup } from '../i18n/index.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const visitElder = vi.fn();
const commandId = '11111111-1111-4111-8111-111111111111';
const read = {
  schemaVersion: 1,
  missionId: 'sm.m1.cache-disclosure.01',
  definitionVersion: 1,
  availability: 'OFFERED',
  sceneId: 'S00',
  worldRevision: '2',
  companyRevision: '4',
  visibleLineIds: ['title', 'brief', '01', '02-others', 'accept', 'later', 'reward'],
  availableChoices: ['accept', 'defer'],
  journal: [],
  metActors: [],
  publicOutcome: null,
} satisfies StoryReadResponseDto;

let root: ReturnType<typeof createRoot> | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  visitElder.mockClear();
});

async function mount(onRefreshCompany = vi.fn(), onClose = vi.fn()) {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <StoryPanel
        scope={{ accountId: 'account-a', companyId: 'company-a' }}
        onRefreshCompany={onRefreshCompany}
        onVisitElder={visitElder}
        onClose={onClose}
      />,
    );
    await Promise.resolve();
  });
  return { onRefreshCompany, onClose };
}

async function reloadPanel() {
  act(() => root?.unmount());
  root = createRoot(host!);
  await act(async () => {
    root!.render(
      <StoryPanel
        scope={{ accountId: 'account-a', companyId: 'company-a' }}
        onRefreshCompany={() => {}}
        onVisitElder={visitElder}
        onClose={() => {}}
      />,
    );
    await Promise.resolve();
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('renders only server-visible lines and stores the exact command before posting', async () => {
  const posted: RequestInit[] = [];
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'POST') posted.push(init);
    return new Response(JSON.stringify(read), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  expect(host!.textContent).toContain('Парень вернулся. Теперь бы узнать, кто Обуху место назвал.');
  expect(host!.textContent).not.toContain('Я, Сенька, Улита Ткачиха. Больше никто.');
  expect(host!.querySelector('.story-portrait')).toBeNull();
  expect(host!.querySelector('.story-line strong')?.textContent).toBe('Кондрат');
  expect(host!.querySelector('.story-line .npc-portrait img')?.getAttribute('src')).toContain(
    'kondrat-ovsyanik-v1.webp',
  );
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  const request = JSON.parse(posted[0]!.body as string) as StoryCommandRequestDto;
  expect(request.command).toEqual({ type: 'ACCEPT' });
  const stored = JSON.parse(
    sessionStorage.getItem('warwrit:story-attempt:v1:account-a:company-a')!,
  );
  expect(stored.body).toBe(JSON.stringify(request));
});

it('keeps Kondrat’s grey patch answer visible with follow-up and repeat choices', async () => {
  const projection = {
    ...read,
    sceneId: 'S01',
    visibleLineIds: ['sacks', '01', '02', 'tax'],
    availableChoices: ['ask-sacks', 'ask-tax', 'open-accusation'],
    journal: [
      {
        factId: 'F01',
        source: { kind: 'ACTOR', actorId: 'KONDRAT' },
        sceneId: 'S01',
        choiceId: 'ask-sacks',
        sourceEventId: 'event-01',
        learnedAtTick: '5',
      },
    ],
  } satisfies StoryReadResponseDto;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(projection)));
  await mount();

  const dialogue = [...host!.querySelectorAll('.story-line')].map((line) => line.textContent);
  expect(dialogue[0]).toContain('Что Улита чинила?');
  expect(dialogue[1]).toContain('Мешки рваные. На одном у горловины серая заплата.');
  const freshChoices = [...host!.querySelectorAll('.story-choices')][0]!;
  expect([...freshChoices.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
    'Сборщики опять придут?',
    'Назвать имя Кондрату.',
  ]);
  const repeats = host!.querySelector<HTMLDetailsElement>('.story-repeat');
  expect(repeats?.open).toBe(false);
  expect(repeats?.querySelector('button')?.textContent).toBe('Что Улита чинила?');
});

it('rechecks a locked scene once at dawn and waits for the server to open it', async () => {
  const locked = { ...read, availability: 'NOT_YET_AVAILABLE' };
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json(locked))
    .mockResolvedValueOnce(Response.json(locked))
    .mockResolvedValueOnce(Response.json(read));
  vi.stubGlobal('fetch', get);
  host = document.createElement('div');
  root = createRoot(host);
  const render = (lightPhase: 'DAY' | 'NIGHT') =>
    act(async () =>
      root!.render(
        <StoryPanel
          scope={{ accountId: 'account-a', companyId: 'company-a' }}
          lightPhase={lightPhase}
          onRefreshCompany={() => {}}
          onVisitElder={visitElder}
          onClose={() => {}}
        />,
      ),
    );
  await render('NIGHT');
  await render('DAY');
  await render('DAY');
  expect(get).toHaveBeenCalledTimes(2);
  expect(host.querySelector('.story-choices')).toBeNull();
  await act(async () => host!.querySelector<HTMLButtonElement>('.story-retry')!.click());
  expect(host.textContent).toContain('Расспросить троих.');
  await render('NIGHT');
  await render('DAY');
  expect(get.mock.calls.map(([url]) => url)).toEqual(['/api/story', '/api/story', '/api/story']);
});

it('keeps a locked story neutral and separate from a failed network check', async () => {
  const locked = {
    ...read,
    availability: 'NOT_YET_AVAILABLE',
    visibleLineIds: ['title', 'brief', '01', 'accept'],
    availableChoices: ['accept'],
  } satisfies StoryReadResponseDto;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(locked))));
  await mount();
  expect(host!.querySelector('.story-header h3')!.textContent).toBe('История у Кондрата');
  expect(host!.textContent).toContain('Загляните к Кондрату на рассвете.');
  expect(host!.textContent).not.toContain('К старосте в дом');
  expect(host!.textContent).not.toContain('Кто выдал тайник');
  expect(host!.textContent).not.toContain('О зерне у мельницы знали трое.');
  expect(host!.querySelector('.story-choices')).toBeNull();

  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  await reloadPanel();
  expect(host!.querySelector('.story-header h3')!.textContent).toBe('История у Кондрата');
  expect(host!.textContent).toContain('Не удалось проверить историю. Повторите запрос.');
  expect(host!.textContent).not.toContain('К старосте в дом');
  expect(host!.textContent).not.toContain('Загляните к Кондрату на рассвете.');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
  await act(async () => host!.querySelector<HTMLButtonElement>('.story-retry')!.click());
  expect(host!.textContent).toContain('«Когда молчит мельница»');
  const elder = [...host!.querySelectorAll('button')].find(
    (button) => button.textContent === 'К старосте в дом →',
  );
  expect(elder).toBeDefined();
  await act(async () => elder!.click());
  expect(visitElder).toHaveBeenCalledOnce();
  expect(host!.textContent).not.toContain('Кто выдал тайник');
  expect(host!.querySelector('.story-retry')).toBeNull();
});

it("asks who is groaning before referring to Ulita's son", async () => {
  const ulita = {
    ...read,
    sceneId: 'S03',
    visibleLineIds: ['01', 'enter', '02', '02-sound'],
    availableChoices: ['ask-son'],
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(ulita))));
  await mount();
  expect(host!.textContent).toContain('За дверью стонут.');
  expect(host!.querySelector('.story-choices button')!.textContent).toBe('Кто у тебя стонет?');
  expect(host!.textContent).not.toContain('Когда он вернулся?');
  expect(host!.textContent).not.toContain('Сын. Петрусь.');
});

it('names every accusation and the proven confirmation from the active scene', async () => {
  const accusation = {
    ...read,
    sceneId: 'S07',
    visibleLineIds: ['01', 'proof', 'senka', 'kondrat', 'wait'],
    availableChoices: ['accuse-ulita', 'accuse-senka', 'accuse-kondrat', 'wait'],
  };
  const confirmation = {
    ...accusation,
    visibleLineIds: ['warn-proof', 'commit-proof', 'back'],
    availableChoices: ['confirm', 'back'],
  };
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(accusation)))
    .mockResolvedValueOnce(new Response(JSON.stringify(confirmation)));
  vi.stubGlobal('fetch', fetchMock);
  await mount();
  const labels = [...host!.querySelectorAll('.story-choices button')].map(
    (button) => button.textContent,
  );
  expect(labels).toEqual([
    'Улита. Рассказать о мешке и сделке.',
    'Сенька назвал Обуху тайник.',
    'Кондрат, ты сам назвал Обуху тайник.',
    'Ещё расспросим.',
  ]);
  await reloadPanel();
  expect(host!.querySelector('.story-choices button')!.textContent).toBe('Рассказать Кондрату.');
});

it.each([
  ['S00', 'defer', 'DEFER'],
  ['S07', 'wait', 'RETURN'],
] as const)('leaves %s without naming anyone', async (sceneId, choice, type) => {
  const scene = { ...read, sceneId, availableChoices: [choice], visibleLineIds: [] };
  const result =
    type === 'DEFER'
      ? read
      : {
          ...read,
          sceneId: 'S01',
          visibleLineIds: ['sacks'],
          availableChoices: ['ask-sacks'],
        };
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(scene))
    .mockResolvedValueOnce(
      Response.json({
        schemaVersion: 1,
        commandId,
        ok: true,
        story: result,
        rewardPaidQ: null,
      }),
    );
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  vi.stubGlobal('fetch', fetchMock);
  const { onClose } = await mount();
  await act(async () => host!.querySelector<HTMLButtonElement>('.story-choices button')!.click());
  expect(JSON.parse(fetchMock.mock.calls[1]![1].body).command).toEqual({ type });
  if (type === 'DEFER') expect(onClose).toHaveBeenCalledOnce();
  else expect(host!.textContent).toContain('Что Улита чинила?');
});

it('keeps a damaged answer visible instead of sending the player back to the mill', async () => {
  sessionStorage.setItem('warwrit:story-attempt:v1:account-a:company-a', '{');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 })));
  await mount();
  expect(host!.textContent).toContain('Сохранённый запрос повреждён');
  expect(host!.textContent).not.toContain('К старосте в дом');
});

it('keeps a damaged saved answer blocked with a visible explanation after reading the scene', async () => {
  const key = 'warwrit:story-attempt:v1:account-a:company-a';
  sessionStorage.setItem(key, '{');
  const fetchMock = vi.fn().mockResolvedValueOnce(Response.json(read));
  vi.stubGlobal('fetch', fetchMock);
  await mount();
  expect(host!.textContent).toContain('Сохранённый запрос повреждён');
  expect(host!.querySelector<HTMLButtonElement>('.story-choices button')!.disabled).toBe(true);
  expect(host!.querySelector('.story-retry')).toBeNull();
  expect(sessionStorage.getItem(key)).toBe('{');
  expect(fetchMock).toHaveBeenCalledOnce();
});

it('keeps an unknown response pending and retries the same body', async () => {
  const wrong = new Response(
    JSON.stringify({ schemaVersion: 1, commandId: 'different', ok: true }),
    { status: 200 },
  );
  const accepted = new Response(
    JSON.stringify({
      schemaVersion: 1,
      commandId,
      ok: true,
      story: { ...read, sceneId: 'S01', availableChoices: [] },
      rewardPaidQ: null,
    }),
    { status: 200 },
  );
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(new Response(JSON.stringify(read), { status: 200 }))
    .mockResolvedValueOnce(wrong)
    .mockResolvedValueOnce(new Response(JSON.stringify(read), { status: 200 }))
    .mockResolvedValueOnce(accepted);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  const savedBody = JSON.parse(
    sessionStorage.getItem('warwrit:story-attempt:v1:account-a:company-a')!,
  ).body;
  expect(host!.textContent).toContain('Ответ сервера неизвестен');
  expect(host!.querySelectorAll('.story-status')).toHaveLength(1);
  expect(host!.querySelector<HTMLButtonElement>('.story-choices button')!.disabled).toBe(true);
  await reloadPanel();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-retry')!.click();
    await Promise.resolve();
  });
  expect(fetchMock.mock.calls[1]![1]!.body).toBe(savedBody);
  expect(fetchMock.mock.calls[3]![1]!.body).toBe(savedBody);
  expect(sessionStorage.getItem('warwrit:story-attempt:v1:account-a:company-a')).toBeNull();
});

it('keeps the offer actionable after an insufficient-funds rejection', async () => {
  const rejected = new Response(
    JSON.stringify({
      schemaVersion: 1,
      commandId,
      ok: false,
      code: 'INSUFFICIENT_FUNDS',
      story: null,
    }),
    { status: 409 },
  );
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(new Response(JSON.stringify(read), { status: 200 }))
    .mockResolvedValueOnce(rejected)
    .mockResolvedValueOnce(new Response(JSON.stringify(read), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  expect(host!.textContent).toContain(
    'У Кондрата сейчас не хватает денег для выплаты. Дело остаётся открытым.',
  );
  expect(host!.querySelector<HTMLButtonElement>('.story-choices button')!.disabled).toBe(false);
  expect(sessionStorage.getItem('warwrit:story-attempt:v1:account-a:company-a')).toBeNull();
});

it('removes the refused scene while refreshing and shows the mill prerequisite on 404', async () => {
  const delayedPrerequisite = deferred<Response>();
  const rejected = Response.json(
    { schemaVersion: 1, commandId, ok: false, code: 'INSUFFICIENT_FUNDS', story: null },
    { status: 409 },
  );
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json(read))
    .mockResolvedValueOnce(rejected)
    .mockReturnValueOnce(delayedPrerequisite.promise);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  expect(host!.querySelector('.story-choices')).toBeNull();
  expect(host!.textContent).toContain(lookup('story.sm.m1.cache-disclosure.01.ui.loading'));
  await act(async () => {
    delayedPrerequisite.resolve(new Response(null, { status: 404 }));
    await Promise.resolve();
  });
  expect(host!.textContent).toContain(lookup('story.sm.m1.cache-disclosure.01.ui.prerequisite'));
  expect(host!.textContent).not.toContain('У Кондрата сейчас не хватает денег');
  expect(host!.querySelector('.story-choices')).toBeNull();
});

it('shows the read error and retry after a refused command cannot refresh offline', async () => {
  const rejected = Response.json(
    { schemaVersion: 1, commandId, ok: false, code: 'INSUFFICIENT_FUNDS', story: null },
    { status: 409 },
  );
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json(read))
    .mockResolvedValueOnce(rejected)
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  expect(host!.textContent).toContain('Не удалось проверить историю. Повторите запрос.');
  expect(host!.textContent).not.toContain('К старосте в дом');
  expect(host!.textContent).not.toContain('У Кондрата сейчас не хватает денег');
  expect(host!.querySelector('.story-retry')?.textContent).toBe(
    lookup('story.sm.m1.cache-disclosure.01.ui.retry-read'),
  );
  expect(host!.querySelector('.story-choices')).toBeNull();
});

it('does not let a late initial read overwrite an accepted pending command retry', async () => {
  const delayedInitialRead = deferred<Response>();
  const request: StoryCommandRequestDto = {
    schemaVersion: 1,
    commandId,
    expectedWorldRevision: '2',
    expectedCompanyRevision: '4',
    command: { type: 'ACCEPT' },
  };
  const acceptedStory = {
    ...read,
    sceneId: 'S01',
    visibleLineIds: ['sacks'],
    availableChoices: ['ask-sacks'],
  } satisfies StoryReadResponseDto;
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockReturnValueOnce(delayedInitialRead.promise)
    .mockResolvedValueOnce(
      Response.json({
        schemaVersion: 1,
        commandId,
        ok: true,
        story: acceptedStory,
        rewardPaidQ: null,
      }),
    );
  vi.stubGlobal('fetch', fetchMock);
  sessionStorage.setItem(
    'warwrit:story-attempt:v1:account-a:company-a',
    JSON.stringify({
      scope: { accountId: 'account-a', companyId: 'company-a' },
      body: JSON.stringify(request),
    }),
  );
  await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-retry')!.click();
    await Promise.resolve();
  });
  expect(host!.textContent).toContain('Что Улита чинила?');
  await act(async () => {
    delayedInitialRead.resolve(Response.json(read));
    await Promise.resolve();
  });
  expect(host!.textContent).toContain('Что Улита чинила?');
  expect(host!.textContent).not.toContain('Парень вернулся. Теперь бы узнать');
});

it('refreshes the actionable projection after a stale revision', async () => {
  const current = {
    ...read,
    sceneId: 'S01',
    worldRevision: '3',
    companyRevision: '5',
    visibleLineIds: ['sacks'],
    availableChoices: ['ask-sacks'],
  };
  const rejected = new Response(
    JSON.stringify({
      schemaVersion: 1,
      commandId,
      ok: false,
      code: 'STALE_REVISION',
      story: current,
    }),
    { status: 409 },
  );
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(new Response(JSON.stringify(read), { status: 200 }))
    .mockResolvedValueOnce(rejected);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  expect(host!.textContent).toContain('Состояние истории изменилось');
  expect(host!.textContent).toContain('Что Улита чинила?');
  expect(host!.querySelector('.story-choices')?.textContent).toContain('Что Улита чинила?');
});

it('shows the accusation warning before sending the explicit confirmation', async () => {
  const pending = {
    ...read,
    sceneId: 'S07',
    visibleLineIds: ['warn-senka', 'commit', 'back'],
    availableChoices: ['confirm', 'back'],
  };
  const ending = {
    ...pending,
    availability: 'CLOSED',
    sceneId: 'E02',
    visibleLineIds: ['01', '02', 'journal-E02-without-F11'],
    availableChoices: [],
  };
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(new Response(JSON.stringify(pending), { status: 200 }))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ schemaVersion: 1, commandId, ok: true, story: ending, rewardPaidQ: null }),
        { status: 200 },
      ),
    );
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  await mount();
  expect(host!.querySelector('[role="alert"]')?.textContent).toContain(
    'Ответ закроет дело для всех компаний. Обвинение Сеньки не доказано',
  );
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  const body = JSON.parse(fetchMock.mock.calls[1]![1]!.body as string) as StoryCommandRequestDto;
  expect(body.command).toEqual({ type: 'CONFIRM' });
});

it.each([
  [
    'E02',
    'journal-E02-without-F11',
    ['Вы', 'Сенька', 'Кондрат', 'Сенька', 'Кондрат', 'Сенька', 'Кондрат', '', ''],
  ],
  [
    'E03',
    'journal-E03',
    ['Вы', 'Кондрат', 'Кондрат', 'Кондрат', 'Сенька', 'Кондрат', 'Сенька', '', ''],
  ],
] as const)(
  'renders the %s dialogue in order before its separate journal',
  async (sceneId, summary, speakers) => {
    const lines = ['01', '02', '03', '04', '05', '06', '07', '08', '09'];
    const ending = {
      ...read,
      availability: 'CLOSED',
      sceneId,
      visibleLineIds: [...lines, summary],
      availableChoices: [],
    } satisfies StoryReadResponseDto;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(ending)),
    );
    await mount();
    const rendered = [...host!.querySelectorAll('.story-lines .story-line')];
    expect(rendered.map((line) => line.querySelector('strong')?.textContent ?? '')).toEqual(
      speakers,
    );
    expect(rendered.map((line) => line.textContent)).toEqual(
      lines.map(
        (id, index) => speakers[index] + lookup(`story.${read.missionId}.${sceneId}.${id}`)!,
      ),
    );
    const journal = host!.querySelector<HTMLDetailsElement>('.story-journal');
    expect(journal?.open).toBe(true);
    expect(journal?.querySelector('.story-public-note')?.textContent).toBe(
      lookup(`story.${read.missionId}.${sceneId}.${summary}`),
    );
    expect(host!.querySelector('.story-choices')).toBeNull();
  },
);

it('attributes both late-visitor lines to Kondrat and offers no work or evidence', async () => {
  const observer = {
    ...read,
    availability: 'CLOSED',
    sceneId: 'LATE',
    visibleLineIds: ['L-E03', 'E03-02', 'journal-E03'],
    availableChoices: [],
    publicOutcome: {
      endingId: 'E03',
      accusedActor: 'KONDRAT',
      consequences: {
        senka: 'LEAVES_VOLUNTARILY',
        kondratTrust: 'LOSES_TRUST_IN_FINISHING_COMPANY',
        ulitaGrainWork: 'UNCHANGED',
      },
      isFinishingCompany: false,
    },
  } satisfies StoryReadResponseDto;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(observer)),
  );
  await mount();
  const dialogue = [...host!.querySelectorAll('.story-lines .story-line')];
  expect(dialogue.map((line) => line.textContent)).toEqual([
    'КондратМеня та компания обвинила. Ничего не доказали, ещё платы ждали. Больше с ними дел не веду.',
    'КондратСенька сам ушёл к броду. Другого работника искать надо.',
  ]);
  for (const line of dialogue) {
    expect(line.querySelector('strong')?.textContent).toBe('Кондрат');
    expect(line.querySelector('img')?.getAttribute('src')).toContain('kondrat-ovsyanik-v1.webp');
  }
  expect(host!.querySelector('.story-journal li')?.textContent).toBe(
    'Компания не доказала обвинение Кондрата. Сенька ушёл сам; Кондрат ищет работника.',
  );
  expect(host!.querySelectorAll('.story-journal li')).toHaveLength(1);
  expect(host!.querySelector('.story-choices')).toBeNull();
});

it('refreshes company holdings only after the server confirms the paid outcome', async () => {
  const ending = {
    ...read,
    availability: 'CLOSED',
    sceneId: 'E01',
    visibleLineIds: ['01', 'ask', '02'],
    availableChoices: [],
  };
  const fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(new Response(JSON.stringify(read), { status: 200 }))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          schemaVersion: 1,
          commandId,
          ok: true,
          story: ending,
          rewardPaidQ: '40000000',
        }),
        { status: 200 },
      ),
    );
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('crypto', { randomUUID: () => commandId });
  const { onRefreshCompany } = await mount();
  await act(async () => {
    host!.querySelector<HTMLButtonElement>('.story-choices button')!.click();
    await Promise.resolve();
  });
  expect(onRefreshCompany).toHaveBeenCalledTimes(1);
  expect(host!.textContent).toContain('Получено: 40 кр.');
});
