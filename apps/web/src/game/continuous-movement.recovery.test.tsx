// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { readContinuousMovement, useContinuousMovement } from './continuous-movement.js';

const scope = { accountId: 'owner', companyId: 'company' };
const projection = {
  schemaVersion: 2,
  result: 'ACCEPTED',
  publicRevision: '1',
  movementEpoch: '1',
  serverTimeMs: '1000',
  point: { xMicroFp: '0', zMicroFp: '0' },
  mode: 'STATIONARY_SITE',
  plan: null,
};
it('accepts old snapshots and only accepts a valid interrupted trip on stationary ground', () => {
  const stopped = { ...projection, mode: 'STATIONARY_TERRAIN' };
  const haltedJourney = { siteId: 'tikhaya-gat', remainingMs: '455000' };
  expect(readContinuousMovement(stopped)).toEqual(stopped);
  expect(readContinuousMovement({ ...stopped, haltedJourney })?.haltedJourney).toEqual(
    haltedJourney,
  );
  expect(readContinuousMovement({ ...projection, haltedJourney })).toBeUndefined();
  for (const remainingMs of ['-12', '0', 'NaN', 100])
    expect(
      readContinuousMovement({ ...stopped, haltedJourney: { ...haltedJourney, remainingMs } }),
    ).toBeUndefined();
});

let root: Root | undefined;
let controls: ReturnType<typeof useContinuousMovement>;
function Harness() {
  controls = useContinuousMovement(scope, () => {});
  return null;
}
async function mount() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  await act(async () => root!.render(createElement(Harness)));
}
const reply = (status = 200) => new Response(JSON.stringify(projection), { status });
afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = undefined;
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('retains exact movement intent when cleanup fails, then replays it', async () => {
  const bodies: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init: RequestInit) => {
      if (init.method === 'POST') {
        bodies.push(init.body);
        return new Response(
          JSON.stringify({ ...projection, commandId: JSON.parse(String(init.body)).commandId }),
        );
      }
      return reply();
    }),
  );
  await mount();
  const removal = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('storage denied');
  });
  await act(async () => controls.send({ kind: 'STOP' }));
  expect(controls.unknown).toBe(true);
  expect(localStorage.getItem('warwrit.continuous.owner.company')).not.toBeNull();
  removal.mockRestore();
  await act(async () => controls.retry());
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toBe(bodies[0]);
  expect(controls.unknown).toBe(false);
  expect(localStorage.getItem('warwrit.continuous.owner.company')).toBeNull();
});

it('does not acknowledge a success-shaped HTTP failure or release its saved intent', async () => {
  const bodies: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init: RequestInit) => {
      if (init.method === 'POST') {
        bodies.push(init.body);
        return new Response(
          JSON.stringify({ ...projection, commandId: JSON.parse(String(init.body)).commandId }),
          { status: 500 },
        );
      }
      return reply();
    }),
  );
  await mount();
  await act(async () => controls.send({ kind: 'STOP' }));
  expect(controls.unknown).toBe(true);
  await act(async () => controls.retry());
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toBe(bodies[0]);
  expect(localStorage.getItem('warwrit.continuous.owner.company')).not.toBeNull();
});

it.each([
  [403, 'NOT_AUTHORIZED', true],
  [409, 'STALE_REVISION', false],
  [200, 'ACCEPTED', false],
] as const)(
  'keeps pending on status%s / %s with unsafe identity',
  async (status, code, matching) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, init: RequestInit) => {
        if (init.method !== 'POST') return reply();
        const commandId = matching ? JSON.parse(String(init.body)).commandId : 'different-command';
        return new Response(
          JSON.stringify(
            status === 200
              ? { ...projection, commandId }
              : {
                  schemaVersion: 2,
                  result: 'REJECTED',
                  commandId,
                  code,
                },
          ),
          { status },
        );
      }),
    );
    await mount();
    await act(async () => controls.send({ kind: 'STOP' }));
    expect(controls.unknown).toBe(true);
    expect(localStorage.getItem('warwrit.continuous.owner.company')).not.toBeNull();
  },
);

