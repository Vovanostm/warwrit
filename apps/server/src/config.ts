import { isIP } from 'node:net';

import { gameWorldId } from './world/map-context.js';
import { invariant } from '@warwrit/game-core';

// Defined only by the production packaging build.
declare const WARWRIT_PRODUCTION_BUILD: boolean;
const productionBuild = typeof WARWRIT_PRODUCTION_BUILD !== 'undefined' && WARWRIT_PRODUCTION_BUILD;

export interface ServerConfig {
  readonly worldId: string;
  readonly host: string;
  readonly port: number;
  readonly buildId?: string;
  /** Proxy addresses or CIDR ranges whose X-Forwarded-* headers are believed. */
  readonly trustedProxies?: readonly string[];
  readonly requestLimitsEnabled?: true;
  readonly databaseUrl?: string;
  readonly fixtureEncountersEnabled?: true;
  readonly encounterRealtimePort: number;
  readonly identity?: IdentityConfig;
  readonly playground?: {
    readonly environment: 'development' | 'test';
    readonly campaignTimeWorldId?: string;
    readonly origin: string;
    readonly accountIds: readonly string[];
  };
}

export interface IdentityConfig {
  readonly issuer: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
  readonly publicOrigin: string;
  readonly secureCookies: boolean;
  readonly localCompanyLogin?: true;
  /** Only identities listed in this file may sign in. Unset means open sign-in, refused in production. */
  readonly invitedPlayersFile?: string;
}

