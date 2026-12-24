import { Kysely, PostgresDialect, sql, type Generated, type GeneratedAlways } from 'kysely';
import { Pool } from 'pg';
import { createLogger } from '../logger.js';

interface SchemaMigrationsTable {
  readonly name: string;
  readonly applied_at: Date;
}

interface EngineeringSchemaProbeTable {
  readonly id: number;
  readonly installed_at: Date;
}

interface IdentityAccountTable {
  readonly id: string;
  readonly issuer: string;
  readonly subject: string;
  readonly created_at: Generated<Date>;
}

interface IdentitySessionTable {
  readonly token_digest: Buffer;
  readonly account_id: string;
  readonly created_at: Generated<Date>;
  readonly expires_at: Date;
  readonly revoked_at: Generated<Date | null>;
}

interface IdentityOidcFlowTable {
  readonly state_digest: Buffer;
  readonly browser_digest: Buffer;
  readonly code_verifier: string;
  readonly nonce: string;
  readonly created_at: Generated<Date>;
  readonly expires_at: Date;
}

interface EncounterTable {
  readonly id: string;
  readonly world_id: string;
  readonly schema_version: number;
  readonly setup: unknown;
  readonly state: unknown;
  readonly revision: number;
  readonly status: 'active' | 'resolved';
  readonly activation_id: string | null;
  readonly activation_epoch: number;
  readonly deadline_at: Generated<Date | null>;
  readonly ai_wake_at: Generated<Date | null>;
  readonly admission_light: Generated<'DAY' | 'NIGHT' | null>;
  readonly created_at: Generated<Date>;
}

interface EncounterParticipantTable {
  readonly encounter_id: string;
  readonly account_id: string;
  readonly side_id: string;
  readonly unit_ids: unknown;
  readonly admission_source: 'fixture' | 'company_binding';
  readonly afk: Generated<boolean>;
  readonly resume_requested_after_epoch: Generated<number | null>;
}

interface EncounterCommandTable {
  readonly encounter_id: string;
  readonly revision: number;
  readonly command_id: string;
  readonly account_id: string | null;
  readonly source_kind: Generated<'account' | 'system_ai'>;
  readonly activation_policy_id: Generated<string | null>;
  readonly campaign_tick: Generated<string | null>;
  readonly body_digest: Buffer;
  readonly command: unknown;
  readonly accepted_at: Generated<Date>;
}

interface EncounterEventTable {
  readonly encounter_id: string;
  readonly revision: number;
  readonly ordinal: number;
  readonly event_id: string;
  readonly event: unknown;
}

interface EncounterReceiptTable {
  readonly encounter_id: string;
  readonly command_id: string;
  readonly receipt_id: string;
  readonly account_id: string | null;
  readonly source_kind: Generated<'account' | 'system_ai'>;
  readonly activation_policy_id: Generated<string | null>;
  readonly body_digest: Buffer;
  readonly response: unknown;
  readonly resulting_revision: number;
}

interface CompanySnapshotTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly schema_version: number;
  readonly ruleset_id: string;
  readonly catalogue_version: string;
  readonly command_schema_version: number;
  readonly public_revision: string;
  readonly canonical_revision: string;
  readonly state: unknown;
  readonly updated_at: Generated<Date>;
  /** PostgreSQL derives it from the state: the same answer as companyRunIsOver. */
  readonly run_over: GeneratedAlways<boolean | null>;
}

interface CompanyReceiptTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly receipt_id: string;
  readonly command_id: string;
  readonly source_key: string | null;
  readonly request_key: string;
  readonly response: unknown;
  readonly resulting_revision: string;
  readonly created_at: Generated<Date>;
}

interface CompanyAuditEventTable {
  readonly sequence: Generated<number>;
  readonly world_id: string;
  readonly company_id: string;
  readonly revision: string;
  readonly event_id: string;
  readonly event: unknown;
  readonly created_at: Generated<Date>;
}

interface CompanyAccountOwnerTable {
  readonly world_id: string;
  readonly account_id: string;
  readonly company_id: string;
  readonly created_at: Generated<Date>;
}

interface CompanyReturnReportCursorTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly acknowledged_tick: string;
  readonly acknowledged_event_sequence: string;
  readonly acknowledged_movement_count: string;
  readonly acknowledged_food: unknown;
  readonly acknowledged_contract_outcomes: unknown;
  readonly acknowledged_owed_q: string;
  readonly acknowledged_debt_q: string;
  readonly last_acknowledged_report_id: string | null;
  readonly offered_report_id: string | null;
  readonly offered_tick: string | null;
  readonly offered_event_sequence: string | null;
  readonly offered_movement_count: string | null;
  readonly offered_food: unknown | null;
  readonly offered_contract_outcomes: unknown;
  readonly offered_owed_q: string | null;
  readonly offered_debt_q: string | null;
  readonly offered_report: unknown | null;
  readonly updated_at: Generated<Date>;
}

interface CompanyOpeningOptionTable {
  readonly id: string;
  readonly world_id: string;
  readonly account_id: string;
  readonly company_id: string;
  readonly evidence: unknown;
  readonly created_at: Generated<Date>;
  readonly expires_at: Date;
  readonly consumed_at: Generated<Date | null>;
  readonly consumed_command_id: Generated<string | null>;
  readonly consumed_request_key: Generated<string | null>;
}

interface WorldCampaignClockTable {
  readonly qa_offset_ms: Generated<string>;
  readonly world_id: string;
  readonly epoch_ms: string;
  readonly starting_tick: string;
  readonly updated_at: Generated<Date>;
}

interface WorldRecruitOfferTable {
  readonly world_id: string;
  readonly offer_id: string;
  readonly offer_revision: string;
  readonly site_id: string;
  readonly area_id: string;
  readonly character_id: string;
  readonly candidate: unknown;
  readonly vitals: unknown;
  readonly wallet: unknown;
  readonly consumed_company_id: string | null;
  readonly consumed_command_id: string | null;
  readonly consumed_at: Generated<Date | null>;
}

interface RecruitTryoutTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly character_id: string;
  readonly command_id: string;
  readonly amount_q: string;
  readonly tried_at: Generated<Date>;
}

interface WorldBandTable {
  readonly world_id: string;
  readonly band_id: string;
  readonly generation_day: number;
  readonly state: 'PATROL' | 'CHASE' | 'BATTLE' | 'RETURN' | 'BEATEN' | 'AWAY';
  readonly since_ms: string;
  readonly x_micro_fp: string | null;
  readonly z_micro_fp: string | null;
  readonly target_company_id: string | null;
  readonly chase_at_ms: string | null;
  readonly seen_at_ms: string | null;
  readonly seen_x_micro_fp: string | null;
  readonly seen_z_micro_fp: string | null;
  readonly encounter_id: string | null;
  readonly back_on_day: number | null;
  readonly lair_place: string | null;
  readonly broken_on_day: number | null;
  readonly asked_on_day: number | null;
}

interface CompanyRoadStatusTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly online_at_ms: string;
  readonly x_micro_fp: string;
  readonly z_micro_fp: string;
  readonly truce_until_ms: string | null;
  readonly truce_reason: 'WIN' | 'ESCAPE' | 'RETREAT' | 'REFUSED' | 'RETURN' | null;
  readonly attack_band_id: string | null;
  readonly attack_until_ms: string | null;
  readonly battle_instance_id: string | null;
  readonly battle_x_micro_fp: string | null;
  readonly battle_z_micro_fp: string | null;
  readonly battle_won: boolean | null;
  /** The battle that ended without the player. The rules still have to lead his company on. */
  readonly onward_encounter_id: Generated<string | null>;
}

interface WorldPartyRouteTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly party_id: string;
  readonly route_epoch: string;
  readonly segment_id: string;
  readonly profile_id: string;
  readonly region_version: string;
  readonly status: 'IN_TRANSIT' | 'ARRIVED';
  readonly accepted_route: unknown;
  readonly updated_at: Generated<Date>;
}

