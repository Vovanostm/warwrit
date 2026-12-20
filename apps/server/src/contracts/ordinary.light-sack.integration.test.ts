import { randomUUID } from 'node:crypto';

import {
  ordinaryContractGenesis,
  ordinaryContractProfile,
  ordinaryContractTerms,
  ordinaryContractProfileVersion,
  readCompanyCombatAggregateState,
  readOrdinaryContractState,
} from '@warwrit/game-core';
import type { ContractPlace } from '@warwrit/game-core';
import { sql } from 'kysely';
import { afterAll, describe, expect, it } from 'vitest';

import type { buildApp } from '../app.js';
import { PAINTED_GAME_WORLD_ID } from '../world/map-context.js';
import { aggregateAt, contractFixture } from './contract.fixture.js';

const { database, createApp, seedCompany, setCompanyLocation } = contractFixture();
const apps: ReturnType<typeof buildApp>[] = [];

const issuer: ContractPlace = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
const granary: ContractPlace = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
const rewardQ = '25000000';

async function getBoard(app: ReturnType<typeof buildApp>, sessionToken: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/contracts/board',
    headers: { cookie: `warwrit_session=${sessionToken}` },
  });
  expect(response.statusCode).toBe(200);
  return response.json() as {
    readonly contracts: readonly {
      readonly instanceId: string;
      readonly revision: string;
      readonly state: string;
      readonly publicConsequences?: {
        readonly refugeeCamp: string;
        readonly watchman: string;
      };
      readonly steps: readonly {
        readonly stepId: string;
        readonly doneByYou: boolean;
        readonly findingTextKey?: string;
      }[];
    }[];
  };
}

async function command(
  app: ReturnType<typeof buildApp>,
  sessionToken: string,
  input: {
    readonly instanceId?: string;
    readonly commandId: string;
    readonly expectedRevision: string;
    readonly type: 'ACCEPT' | 'STEP';
    readonly stepId: string | null;
  },
) {
  const response = await app.inject({
    method: 'POST',
    url: '/contracts/ordinary/commands',
    headers: {
      cookie: `warwrit_session=${sessionToken}`,
      origin: 'http://127.0.0.1:3107',
    },
    payload: {
      schemaVersion: 1,
      commandId: input.commandId,
      instanceId: input.instanceId ?? 'ci.m1.light-sack.01',
      expectedRevision: input.expectedRevision,
      type: input.type,
      stepId: input.stepId,
    },
  });
  expect(response.statusCode).toBe(200);
  return response.json() as {
    readonly ok: boolean;
    readonly code?: string;
    readonly commandId: string;
    readonly revision?: string;
    readonly rewardQ: string | null;
  };
}

afterAll(async () => {
  await Promise.all(apps.map((app) => app.close()));
  await database?.destroy();
});

