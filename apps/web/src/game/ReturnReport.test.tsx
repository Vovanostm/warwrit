// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { ReturnReport } from './ReturnReport.js';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const scopeA = { accountId: 'account-a', companyId: 'company-a' };
const companyCharacters = [{ characterId: 'fighter-a', name: 'Мора' }];
const report = (reportId = 'report-a') => ({
  schemaVersion: 1,
  reportId,
  fromTick: '1000',
  toTick: '3000',
  elapsedCampaignTicks: '2000',
  elapsedDays: '2',
  rationsConsumed: '5',
  includesLateFoodSettlement: true,
  earliestFoodFromTick: '500',
  wages: { accruedQ: '2500000', paidQ: '1000000', currentOwedQ: '500000' },
  debt: { currentQ: '700000' },
  events: [
    { type: 'NicknameAccepted', atTick: '1500', subjectIds: ['fighter-a'] },
    { type: 'FutureEvent', atTick: '2000', subjectIds: ['private-character-id'] },
  ],
  canonicalLedger: { secret: 'do-not-render' },
});

let root: Root | undefined;
let container: HTMLDivElement | undefined;

function mount(scope = scopeA, ended = false) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  return act(async () =>
    root?.render(
      <ReturnReport scope={scope} companyRunEnded={ended} companyCharacters={companyCharacters} />,
    ),
  );
}

function button(name: string) {
  const match = [...container!.querySelectorAll('button')].find(
    (entry) => entry.textContent?.trim() === name,
  );
  if (!match) throw new Error(`Missing button: ${name}`);
  return match;
}

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.unstubAllGlobals();
});

it('shows no report when the server returns null and never acknowledges on read', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    calls.push(input);
    return Response.json({ report: null });
  });

  await mount();

  expect(container?.querySelector('[role="dialog"]')).toBeNull();
  expect(calls).toEqual(['/api/company/return-report']);
});

it('tells of the fights on the road without the player', async () => {
  const battle = { atTick: '1200', wolves: true, won: true, taken: 3, walkedTo: 'tikhaya-gat' };
  const roadBattles = [
    battle,
    { ...battle, wolves: false, won: false, taken: 0, walkedTo: null },
    { ...battle, taken: 0, walkedTo: 'unknown-place' },
  ];
  vi.stubGlobal('fetch', async () => Response.json({ report: { ...report(), roadBattles } }));
  await mount();
  const [heading, fights] = [...container!.querySelectorAll('.return-report-events')][0]!.children;
  expect(heading?.textContent).toBe('В дороге');
  expect([...fights!.children].map(({ textContent }) => textContent)).toEqual([
    'Бой на дороге с волками: бойцы победили без вас. Взяли трофеев: 3. Потом пошли дальше, цель — Тихая Гать.',
    'Бой на дороге с вооружёнными людьми: бойцы отступили без вас. Остались на месте боя.',
    'Бой на дороге с волками: бойцы победили без вас. Потом пошли дальше.',
  ]);
});

it('refuses a road fight that it cannot read', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ report: { ...report(), roadBattles: [{ atTick: '1200', won: true }] } }),
  );
  await mount();
  expect(container?.textContent).toContain('Не удалось получить сводку');
});

it('accepts canonical large amounts and a report with more than two hundred events', async () => {
  const value = report();
  value.wages.accruedQ = '9'.repeat(100);
  value.events = Array.from({ length: 201 }, () => ({
    type: 'NicknameAccepted',
    atTick: '1500',
    subjectIds: ['fighter-a'],
  }));
  vi.stubGlobal('fetch', async () => Response.json({ report: value }));
  await mount();
  expect(container?.querySelectorAll('.return-report-events li')).toHaveLength(201);
  expect(container?.textContent).not.toContain('Не удалось получить сводку');
  expect(button('Закрыть сводку')).toBeDefined();
});

it('keeps malformed untrusted amounts out of money formatting', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ report: { ...report(), wages: { ...report().wages, accruedQ: 'NaN' } } }),
  );

  await mount();

  expect(container?.textContent).toContain('Не удалось получить сводку');
  expect(container?.textContent).not.toContain('NaN');
  expect(container?.textContent).toContain('Повторить запрос');
});