interface WorldRouteReceiptTable {
  readonly world_id: string;
  readonly company_id: string;
  readonly command_id: string;
  readonly account_id: string;
  readonly request_key: string;
  readonly response: unknown;
  readonly resulting_public_revision: string;
  readonly created_at: Generated<Date>;
}

interface WorldFirstHuntStateTable {
  readonly world_id: string;
  readonly schema_version: number;
  readonly profile_id: string;
  readonly genesis_source_id: string;
  readonly revision: string;
  readonly seed: string;
  readonly issuer_id: string;
  readonly issuer_area_id: string;
  readonly wallet_id: string;
  readonly wallet_q: string;
  readonly hostiles: unknown;
}

interface StoryWorldStateTable {
  readonly world_id: string;
  readonly mission_id: string;
  readonly definition_version: number;
  readonly revision: string;
  readonly state: unknown;
  readonly created_at: Generated<Date>;
  readonly updated_at: Generated<Date>;
}

interface StoryCompanyStateTable {
  readonly world_id: string;
  readonly mission_id: string;
  readonly company_id: string;
  readonly definition_version: number;
  readonly revision: string;
  readonly state: unknown;
  readonly created_at: Generated<Date>;
  readonly updated_at: Generated<Date>;
}

interface StoryCommandReceiptTable {
  readonly world_id: string;
  readonly mission_id: string;
  readonly company_id: string;
  readonly command_id: string;
  readonly account_id: string;
  readonly request_key: string;
  readonly response: unknown;
  readonly created_at: Generated<Date>;
}

interface ContractInstanceTable {
  readonly world_id: string;
  readonly instance_id: string;
  readonly profile_id: string;
  readonly terms: unknown;
  readonly terms_digest: Buffer;
  readonly revision: string;
  readonly owner_company_id: string | null;
  readonly helper_company_id: string | null;
  readonly owner_join: unknown | null;
  readonly helper_join: unknown | null;
  readonly owner_join_attempt_no: Generated<number | null>;
  readonly helper_join_attempt_no: Generated<number | null>;
}

interface EncounterAdmissionTable {
  readonly attempt_no: Generated<number>;
  readonly is_current: Generated<boolean>;
  readonly encounter_id: string;
  readonly world_id: string;
  readonly instance_id: string;
  readonly binding_version: number;
  readonly binding: unknown;
  readonly terminal_revision: number | null;
  readonly effects_source_id: string | null;
  readonly effects_applied_at: Generated<Date | null>;
}

interface WorldProofClaimTable {
  readonly world_id: string;
  readonly item_id: string;
  readonly source_id: string;
  readonly encounter_id: string;
  readonly terminal_revision: number;
  readonly ground_item: unknown | null;
  readonly custodian_company_id: string | null;
  readonly redeemed_company_id: string | null;
  readonly redemption_receipt_id: string | null;
}

interface EncounterActivationPolicyTable {
  readonly encounter_id: string;
  readonly activation_id: string;
  readonly activation_epoch: number;
  readonly account_id: string;
  readonly unit_id: string;
  readonly policy_version: string;
  readonly mode: 'HUMAN' | 'AFK';
  readonly started_at: Date;
  readonly deadline_at: Date;
  readonly campaign_tick: string;
  readonly timeout_command_id: string;
}

