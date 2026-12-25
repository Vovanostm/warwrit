import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, connect, type Socket } from 'node:net';
import { promisify } from 'node:util';
import { Client } from 'pg';
import type { TestProject } from 'vitest/node';
import { afterEach, describe, expect, it, vi } from 'vitest';

interface DatabaseRun {
  sourceUrl: string;
  databases: string[];
}
interface Lifecycle {
  createDatabaseRun: (source: string | undefined) => DatabaseRun;
  createEmptyDatabase: (run: DatabaseRun) => Promise<string>;
  createMigratedTemplate: (run: DatabaseRun) => Promise<string>;
  cloneDatabase: (run: DatabaseRun, template: string) => Promise<string>;
  dropDatabase: (run: DatabaseRun, url: string) => Promise<void>;
  disposeDatabases: (run: DatabaseRun) => Promise<void>;
  disposeAfterFailure: (run: DatabaseRun, error: unknown) => Promise<never>;
}

// These test-only scripts live outside the server compiler's rootDir.
const {
  cloneDatabase,
  createDatabaseRun,
  createEmptyDatabase,
  createMigratedTemplate,
  disposeDatabases,
  disposeAfterFailure,
  dropDatabase,
} = await vi.importActual<Lifecycle>('../../../../scripts/integration-database.js');
const { default: setup } = await import(
  '../../../../scripts/integration-global-setup.js' as string
);
import { runMigrations } from './migrator.js';

const source = process.env['INTEGRATION_LIFECYCLE_DATABASE_URL'];
const migrationNames = (await readdir(new URL('../../migrations/', import.meta.url)))
  .filter((name) => name.endsWith('.up.sql'))
  .map((name) => name.slice(0, -'.up.sql'.length))
  .sort();

afterEach(() => vi.unstubAllEnvs());