it('releases a matching terminal path refusal and permits subsequent reads', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init: RequestInit) => {
      if (init.method !== 'POST') return reply();
      return new Response(
        JSON.stringify({
          schemaVersion: 2,
          result: 'REJECTED',
          commandId: JSON.parse(String(init.body)).commandId,
          code: 'NO_PATH',
        }),
        { status: 422 },
      );
    }),
  );
  await mount();
  await act(async () => controls.send({ kind: 'STOP' }));
  expect(controls.unknown).toBe(false);
  expect(localStorage.getItem('warwrit.continuous.owner.company')).toBeNull();
});

const siteOrder = {
  kind: 'MOVE_TO',
  mapEdition: 'porechye-atlas-lab-v1',
  target: { kind: 'SITE', siteId: 'staraya-melnitsa' },
} as const;

it('refreshes after a stale order and waits for the captain to send a new one', async () => {
  const commands: { commandId: string; expectedPublicRevision: string }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init: RequestInit) => {
      const current = { ...projection, publicRevision: commands.length ? '2' : '1' };
      if (init.method !== 'POST') return Response.json(current);
      const command = JSON.parse(String(init.body));
      commands.push(command);
      const { commandId } = command;
      if (commands.length === 1)
        return Response.json(
          { schemaVersion: 2, result: 'REJECTED', code: 'STALE_REVISION', commandId },
          { status: 409 },
        );
      return Response.json({ ...current, commandId });
    }),
  );
  await mount();
  await act(async () => controls.send(siteOrder));
  expect(commands).toHaveLength(1);
  expect(controls.message).toMatch(/отдайте приказ снова/);
  expect(localStorage.getItem('warwrit.continuous.owner.company')).toBeNull();
  await act(async () => controls.send(siteOrder));
  expect(commands.map((command) => command.expectedPublicRevision)).toEqual(['1', '2']);
  expect(commands[1]!.commandId).not.toBe(commands[0]!.commandId);
  expect(controls.message).toBeUndefined();
});

async function fogRefusal(approach: unknown) {
  const commands: { commandId: string; action: { target: { kind: string } } }[] = [];
  const reading = { ...projection };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init: RequestInit) => {
      if (init.method !== 'POST') return Response.json(reading);
      const command = JSON.parse(String(init.body));
      commands.push(command);
      if (command.action.target.kind === 'SITE')
        return Response.json(
          {
            schemaVersion: 2,
            result: 'REJECTED',
            code: 'MAP_INFORMATION_REQUIRED',
            commandId: command.commandId,
            approach,
          },
          { status: 422 },
        );
      return Response.json({ ...reading, commandId: command.commandId });
    }),
  );
  await mount();
  await act(async () => controls.send(siteOrder));
  return { commands, reading };
}

it('only sends an offered stop as a new terrain order after explicit confirmation', async () => {
  const point = { xFp: 40, zFp: 70 };
  const { commands } = await fogRefusal(point);
  expect(controls.approach).toMatchObject({ ...point, siteId: siteOrder.target.siteId });
  expect(localStorage.getItem('warwrit.continuous.owner.company')).toBeNull();
  act(() => controls.cancelApproach());
  expect(controls.approach).toBeUndefined();
  expect(commands).toHaveLength(1);
  await act(async () => controls.send(siteOrder));
  await act(async () => {
    controls.confirmApproach();
    controls.confirmApproach();
  });
  expect(commands).toHaveLength(3);
  expect(commands[2]!.commandId).not.toEqual(commands[1]!.commandId);
  expect(commands[2]).toMatchObject({
    expectedPublicRevision: '1',
    expectedMovementEpoch: '1',
    action: { ...siteOrder, target: { kind: 'TERRAIN', ...point } },
  });
  expect(controls.approach).toBeUndefined();
});

it.each(['publicRevision', 'movementEpoch'] as const)(
  'drops an offer on a changed %s',
  async (field) => {
    const { commands, reading } = await fogRefusal({ xFp: 10, zFp: 50 });
    expect(controls.approach).toBeDefined();
    reading[field] = '2';
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    expect(controls.approach).toBeUndefined();
    act(() => controls.confirmApproach());
    expect(commands).toHaveLength(1);
  },
);

it.each([undefined, { xFp: '10', zFp: 0 }, { xFp: 5, zFp: 0.5 }])(
  'keeps ordinary fog guidance for an absent or invalid stop %j',
  async (point) => {
    const { commands } = await fogRefusal(point);
    expect(controls.message).toMatch(/не разведана/);
    expect(controls.unknown).toBe(false);
    expect(controls.approach).toBeUndefined();
    expect(commands).toHaveLength(1);
  },
);
