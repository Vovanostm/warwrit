import assert from 'node:assert/strict';
import { Client } from 'pg';
import { canonicalJson, companySourceKey, parseCompanyCommand } from '@warwrit/game-core';
import { command } from '../packages/testkit/src/company-economy-fixture.js';
import { createCompanyStorageFixture } from '../packages/testkit/src/company-storage-fixture.js';
import {
  listCompanyAuditEvents,
  loadCompanyAggregate,
  readCompanyReceipt,
  saveCompanyAggregate,
} from '../apps/server/src/company/repository.js';
import { createDatabase } from '../apps/server/src/db/database.js';

import { runMigrations } from '../apps/server/src/db/migrator.js';

const connectionString =
  process.env['DATABASE_URL'] ?? 'postgres://warwrit:warwrit@localhost:5432/warwrit';
const client = new Client({ connectionString });

const campaignMigrations = [
  '0026_story_missions',
  '0027_company_return_report',
  '0028_equipment_market',
  '0029_return_report_contract_outcomes',
  '0030_herbalist_stock',
  '0031_mill_descent_kits',
  '0032_whose_wolves_quest_state',
  '0033_encounter_admission_light',
  '0034_company_road_observations',
  '0035_repair_kit_sales',
  '0036_finished_company_flag',
  '0037_recruit_tryouts',
  '0038_world_bands',
  '0039_market_trades',
  '0040_lair_bands',
  '0041_daily_supplies',
  '0042_settlement_raids',
  '0043_company_goals',
  '0044_onward_companies',
];

/** Roll back the migrations after 0010 so the older rollback checks start from 0010. */
async function downToFirstHunt(): Promise<void> {
  await downAfterRecruitPool();
  for (const name of [
    '0019_world_recruit_pool',
    '0018_company_cartography',
    '0017_world_lab_pursuit_order_ids',
    '0016_world_lab_pursuits',
    '0015_world_lab_npc_groups',
    '0014_settlement_supplies',
    '0013_world_hunt_states',
    '0012_ordinary_contracts',
    '0011_encounter_leadership_choices',
  ]) {
    const down = await runMigrations(client, 'down');
    assert.deepEqual(down.applied, [name]);
  }
}

/** Remove only newer migrations before testing the retained older rollback guards. */
async function downAfterRecruitPool(): Promise<void> {
  for (const name of [
    ...campaignMigrations.toReversed(),
    '0025_qa_world_clock',
    '0024_playground_campaign_time',
    '0023_map_editor',
    '0022_playground_encounters',
    '0021_playground',
    '0020_hunt_attempts',
  ]) {
    assert.deepEqual((await runMigrations(client, 'down')).applied, [name]);
  }
  const tables = await client.query<{ live: string | null; sandbox: string | null }>(
    "select to_regclass('public.encounters')::text as live, to_regnamespace('playground')::text as sandbox",
  );
  assert.deepEqual(tables.rows, [{ live: 'encounters', sandbox: null }]);
}