export interface DatabaseSchema {
  readonly settlement_supplies: {
    readonly world_id: string;
    readonly site_id: string;
    readonly revision: string;
    readonly rations: number;
    readonly herbalist_medical_units: Generated<number>;
    /** When the two shelves above were last written; deliveries count from here. */
    readonly stocked_at_tick: Generated<string>;
    readonly repair_units_sold: Generated<number>;
    readonly chapel_cash_q: Generated<string>;
    readonly cash_q: string;
  };
  readonly settlement_raids: {
    readonly world_id: string;
    /** The lair whose people came. */
    readonly instance_id: string;
    /** Null when others had robbed a settlement on that day. */
    readonly robbed_site_id: string | null;
    readonly campaign_day: number;
  };
  readonly company_goals: {
    readonly id: GeneratedAlways<string>;
    readonly world_id: string;
    readonly company_id: string;
    readonly goal_id: string;
    readonly after_sequence: string;
    readonly chosen_at: Generated<Date>;
    readonly reached_at: Generated<Date | null>;
  };
  readonly mill_descent_kit_stock: {
    readonly world_id: string;
    readonly revision: string;
    readonly quantity: number;
    readonly price_q: string;
    readonly cash_q: string;
  };
  readonly engineering_schema_probe: EngineeringSchemaProbeTable;
  readonly schema_migrations: SchemaMigrationsTable;
  readonly identity_accounts: IdentityAccountTable;
  readonly identity_sessions: IdentitySessionTable;
  readonly identity_oidc_flows: IdentityOidcFlowTable;
  readonly encounters: EncounterTable;
  readonly encounter_participants: EncounterParticipantTable;
  readonly encounter_commands: EncounterCommandTable;
  readonly encounter_events: EncounterEventTable;
  readonly encounter_receipts: EncounterReceiptTable;
  readonly encounter_ai_controllers: {
    readonly encounter_id: string;
    readonly unit_id: string;
    readonly doctrine: 'aggressive' | 'survivor';
    readonly admission_source: 'fixture' | 'world_hostile';
    readonly assigned_at: Generated<Date>;
  };
  readonly company_snapshots: CompanySnapshotTable;
  readonly company_receipts: CompanyReceiptTable;
  readonly company_audit_events: CompanyAuditEventTable;
  readonly company_account_owners: CompanyAccountOwnerTable;
  readonly company_return_report_cursors: CompanyReturnReportCursorTable;
  readonly company_opening_options: CompanyOpeningOptionTable;
  readonly world_campaign_clocks: WorldCampaignClockTable;
  readonly world_recruit_offers: WorldRecruitOfferTable;
  readonly recruit_tryouts: RecruitTryoutTable;
  readonly world_bands: WorldBandTable;
  readonly company_road_status: CompanyRoadStatusTable;
  readonly world_party_routes: WorldPartyRouteTable;
  readonly world_route_receipts: WorldRouteReceiptTable;
  readonly world_first_hunt_state: WorldFirstHuntStateTable;
  readonly story_world_states: StoryWorldStateTable;
  readonly story_company_states: StoryCompanyStateTable;
  readonly story_command_receipts: StoryCommandReceiptTable;
  readonly contract_instances: ContractInstanceTable;
  readonly encounter_admissions: EncounterAdmissionTable;
  readonly world_proof_claims: WorldProofClaimTable;
  readonly encounter_activation_policies: EncounterActivationPolicyTable;
  readonly encounter_leadership_choices: {
    readonly world_id: string;
    readonly encounter_id: string;
    readonly company_id: string;
    readonly account_id: string;
    readonly command_id: string;
    readonly candidate_id: string;
    readonly mode: 'PERMANENT' | 'ACTING' | 'REGENCY';
    readonly chosen_at: Generated<Date>;
  };
  readonly ordinary_contracts: {
    readonly world_id: string;
    readonly instance_id: string;
    readonly profile_id: string;
    readonly revision: string;
    readonly wallet_id: string;
    readonly wallet_q: string;
    readonly state: unknown;
  };
  readonly world_hunt_states: {
    readonly world_id: string;
    readonly instance_id: string;
    readonly schema_version: number;
    readonly profile_id: string;
    readonly genesis_source_id: string;
    readonly revision: string;
    readonly seed: string;
    readonly issuer_id: string;
    readonly issuer_area_id: string;
    readonly wallet_id: string;
    readonly wallet_q: string;
    readonly quest_state: unknown;
    readonly hostiles: unknown;
  };
  readonly ordinary_contract_receipts: {
    readonly world_id: string;
    readonly company_id: string;
    readonly command_id: string;
    readonly instance_id: string;
    readonly request_key: string;
    readonly response: unknown;
    readonly simulation_at_ms: string | null;
    readonly created_at: Generated<Date>;
  };
}