describe('light-sack ordinary contract (isolated PostgreSQL)', () => {
  it.skipIf(database === undefined)(
    'reveals the delayed ford only on a local post-delay read and grants its marker privately',
    async () => {
      if (!database) throw new Error('company test database missing');
      const worldId = PAINTED_GAME_WORLD_ID;
      const ownerId = randomUUID();
      const ownerCompanyId = randomUUID();
      const ownerSession = randomUUID();
      const otherId = randomUUID();
      const otherCompanyId = randomUUID();
      const otherSession = randomUUID();
      const profile = ordinaryContractProfile('ci.m1.empty-watch-record.01')!;
      const app = createApp(worldId);
      apps.push(app);

      await seedCompany({
        worldId,
        companyId: ownerCompanyId,
        accountId: ownerId,
        sessionToken: ownerSession,
        state: aggregateAt(worldId, ownerCompanyId, issuer, { prefix: 'ford-owner' }),
        issuer: `empty-watch-${ownerId}`,
        subject: 'owner',
      });
      await seedCompany({
        worldId,
        companyId: otherCompanyId,
        accountId: otherId,
        sessionToken: otherSession,
        state: aggregateAt(worldId, otherCompanyId, issuer, { prefix: 'ford-other' }),
        issuer: `empty-watch-${otherId}`,
        subject: 'other',
      });
      await database
        .insertInto('world_campaign_clocks')
        .values({
          world_id: worldId,
          epoch_ms: String(Date.now() - 100),
          starting_tick: '1000',
          qa_offset_ms: '0',
        })
        .execute();
      const instanceId = profile.instanceId;
      // Upgrade a never-accepted v1 offer. Run real commands so no early grant goes unnoticed.
      await database
        .insertInto('ordinary_contracts')
        .values({
          world_id: worldId,
          instance_id: instanceId,
          profile_id: 'ct.m1.empty-watch-record.v1',
          revision: '0',
          wallet_id: profile.walletId,
          wallet_q: profile.genesisWalletQ,
          state: ordinaryContractGenesis(profile),
        })
        .execute();
      const watch = async () =>
        (await getBoard(app, ownerSession)).contracts.find((c) => c.instanceId === instanceId)!;
      expect((await watch()).steps.map((s) => s.stepId)).toEqual([
        'read-watch-log',
        'ask-bridge-watchman',
      ]);
      const steps = [
        null,
        'ask-bridge-watchman',
        'read-watch-log',
        'ask-prokop',
        'find-camp',
        'inspect-sack',
        'throw-sack-in-river',
      ] as const;
      for (const [index, stepId] of steps.entries()) {
        const input = {
          instanceId,
          commandId: randomUUID(),
          expectedRevision: String(index),
          type: stepId === null ? ('ACCEPT' as const) : ('STEP' as const),
          stepId,
        };
        const result = await command(app, ownerSession, input);
        expect(result).toMatchObject({ ok: true, rewardQ: null, revision: String(index + 1) });
        if (stepId === 'ask-prokop') {
          const clues = (await watch()).steps;
          expect(clues.filter((s) => s.doneByYou).map((s) => s.stepId)).toEqual([
            'ask-bridge-watchman',
            'read-watch-log',
            'ask-prokop',
          ]);
          expect(clues.some((s) => s.stepId === 'throw-sack-in-river')).toBe(false);
        }
        if (stepId === 'throw-sack-in-river')
          expect(await command(app, ownerSession, input)).toEqual(result);
      }
      expect(
        (await watch()).steps.some((step) => step.stepId === 'ask-prokop-about-old-ford'),
      ).toBe(false);
      await setCompanyLocation(worldId, ownerCompanyId, granary);
      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(2_999 * 21_600) })
        .where('world_id', '=', worldId)
        .execute();
      const earlyRemote = await getBoard(app, ownerSession);
      const earlyContract = earlyRemote.contracts.find(
        (contract) => contract.instanceId === profile.instanceId,
      )!;
      expect(earlyContract.publicConsequences?.refugeeCamp).toBe('PRESENT');
      expect(earlyContract.steps.some((step) => step.stepId === 'ask-prokop-about-old-ford')).toBe(
        false,
      );

      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(3_000 * 21_600) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const delayedRemote = await getBoard(app, ownerSession);
      const delayedRemoteContract = delayedRemote.contracts.find(
        (contract) => contract.instanceId === profile.instanceId,
      )!;
      expect(
        delayedRemoteContract.steps.some((step) => step.stepId === 'ask-prokop-about-old-ford'),
      ).toBe(false);
      const remoteMarkerGrant = await sql<{ readonly source_ref: string }>`
        select source_ref from company_map_grants
         where world_id = ${worldId}
           and company_id = ${ownerCompanyId}
           and source_ref = 'quest.empty-watch-record.old-ford'
      `.execute(database);
      expect(remoteMarkerGrant.rows).toEqual([]);

      await setCompanyLocation(worldId, ownerCompanyId, issuer);
      const local = await getBoard(app, ownerSession);
      const localContract = local.contracts.find(
        (contract) => contract.instanceId === profile.instanceId,
      )!;
      expect(localContract.steps).toContainEqual({
        stepId: 'ask-prokop-about-old-ford',
        action: 'ASK',
        location: issuer,
        doneByYou: true,
        findingTextKey:
          'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.old-ford-revealed',
        blocker: 'NOT_AVAILABLE',
        completes: false,
      });
      const otherContract = (await getBoard(app, otherSession)).contracts.find(
        (contract) => contract.instanceId === profile.instanceId,
      )!;
      expect(otherContract.steps.some((step) => step.stepId === 'ask-prokop-about-old-ford')).toBe(
        false,
      );
      const grants = await sql<{ readonly source_ref: string }>`
        select source_ref from company_map_grants
         where world_id = ${worldId}
           and source_ref = 'quest.empty-watch-record.old-ford'
      `.execute(database);
      expect(grants.rows).toEqual([{ source_ref: 'quest.empty-watch-record.old-ford' }]);

      const handoverSourceEventId = 'empty-watch-terminal-sack-handed-over';
      const handedOver = readOrdinaryContractState(profile, {
        ...ordinaryContractGenesis(profile),
        revision: '9',
        ownerCompanyId,
        acceptedTerms: ordinaryContractTerms(profile),
        facts: [
          {
            slotId: 'empty-watch-sack-handed-over',
            companyId: ownerCompanyId,
            sourceEventId: handoverSourceEventId,
            atTick: '2000',
          },
        ],
        outcome: {
          kind: 'SUCCESS',
          companyId: ownerCompanyId,
          sourceEventId: handoverSourceEventId,
          atTick: '2000',
        },
      });
      await database
        .updateTable('ordinary_contracts')
        .set({ revision: handedOver.revision, state: handedOver })
        .where('world_id', '=', worldId)
        .where('instance_id', '=', profile.instanceId)
        .executeTakeFirstOrThrow();
      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(2_999 * 21_600) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const beforeCampRemoval = (await getBoard(app, ownerSession)).contracts.find(
        (contract) => contract.instanceId === profile.instanceId,
      )!;
      expect(beforeCampRemoval.publicConsequences?.refugeeCamp).toBe('PRESENT');

      await database
        .updateTable('world_campaign_clocks')
        .set({ qa_offset_ms: String(3_000 * 21_600) })
        .where('world_id', '=', worldId)
        .executeTakeFirstOrThrow();
      const afterCampRemoval = (await getBoard(app, ownerSession)).contracts.find(
        (contract) => contract.instanceId === profile.instanceId,
      )!;
      expect(afterCampRemoval.publicConsequences?.refugeeCamp).toBe('REMOVED');
    },
  );

  it.skipIf(database === undefined).each([
    {
      profileId: 'ct.m1.light-sack.measure-error.v1',
      clueTextKey: 'contract.ci.m1.light-sack.01.result.light-sack.measure-clue',
      reportRevision: '2',
    },
    {
      profileId: 'ct.m1.light-sack.damp-rye.v1',
      clueTextKey: 'contract.ci.m1.light-sack.01.result.light-sack.dry-grain-clue',
      reportRevision: '3',
    },
  ])('persists the $profileId branch, clues, and one 25-crown payment', async (scenario) => {
    if (!database) throw new Error('company test database missing');
    const worldId = randomUUID();
    const ownerId = randomUUID();
    const ownerCompanyId = randomUUID();
    const ownerSession = randomUUID();
    const otherId = randomUUID();
    const otherCompanyId = randomUUID();
    const otherSession = randomUUID();
    const profile = ordinaryContractProfileVersion('ci.m1.light-sack.01', scenario.profileId);
    if (!profile) throw new Error('light-sack test profile missing');
    const app = createApp(worldId);
    apps.push(app);

    await seedCompany({
      worldId,
      companyId: ownerCompanyId,
      accountId: ownerId,
      sessionToken: ownerSession,
      state: aggregateAt(worldId, ownerCompanyId, issuer, { prefix: 'owner' }),
      issuer: `light-sack-${worldId}`,
      subject: 'owner',
    });
    await seedCompany({
      worldId,
      companyId: otherCompanyId,
      accountId: otherId,
      sessionToken: otherSession,
      state: aggregateAt(worldId, otherCompanyId, issuer, { prefix: 'other' }),
      issuer: `light-sack-${worldId}`,
      subject: 'other',
    });
    await database
      .insertInto('world_campaign_clocks')
      .values({ world_id: worldId, epoch_ms: String(Date.now()), starting_tick: '1000' })
      .execute();
    await database
      .insertInto('ordinary_contracts')
      .values({
        world_id: worldId,
        instance_id: profile.instanceId,
        profile_id: profile.definitionId,
        revision: '0',
        wallet_id: profile.walletId,
        wallet_q: profile.genesisWalletQ,
        state: ordinaryContractGenesis(profile),
      })
      .execute();

    const initialBoard = await getBoard(app, ownerSession);
    const initialOffer = initialBoard.contracts.find(
      (contract) => contract.instanceId === profile.instanceId,
    );
    expect(initialOffer?.state).toBe('OFFERED');
    expect(initialOffer?.steps.every((step) => step.findingTextKey === undefined)).toBe(true);
    const accepted = await command(app, ownerSession, {
      commandId: randomUUID(),
      expectedRevision: '0',
      type: 'ACCEPT',
      stepId: null,
    });
    expect(accepted).toMatchObject({ ok: true, revision: '1', rewardQ: null });

    await setCompanyLocation(worldId, ownerCompanyId, granary);
    const inspection = await command(app, ownerSession, {
      commandId: randomUUID(),
      expectedRevision: '1',
      type: 'STEP',
      stepId: 'inspect-granary',
    });
    expect(inspection).toMatchObject({ ok: true, revision: '2', rewardQ: null });
    const clueBoard = await getBoard(app, ownerSession);
    expect(
      clueBoard.contracts
        .find((contract) => contract.instanceId === profile.instanceId)
        ?.steps.find((step) => step.stepId === 'inspect-granary'),
    ).toMatchObject({ doneByYou: true, findingTextKey: scenario.clueTextKey });
    const foreignBoard = await getBoard(app, otherSession);
    expect(
      foreignBoard.contracts
        .find((contract) => contract.instanceId === profile.instanceId)
        ?.steps.every((step) => step.findingTextKey === undefined),
    ).toBe(true);

    if (profile.definitionId === 'ct.m1.light-sack.damp-rye.v1') {
      await setCompanyLocation(worldId, ownerCompanyId, issuer);
      const wetSacks = await command(app, ownerSession, {
        commandId: randomUUID(),
        expectedRevision: '2',
        type: 'STEP',
        stepId: 'ask-gate',
      });
      expect(wetSacks).toMatchObject({ ok: true, revision: '3', rewardQ: null });
      const dampBoard = await getBoard(app, ownerSession);
      expect(
        dampBoard.contracts
          .find((contract) => contract.instanceId === profile.instanceId)
          ?.steps.find((step) => step.stepId === 'ask-gate'),
      ).toMatchObject({
        doneByYou: true,
        findingTextKey: 'contract.ci.m1.light-sack.01.result.light-sack.wet-sacks-clue',
      });
    } else {
      expect(scenario.reportRevision).toBe('2');
      await setCompanyLocation(worldId, ownerCompanyId, issuer);
    }

    const report = await command(app, ownerSession, {
      commandId: randomUUID(),
      expectedRevision: scenario.reportRevision,
      type: 'STEP',
      stepId: 'report',
    });
    expect(report).toMatchObject({ ok: true, rewardQ });
    const paid = await database
      .selectFrom('ordinary_contracts')
      .select(['wallet_q', 'state'])
      .where('world_id', '=', worldId)
      .where('instance_id', '=', profile.instanceId)
      .executeTakeFirstOrThrow();
    expect(paid.wallet_q).toBe('55000000');
    expect((paid.state as { outcome?: { kind?: string } }).outcome?.kind).toBe('SUCCESS');
    const paidSnapshot = await database
      .selectFrom('company_snapshots')
      .select('state')
      .where('world_id', '=', worldId)
      .where('company_id', '=', ownerCompanyId)
      .executeTakeFirstOrThrow();
    const cashAfterReport = (
      readCompanyCombatAggregateState(paidSnapshot.state).economy.finance.wallets.find(
        (wallet) => wallet.walletId === 'purse',
      )!.cashQ as unknown as string
    ).toString();

    const reportCommandId = (report.commandId as string) || '';
    expect(reportCommandId).not.toBe('');
    await app.close();
    apps.splice(apps.indexOf(app), 1);
    const reloadedApp = createApp(worldId);
    apps.push(reloadedApp);
    const reloaded = await getBoard(reloadedApp, ownerSession);
    expect(
      reloaded.contracts.find((contract) => contract.instanceId === profile.instanceId)?.state,
    ).toBe('COMPLETED');
    const retried = await command(reloadedApp, ownerSession, {
      commandId: reportCommandId,
      expectedRevision: scenario.reportRevision,
      type: 'STEP',
      stepId: 'report',
    });
    expect(retried).toEqual(report);
    const afterRetry = await database
      .selectFrom('ordinary_contracts')
      .select('wallet_q')
      .where('world_id', '=', worldId)
      .where('instance_id', '=', profile.instanceId)
      .executeTakeFirstOrThrow();
    expect(afterRetry.wallet_q).toBe(paid.wallet_q);
    const retriedSnapshot = await database
      .selectFrom('company_snapshots')
      .select('state')
      .where('world_id', '=', worldId)
      .where('company_id', '=', ownerCompanyId)
      .executeTakeFirstOrThrow();
    expect(
      (
        readCompanyCombatAggregateState(retriedSnapshot.state).economy.finance.wallets.find(
          (wallet) => wallet.walletId === 'purse',
        )!.cashQ as unknown as string
      ).toString(),
    ).toBe(cashAfterReport);
  });
});
