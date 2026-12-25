import { sql } from 'kysely';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { createDatabase, createDatabaseReadinessProbe } from './database.js';

const connectionString = process.env['DATABASE_URL'];
const database = connectionString === undefined ? undefined : createDatabase(connectionString);
const controller = connectionString === undefined ? undefined : createDatabase(connectionString);

afterAll(async () => {
  await database?.destroy();
  await controller?.destroy();
});

describe('Campaign database readiness', () => {
  it.skipIf(database === undefined).each([
    ['story_world_states', 'definition_version'],
    ['story_company_states', 'definition_version'],
    ['company_return_report_cursors', 'acknowledged_contract_outcomes'],
    ['company_return_report_cursors', 'offered_contract_outcomes'],
    ['mill_descent_kit_stock', 'cash_q'],
    ['world_hunt_states', 'quest_state'],
    ['world_hunt_states', 'hostiles'],
  ] as const)('rejects a missing %s.%s while staying live', async (table, column) => {
    if (!database) throw new Error('Integration database is required');
    await database.transaction().execute(async (transaction) => {
      const app = buildApp({
        logger: false,
        readinessProbe: createDatabaseReadinessProbe(transaction, true, true, true, true, true),
      });
      try {
        expect((await app.inject({ method: 'GET', url: '/health/ready' })).statusCode).toBe(200);
        // Shadow the real table for this connection only.
        await sql`create temporary table ${sql.id(table)} (like ${sql.id('public', table)}) on commit drop`.execute(
          transaction,
        );
        await sql`alter table ${sql.id('pg_temp', table)} rename column ${sql.id(column)} to missing`.execute(
          transaction,
        );
        expect((await app.inject({ method: 'GET', url: '/health/ready' })).statusCode).toBe(503);
        expect((await app.inject({ method: 'GET', url: '/health/live' })).statusCode).toBe(200);
      } finally {
        await app.close();
      }
    });
    await createDatabaseReadinessProbe(database, true, true, true, true, true)();
  });
});

describe('PostgreSQL connection recovery', () => {
  it.skipIf(database === undefined || controller === undefined)(
    'survives a disconnected checked-out client and reconnects for readiness',
    async () => {
      if (!database || !controller) throw new Error('Integration database is required');
      const app = buildApp({
        logger: false,
        readinessProbe: createDatabaseReadinessProbe(database),
      });
      try {
        expect((await app.inject({ method: 'GET', url: '/health/ready' })).statusCode).toBe(200);

        const interrupted = database.transaction().execute(async (transaction) => {
          const { rows } = await sql<{ pid: number }>`select pg_backend_pid() as pid`.execute(
            transaction,
          );
          const pid = rows[0]?.pid;
          if (pid === undefined) throw new Error('Transaction backend is required');
          const terminated = await sql<{ terminated: boolean }>`
            select pg_terminate_backend(${pid}) as terminated
          `.execute(controller);
          expect(terminated.rows[0]?.terminated).toBe(true);
          // Let the server's disconnect reach the client while it remains checked out.
          await new Promise((resolve) => setTimeout(resolve, 25));
          await sql`select 1`.execute(transaction);
        });

        await expect(interrupted).rejects.toThrow();
        expect((await app.inject({ method: 'GET', url: '/health/live' })).statusCode).toBe(200);
        expect((await app.inject({ method: 'GET', url: '/health/ready' })).statusCode).toBe(200);
      } finally {
        await app.close();
      }
    },
  );
});