it.each([
  {
    instanceId: 'ci.m1.empty-watch-record.01',
    outcome: 'PROKOP_HANDED_OVER',
    text: 'Мешок отдали Евсею. Прокоп под замком.',
  },
  {
    instanceId: 'ci.m1.empty-watch-record.01',
    outcome: 'PROOF_DESTROYED',
    text: 'Мешок бросили в реку. Деньги остались в казне, шалаши стоят.',
  },
  {
    instanceId: 'ci.m1.empty-watch-record.01',
    outcome: 'REFUGEE_CAMP_REMOVED',
    text: 'Шалаши убрали через два дня.',
  },
  {
    instanceId: 'ci.m1.empty-watch-record.01',
    outcome: 'OLD_FORD_REVEALED',
    text: 'Через несколько дней Прокоп рассказал о старом броде у ив.',
  },
  {
    instanceId: 'ci.m1.stretcher-and-sword.01',
    outcome: 'LUKA_RESCUED',
    text: 'Пелагея забирает Настю и замечает чужака на носилках.',
  },
  {
    instanceId: 'ci.m1.stretcher-and-sword.01',
    outcome: 'NASTYA_ONLY',
    text: 'Пелагея прижимает дочь к себе',
  },
  {
    instanceId: 'ci.m1.stretcher-and-sword.01',
    outcome: 'LUKA_DEATH_OBSERVED',
    text: 'В кустах у дороги к броду вы находите Луку мёртвым. Меч он так и не выпустил.',
  },
  {
    instanceId: 'ci.m1.stretcher-and-sword.01',
    outcome: 'LUKA_RECRUIT_OFFER',
    text: 'Домой мне дороги нет.',
  },
  {
    instanceId: 'ci.m1.whose-wolves.01',
    outcome: 'WOLVES_PACK_KILLED',
    text: 'Кондрат заплатил за волчьи шкуры.',
  },
  {
    instanceId: 'ci.m1.whose-wolves.01',
    outcome: 'WOLVES_PACK_SPARED',
    text: 'За волков он не заплатил.',
  },
  {
    instanceId: 'ci.m1.whose-wolves.01',
    outcome: 'WOLVES_RAID',
    text: 'Утром на мостках нашли следы подкованных сапог.',
  },
  {
    instanceId: 'ci.m1.foul-well.01',
    outcome: 'FOUL_WELL_TRUTH_REPORTED',
    text: 'Вы рассказали отцу Никону про овраг.',
  },
  {
    instanceId: 'ci.m1.foul-well.01',
    outcome: 'FOUL_WELL_AGHAFYA_ACCUSED',
    text: 'Никон заплатил за имя Агафьи.',
  },
  {
    instanceId: 'ci.m1.foul-well.01',
    outcome: 'FOUL_WELL_HERBALIST_EXILED',
    text: 'Через неделю дверь сарая Агафьи заколотили.',
  },
])(
  'shows the saved $outcome outcome in the return report',
  async ({ instanceId, outcome, text }) => {
    vi.stubGlobal('fetch', async () =>
      Response.json({
        report: {
          ...report(),
          contractOutcomes: [
            {
              instanceId,
              outcome,
              atTick: '2000',
            },
          ],
        },
      }),
    );
    await mount();
    expect(container?.textContent).toContain(text);
  },
);

it('retries a failed read and does not acknowledge the empty result', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    calls.push(input);
    if (calls.length === 1) throw new Error('offline');
    return Response.json({ report: null });
  });

  await mount();
  await act(async () => button('Повторить запрос').click());

  expect(calls).toEqual(['/api/company/return-report', '/api/company/return-report']);
  expect(container?.querySelector('[role="dialog"]')).toBeNull();
  expect(calls.every((url) => !url.endsWith('/ack'))).toBe(true);
});

it('shows only granted report facts, then acknowledges on explicit close', async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const returnReport = { ...report(), elapsedDays: '2.75' };
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    requests.push({ url: input, ...(init ? { init } : {}) });
    return input.endsWith('/ack')
      ? Response.json({ ok: true, duplicate: true })
      : Response.json({ report: returnReport });
  });

  await mount();

  expect(container?.textContent).toContain('Пока вас не было');
  expect(container?.textContent).toContain('Прошло дней2,75');
  expect(container?.textContent).toContain('Сколько пайков открыли5 пайков');
  expect(container?.textContent).toContain('2,5 кр.');
  expect(container?.textContent).toContain('1 кр.');
  expect(container?.textContent).toContain('Сейчас не выплачено жалованья0,5 кр.');
  expect(container?.textContent).toContain('Прочие долги компании0,7 кр.');
  expect(container?.textContent).toContain(
    'Откройте «Отряд» → «Жалованье». Там видно, кому и сколько вы должны и что уже пора выплатить.',
  );
  expect(container?.textContent).toContain('В сумму вошёл расход пайков из более раннего периода');
  expect(container?.textContent).toContain('Мора · Прозвище принято.');
  expect(container?.textContent).toContain('Произошло событие в компании.');
  expect(container?.textContent).not.toContain('private-character-id');
  expect(container?.textContent).not.toContain('do-not-render');
  expect(requests.filter(({ url }) => url.endsWith('/ack'))).toHaveLength(0);

  await act(async () => button('Закрыть сводку').click());
  const ack = requests.find(({ url }) => url.endsWith('/ack'));
  expect(ack?.init?.method).toBe('POST');
  expect(JSON.parse(String(ack?.init?.body))).toEqual({ schemaVersion: 1, reportId: 'report-a' });
  expect(container?.querySelector('[role="dialog"]')).toBeNull();
});