await client.connect();
try {
  const initial = await runMigrations(client, 'status');
  assert.deepEqual(initial.applied, []);
  assert.deepEqual(initial.pending, [
    '0001_foundation',
    '0002_identity',
    '0003_encounters',
    '0004_encounter_runtime',
    '0005_company_domain',
    '0006_company_account_owners',
    '0007_company_opening_options',
    '0008_world_travel',
    '0009_encounter_admission_sources',
    '0010_first_hunt_runtime',
    '0011_encounter_leadership_choices',
    '0012_ordinary_contracts',
    '0013_world_hunt_states',
    '0014_settlement_supplies',
    '0015_world_lab_npc_groups',
    '0016_world_lab_pursuits',
    '0017_world_lab_pursuit_order_ids',
    '0018_company_cartography',
    '0019_world_recruit_pool',
    '0020_hunt_attempts',
    '0021_playground',
    '0022_playground_encounters',
    '0023_map_editor',
    '0024_playground_campaign_time',
    '0025_qa_world_clock',
    ...campaignMigrations,
  ]);

  const firstUp = await runMigrations(client, 'up');
  assert.deepEqual(firstUp.applied, [
    '0001_foundation',
    '0002_identity',
    '0003_encounters',
    '0004_encounter_runtime',
    '0005_company_domain',
    '0006_company_account_owners',
    '0007_company_opening_options',
    '0008_world_travel',
    '0009_encounter_admission_sources',
    '0010_first_hunt_runtime',
    '0011_encounter_leadership_choices',
    '0012_ordinary_contracts',
    '0013_world_hunt_states',
    '0014_settlement_supplies',
    '0015_world_lab_npc_groups',
    '0016_world_lab_pursuits',
    '0017_world_lab_pursuit_order_ids',
    '0018_company_cartography',
    '0019_world_recruit_pool',
    '0020_hunt_attempts',
    '0021_playground',
    '0022_playground_encounters',
    '0023_map_editor',
    '0024_playground_campaign_time',
    '0025_qa_world_clock',
    ...campaignMigrations,
  ]);

  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0044_onward_companies']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0043_company_goals']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0042_settlement_raids']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0041_daily_supplies']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0040_lair_bands']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0039_market_trades']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0038_world_bands']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0037_recruit_tryouts']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0036_finished_company_flag']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0035_repair_kit_sales']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, [
    '0034_company_road_observations',
  ]);
  assert.deepEqual((await runMigrations(client, 'down')).applied, [
    '0033_encounter_admission_light',
  ]);
  const admissionLightLegacyEncounterId = '00000000-0000-4000-8000-000000000033';
  await client.query(
    `insert into encounters
      (id, world_id, schema_version, setup, state, revision, status,
       activation_id, activation_epoch, deadline_at)
     values ($1, 'migration-smoke-light', 1, '{}'::json, '{}'::json, 0, 'resolved', null, 0, null)`,
    [admissionLightLegacyEncounterId],
  );
  assert.deepEqual((await runMigrations(client, 'up')).applied, [
    '0033_encounter_admission_light',
    '0034_company_road_observations',
    '0035_repair_kit_sales',
    '0036_finished_company_flag',
    '0037_recruit_tryouts',
    '0038_world_bands',
    '0039_market_trades',
    '0040_lair_bands',
    '0041_daily_supplies',
    '0042_settlement_raids',
    '0043_company_goals',
    '0044_onward_companies',
  ]);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0044_onward_companies']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0043_company_goals']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0042_settlement_raids']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0041_daily_supplies']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0040_lair_bands']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0039_market_trades']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0038_world_bands']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0037_recruit_tryouts']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0036_finished_company_flag']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0035_repair_kit_sales']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, [
    '0034_company_road_observations',
  ]);
  const admissionLightLegacyValue = await client.query<{ admission_light: string | null }>(
    'select admission_light from encounters where id = $1',
    [admissionLightLegacyEncounterId],
  );
  assert.deepEqual(admissionLightLegacyValue.rows, [{ admission_light: null }]);
  const admissionLightPhaseEncounterId = '00000000-0000-4000-8000-000000000034';
  await client.query(
    `insert into encounters
      (id, world_id, schema_version, setup, state, revision, status,
       activation_id, activation_epoch, deadline_at, admission_light)
     values ($1, 'migration-smoke-light', 1, '{}'::json, '{}'::json, 0, 'resolved', null, 0, null, 'NIGHT')`,
    [admissionLightPhaseEncounterId],
  );
  await assert.rejects(
    client.query("update encounters set admission_light = 'DUSK' where id = $1", [
      admissionLightPhaseEncounterId,
    ]),
    /violates check constraint/u,
  );
  await assert.rejects(
    runMigrations(client, 'down'),
    /cannot roll back encounter admission light while retained phases exist/u,
  );
  const retainedPhase = await client.query<{ admission_light: string | null }>(
    'select admission_light from encounters where id = $1',
    [admissionLightPhaseEncounterId],
  );
  assert.deepEqual(retainedPhase.rows, [{ admission_light: 'NIGHT' }]);
  await client.query('delete from encounters where id = $1', [admissionLightPhaseEncounterId]);
  assert.deepEqual((await runMigrations(client, 'down')).applied, [
    '0033_encounter_admission_light',
  ]);
  const retainedLegacyEncounterRow = await client.query<{ id: string }>(
    'select id from encounters where id = $1',
    [admissionLightLegacyEncounterId],
  );
  assert.deepEqual(retainedLegacyEncounterRow.rows, [{ id: admissionLightLegacyEncounterId }]);
  await client.query('delete from encounters where id = $1', [admissionLightLegacyEncounterId]);
  assert.deepEqual((await runMigrations(client, 'up')).applied, [
    '0033_encounter_admission_light',
    '0034_company_road_observations',
    '0035_repair_kit_sales',
    '0036_finished_company_flag',
    '0037_recruit_tryouts',
    '0038_world_bands',
    '0039_market_trades',
    '0040_lair_bands',
    '0041_daily_supplies',
    '0042_settlement_raids',
    '0043_company_goals',
    '0044_onward_companies',
  ]);

  await downAfterRecruitPool();
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0019_world_recruit_pool']);

  const smokeMapId = 'migration-smoke-cartography';
  await client.query(
    `insert into world_map_editions
      (map_id, edition, region_id, grid_edition, grid_columns, grid_rows,
       origin_x_q, origin_z_q, cell_size_fp, coverage_snapshot, site_snapshot)
     values ($1, '1', 'smoke-region', 'smoke-grid-v1', 1, 1, 0, 0, 64, $2, '[]'::jsonb)`,
    [smokeMapId, Buffer.from([1])],
  );
  await assert.rejects(
    runMigrations(client, 'down'),
    /Cannot roll back company cartography while map or knowledge data exists/u,
  );
  const retainedMap = await client.query<{ edition: string }>(
    'select edition from world_map_editions where map_id = $1',
    [smokeMapId],
  );
  assert.deepEqual(retainedMap.rows, [{ edition: '1' }]);
  await client.query('delete from world_map_editions where map_id = $1 and edition = $2', [
    smokeMapId,
    '1',
  ]);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0018_company_cartography']);
  assert.deepEqual((await runMigrations(client, 'down')).applied, [
    '0017_world_lab_pursuit_order_ids',
  ]);
  assert.deepEqual((await runMigrations(client, 'down')).applied, ['0016_world_lab_pursuits']);

  await client.query(`insert into world_lab_npc_groups
    (world_id, group_id, kind, profile_id, map_edition, home, state, revision, next_decision_ms)
    values ('migration-smoke-lab', 'patrol', 'PATROL', 'lab-v1', 'atlas-v1', '{}', '{}', 0, 0)`);
  await assert.rejects(
    runMigrations(client, 'down'),
    /refusing to delete persisted world lab NPC groups/u,
  );
  await client.query("delete from world_lab_npc_groups where world_id = 'migration-smoke-lab'");
  const labDown = await runMigrations(client, 'down');
  assert.deepEqual(labDown.applied, ['0015_world_lab_npc_groups']);

  await client.query(
    "insert into settlement_supplies (world_id, site_id, revision, rations, cash_q) values ('migration-smoke-supplies', 'severny-dvor', 1, 290, 40000000)",
  );
  await assert.rejects(
    runMigrations(client, 'down'),
    /refusing to delete persisted settlement supplies/u,
  );
  await client.query("delete from settlement_supplies where world_id = 'migration-smoke-supplies'");

  const secondUp = await runMigrations(client, 'up');
  assert.deepEqual(secondUp.applied, [
    '0015_world_lab_npc_groups',
    '0016_world_lab_pursuits',
    '0017_world_lab_pursuit_order_ids',
    '0018_company_cartography',
    '0019_world_recruit_pool',
    '0020_hunt_attempts',
    '0021_playground',
    '0022_playground_encounters',
    '0023_map_editor',
    '0024_playground_campaign_time',
    '0025_qa_world_clock',
    ...campaignMigrations,
  ]);
  assert.deepEqual((await runMigrations(client, 'up')).applied, []);

  const afterUp = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.engineering_schema_probe')::text as table_name",
  );
  assert.equal(afterUp.rows[0]?.table_name, 'engineering_schema_probe');

  const companyTables = await client.query<{ table_name: string }>(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name in ('company_snapshots', 'company_receipts', 'company_audit_events') order by table_name",
  );
  assert.deepEqual(
    companyTables.rows.map(({ table_name }) => table_name),
    ['company_audit_events', 'company_receipts', 'company_snapshots'],
  );

  const firstHuntTables = await client.query<{ table_name: string }>(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name in ('world_first_hunt_state', 'contract_instances', 'encounter_admissions', 'world_proof_claims', 'encounter_activation_policies') order by table_name",
  );
  assert.deepEqual(
    firstHuntTables.rows.map(({ table_name }) => table_name),
    [
      'contract_instances',
      'encounter_activation_policies',
      'encounter_admissions',
      'world_first_hunt_state',
      'world_proof_claims',
    ],
  );

  await downToFirstHunt();
  const firstHuntWorldId = 'migration-smoke-first-hunt';
  await client.query(
    `insert into world_first_hunt_state
      (world_id, schema_version, profile_id, genesis_source_id, revision, seed,
       issuer_id, issuer_area_id, wallet_id, wallet_q, hostiles)
     values ($1, 1, 'migration-smoke', 'smoke-genesis', 0, 1,
       'smoke-issuer', 'smoke-market', 'smoke-wallet', 200000000, '[]'::jsonb)`,
    [firstHuntWorldId],
  );
  await assert.rejects(
    runMigrations(client, 'down'),
    /refusing to delete persisted FIRST HUNT runtime state/u,
  );
  await client.query('delete from world_first_hunt_state where world_id = $1', [firstHuntWorldId]);
  const firstHuntGuardDown = await runMigrations(client, 'down');
  assert.deepEqual(firstHuntGuardDown.applied, ['0010_first_hunt_runtime']);

  const provenanceAccountId = '00000000-0000-4000-8000-000000000009';
  const provenanceEncounterId = '00000000-0000-4000-8000-000000000019';
  await client.query('insert into identity_accounts (id, issuer, subject) values ($1, $2, $3)', [
    provenanceAccountId,
    'migration-smoke',
    'admission-source',
  ]);
  await client.query(
    `insert into encounters
      (id, world_id, schema_version, setup, state, revision, status,
       activation_id, activation_epoch, deadline_at)
     values ($1, 'migration-smoke', 1, '{}'::json, '{}'::json, 0, 'resolved', null, 0, null)`,
    [provenanceEncounterId],
  );
  await client.query(
    `insert into encounter_participants
      (encounter_id, account_id, side_id, unit_ids, admission_source)
     values ($1, $2, 'smoke-side', '[]'::jsonb, 'company_binding')`,
    [provenanceEncounterId, provenanceAccountId],
  );
  await assert.rejects(
    runMigrations(client, 'down'),
    /cannot roll back encounter admission sources/u,
  );
  await client.query('delete from encounter_participants where encounter_id = $1', [
    provenanceEncounterId,
  ]);
  await client.query(
    `insert into encounter_ai_controllers (encounter_id, unit_id, doctrine, admission_source)
     values ($1, 'smoke-hostile', 'aggressive', 'world_hostile')`,
    [provenanceEncounterId],
  );
  await assert.rejects(
    runMigrations(client, 'down'),
    /cannot roll back encounter admission sources/u,
  );
  await client.query('delete from encounter_ai_controllers where encounter_id = $1', [
    provenanceEncounterId,
  ]);
  await client.query('delete from encounters where id = $1', [provenanceEncounterId]);
  await client.query('delete from identity_accounts where id = $1', [provenanceAccountId]);
  const firstHuntRestored = await runMigrations(client, 'up');
  assert.deepEqual(firstHuntRestored.applied, [
    '0010_first_hunt_runtime',
    '0011_encounter_leadership_choices',
    '0012_ordinary_contracts',
    '0013_world_hunt_states',
    '0014_settlement_supplies',
    '0015_world_lab_npc_groups',
    '0016_world_lab_pursuits',
    '0017_world_lab_pursuit_order_ids',
    '0018_company_cartography',
    '0019_world_recruit_pool',
    '0020_hunt_attempts',
    '0021_playground',
    '0022_playground_encounters',
    '0023_map_editor',
    '0024_playground_campaign_time',
    '0025_qa_world_clock',
    ...campaignMigrations,
  ]);

  const company = createCompanyStorageFixture();
  const studyTask = company.learning.tasks.tasks[0];
  assert.ok(studyTask);
  const companyId = company.economy.lifecycle.companyId;
  const worldId = company.economy.lifecycle.worldId;
  const characterIds = new Set(
    company.economy.lifecycle.characters.map((character) => character.identity.characterId),
  );
  assert.equal(studyTask.start.command.companyId, companyId);
  assert.equal(studyTask.start.command.worldId, worldId);
  assert.ok(characterIds.has(studyTask.start.command.payload.characterId));
  assert.equal(studyTask.start.taskId, 'storage-study-task');
  assert.equal(studyTask.start.command.payload.goal.sectionId, 'wound-care-basics-1');
  const studyInterval = company.learning.studyAccess.intervals[0];
  assert.equal(studyInterval?.itemId, 'copy');
  assert.ok(
    company.economy.physical?.items.some(
      (item) =>
        item.itemId === studyInterval?.itemId &&
        item.owner.kind === 'CHARACTER' &&
        item.owner.id === studyTask.start.command.payload.characterId &&
        item.containerId === studyInterval.containerId,
    ),
  );
  assert.deepEqual(company.learning.studyProgress[0]?.learnedCarry, {
    numerator: '1',
    denominator: '9',
  });
  assert.equal(company.social.relations.length, 1);
  assert.equal(company.social.chronicle[0]?.factId, 'storage-known-fact');
  assert.ok(
    company.social.relations.every(
      (relation) => characterIds.has(relation.fromId) && characterIds.has(relation.toId),
    ),
  );
  assert.ok(
    company.social.chronicle.every(
      (fact) =>
        characterIds.has(fact.personId) &&
        (fact.otherId === undefined || characterIds.has(fact.otherId)),
    ),
  );
  assert.equal(
    company.economy.finance.wallets.find((wallet) => wallet.walletId === 'purse')?.cashQ,
    '9007199254740993123456789',
  );
  const privateAccount = company.economy.finance.accounts.find(
    (account) =>
      account.recipient.kind === 'CHARACTER' &&
      account.recipient.id === company.social.relations[0]?.toId,
  );
  assert.deepEqual(
    privateAccount && {
      actualPaused: privateAccount.actualPaused,
      knownPaused: privateAccount.knownPaused,
    },
    { actualPaused: true, knownPaused: false },
  );
  assert.ok(company.encounter.active?.appliedReceipts.length);
  const commandValue = command(
    company.economy,
    'AdvanceCampaign',
    { toTick: company.economy.lifecycle.campaignTick, authoritativeInputs: [] },
    'company-storage-roundtrip-command',
    'SYSTEM',
  );
  const parsed = parseCompanyCommand(commandValue);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('Expected a valid storage roundtrip command');
  const requestKey = canonicalJson(parsed.command);
  const receiptId = 'company-storage-roundtrip-receipt';
  const database = createDatabase(connectionString);
  try {
    await database.transaction().execute(async (transaction) => {
      const foreignCommand = { ...parsed.command, companyId: 'foreign-company' };
      await assert.rejects(
        saveCompanyAggregate(transaction, company, {
          receipt: {
            receiptId,
            commandId: foreignCommand.commandId,
            sourceKey: companySourceKey(foreignCommand),
            requestKey: canonicalJson(foreignCommand),
            response: { kind: 'PREPARED' },
            resultingRevision: company.economy.lifecycle.revision,
          },
          command: foreignCommand,
          auditEvents: [],
        }),
        TypeError,
      );

      const saved = await saveCompanyAggregate(transaction, company, {
        receipt: {
          receiptId,
          commandId: parsed.command.commandId,
          sourceKey: companySourceKey(parsed.command),
          requestKey,
          response: { kind: 'PREPARED', resultingRevision: company.economy.lifecycle.revision },
          resultingRevision: company.economy.lifecycle.revision,
        },
        command: parsed.command,
        auditEvents: [
          {
            eventId: 'company-storage-roundtrip-event-0',
            revision: company.economy.lifecycle.revision,
            event: { type: 'company.snapshot.saved' },
          },
          {
            eventId: 'company-storage-roundtrip-event-1',
            revision: company.economy.lifecycle.revision,
            event: { type: 'company.snapshot.saved' },
          },
        ],
      });
      assert.deepEqual(saved, company);
    });
  } finally {
    await database.destroy();
  }

  // Read committed storage through a new pool so this proves cross-connection durability.
  const readbackDatabase = createDatabase(connectionString);
  try {
    await readbackDatabase.transaction().execute(async (transaction) => {
      assert.deepEqual(
        await loadCompanyAggregate(
          transaction,
          company.economy.lifecycle.worldId,
          company.economy.lifecycle.companyId,
        ),
        company,
      );
      assert.deepEqual(
        await readCompanyReceipt(
          transaction,
          company.economy.lifecycle.worldId,
          company.economy.lifecycle.companyId,
          receiptId,
        ),
        {
          receiptId,
          commandId: parsed.command.commandId,
          sourceKey: companySourceKey(parsed.command),
          requestKey,
          response: { kind: 'PREPARED', resultingRevision: company.economy.lifecycle.revision },
          resultingRevision: company.economy.lifecycle.revision,
        },
      );
      assert.deepEqual(
        await listCompanyAuditEvents(
          transaction,
          company.economy.lifecycle.worldId,
          company.economy.lifecycle.companyId,
        ),
        [
          {
            eventId: 'company-storage-roundtrip-event-0',
            revision: company.economy.lifecycle.revision,
            event: { type: 'company.snapshot.saved' },
          },
          {
            eventId: 'company-storage-roundtrip-event-1',
            revision: company.economy.lifecycle.revision,
            event: { type: 'company.snapshot.saved' },
          },
        ],
      );
    });

    const originalWorldId = company.economy.lifecycle.worldId;
    const originalCompanyId = company.economy.lifecycle.companyId;
    const roadOwner = [originalWorldId, originalCompanyId];
    await client.query(
      `insert into company_road_observations
         (world_id, company_id, map_edition, kind, x_micro_fp, z_micro_fp, observed_at_ms, expires_at_ms)
       values ($1, $2, 'test-edition', 'PATROL', -10, 30, 100, 300100)`,
      roadOwner,
    );
    await client.query(
      `insert into settlement_supplies (world_id, site_id, revision, rations, cash_q, repair_units_sold)
       values ($1, 'kamenny-brod', 1, 300, 0, 2)`,
      [originalWorldId],
    );
    await client.query(
      `insert into recruit_tryouts (world_id, company_id, character_id, command_id, amount_q)
       values ($1, $2, 'tried-stranger', 'tryout-1', 5000000)`,
      roadOwner,
    );
    await client.query(
      `insert into company_road_status
         (world_id, company_id, online_at_ms, x_micro_fp, z_micro_fp, truce_until_ms, truce_reason)
       values ($1, $2, 100, -10, 30, 300100, 'ESCAPE')`,
      roadOwner,
    );
    await assert.rejects(
      client.query('update company_road_status set truce_reason = null'),
      /violates check constraint/u,
    );
    const bandEncounterId = '00000000-0000-4000-8000-000000000038';
    await client.query(
      `insert into encounters
        (id, world_id, schema_version, setup, state, revision, status,
         activation_id, activation_epoch, deadline_at)
       values ($1, $2, 1, '{}'::json, '{}'::json, 0, 'resolved', null, 0, null)`,
      [bandEncounterId, originalWorldId],
    );
    await client.query(
      `insert into world_bands
         (world_id, band_id, generation_day, state, since_ms, x_micro_fp, z_micro_fp,
          target_company_id, encounter_id)
       values ($1, 'south-road', 0, 'BATTLE', 100, -10, 30, $2, $3)`,
      [...roadOwner, bandEncounterId],
    );
    await assert.rejects(
      client.query("update world_bands set state = 'PATROL'"),
      /violates check constraint/u,
    );
    /** The company still waits for the result of its battle, whatever the band does meanwhile. */
    const awaitResult = async (instanceId: string) => {
      const bandInstance = [originalWorldId, instanceId];
      await client.query(
        `insert into contract_instances
           (world_id, instance_id, profile_id, terms, terms_digest, revision)
         values ($1, $2, 'test-band', '{}'::jsonb, decode(repeat('00', 32), 'hex'), 0)`,
        bandInstance,
      );
      await client.query(
        `insert into encounter_admissions
           (world_id, instance_id, encounter_id, binding_version, binding, terminal_revision)
         values ($1, $2, $3, 2, '{}'::jsonb, 4)`,
        [...bandInstance, bandEncounterId],
      );
    };
    const forgetBattle = async (instanceId: string) => {
      await client.query('delete from encounter_admissions where encounter_id = $1', [
        bandEncounterId,
      ]);
      await client.query('delete from contract_instances where instance_id = $1', [instanceId]);
    };
    await client.query(
      `insert into world_first_hunt_state
         (world_id, schema_version, profile_id, genesis_source_id, revision, seed,
          issuer_id, issuer_area_id, wallet_id, wallet_q, hostiles)
       values ($1, 1, 'test', 'test', 0, 1, 'test', 'test', 'test', 0, '[]'::jsonb)`,
      [originalWorldId],
    );

    // Nothing holds back the raids or the daily supplies. A battle with a band from a lair holds back the
    // step below: the older code knows no such battle.
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0044_onward_companies']);
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0043_company_goals']);
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0042_settlement_raids']);
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0041_daily_supplies']);
    const lairBattle = 'ci.m1.band-wood-road.bridge.0';
    await client.query(
      `insert into world_bands
         (world_id, band_id, lair_place, asked_on_day, generation_day, state, since_ms,
          x_micro_fp, z_micro_fp)
       values ($1, 'wood-road', 'bridge', 0, 0, 'RETURN', 100, 10, 20)`,
      [originalWorldId],
    );
    await assert.rejects(
      client.query(
        `update world_bands set state = 'BATTLE', target_company_id = $1,
         encounter_id = $2 where band_id = 'wood-road'`,
        [originalCompanyId, bandEncounterId],
      ),
      /world_bands_target_key/u,
    );
    await awaitResult(lairBattle);
    await assert.rejects(runMigrations(client, 'down'), /a company fights a band from a lair/u);
    await forgetBattle(lairBattle);
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0040_lair_bands']);
    assert.deepEqual((await client.query('select band_id, state from world_bands')).rows, [
      { band_id: 'south-road', state: 'BATTLE' },
    ]);

    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0039_market_trades']);
    await assert.rejects(runMigrations(client, 'down'), /a company fights a roaming band/u);
    // The band has moved on.
    await client.query('delete from world_bands');
    await awaitResult('ci.m1.band-south-road.0');
    await assert.rejects(runMigrations(client, 'down'), /a company fights a roaming band/u);
    await client.query(
      `update encounter_admissions set effects_source_id = 'settled', effects_applied_at = now()
       where encounter_id = $1`,
      [bandEncounterId],
    );
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0038_world_bands']);
    await forgetBattle('ci.m1.band-south-road.0');
    await client.query('delete from world_first_hunt_state where world_id = $1', [originalWorldId]);
    await client.query('delete from encounters where id = $1', [bandEncounterId]);
    await assert.rejects(runMigrations(client, 'down'), /companies hold paid recruit tryouts/u);
    assert.deepEqual(
      (await client.query('select character_id, amount_q::text from recruit_tryouts')).rows,
      [{ character_id: 'tried-stranger', amount_q: '5000000' }],
    );
    await client.query(
      'delete from recruit_tryouts where world_id = $1 and company_id = $2',
      roadOwner,
    );
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0037_recruit_tryouts']);
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0036_finished_company_flag']);
    await assert.rejects(runMigrations(client, 'down'), /record of sold repair kits/u);
    await client.query('delete from settlement_supplies where world_id = $1', [originalWorldId]);
    assert.deepEqual((await runMigrations(client, 'down')).applied, ['0035_repair_kit_sales']);
    await assert.rejects(runMigrations(client, 'down'), /retained road observations exist/u);
    assert.deepEqual(
      (
        await client.query(
          'select observed_at_ms::text, x_micro_fp::text from company_road_observations',
        )
      ).rows,
      [{ observed_at_ms: '100', x_micro_fp: '-10' }],
    );
    await client.query(
      'delete from company_road_observations where world_id = $1 and company_id = $2',
      roadOwner,
    );
    assert.deepEqual((await runMigrations(client, 'up')).applied, [
      '0035_repair_kit_sales',
      '0036_finished_company_flag',
      '0037_recruit_tryouts',
      '0038_world_bands',
      '0039_market_trades',
      '0040_lair_bands',
      '0041_daily_supplies',
      '0042_settlement_raids',
      '0043_company_goals',
      '0044_onward_companies',
    ]);
    const original = await client.query<{
      state: unknown;
      ruleset_id: string;
      public_revision: string;
      canonical_revision: string;
    }>(
      'select state, ruleset_id, public_revision, canonical_revision from company_snapshots where world_id = $1 and company_id = $2',
      [originalWorldId, originalCompanyId],
    );
    const originalRow = original.rows[0];
    assert.ok(originalRow);
    const corruptedRows = [
      {
        name: 'unsupported ruleset version',
        sql: 'update company_snapshots set ruleset_id = $1 where world_id = $2 and company_id = $3',
        values: ['future-ruleset', originalWorldId, originalCompanyId],
      },
      {
        name: 'public revision cursor mismatch',
        sql: 'update company_snapshots set public_revision = $1 where world_id = $2 and company_id = $3',
        values: ['999999', originalWorldId, originalCompanyId],
      },
      {
        name: 'canonical revision cursor mismatch',
        sql: 'update company_snapshots set canonical_revision = $1 where world_id = $2 and company_id = $3',
        values: ['999999', originalWorldId, originalCompanyId],
      },
    ] as const;
    for (const row of corruptedRows) {
      await client.query(row.sql, [...row.values]);
      const beforeRead = await client.query(
        'select * from company_snapshots where world_id = $1 and company_id = $2',
        [originalWorldId, originalCompanyId],
      );
      await assert.rejects(
        readbackDatabase
          .transaction()
          .execute((transaction) =>
            loadCompanyAggregate(transaction, originalWorldId, originalCompanyId),
          ),
        TypeError,
        `loader must reject ${row.name}`,
      );
      const afterRead = await client.query(
        'select * from company_snapshots where world_id = $1 and company_id = $2',
        [originalWorldId, originalCompanyId],
      );
      assert.deepEqual(
        afterRead.rows,
        beforeRead.rows,
        `${row.name} read must not rewrite the row`,
      );
      await client.query(
        'update company_snapshots set state = $1::jsonb, ruleset_id = $2, public_revision = $3, canonical_revision = $4 where world_id = $5 and company_id = $6',
        [
          JSON.stringify(originalRow.state),
          originalRow.ruleset_id,
          originalRow.public_revision,
          originalRow.canonical_revision,
          originalWorldId,
          originalCompanyId,
        ],
      );
    }

    const foreignWorldId = 'foreign-world';
    await client.query(
      `insert into company_snapshots
        (world_id, company_id, schema_version, ruleset_id, catalogue_version,
         command_schema_version, public_revision, canonical_revision, state)
       select $1, company_id, schema_version, ruleset_id, catalogue_version,
              command_schema_version, public_revision, canonical_revision, state
       from company_snapshots where world_id = $2 and company_id = $3`,
      [foreignWorldId, originalWorldId, originalCompanyId],
    );
    const foreignScopeBeforeRead = await client.query(
      'select * from company_snapshots where world_id = $1 and company_id = $2',
      [foreignWorldId, originalCompanyId],
    );
    await assert.rejects(
      readbackDatabase
        .transaction()
        .execute((transaction) =>
          loadCompanyAggregate(transaction, foreignWorldId, originalCompanyId),
        ),
      {
        name: 'TypeError',
        message: 'Company snapshot scope does not match its root',
      },
    );
    const foreignScopeAfterRead = await client.query(
      'select * from company_snapshots where world_id = $1 and company_id = $2',
      [foreignWorldId, originalCompanyId],
    );
    assert.deepEqual(foreignScopeAfterRead.rows, foreignScopeBeforeRead.rows);
    await client.query('delete from company_snapshots where world_id = $1 and company_id = $2', [
      foreignWorldId,
      originalCompanyId,
    ]);
  } finally {
    await readbackDatabase.destroy();
  }

  await downToFirstHunt();
  const firstHuntDown = await runMigrations(client, 'down');
  assert.deepEqual(firstHuntDown.applied, ['0010_first_hunt_runtime']);
  const admissionSourceDown = await runMigrations(client, 'down');
  assert.deepEqual(admissionSourceDown.applied, ['0009_encounter_admission_sources']);
  const worldTravelDown = await runMigrations(client, 'down');
  assert.deepEqual(worldTravelDown.applied, ['0008_world_travel']);
  const openingOptionsDown = await runMigrations(client, 'down');
  assert.deepEqual(openingOptionsDown.applied, ['0007_company_opening_options']);
  const accountOwnersDown = await runMigrations(client, 'down');
  assert.deepEqual(accountOwnersDown.applied, ['0006_company_account_owners']);
  const companyDown = await runMigrations(client, 'down');
  assert.deepEqual(companyDown.applied, ['0005_company_domain']);
  const preservedEncounterTable = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.encounters')::text as table_name",
  );
  assert.equal(preservedEncounterTable.rows[0]?.table_name, 'encounters');

  const runtimeDown = await runMigrations(client, 'down');
  assert.deepEqual(runtimeDown.applied, ['0004_encounter_runtime']);
  const legacyEncounterId = '00000000-0000-4000-8000-000000000004';
  await client.query(
    `insert into encounters
      (id, world_id, schema_version, setup, state, revision, status,
       activation_id, activation_epoch, deadline_at)
     values ($1, 'migration-smoke', 1, '{}'::json, '{}'::json, 0, 'resolved', null, 0, now())`,
    [legacyEncounterId],
  );
  const upgradeWithResolvedEncounter = await runMigrations(client, 'up');
  assert.deepEqual(upgradeWithResolvedEncounter.applied, [
    '0004_encounter_runtime',
    '0005_company_domain',
    '0006_company_account_owners',
    '0007_company_opening_options',
    '0008_world_travel',
    '0009_encounter_admission_sources',
    '0010_first_hunt_runtime',
    '0011_encounter_leadership_choices',
    '0012_ordinary_contracts',
    '0013_world_hunt_states',
    '0014_settlement_supplies',
    '0015_world_lab_npc_groups',
    '0016_world_lab_pursuits',
    '0017_world_lab_pursuit_order_ids',
    '0018_company_cartography',
    '0019_world_recruit_pool',
    '0020_hunt_attempts',
    '0021_playground',
    '0022_playground_encounters',
    '0023_map_editor',
    '0024_playground_campaign_time',
    '0025_qa_world_clock',
    ...campaignMigrations,
  ]);
  const preservedLegacyEncounter = await client.query<{
    readonly status: string;
    readonly deadline_at: Date;
    readonly ai_wake_at: Date | null;
  }>('select status, deadline_at, ai_wake_at from encounters where id = $1', [legacyEncounterId]);
  const legacyEncounter = preservedLegacyEncounter.rows[0];
  assert.ok(legacyEncounter !== undefined);
  assert.equal(legacyEncounter.status, 'resolved');
  assert.ok(legacyEncounter.deadline_at instanceof Date);
  assert.equal(legacyEncounter.ai_wake_at, null);

  const identityTables = await client.query<{ table_name: string }>(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name in ('identity_accounts', 'identity_sessions', 'identity_oidc_flows') order by table_name",
  );
  assert.deepEqual(
    identityTables.rows.map(({ table_name }) => table_name),
    ['identity_accounts', 'identity_oidc_flows', 'identity_sessions'],
  );

  const encounterTables = await client.query<{ table_name: string }>(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name in ('encounters', 'encounter_ai_controllers', 'encounter_participants', 'encounter_commands', 'encounter_events', 'encounter_receipts') order by table_name",
  );
  assert.deepEqual(
    encounterTables.rows.map(({ table_name }) => table_name),
    [
      'encounter_ai_controllers',
      'encounter_commands',
      'encounter_events',
      'encounter_participants',
      'encounter_receipts',
      'encounters',
    ],
  );

  await downToFirstHunt();
  const firstDown = await runMigrations(client, 'down');
  assert.deepEqual(firstDown.applied, ['0010_first_hunt_runtime']);
  const secondDown = await runMigrations(client, 'down');
  assert.deepEqual(secondDown.applied, ['0009_encounter_admission_sources']);
  const thirdDown = await runMigrations(client, 'down');
  assert.deepEqual(thirdDown.applied, ['0008_world_travel']);
  const fourthDown = await runMigrations(client, 'down');
  assert.deepEqual(fourthDown.applied, ['0007_company_opening_options']);
  const fifthDown = await runMigrations(client, 'down');
  assert.deepEqual(fifthDown.applied, ['0006_company_account_owners']);
  const sixthDown = await runMigrations(client, 'down');
  assert.deepEqual(sixthDown.applied, ['0005_company_domain']);
  const afterCompanyDown = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.encounters')::text as table_name",
  );
  assert.equal(afterCompanyDown.rows[0]?.table_name, 'encounters');
  const seventhDown = await runMigrations(client, 'down');
  assert.deepEqual(seventhDown.applied, ['0004_encounter_runtime']);
  const afterRuntimeDown = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.encounters')::text as table_name",
  );
  assert.equal(afterRuntimeDown.rows[0]?.table_name, 'encounters');
  const eighthDown = await runMigrations(client, 'down');
  assert.deepEqual(eighthDown.applied, ['0003_encounters']);
  const afterEncounterDown = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.encounters')::text as table_name",
  );
  assert.equal(afterEncounterDown.rows[0]?.table_name, null);
  const ninthDown = await runMigrations(client, 'down');
  assert.deepEqual(ninthDown.applied, ['0002_identity']);
  const afterIdentityDown = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.identity_accounts')::text as table_name",
  );
  assert.equal(afterIdentityDown.rows[0]?.table_name, null);

  const tenthDown = await runMigrations(client, 'down');
  assert.deepEqual(tenthDown.applied, ['0001_foundation']);

  const eleventhDown = await runMigrations(client, 'down');
  assert.deepEqual(eleventhDown.applied, []);

  const afterDown = await client.query<{ table_name: string | null }>(
    "select to_regclass('public.engineering_schema_probe')::text as table_name",
  );
  assert.equal(afterDown.rows[0]?.table_name, null);

  process.stdout.write(`${JSON.stringify({ event: 'migration.smoke', status: 'ok' })}\n`);
} finally {
  await client.end();
}