describe('owned integration databases', () => {
  it('requires an explicit PostgreSQL source', () => {
    expect(() => createDatabaseRun(undefined)).toThrow('DATABASE_URL');
    expect(() => createDatabaseRun('file:///retained')).toThrow('PostgreSQL');
    for (const key of ['database', 'dbname']) {
      expect(() => createDatabaseRun(`postgres://localhost/test?${key}=retained`)).toThrow(
        'overrides',
      );
    }
  });

  it.skipIf(source === undefined).each(['empty', 'template', 'clone'])(
    'retains exact ownership after a committed %s CREATE loses its reply',
    async (kind) => {
      const direct = createDatabaseRun(source);
      const sentinel = await createEmptyDatabase(direct);
      const proxy = await dropCreateReply(source!);
      const run = createDatabaseRun(source);
      const template = kind === 'clone' ? await createMigratedTemplate(run) : undefined;
      run.sourceUrl = proxy.url;
      const previous = run.databases.length;
      try {
        const allocation =
          kind === 'clone'
            ? cloneDatabase(run, template!)
            : kind === 'template'
              ? createMigratedTemplate(run)
              : createEmptyDatabase(run);
        await expect(allocation).rejects.toThrow('Connection terminated unexpectedly');
        expect(proxy.dropped()).toBe(true);
        expect(run.databases).toHaveLength(previous + 1);
        const name = new URL(run.databases.at(-1)!).pathname.slice(1);
        await withClient(source!, async (client) => {
          expect(
            (await client.query('select datname from pg_database where datname = $1', [name])).rows,
          ).toEqual([{ datname: name }]);
        });
        await disposeDatabases(run);
        await expectAbsent(source!, run.databases);
        // Another run's database must survive exact-name cleanup.
        await withClient(sentinel, async (client) => {
          expect((await client.query('select current_database() as name')).rows[0]?.name).toBe(
            new URL(sentinel).pathname.slice(1),
          );
        });
      } finally {
        await disposeDatabases(run);
        await disposeDatabases(direct);
        await proxy.close();
      }
    },
  );

  it.skipIf(source === undefined).each([false, true])(
    'retains shutdown FATAL after DROP settles (prior query failure: %s)',
    async (readOnly) => {
      const run = createDatabaseRun(source);
      const url = await createEmptyDatabase(run);
      const proxy = await terminateOnClose(source!);
      const input = new URL(proxy.url);
      if (readOnly) input.searchParams.set('options', '-c default_transaction_read_only=on');
      run.sourceUrl = input.href;
      try {
        const failure = await dropDatabase(run, url).catch((error: unknown) => error);
        expect(proxy.observed()).toEqual({ settled: true, terminated: true, fatal: true });
        const errors = failure instanceof AggregateError ? failure.errors : [failure];
        expect(errors.map((error) => error?.code)).toEqual(
          readOnly ? ['25006', '57P01'] : ['57P01'],
        );
        expect(new Set(errors).size).toBe(errors.length);
        // withClient must await actual closure, even when reporting the FATAL.
        await withClient(source!, async (client) => {
          expect(
            (await client.query('select pid from pg_stat_activity where pid = $1', [proxy.pid()]))
              .rows,
          ).toEqual([]);
        });
      } finally {
        run.sourceUrl = source!;
        await disposeDatabases(run);
        await proxy.close();
      }
      await expectAbsent(source!, run.databases);
    },
  );

  it.skipIf(source === undefined)(
    'clones clean migrations and confines identical keys and down/up',
    async () => {
      const run = createDatabaseRun(source);
      try {
        const template = await createMigratedTemplate(run);
        const [left, right] = await Promise.all([
          cloneDatabase(run, template),
          cloneDatabase(run, template),
        ]);
        expect(new Set([template, left, right]).size).toBe(3);
        await Promise.all(
          [left, right].map((url) =>
            withClient(url, async (client: Client) => {
              const status = await runMigrations(client, 'status');
              expect(status.pending).toEqual([]);
              expect(status.applied[0]).toBe('0001_foundation');
              expect(status.applied).toEqual(migrationNames);
              await client.query('create table isolation_probe (id text primary key)');
              await client.query("insert into isolation_probe values ('same-key')");
            }),
          ),
        );
        await withClient(left, async (client: Client) => {
          await runMigrations(client, 'down');
          await runMigrations(client, 'up');
          await client.query('drop schema public cascade');
        });
        await withClient(right, async (client: Client) => {
          expect((await client.query('select id from isolation_probe')).rows).toEqual([
            { id: 'same-key' },
          ]);
          expect((await runMigrations(client, 'status')).pending).toEqual([]);
        });
        await withClient(template, async (client: Client) => {
          expect(
            (await client.query("select to_regclass('isolation_probe') as name")).rows,
          ).toEqual([{ name: null }]);
        });
        await dropDatabase(run, left);
        await expectAbsent(run.sourceUrl, [left]);
        await withClient(right, async (client: Client) => {
          expect((await client.query('select count(*) from isolation_probe')).rows[0]?.count).toBe(
            '1',
          );
        });
      } finally {
        const owned = [...run.databases];
        await disposeDatabases(run);
        await expectAbsent(run.sourceUrl, owned);
      }
    },
  );

  it.skipIf(source === undefined)(
    'cleans partial setup and refuses unowned destructive operations',
    async () => {
      const run = createDatabaseRun(source);
      const empty = await createEmptyDatabase(run);
      try {
        await expect(cloneDatabase(run, 'postgres://invalid/not-owned')).rejects.toThrow('owned');
        await expect(dropDatabase(run, run.sourceUrl)).rejects.toThrow('owned');
        await expect(
          withClient(empty, async () => {
            throw new Error('setup failed');
          }),
        ).rejects.toThrow('setup failed');
        await withClient(empty, async (client: Client) => {
          expect(
            (await client.query("select to_regclass('schema_migrations') as name")).rows[0]?.name,
          ).toBeNull();
        });
      } finally {
        await disposeDatabases(run);
      }
      await expectAbsent(run.sourceUrl, [empty]);
    },
  );
  it.skipIf(source === undefined)(
    'reports real PostgreSQL cleanup errors and still tries every database',
    async () => {
      const run = createDatabaseRun(source);
      const first = await createEmptyDatabase(run);
      const second = await createEmptyDatabase(run);
      const readOnly = new URL(run.sourceUrl);
      readOnly.searchParams.set('options', '-c default_transaction_read_only=on');
      try {
        const failure = await disposeDatabases({ ...run, sourceUrl: readOnly.href }).catch(
          (error: AggregateError) => error,
        );
        expect(failure).toBeInstanceOf(AggregateError);
        if (!(failure instanceof AggregateError)) throw new Error('Cleanup unexpectedly succeeded');
        expect(failure.errors).toHaveLength(2);
        expect(failure.errors.every((error: Error) => /read-only/u.test(error.message))).toBe(true);
      } finally {
        await disposeDatabases(run);
      }
      await expectAbsent(run.sourceUrl, [first, second]);
    },
  );

  it.skipIf(source === undefined)(
    'preserves the original failure and real PostgreSQL cleanup failure',
    async () => {
      const run = createDatabaseRun(source);
      const url = await createEmptyDatabase(run);
      const original = new Error('original allocation failure');
      try {
        const readOnly = new URL(run.sourceUrl);
        readOnly.searchParams.set('options', '-c default_transaction_read_only=on');
        const failure = await disposeAfterFailure(
          { ...run, sourceUrl: readOnly.href },
          original,
        ).catch((error: unknown) => error);
        expect(failure).toBeInstanceOf(AggregateError);
        const aggregate = failure as AggregateError;
        expect(aggregate.cause).toBe(aggregate.errors[1]);
        expect(aggregate.errors[0]).toBe(original);
        expect(aggregate.errors[1]).toBeInstanceOf(AggregateError);
        expect(aggregate.errors[1].errors[0].code).toBe('25006');
      } finally {
        await disposeDatabases(run);
      }
      await expectAbsent(source!, [url]);
      await expect(disposeAfterFailure(run, original)).rejects.toBe(original);
    },
  );

  it.skipIf(source === undefined)(
    'provides eight clean file clones and disposes partial setup on failure',
    async () => {
      vi.stubEnv('DATABASE_URL', source);
      let context:
        | { run: { sourceUrl: string; databases: string[] }; files: Record<string, string> }
        | undefined;
      const paths = Array.from({ length: 8 }, (_, index) => `/file-${index}.integration.test.ts`);
      const project = {
        globTestFiles: async () => ({ testFiles: paths }),
        provide: (_key: string, value: NonNullable<typeof context>) => {
          context = value;
        },
      } as unknown as TestProject;
      const teardown = await setup(project);
      expect(Object.keys(context!.files)).toEqual(paths);
      expect(new Set(Object.values(context!.files)).size).toBe(8);
      await teardown();
      await expectAbsent(source!, context!.run.databases);
      project.provide = (() => {
        throw new Error('provide failed');
      }) as TestProject['provide'];
      await expect(setup(project)).rejects.toThrow('provide failed');
      await withClient(source!, async (client: Client) => {
        expect(
          (
            await client.query(
              "select datname from pg_database where datname like 'ww_integration_%'",
            )
          ).rows,
        ).toEqual([]);
      });
    },
  );
  it.skipIf(source === undefined)(
    'rethrows the identical real global disposal error and sets the process status',
    async () => {
      vi.stubEnv('DATABASE_URL', source);
      let run: DatabaseRun | undefined;
      const project = {
        globTestFiles: async () => ({ testFiles: [] }),
        provide: (_key: string, value: { run: DatabaseRun }) => {
          run = value.run;
        },
      } as unknown as TestProject;
      const teardown = await setup(project);
      const lifecycle = await vi.importActual<Lifecycle>(
        '../../../../scripts/integration-database.js',
      );
      let original: unknown;
      const spy = vi.spyOn(lifecycle, 'disposeDatabases').mockImplementation(async (input) => {
        try {
          await disposeDatabases(input);
        } catch (error) {
          original = error;
          throw error;
        }
      });
      const previous = process.exitCode;
      const readOnly = new URL(source!);
      readOnly.searchParams.set('options', '-c default_transaction_read_only=on');
      run!.sourceUrl = readOnly.href;
      process.exitCode = 0;
      try {
        const failure = await teardown().catch((error: unknown) => error);
        expect(spy).toHaveBeenCalledOnce();
        expect(failure).toBeInstanceOf(AggregateError);
        expect(failure).toBe(original);
        expect((failure as AggregateError).errors[0].code).toBe('25006');
        expect(process.exitCode).toBe(1);
      } finally {
        process.exitCode = previous;
        spy.mockRestore();
        run!.sourceUrl = source!;
        await disposeDatabases(run!);
        await expectAbsent(source!, run!.databases);
      }
    },
  );
  it.skipIf(source === undefined).each([0, 1, 7])(
    'propagates real global-only cleanup failure to the CLI (status %s)',
    async (status) => {
      const evidence = resolve(
        process.env['INTEGRATION_LIFECYCLE_EVIDENCE_DIRECTORY'] ??
          '.orca/core-integration-db-isolation',
      );
      await mkdir(evidence, { recursive: true });
      const directory = await mkdtemp(`${evidence}/global-probe-${status}-`);
      const adminRun = createDatabaseRun(source);
      const adminUrl = await createEmptyDatabase(adminRun);
      const owned = createDatabaseRun(source);
      try {
        await writeGlobalProbe(directory, status);
        let code = 0;
        const result = await promisify(execFile)(
          process.execPath,
          [
            resolve('node_modules/vitest/vitest.mjs'),
            'run',
            '--config',
            `${directory}/vitest.config.mjs`,
            '--reporter=verbose',
            '--disableConsoleIntercept',
          ],
          { env: { ...process.env, DATABASE_URL: adminUrl } },
        ).catch((error) => {
          code = error.code;
          return error as { stdout: string; stderr: string };
        });
        await writeFile(`${directory}/stdout.log`, result.stdout);
        await writeFile(`${directory}/stderr.log`, result.stderr);
        await writeFile(`${directory}/exit.json`, JSON.stringify({ code }));
        const observation = JSON.parse(await readFile(`${directory}/observation.json`, 'utf8'));
        owned.databases = observation.names.map((name: string) => {
          const url = new URL(source!);
          url.pathname = `/${name}`;
          return url.href;
        });
        expect(observation.failedTests).toBe(0);
        expect(observation.sessions).toEqual([]);
        expect(observation.databases).toEqual([{ datname: observation.names[0] }]);
        expect(result.stdout.match(/\[integration-db\] disposed/gu) ?? []).toHaveLength(2);
        if (status !== 0) {
          const failure = JSON.parse(await readFile(`${directory}/failure.json`, 'utf8'));
          expect(failure).toEqual({
            name: 'AggregateError',
            message: 'Integration database cleanup failed',
            codes: ['25006', '25006', '25006'],
            exitCode: status,
          });
          expect(result.stderr).toContain(
            'error during close AggregateError: Integration database cleanup failed',
          );
        } else {
          expect(result.stderr).toBe('');
          await expectAbsent(source!, owned.databases);
        }
        expect(code).toBe(status);
      } finally {
        // An independent connection to the unchanged working source recovers only
        // this child ledger, even when its own admin database default is read-only.
        await withClient(source!, async (client) => {
          const names = owned.databases.map((url) => new URL(url).pathname.slice(1));
          const before = (
            await client.query('select datname from pg_database where datname = any($1)', [names])
          ).rows;
          await client.query(
            `ALTER DATABASE ${client.escapeIdentifier(new URL(adminUrl).pathname.slice(1))} RESET default_transaction_read_only`,
          );
          await disposeDatabases(owned);
          await expectAbsent(source!, owned.databases);
          await writeFile(
            `${directory}/recovery.json`,
            JSON.stringify({
              before,
              databases: (
                await client.query('select datname from pg_database where datname = any($1)', [
                  names,
                ])
              ).rows,
              sessions: (
                await client.query(
                  'select datname, pid from pg_stat_activity where datname = any($1)',
                  [names],
                )
              ).rows,
            }),
          );
        });
        await disposeDatabases(adminRun);
        await expectAbsent(source!, adminRun.databases);
      }
    },
  );
  it
    .skipIf(source === undefined)
    .each(['pass', 'test-failure', 'collection-failure', 'cleanup-failure'])(
    'runs actual worker hooks and cleans after %s',
    async (scenario) => {
      const evidence = resolve(
        process.env['INTEGRATION_LIFECYCLE_EVIDENCE_DIRECTORY'] ??
          '.orca/core-integration-db-isolation',
      );
      await mkdir(evidence, { recursive: true });
      const directory = await mkdtemp(`${evidence}/hook-probe-`);
      try {
        const config = {
          test: {
            include: [`${directory}/*.integration.test.ts`],
            globalSetup: [resolve('scripts/integration-global-setup.ts')],
            setupFiles: [resolve('scripts/integration-file-setup.ts')],
            maxWorkers: 2,
            sequence: { hooks: 'stack' },
          },
        };
        await writeFile(
          `${directory}/vitest.config.mjs`,
          `export default ${JSON.stringify(config)}`,
        );
        const fixture = `
          import { Client } from 'pg';
          import { afterAll, expect, inject, it } from 'vitest';
          const url = process.env.DATABASE_URL;
          const client = new Client({ connectionString: url });
          afterAll(async () => {
            await client.end();
            console.info('pool-closed');
          });
          it('binds before imports and keeps identical keys private', async () => {
            await client.connect();
            const name = new URL(url).pathname.slice(1);
            expect((await client.query('select current_database() as name')).rows[0].name).toBe(name);
            for (const key of ['IDENTITY_TEST_DATABASE_URL', 'WARWRIT_ENCOUNTER_DATABASE_URL', 'WARWRIT_COMPANY_DATABASE_URL', 'WARWRIT_FIRST_HUNT_ISOLATED_DATABASE_URL']) expect(process.env[key]).toBe(url);
            await client.query('create table hook_probe (id text primary key)');
            await client.query("insert into hook_probe values ('same-key')");
            await client.query('select pg_sleep(0.1)');
            expect(inject('integrationDatabases').run.databases).toContain(url);
          });
        `;
        await writeFile(`${directory}/left.integration.test.ts`, fixture);
        const failure =
          scenario === 'test-failure'
            ? "it('intentional failure', () => { throw new Error('intentional test failure'); });"
            : scenario === 'collection-failure'
              ? "throw new Error('intentional collection failure');"
              : scenario === 'cleanup-failure'
                ? `afterAll(() => {
                    const run = inject('integrationDatabases').run;
                    const url = new URL(run.sourceUrl);
                    url.searchParams.set('options', '-c default_transaction_read_only=on');
                    run.sourceUrl = url.href;
                  });`
                : '';
        await writeFile(`${directory}/right.integration.test.ts`, `${fixture}\n${failure}`);
        let code = 0;
        const result = await promisify(execFile)(
          process.execPath,
          [
            resolve('node_modules/vitest/vitest.mjs'),
            '--reporter=verbose',
            '--disableConsoleIntercept',
            'run',
            '--config',
            `${directory}/vitest.config.mjs`,
          ],
          { env: { ...process.env, DATABASE_URL: source! } },
        ).catch((error) => {
          code = error.code;
          return error as { stdout: string; stderr: string };
        });
        await writeFile(`${evidence}/hooks-${scenario}.log`, result.stdout + result.stderr);
        expect(code).toBe(scenario === 'pass' ? 0 : 1);
        const names = [...result.stdout.matchAll(/ready [^\n]+ (ww_integration_[a-f0-9]+)/gu)].map(
          (match) => match[1]!,
        );
        expect(new Set(names).size).toBe(2);
        await expectAbsent(
          source!,
          names.map((name) => {
            const url = new URL(source!);
            url.pathname = `/${name}`;
            return url.href;
          }),
        );
        if (scenario === 'cleanup-failure')
          expect(result.stdout + result.stderr).toContain('read-only');
        else if (scenario !== 'pass')
          expect(result.stdout + result.stderr).toContain(
            `intentional ${scenario === 'test-failure' ? 'test' : 'collection'} failure`,
          );
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
  );
});

async function expectAbsent(sourceUrl: string, urls: string[]): Promise<void> {
  const names = urls.map((url) => new URL(url).pathname.slice(1));
  await withClient(sourceUrl, async (client: Client) => {
    expect(
      (await client.query('select datname from pg_database where datname = any($1)', [names])).rows,
    ).toEqual([]);
    expect(
      (await client.query('select datname from pg_stat_activity where datname = any($1)', [names]))
        .rows,
    ).toEqual([]);
  });
}

async function withClient<T>(url: string, action: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await action(client);
  } finally {
    await client.end();
  }
}

// Real PG wire traffic; discard only the committed CREATE's CommandComplete.
async function dropCreateReply(sourceUrl: string) {
  const direct = new URL(sourceUrl);
  const sockets = new Set<Socket>();
  let dropped = false;
  const server = createServer((downstream) => {
    const upstream = connect({ host: direct.hostname, port: Number(direct.port) });
    for (const socket of [downstream, upstream]) {
      sockets.add(socket);
      socket.on('error', () => {});
      socket.on('close', () => {
        sockets.delete(socket);
        downstream.destroy();
        upstream.destroy();
      });
    }
    downstream.pipe(upstream);
    let buffered = Buffer.alloc(0);
    upstream.on('data', (chunk: Buffer) => {
      buffered = Buffer.concat([buffered, chunk]);
      while (buffered.length >= 5) {
        const size = buffered.readInt32BE(1) + 1;
        if (buffered.length < size) return;
        const message = buffered.subarray(0, size);
        buffered = buffered.subarray(size);
        if (
          !dropped &&
          message[0] === 67 &&
          message.subarray(5).toString() === 'CREATE DATABASE\0'
        ) {
          dropped = true;
          downstream.destroy();
          upstream.destroy();
          return;
        }
        downstream.write(message);
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing private proxy port');
  const url = new URL(sourceUrl);
  url.port = String(address.port);
  process.stdout.write(`[lost-create-proxy] port ${address.port}\n`);
  return {
    url: url.href,
    dropped: () => dropped,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

// Hold the real frontend Terminate, then ask PG to send a real idle-session FATAL.
// Seeing Terminate proves the awaited DROP has already settled and end() began.
async function terminateOnClose(sourceUrl: string) {
  const direct = new URL(sourceUrl);
  const sockets = new Set<Socket>();
  let pid = 0;
  let settled = false;
  let queryResponse = false;
  let terminated = false;
  let fatal = false;
  let termination: Promise<unknown> | undefined;
  const server = createServer({ allowHalfOpen: true }, (downstream) => {
    const upstream = connect({ host: direct.hostname, port: Number(direct.port) });
    for (const socket of [downstream, upstream]) {
      sockets.add(socket);
      socket.on('error', () => {});
      socket.on('close', () => sockets.delete(socket));
    }
    downstream.on('close', () => upstream.destroy());
    downstream.on('data', (chunk: Buffer) => {
      if (chunk.length === 5 && chunk[0] === 88) {
        terminated = true;
        termination = withClient(sourceUrl, (client) =>
          client.query('select pg_terminate_backend($1)', [pid]),
        );
        void termination.catch(() => {});
      } else upstream.write(chunk);
    });
    let buffered = Buffer.alloc(0);
    upstream.on('data', (chunk: Buffer) => {
      buffered = Buffer.concat([buffered, chunk]);
      while (buffered.length >= 5) {
        const size = buffered.readInt32BE(1) + 1;
        if (buffered.length < size) return;
        const message = buffered.subarray(0, size);
        buffered = buffered.subarray(size);
        if (message[0] === 75) pid = message.readInt32BE(5);
        if (message[0] === 67 && message.subarray(5).toString() === 'DROP DATABASE\0')
          queryResponse = true;
        if (message[0] === 69 && !terminated) queryResponse = true;
        if (message[0] === 90 && queryResponse) settled = true;
        if (message[0] === 69 && terminated) fatal = message.includes(Buffer.from('57P01'));
        downstream.write(message);
      }
    });
    upstream.on('end', () => downstream.end());
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing shutdown proxy port');
  const url = new URL(sourceUrl);
  url.port = String(address.port);
  process.stdout.write(`[shutdown-proxy] port ${address.port}\n`);
  return {
    url: url.href,
    pid: () => pid,
    observed: () => ({ settled, terminated, fatal }),
    close: async () => {
      await termination;
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function writeGlobalProbe(directory: string, status: number): Promise<void> {
  await writeFile(
    `${directory}/vitest.config.mjs`,
    `export default ${JSON.stringify({
      test: {
        include: [`${directory}/*.integration.test.ts`],
        globalSetup: [`${directory}/global.ts`],
        setupFiles: [resolve('scripts/integration-file-setup.ts')],
        maxWorkers: 2,
        sequence: { hooks: 'stack' },
      },
    })}`,
  );
  const fixture = `
    import { Client } from 'pg';
    import { afterAll, expect, it } from 'vitest';
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    afterAll(() => client.end());
    it('uses a migrated private clone', async () => {
      await client.connect();
      const applied = await client.query('select name from schema_migrations order by name');
      expect(applied.rows.map(row => row.name)).toEqual(${JSON.stringify(migrationNames)});
      await client.query('create table global_probe (id text primary key)');
      await client.query("insert into global_probe values ('same-key')");
      expect((await client.query('select id from global_probe')).rows).toEqual([{ id: 'same-key' }]);
    });
  `;
  for (const side of ['left', 'right'])
    await writeFile(`${directory}/${side}.integration.test.ts`, fixture);
  await writeFile(
    `${directory}/global.ts`,
    `
    import { writeFileSync } from 'node:fs';
    import { Client } from 'pg';
    import setup from ${JSON.stringify(resolve('scripts/integration-global-setup.ts'))};
    export default async function globalProbe(project) {
      const teardown = await setup(project);
      const { run } = project.getProvidedContext().integrationDatabases;
      const names = run.databases.map(url => new URL(url).pathname.slice(1));
      return async () => {
        const admin = new Client({ connectionString: process.env.DATABASE_URL });
        await admin.connect();
        try {
          const databases = (await admin.query('select datname from pg_database where datname = any($1)', [names])).rows;
          const sessions = (await admin.query('select datname, pid from pg_stat_activity where datname = any($1)', [names])).rows;
          const failedTests = project.vitest.state.getCountOfFailedTests();
          writeFileSync(${JSON.stringify(`${directory}/observation.json`)}, JSON.stringify({ names, databases, sessions, failedTests }));
          if (failedTests || sessions.length || databases.length !== 1 || databases[0].datname !== names[0])
            throw new Error('Global-only probe requires passing tests and disposed clones');
          if (${status} !== 0) {
            const name = (await admin.query('select current_database() as name')).rows[0].name;
            await admin.query('ALTER DATABASE ' + admin.escapeIdentifier(name) + ' SET default_transaction_read_only = on');
          }
        } finally { await admin.end(); }
        if (${status} === 7) process.exitCode = 7;
        try { await teardown(); }
        catch (error) {
          writeFileSync(${JSON.stringify(`${directory}/failure.json`)}, JSON.stringify({
            name: error.name, message: error.message,
            codes: error.errors.map(item => item.code), exitCode: process.exitCode,
          }));
          throw error;
        }
      };
    }
  `,
  );
}