export function createDatabase(connectionString: string): Kysely<DatabaseSchema> {
  const pool = new Pool({
    connectionString,
    max: 5,
    // Fail a request instead of queueing players behind a stuck transaction.
    connectionTimeoutMillis: 10_000,
    idle_in_transaction_session_timeout: 30_000,
  });
  // pg removes its idle listener while a client is checked out. Query and
  // transaction promises report the failure, while this handles its error event.
  pool.on('connect', (client) => {
    client.on('error', () => {});
  });
  // pg removes the failed idle client. Handle its event so readiness can report
  // the outage and the pool can reconnect when PostgreSQL returns.
  pool.on('error', () => {
    createLogger().warn({ event: 'database.connection_lost' }, 'Idle database connection lost');
  });
  return new Kysely<DatabaseSchema>({
    dialect: new PostgresDialect({ pool }),
  });
}

export function createDatabaseReadinessProbe(
  database: Kysely<DatabaseSchema>,
  identityEnabled = false,
  encounterFixturesEnabled = false,
  companyStorageEnabled = false,
  worldStorageEnabled = false,
  firstHuntStorageEnabled = false,
): () => Promise<void> {
  return async () => {
    if (!identityEnabled) {
      await sql`select 1`.execute(database);
    } else {
      await sql`
        select
          accounts.id,
          accounts.issuer,
          accounts.subject,
          accounts.created_at,
          sessions.token_digest,
          sessions.account_id,
          sessions.created_at,
          sessions.expires_at,
          sessions.revoked_at,
          flows.state_digest,
          flows.browser_digest,
          flows.code_verifier,
          flows.nonce,
          flows.created_at,
          flows.expires_at
        from identity_accounts as accounts
        cross join identity_sessions as sessions
        cross join identity_oidc_flows as flows
        limit 0
      `.execute(database);
    }
    if (encounterFixturesEnabled) {
      await sql`
        select
          e.id, e.world_id, e.schema_version, e.setup, e.state, e.revision, e.status,
          e.activation_id, e.activation_epoch, e.deadline_at,
          e.ai_wake_at,
          p.encounter_id, p.account_id, p.side_id, p.unit_ids, p.admission_source,
          p.afk, p.resume_requested_after_epoch,
          c.revision, c.command_id, c.account_id, c.source_kind, c.body_digest, c.command,
          c.activation_policy_id, c.campaign_tick,
          v.revision, v.ordinal, v.event_id, v.event,
          r.command_id, r.receipt_id, r.account_id, r.source_kind, r.body_digest, r.response,
          r.resulting_revision, r.activation_policy_id,
          a.encounter_id, a.unit_id, a.doctrine, a.admission_source, a.assigned_at,
          policies.encounter_id, policies.activation_id, policies.activation_epoch,
          policies.account_id, policies.unit_id, policies.policy_version, policies.mode,
          policies.started_at, policies.deadline_at, policies.campaign_tick,
          policies.timeout_command_id
        from encounters as e
        cross join encounter_participants as p
        cross join encounter_commands as c
        cross join encounter_events as v
        cross join encounter_receipts as r
        cross join encounter_ai_controllers as a
        cross join encounter_activation_policies as policies
        limit 0
      `.execute(database);
    }
    if (companyStorageEnabled) {
      await sql`
        select world_id, item_id, site_id, owner_kind, owner_id, source_id,
          acquired_by_company_id, item from settlement_equipment limit 0
      `.execute(database);
      await sql`select world_id, site_id, revision, rations, herbalist_medical_units, stocked_at_tick, repair_units_sold, chapel_cash_q, cash_q from settlement_supplies limit 0`.execute(
        database,
      );
      await sql`
        select world_id, revision, quantity, price_q, cash_q from mill_descent_kit_stock limit 0
      `.execute(database);
      await sql`
        select world_id, instance_id, robbed_site_id, campaign_day from settlement_raids limit 0
      `.execute(database);
      await sql`
        select owners.world_id, owners.account_id, owners.company_id,
          snapshots.schema_version, snapshots.ruleset_id, snapshots.catalogue_version,
          snapshots.command_schema_version, snapshots.public_revision,
          snapshots.canonical_revision, snapshots.state, snapshots.run_over
        from company_account_owners as owners
        join company_snapshots as snapshots
          on snapshots.world_id = owners.world_id and snapshots.company_id = owners.company_id
        limit 0
      `.execute(database);
      await sql`
        select id, world_id, account_id, company_id, evidence, created_at, expires_at,
          consumed_at, consumed_command_id, consumed_request_key
        from company_opening_options
        limit 0
      `.execute(database);
      await sql`
        select
          r.world_id, r.company_id, r.receipt_id, r.command_id, r.source_key,
          r.request_key, r.response, r.resulting_revision,
          e.sequence, e.revision, e.event_id, e.event
        from company_receipts as r
        cross join company_audit_events as e
        limit 0
      `.execute(database);
      await sql`
        select world_id, company_id, acknowledged_tick, acknowledged_event_sequence,
          acknowledged_movement_count, acknowledged_food, acknowledged_owed_q,
          acknowledged_debt_q, acknowledged_contract_outcomes,
          last_acknowledged_report_id, offered_report_id,
          offered_tick, offered_event_sequence, offered_movement_count, offered_food,
          offered_owed_q, offered_debt_q, offered_contract_outcomes, offered_report, updated_at
        from company_return_report_cursors
        limit 0
      `.execute(database);
      await sql`
        select world_id, mission_id, definition_version, revision, state from story_world_states limit 0
      `.execute(database);
      await sql`
        select world_id, mission_id, company_id, definition_version, revision, state
        from story_company_states limit 0
      `.execute(database);
      await sql`
        select world_id, mission_id, company_id, command_id, account_id, request_key,
          response, created_at
        from story_command_receipts
        limit 0
      `.execute(database);
      await sql`select simulation_at_ms from ordinary_contract_receipts limit 0`.execute(database);
    }
    if (worldStorageEnabled) {
      await sql`
        select world_id, epoch_ms, starting_tick, qa_offset_ms from world_campaign_clocks limit 0
      `.execute(database);
      await sql`
        select world_id, company_id, party_id, route_epoch, segment_id, profile_id,
          region_version, status, accepted_route from world_party_routes limit 0
      `.execute(database);
      await sql`
        select world_id, company_id, command_id, account_id, request_key, response,
          resulting_public_revision from world_route_receipts limit 0
      `.execute(database);
      await sql`
        select bands.generation_day, bands.asked_on_day, status.online_at_ms,
          status.battle_won, status.onward_encounter_id
        from world_bands as bands cross join company_road_status as status limit 0
      `.execute(database);
    }
    if (firstHuntStorageEnabled) {
      await sql`
        select world_id, instance_id, schema_version, profile_id, genesis_source_id, revision,
          seed, issuer_id, issuer_area_id, wallet_id, wallet_q, hostiles, quest_state
        from world_hunt_states limit 0
      `.execute(database);
      await sql`
        select
          w.world_id, w.schema_version, w.profile_id, w.genesis_source_id, w.revision,
          w.seed, w.issuer_id, w.issuer_area_id, w.wallet_id, w.wallet_q, w.hostiles,
          c.world_id, c.instance_id, c.profile_id, c.terms, c.terms_digest, c.revision,
          c.owner_company_id, c.helper_company_id, c.owner_join, c.helper_join,
          c.owner_join_attempt_no, c.helper_join_attempt_no,
          a.encounter_id, a.world_id, a.instance_id, a.binding_version, a.binding,
          a.terminal_revision, a.effects_source_id, a.effects_applied_at, a.attempt_no, a.is_current,
          p.world_id, p.item_id, p.source_id, p.encounter_id, p.terminal_revision,
          p.ground_item, p.custodian_company_id, p.redeemed_company_id,
          p.redemption_receipt_id
        from world_first_hunt_state as w
        cross join contract_instances as c
        cross join encounter_admissions as a
        cross join world_proof_claims as p
        limit 0
      `.execute(database);
    }
  };
}
