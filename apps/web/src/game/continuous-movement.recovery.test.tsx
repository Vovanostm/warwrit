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
  sessionStorage.clear();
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
const scoutStop = {
  siteId: siteOrder.target.siteId,
  mapEdition: siteOrder.mapEdition,
  xFp: 40,
  zFp: 70,
};
const movingToScoutStop = {
  ...projection,
  publicRevision: '2',
  movementEpoch: '2',
  worldTick: '101',
  mode: 'MOVING' as const,
  point: { xMicroFp: '65536', zMicroFp: '65536' },
  plan: {
    planVersion: 3 as const,
    navigationVersion: 'polygon-v1' as const,
    planId: 'scout-plan',
    mapEdition: scoutStop.mapEdition,
    speedProfileId: 'default',
    movementEpoch: '2',
    from: { xMicroFp: '65536', zMicroFp: '65536' },
    goal: { xMicroFp: String(scoutStop.xFp * 65_536), zMicroFp: String(scoutStop.zFp * 65_536) },
    startedAtMs: '1000',
    totalDurationUs: '1000000',
    arrivesAtMs: '2000',
    path: [
      { xMicroFp: '65536', zMicroFp: '65536' },
      { xMicroFp: String(scoutStop.xFp * 65_536), zMicroFp: String(scoutStop.zFp * 65_536) },
    ],
    dangerAreaIds: [],
    speedSpans: [
      {
        from: { xMicroFp: '65536', zMicroFp: '65536' },
        to: { xMicroFp: String(scoutStop.xFp * 65_536), zMicroFp: String(scoutStop.zFp * 65_536) },
        terrainId: 'plain',
        overlayId: null,
        speedPermille: 1000,
        startOffsetUs: '0',
        endOffsetUs: '1000000',
        geometry: {
          segmentIndex: 0,
          fromT: { numerator: '0', denominator: '1' },
          toT: { numerator: '1', denominator: '1' },
        },
      },
    ],
  },
};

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

it.each(['TARGET_BLOCKED', 'MAP_INFORMATION_REQUIRED'])(
  'explains a refused diversion (%s) only until the march ends',
  async (code) => {
    let arrived = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, init: RequestInit) => {
        if (init.method !== 'POST')
          return Response.json(arrived ? { ...projection, movementEpoch: '3' } : movingToScoutStop);
        const { commandId } = JSON.parse(String(init.body));
        return Response.json(
          { schemaVersion: 2, result: 'REJECTED', code, commandId },
          { status: 422 },
        );
      }),
    );
    await mount();
    await act(async () => controls.send(siteOrder));
    expect(controls.message).toContain('Отряд идёт прежним путём');
    expect(controls.approach).toBeUndefined();
    arrived = true;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    expect(controls.message).toBeUndefined();
  },
);

async function beginScouting(options: { loseFirstTerrainReply?: boolean } = {}) {
  const bodies: string[] = [];
  let reading: Record<string, unknown> = { ...projection };
  let loseTerrainReply = options.loseFirstTerrainReply ?? false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init: RequestInit) => {
      if (init.method !== 'POST') return Response.json(reading);
      const body = String(init.body);
      bodies.push(body);
      const command = JSON.parse(body);
      if (command.action.target?.kind === 'SITE')
        return Response.json(
          {
            schemaVersion: 2,
            result: 'REJECTED',
            code: 'MAP_INFORMATION_REQUIRED',
            commandId: command.commandId,
            approach: { xFp: scoutStop.xFp, zFp: scoutStop.zFp },
          },
          { status: 422 },
        );
      if (command.action.kind === 'STOP')
        reading = {
          ...projection,
          publicRevision: '3',
          movementEpoch: '3',
          worldTick: '102',
          point: movingToScoutStop.point,
          mode: 'STATIONARY_TERRAIN',
        };
      else if (reading['mode'] === 'MOVING')
        // A later order to the same coordinates must not inherit the label.
        reading = {
          ...movingToScoutStop,
          publicRevision: '3',
          movementEpoch: '3',
          plan: { ...movingToScoutStop.plan, planId: 'new-plan', movementEpoch: '3' },
        };
      else {
        if (loseTerrainReply) {
          loseTerrainReply = false;
          throw new Error('reply lost');
        }
        reading = { ...movingToScoutStop };
      }
      return Response.json({ ...reading, commandId: command.commandId });
    }),
  );
  await mount();
  await act(async () => controls.send(siteOrder));
  return bodies;
}

it('keeps the confirmed scouting stop while moving and restores it after remount', async () => {
  await beginScouting();
  await act(async () => controls.confirmApproach());
  expect(controls.current?.mode).toBe('MOVING');
  expect(controls.scouting).toMatchObject(scoutStop);

  await act(async () => root!.unmount());
  root = undefined;
  await mount();
  expect(controls.scouting).toMatchObject(scoutStop);
  expect(controls.current?.plan?.planId).toBe('scout-plan');
});

it('retries the exact terrain command after a lost reply and then shows its stop', async () => {
  const bodies = await beginScouting({ loseFirstTerrainReply: true });
  await act(async () => controls.confirmApproach());
  expect(controls.unknown).toBe(true);
  await act(async () => root!.unmount());
  root = undefined;
  await mount();
  expect(bodies).toHaveLength(3);
  expect(bodies[2]).toBe(bodies[1]);
  expect(controls.unknown).toBe(false);
  expect(controls.scouting).toMatchObject(scoutStop);
});

it.each(['stop', 'replacement order'] as const)(
  'clears the scouting stop after an accepted %s',
  async (choice) => {
    await beginScouting();
    await act(async () => controls.confirmApproach());
    expect(controls.scouting).toMatchObject(scoutStop);
    if (choice === 'stop') await act(async () => controls.send({ kind: 'STOP' }));
    else
      await act(async () =>
        controls.send({
          kind: 'MOVE_TO',
          mapEdition: scoutStop.mapEdition,
          target: { kind: 'TERRAIN', xFp: scoutStop.xFp, zFp: scoutStop.zFp },
        }),
      );
    expect(controls.scouting).toBeUndefined();
  },
);

it('can scout with tab storage disabled and falls back to terrain on reload', async () => {
  vi.stubGlobal('sessionStorage', undefined);
  await beginScouting();
  await act(async () => controls.confirmApproach());
  expect(controls.scouting).toMatchObject(scoutStop);
  await act(async () => root!.unmount());
  root = undefined;
  await mount();
  expect(controls.current?.mode).toBe('MOVING');
  expect(controls.scouting).toBeUndefined();
});