it('retains the report after an acknowledgement failure and retries the same ID', async () => {
  const bodies: string[] = [];
  let acknowledgements = 0;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    if (!input.endsWith('/ack')) return Response.json({ report: report('same-report') });
    bodies.push(String(init?.body));
    acknowledgements += 1;
    if (acknowledgements === 1) throw new Error('offline');
    return Response.json({ ok: true, duplicate: true });
  });

  await mount();
  await act(async () => button('Закрыть сводку').click());
  expect(container?.textContent).toContain('Не удалось закрыть сводку');
  expect(container?.querySelector('[role="dialog"]')).not.toBeNull();

  await act(async () => button('Повторить закрытие').click());
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toBe(bodies[1]);
  expect(JSON.parse(bodies[1]!)).toEqual({ schemaVersion: 1, reportId: 'same-report' });
  expect(container?.querySelector('[role="dialog"]')).toBeNull();
});

it('lets the player continue after a read error without acknowledging unread facts', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    calls.push(input);
    throw new Error('offline');
  });

  await mount();

  expect(container?.textContent).toContain('Не удалось получить сводку');
  expect(container?.textContent).toContain('Повторить запрос');
  await act(async () => button('Продолжить без сводки').click());
  expect(container?.querySelector('[role="dialog"]')).toBeNull();
  expect(calls.every((url) => !url.endsWith('/ack'))).toBe(true);
});

it('aborts and ignores an older company read when the scope changes', async () => {
  let releaseA: ((response: Response) => void) | undefined;
  const signals: AbortSignal[] = [];
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    signals.push(init?.signal as AbortSignal);
    if (input.includes('/ack'))
      return Promise.resolve(Response.json({ ok: true, duplicate: false }));
    if (input.includes('company-a'))
      return new Promise<Response>((resolve) => {
        releaseA = resolve;
      });
    return Promise.resolve(
      Response.json({ report: { ...report('company-b-report'), elapsedDays: '77' } }),
    );
  });

  await mount();
  await act(async () => {
    root?.render(
      <ReturnReport
        scope={{ accountId: 'account-b', companyId: 'company-b' }}
        companyCharacters={[]}
      />,
    );
  });
  expect(container?.textContent).toContain('Прошло дней77');
  expect(signals[0]?.aborted).toBe(true);

  await act(async () =>
    releaseA?.(
      Response.json({ report: { ...report('stale-company-a-report'), elapsedDays: '11' } }),
    ),
  );
  expect(container?.textContent).toContain('Прошло дней77');
  expect(container?.textContent).not.toContain('Прошло дней11');
});

it('reports the final balance without sending an ended company back to payroll', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ report: report() }));
  await mount(scopeA, true);
  expect(container?.textContent).toContain('Путь компании завершён');
  expect(container?.textContent).toContain('0,5 кр.');
  expect(container?.textContent).not.toContain('«Отряд» → «Жалованье»');
});

it.each(['finish choice', 'leave company'])(
  'defers a late report behind a choice until the player can %s',
  async (action) => {
    const sheet = document.createElement('dialog');
    sheet.open = true;
    document.body.append(sheet);
    const previousShow = HTMLDialogElement.prototype.showModal;
    const show = vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.showModal = show;
    const requests: string[] = [];
    let release!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', async (input: string) => {
      requests.push(input);
      return input.endsWith('/ack') ? Response.json({ ok: true, duplicate: false }) : pending;
    });
    try {
      await mount();
      expect(container?.textContent).toContain('Проверяем, что изменилось в компании.');
      await act(async () => release(Response.json({ report: report() })));
      const dialog = container!.querySelector('dialog')!;
      expect(dialog.open).toBe(false);
      expect(container?.textContent).toContain('Прошло дней2');
      expect(show).not.toHaveBeenCalled();
      if (action === 'leave company') {
        await act(async () => root?.unmount());
        root = undefined;
      }
      await act(async () => sheet.remove());
      expect(requests).toEqual(['/api/company/return-report']);
      if (action === 'leave company') {
        expect(show).not.toHaveBeenCalled();
        return;
      }
      expect(dialog.open).toBe(true);
      expect(show).toHaveBeenCalledOnce();
      await act(async () => button('Закрыть сводку').click());
      expect(requests).toEqual(['/api/company/return-report', '/api/company/return-report/ack']);
      expect(container?.querySelector('dialog')).toBeNull();
    } finally {
      sheet.remove();
      HTMLDialogElement.prototype.showModal = previousShow;
    }
  },
);
