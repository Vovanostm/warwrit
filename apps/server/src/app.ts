import { registerPlayground, type PlaygroundSettings } from './playground/routes.js';
import { PROTOCOL_VERSION, type HealthResponse } from '@warwrit/protocol';
import fastify, {
  type FastifyBaseLogger,
  type FastifyInstance,
  type FastifyListenOptions,
} from 'fastify';

import { registerIdentityRoutes, type IdentityRoutesOptions } from './auth/routes.js';
import { registerCompanyRoutes, type CompanyRoutesOptions } from './company/routes.js';
import { registerCompanyCourseRoutes } from './company/course-routes.js';
import { registerCompanyNicknameRoutes } from './company/nickname-routes.js';
import { registerCompanyRetrainingRoutes } from './company/retraining-routes.js';
import { registerCompanyDeceasedWagesRoutes } from './company/deceased-wages-routes.js';
import { registerEquipmentMarketRoutes } from './company/equipment-market.js';
import { registerHostileLootRoutes } from './contracts/hostile-loot-routes.js';
import { registerWorldRoutes } from './world/routes.js';
import { registerOrdinaryContractRoutes } from './contracts/ordinary.js';
import { registerStoryRoutes } from './story/routes.js';
import { registerFirstHuntRoutes } from './contracts/routes.js';
import { createLogger, RequestLogController } from './logger.js';
import { registerEncounterRoutes, type EncounterRoutesOptions } from './encounters/routes.js';
import { registerEncounterRealtime } from './encounters/realtime.js';
import { registerPlayerReportRoutes } from './ops/player-reports.js';
import { registerRequestLimits } from './ops/request-limits.js';

// Defined only by the production packaging build; source execution uses runtime guards.
declare const WARWRIT_PRODUCTION_BUILD: boolean;
const productionBuild = typeof WARWRIT_PRODUCTION_BUILD !== 'undefined' && WARWRIT_PRODUCTION_BUILD;

export interface BuildAppOptions {
  readonly logger?: FastifyBaseLogger | false;
  readonly readinessProbe?: () => Promise<void>;
  readonly closeDatabase?: () => Promise<void>;
  readonly playground?: PlaygroundSettings;
  readonly identity?: IdentityRoutesOptions;
  readonly company?: CompanyRoutesOptions;
  readonly encounters?: EncounterRoutesOptions;
  readonly encounterRealtime?: { readonly host: string; readonly port: number };
  readonly buildId?: string;
  readonly trustedProxies?: readonly string[];
  readonly requestLimitsEnabled?: true;
}

const liveResponse: HealthResponse = {
  protocolVersion: PROTOCOL_VERSION,
  service: 'warwrit-server',
  status: 'ok',
};

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const logger = options.logger ?? createLogger();
  const trustProxy = options.trustedProxies ? [...options.trustedProxies] : false;
  const app =
    logger === false
      ? fastify({ logger: false, trustProxy })
      : fastify({
          loggerInstance: logger,
          logController: new RequestLogController(),
          trustProxy,
        });

  app.setErrorHandler((error, request, reply) => {
    const status =
      error instanceof Error && 'statusCode' in error ? Number(error.statusCode) : undefined;
    if (status !== undefined && status >= 400 && status < 500) return reply.send(error);
    request.log.error(
      { err: error, event: 'request.failed', route: request.routeOptions.url },
      'Request failed',
    );
    return reply.code(status ?? 500).send({ error: 'internal server error' });
  });

  if (options.closeDatabase !== undefined) {
    app.addHook('onClose', options.closeDatabase);
  }

  app.get('/health/live', async () => liveResponse);
  if (options.identity !== undefined) {
    if (options.requestLimitsEnabled === true)
      registerRequestLimits(app, { publicOrigin: options.identity.config.publicOrigin });
    registerIdentityRoutes(app, options.identity);
  }
  if (options.company !== undefined) {
    if (options.identity === undefined) {
      throw new Error('Company routes require authenticated identity');
    }
    registerCompanyRoutes(app, options.company);
    registerEquipmentMarketRoutes(app, options.company);
    registerCompanyCourseRoutes(app, options.company);
    registerCompanyNicknameRoutes(app, options.company);
    registerCompanyRetrainingRoutes(app, options.company);
    registerCompanyDeceasedWagesRoutes(app, options.company);
    registerHostileLootRoutes(app, options.company);
    registerWorldRoutes(app, options.company);
    registerFirstHuntRoutes(app, options.company);
    registerOrdinaryContractRoutes(app, options.company);
    registerStoryRoutes(app, options.company);
    registerPlayerReportRoutes(app, { ...options.company, buildId: options.buildId ?? 'dev' });
  }
  if (options.encounters !== undefined) {
    if (process.env['NODE_ENV'] === 'production' && options.encounters.fixtureAdmission === true) {
      throw new Error('Encounter fixtures are unavailable in production');
    }
    const realtime =
      options.encounterRealtime !== undefined
        ? registerEncounterRealtime(app, options.encounters.database, {
            ...options.encounterRealtime,
            fixtureAdmission: options.encounters.fixtureAdmission === true,
          })
        : undefined;
    registerEncounterRoutes(app, {
      ...options.encounters,
      ...(realtime === undefined
        ? {}
        : {
            onCommandCommitted: realtime.onCommandCommitted,
            roomTicketIssuer: realtime.issueRoomTicket,
          }),
    });
  }
  if (options.playground !== undefined) {
    if (productionBuild || process.env['NODE_ENV'] === 'production')
      throw new Error('Playground requires explicit development/test');
    if (
      options.identity === undefined ||
      options.identity.database !== options.playground.database ||
      options.identity.config.publicOrigin !== options.playground.origin
    ) {
      throw new Error('Playground requires matching authenticated identity and database');
    }
    if (
      options.playground.campaignTimeWorldId &&
      options.playground.campaignTimeWorldId !== options.company?.worldId
    )
      throw new Error('QA campaign time requires the matching configured company world');
    registerPlayground(app, options.playground);
  }
  app.get('/health/ready', async (request, reply) => {
    try {
      await options.readinessProbe?.();
      return liveResponse;
    } catch (error) {
      request.log.warn(
        {
          err: error,
          event: 'health.readiness.failed',
        },
        'Readiness dependency check failed',
      );
      const response: HealthResponse = {
        protocolVersion: PROTOCOL_VERSION,
        service: 'warwrit-server',
        status: 'unavailable',
      };
      return reply.code(503).send(response);
    }
  });

  app.addHook('onReady', async () => {
    app.log.info(
      {
        event: 'server.ready',
        protocolVersion: PROTOCOL_VERSION,
      },
      'Warwrit server is ready',
    );
  });

  return app;
}

export async function listenOrClose(
  app: FastifyInstance,
  options: FastifyListenOptions,
): Promise<string> {
  try {
    return await app.listen(options);
  } catch (listenError) {
    try {
      await app.close();
    } catch (closeError) {
      app.log.error(
        { err: closeError, event: 'server.listen_cleanup.failed' },
        'Failed to close Warwrit server after listen failed',
      );
    }
    throw listenError;
  }
}