function trustedProxies(value: string | undefined): readonly string[] {
  const entries = (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  for (const entry of entries) {
    const [address = '', prefix, ...rest] = entry.split('/');
    const family = isIP(address);
    invariant(
      family !== 0 &&
        rest.length === 0 &&
        (prefix === undefined ||
          (/^[1-9]\d{0,2}$/u.test(prefix) && Number(prefix) <= (family === 4 ? 32 : 128))),
      'TRUSTED_PROXIES must list IP addresses or CIDR ranges',
    );
  }
  return entries;
}

export function loadServerConfig(environment: NodeJS.ProcessEnv = process.env): ServerConfig {
  const portValue = environment['PORT']?.trim() ?? '3000';
  const port = Number(portValue);
  invariant(
    /^\d+$/u.test(portValue) && Number.isInteger(port) && port > 0 && port <= 65_535,
    'PORT must be a valid TCP port',
  );

  const databaseUrl = environment['DATABASE_URL']?.trim() || undefined;
  const host = environment['HOST']?.trim() || '0.0.0.0';
  const fixtureEncountersEnabled = environment['ENCOUNTER_FIXTURES'] === '1';
  const encounterRealtimePortValue = environment['ENCOUNTER_REALTIME_PORT']?.trim() ?? '3110';
  const encounterRealtimePort = Number(encounterRealtimePortValue);
  invariant(
    /^\d+$/u.test(encounterRealtimePortValue) &&
      Number.isInteger(encounterRealtimePort) &&
      encounterRealtimePort > 0 &&
      encounterRealtimePort <= 65_535,
    'ENCOUNTER_REALTIME_PORT must be a valid TCP port',
  );
  invariant(
    !fixtureEncountersEnabled ||
      (environment['NODE_ENV'] !== 'production' &&
        encounterRealtimePort !== port &&
        (host === '127.0.0.1' || host === '::1') &&
        databaseUrl !== undefined &&
        [
          environment['OIDC_ISSUER'],
          environment['OIDC_CLIENT_ID'],
          environment['OIDC_CLIENT_SECRET'],
          environment['OIDC_REDIRECT_URI'],
          environment['PUBLIC_ORIGIN'],
        ].every((value) => Boolean(value?.trim()))),
    'Encounter fixtures require nonproduction loopback HTTP and realtime listeners with database-backed identity',
  );
  invariant(
    environment['COMBAT_LAB'] !== '1',
    'COMBAT_LAB is retired; use authenticated PLAYGROUND=1',
  );
  const identityValues = [
    environment['OIDC_ISSUER'],
    environment['OIDC_CLIENT_ID'],
    environment['OIDC_CLIENT_SECRET'],
    environment['OIDC_REDIRECT_URI'],
    environment['PUBLIC_ORIGIN'],
  ].map((value) => value?.trim() ?? '');
  const identityConfigured = identityValues.some(Boolean);
  const production = productionBuild || environment['NODE_ENV'] === 'production';
  const invitedPlayersFile = environment['INVITED_PLAYERS_FILE']?.trim() || undefined;
  let identity: IdentityConfig | undefined;
  if (identityConfigured) {
    invariant(identityValues.every(Boolean), 'OIDC identity configuration must be complete');
    invariant(databaseUrl !== undefined, 'OIDC identity requires DATABASE_URL');
    const [issuer, clientId, clientSecret, redirectUri, publicOrigin] = identityValues as [
      string,
      string,
      string,
      string,
      string,
    ];
    const issuerUrl = new URL(issuer);
    const originUrl = new URL(publicOrigin);
    const redirectUrl = new URL(redirectUri);
    const loopbackNames = new Set(['127.0.0.1', 'localhost', '[::1]']);
    const loopback = loopbackNames.has(originUrl.hostname) && loopbackNames.has(issuerUrl.hostname);
    const hostIsLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1';
    invariant(
      (originUrl.protocol === 'https:' || (loopback && originUrl.protocol === 'http:')) &&
        originUrl.origin === publicOrigin &&
        originUrl.username === '' &&
        originUrl.password === '',
      'PUBLIC_ORIGIN must be an exact HTTPS origin (HTTP only on loopback)',
    );
    invariant(
      (issuerUrl.protocol === 'https:' || (loopback && issuerUrl.protocol === 'http:')) &&
        issuerUrl.username === '' &&
        issuerUrl.password === '' &&
        issuerUrl.search === '' &&
        issuerUrl.hash === '',
      'OIDC_ISSUER must be an HTTPS issuer (HTTP only on loopback)',
    );
    invariant(
      redirectUrl.origin === publicOrigin &&
        redirectUrl.href === redirectUri &&
        redirectUri === new URL('/auth/callback', publicOrigin).href,
      'OIDC_REDIRECT_URI must be the fixed callback under PUBLIC_ORIGIN',
    );
    invariant(
      originUrl.protocol === 'https:' ||
        (hostIsLoopback &&
          (host === '::1' ? originUrl.hostname === '[::1]' : host === originUrl.hostname)),
      'HTTP identity origin requires a matching loopback listener',
    );
    invariant(clientId !== '' && clientSecret !== '', 'OIDC client credentials are required');
    identity = {
      issuer,
      clientId,
      clientSecret,
      redirectUri,
      publicOrigin,
      secureCookies: originUrl.protocol === 'https:',
      ...(invitedPlayersFile === undefined ? {} : { invitedPlayersFile }),
      ...(environment['NODE_ENV'] === 'development' &&
      hostIsLoopback &&
      loopbackNames.has(originUrl.hostname) &&
      originUrl.protocol === 'http:'
        ? { localCompanyLogin: true as const }
        : {}),
    };
  }
  invariant(
    environment['NODE_ENV'] !== 'production' || (Boolean(databaseUrl) && identity !== undefined),
    'Production server requires DATABASE_URL and complete OIDC identity configuration',
  );
  const proxies = trustedProxies(environment['TRUSTED_PROXIES']);
  const buildId = environment['BUILD_ID']?.trim() || undefined;
  invariant(
    buildId === undefined || /^[A-Za-z0-9._-]{1,64}$/u.test(buildId),
    'BUILD_ID may contain only letters, digits, dots, dashes and underscores',
  );
  const worldId = gameWorldId(environment['WORLD_MAP']?.trim());
  const campaignTimeWorldId = environment['PLAYGROUND_CAMPAIGN_WORLD']?.trim();
  invariant(
    !campaignTimeWorldId || environment['PLAYGROUND'] === '1',
    'QA campaign time requires PLAYGROUND=1',
  );
  invariant(
    !campaignTimeWorldId || campaignTimeWorldId === worldId,
    'QA campaign time must name the configured isolated world',
  );
  let playground: ServerConfig['playground'];
  if (environment['PLAYGROUND'] === '1') {
    const nodeEnvironment = environment['NODE_ENV'];
    const accountIds = (environment['PLAYGROUND_ACCOUNT_IDS'] ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    invariant(
      (nodeEnvironment === 'development' || nodeEnvironment === 'test') &&
        (host === '127.0.0.1' || host === '::1') &&
        identity !== undefined &&
        databaseUrl !== undefined &&
        accountIds.length > 0,
      'Playground requires explicit development/test, loopback, OIDC database and developer allowlist',
    );
    playground = {
      environment: nodeEnvironment,
      origin: identity.publicOrigin,
      accountIds,
      ...(campaignTimeWorldId ? { campaignTimeWorldId } : {}),
    };
  }
  invariant(
    !production || invitedPlayersFile !== undefined,
    'Production server requires INVITED_PLAYERS_FILE',
  );
  return {
    ...(playground === undefined ? {} : { playground }),
    worldId,
    host,
    port,
    ...(buildId === undefined ? {} : { buildId }),
    ...(proxies.length === 0 ? {} : { trustedProxies: proxies }),
    ...(production || environment['REQUEST_LIMITS'] === '1'
      ? { requestLimitsEnabled: true as const }
      : {}),
    ...(databaseUrl ? { databaseUrl } : {}),
    ...(fixtureEncountersEnabled ? { fixtureEncountersEnabled: true as const } : {}),
    encounterRealtimePort,
    ...(identity === undefined ? {} : { identity }),
  };
}
