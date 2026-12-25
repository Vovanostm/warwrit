import { worldNavigationRegion } from './world/map-context.js';

import { buildApp, listenOrClose } from './app.js';
import { loadServerConfig } from './config.js';
import { createDatabase, createDatabaseReadinessProbe } from './db/database.js';
import { startWorldBandWorker } from './world/band-worker.js';
import { startWorldRouteWorker } from './world/route-worker.js';
import { ensureFirstHuntGenesis } from './contracts/first-hunt-runtime.js';
import { ensureWorldRecruitPool } from './company/recruitment.js';

const config = loadServerConfig();
const database = config.databaseUrl === undefined ? undefined : createDatabase(config.databaseUrl);
let databaseClosePromise: Promise<void> | undefined;
const closeDatabase =
  database === undefined
    ? undefined
    : (): Promise<void> => (databaseClosePromise ??= database.destroy());
const app = buildApp({
  ...(config.buildId === undefined ? {} : { buildId: config.buildId }),
  ...(config.trustedProxies === undefined ? {} : { trustedProxies: config.trustedProxies }),
  ...(config.requestLimitsEnabled === undefined
    ? {}
    : { requestLimitsEnabled: config.requestLimitsEnabled }),
  ...(config.playground === undefined || database === undefined
    ? {}
    : { playground: { ...config.playground, host: config.host, database } }),
  ...(closeDatabase === undefined ? {} : { closeDatabase }),
  ...(database === undefined
    ? {}
    : {
        readinessProbe: createDatabaseReadinessProbe(
          database,
          config.identity !== undefined,
          config.identity !== undefined,
          config.identity !== undefined,
          config.identity !== undefined,
          config.identity !== undefined,
        ),
      }),
  ...(config.identity === undefined || database === undefined
    ? {}
    : { identity: { config: config.identity, database } }),
  ...(config.identity === undefined || database === undefined
    ? {}
    : { company: { database, worldId: config.worldId } }),
  ...(database === undefined || config.identity === undefined
    ? {}
    : {
        encounters: {
          database,
          ...(config.fixtureEncountersEnabled === true ? { fixtureAdmission: true as const } : {}),
        },
        encounterRealtime: { host: config.host, port: config.encounterRealtimePort },
      }),
});

if (database !== undefined && config.identity !== undefined) {
  try {
    await ensureFirstHuntGenesis(database, config.worldId);
    await database
      .transaction()
      .execute((transaction) => ensureWorldRecruitPool(transaction, config.worldId));
  } catch (error) {
    await closeDatabase?.();
    throw error;
  }
}

const address = await listenOrClose(app, {
  host: config.host,
  port: config.port,
});
const stopWorldRouteWorker =
  database === undefined || config.identity === undefined
    ? undefined
    : startWorldRouteWorker(
        database,
        config.worldId,
        (error) => {
          app.log.error(
            { err: error, event: 'world.route_worker.failed' },
            'World route worker failed',
          );
        },
        1_000,
        worldNavigationRegion(config.worldId),
      );
const stopWorldBandWorker =
  database === undefined || config.identity === undefined
    ? undefined
    : startWorldBandWorker(database, config.worldId, (error) => {
        app.log.error(
          { err: error, event: 'world.band_worker.failed' },
          'World band worker failed',
        );
      });
app.log.info(
  {
    address,
    buildId: config.buildId ?? 'dev',
    event: 'server.listening',
    worldId: config.worldId,
  },
  'Warwrit server is listening',
);

let closing = false;
async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (closing) {
    return;
  }
  closing = true;
  app.log.info({ event: 'server.shutdown', signal }, 'Stopping Warwrit server');
  await stopWorldBandWorker?.();
  await stopWorldRouteWorker?.();
  await app.close();
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void shutdown(signal);
  });
}
