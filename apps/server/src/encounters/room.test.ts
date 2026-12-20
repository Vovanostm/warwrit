import type { EncounterPublicProjectionDto } from '@warwrit/protocol';
import { CloseCode } from '@colyseus/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../auth/session.js', () => ({
  isSessionTokenActive: vi.fn(),
  resolveSessionPrincipalFromCookieHeader: vi.fn(),
}));
vi.mock('./access.js', () => ({
  readEncounterAccess: vi.fn(),
  readEncounterProjection: vi.fn(),
}));
vi.mock('./executor.js', () => ({
  executeEncounterCommand: vi.fn(),
}));

import { isSessionTokenActive } from '../auth/session.js';
import { readEncounterAccess, readEncounterProjection } from './access.js';
import { EncounterRoom } from './room.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function projection(
  revision: number,
  q: number,
  maximumHealth: number | undefined,
  admissionLight?: 'DAY' | 'NIGHT',
): EncounterPublicProjectionDto {
  return {
    version: 1,
    encounterId: '11111111-1111-4111-8111-111111111111',
    revision,
    ...(admissionLight ? { admissionLight } : {}),
    status: 'active',
    round: 1,
    activationId: '1:human-shield',
    actorUnitId: 'human-shield',
    deadlineAt: '2026-09-29T00:00:00.000Z',
    map: {
      hexes: [
        { q: -1, r: 0 },
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
      blocked: [{ q: 0, r: 0 }],
    },
    units: [
      {
        id: 'human-shield',
        sideId: 'human',
        weaponId: 'sword-shield',
        q,
        r: 0,
        health: 20,
        ...(maximumHealth === undefined ? {} : { maximumHealth }),
        status: 'active',
      },
    ],
  };
}

function access(revision: number, q: number) {
  return {
    projection: projection(revision, q, 60),
    controlGrant: {
      version: 1 as const,
      encounterId: '11111111-1111-4111-8111-111111111111',
      revision,
      controllableUnitIds: ['human-shield'],
      selfAfk: true,
      resumeRequestedAfterEpoch: 3,
    },
  };
}

describe('EncounterRoom projection ordering', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('keeps the newer room state when an older projection read finishes later', async () => {
    const olderRead = deferred<EncounterPublicProjectionDto | undefined>();
    const newerRead = deferred<EncounterPublicProjectionDto | undefined>();
    vi.mocked(readEncounterProjection)
      .mockReturnValueOnce(olderRead.promise)
      .mockReturnValueOnce(newerRead.promise);
    vi.mocked(isSessionTokenActive).mockResolvedValue(true);

    const room = new EncounterRoom({} as never);
    room.onCreate({ encounterId: '11111111-1111-4111-8111-111111111111' });
    room.clients.push({
      auth: {
        accountId: 'owner',
        tokenDigest: 'unused-in-this-test',
        encounterId: '11111111-1111-4111-8111-111111111111',
      },
      leave: vi.fn(),
    } as never);

    const delayedRefresh = room.refreshCommittedProjection();
    const newerRefresh = room.refreshCommittedProjection();
    newerRead.resolve(projection(2, 0, 80));
    await newerRefresh;
    olderRead.resolve(projection(1, -1, 60));
    await delayedRefresh;

    expect(room.state.revision).toBe(2);
    expect(room.state.units.get('human-shield')).toMatchObject({
      q: 0,
      r: 0,
      health: 20,
      maximumHealth: 80,
    });
    room.onDispose();
  });

  it('reflects explicit admission light and keeps the legacy empty sentinel', async () => {
    const room = new EncounterRoom({} as never);
    const encounterId = '11111111-1111-4111-8111-111111111111';
    room.onCreate({ encounterId });
    room.clients.push({
      auth: { accountId: 'owner', tokenDigest: 'token', encounterId },
      leave: vi.fn(),
    } as never);
    vi.mocked(isSessionTokenActive).mockResolvedValue(true);
    vi.mocked(readEncounterProjection).mockResolvedValue(projection(1, 0, 60, 'NIGHT'));
    await room.refreshCommittedProjection();
    expect(room.state.admissionLight).toBe('NIGHT');

    vi.mocked(readEncounterProjection).mockResolvedValue(projection(2, 0, 60));
    await room.refreshCommittedProjection();
    expect(room.state.admissionLight).toBe('');
    room.onDispose();
  });

  it('returns the authenticated client grant without adding it to synchronized state', async () => {
    vi.mocked(readEncounterAccess).mockResolvedValue(access(0, -2));
    vi.mocked(readEncounterProjection).mockResolvedValue(projection(0, -2, 60));
    vi.mocked(isSessionTokenActive).mockResolvedValue(true);
    const room = new EncounterRoom({} as never);
    const encounterId = '11111111-1111-4111-8111-111111111111';
    const client = {
      auth: { accountId: 'owner', tokenDigest: 'token', encounterId },
      leave: vi.fn(),
    } as never;
    room.onCreate({ encounterId });
    await room.onJoin(client);
    vi.mocked(readEncounterAccess).mockClear().mockResolvedValue(access(1, -1));
    const grant = await room.messages['get-control-grant'](
      client,
      { version: 1 },
      {
        reject: (reason: unknown) => {
          throw new Error(JSON.stringify(reason));
        },
      },
    );

    expect(grant).toEqual(access(1, -1).controlGrant);
    expect(room.state.revision).toBe(1);
    expect(readEncounterAccess).toHaveBeenCalledTimes(1);
    const synchronizedState = JSON.stringify(room.state.toJSON());
    expect(synchronizedState).not.toContain('controllableUnitIds');
    expect(synchronizedState).not.toContain('selfAfk');
    expect(synchronizedState).not.toContain('resumeRequestedAfterEpoch');
    expect(room.state.map.hexes.map(({ q, r }) => [q, r])).toEqual([
      [-1, 0],
      [0, 0],
      [1, 0],
    ]);
    expect(room.state.map.blocked.map(({ q, r }) => [q, r])).toEqual([[0, 0]]);
    expect(readEncounterAccess).toHaveBeenCalledWith(
      expect.anything(),
      'owner',
      encounterId,
      false,
    );
    room.onDispose();
  });

  it.each(['expired-session', 'lost-access', 'wrong-encounter'])(
    'refuses a control grant for %s',
    async (failure) => {
      vi.mocked(isSessionTokenActive).mockResolvedValue(failure !== 'expired-session');
      vi.mocked(readEncounterAccess).mockResolvedValue(
        failure === 'lost-access' ? undefined : access(1, 0),
      );
      const room = new EncounterRoom({} as never);
      const encounterId = '11111111-1111-4111-8111-111111111111';
      room.onCreate({ encounterId });
      const client = {
        auth: {
          accountId: 'owner',
          tokenDigest: 'token',
          encounterId: failure === 'wrong-encounter' ? 'another-encounter' : encounterId,
        },
      } as never;
      await expect(
        room.messages['get-control-grant'](
          client,
          { version: 1 },
          {
            reject(reason: unknown): never {
              throw new Error(JSON.stringify(reason));
            },
          },
        ),
      ).rejects.toThrow('UNAUTHORIZED');
      room.onDispose();
    },
  );

  it('copies the current cap on join, cap-only refresh and reconnect, clearing unknown', async () => {
    vi.mocked(isSessionTokenActive).mockResolvedValue(true);
    const room = new EncounterRoom({} as never);
    const encounterId = '11111111-1111-4111-8111-111111111111';
    const client = {
      auth: { accountId: 'owner', tokenDigest: 'token', encounterId },
      leave: vi.fn(),
    } as never;
    room.onCreate({ encounterId });
    room.clients.push(client);
    vi.mocked(readEncounterAccess).mockResolvedValue(access(0, 0));
    vi.mocked(readEncounterProjection).mockResolvedValue(projection(0, 0, 60));
    await room.onJoin(client);
    expect(room.state.units.get('human-shield')).toMatchObject({ health: 20, maximumHealth: 60 });
    expect(room.state.units.get('human-shield')?.weaponId).toBe('sword-shield');
    for (const cap of [80, undefined, 60]) {
      vi.mocked(readEncounterProjection).mockResolvedValue(projection(1, 0, cap));
      await room.refreshCommittedProjection();
      expect(room.state.units.get('human-shield')?.maximumHealth).toBe(cap ?? 0);
    }
    await room.onReconnect(client);
    expect(room.state.units.get('human-shield')).toMatchObject({ health: 20, maximumHealth: 60 });
    expect(client).not.toHaveProperty('controllableUnitIds');
    room.onDispose();
  });

  it('leaves a reconnecting client when access is revoked during the projection refresh', async () => {
    const refreshStarted = deferred<void>();
    const refreshRead = deferred<EncounterPublicProjectionDto | undefined>();
    vi.mocked(readEncounterAccess).mockResolvedValueOnce(access(0, 0));
    vi.mocked(readEncounterProjection).mockImplementationOnce(() => {
      refreshStarted.resolve();
      return refreshRead.promise;
    });
    vi.mocked(isSessionTokenActive).mockResolvedValue(true);

    const room = new EncounterRoom({} as never);
    const encounterId = '11111111-1111-4111-8111-111111111111';
    const leave = vi.fn();
    const client = {
      auth: { accountId: 'owner', tokenDigest: 'token', encounterId },
      leave,
    } as never;
    room.onCreate({ encounterId });

    const reconnect = room.onReconnect(client);
    await refreshStarted.promise;
    refreshRead.resolve(undefined);
    await reconnect;

    expect(leave).toHaveBeenCalledWith(CloseCode.CONSENTED);
    room.onDispose();
  });
});
