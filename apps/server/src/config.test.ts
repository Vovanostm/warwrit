import { describe, expect, it } from 'vitest';

import { loadServerConfig } from './config.js';

describe('server configuration', () => {
  it('permits quick company login only in development with a loopback listener and origin', () => {
    const local = {
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      DATABASE_URL: 'postgres://unused:unused@127.0.0.1:55433/unused',
      OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
      OIDC_CLIENT_ID: 'warwrit-local',
      OIDC_CLIENT_SECRET: 'local-only-secret',
      OIDC_REDIRECT_URI: 'http://127.0.0.1:5173/auth/callback',
      PUBLIC_ORIGIN: 'http://127.0.0.1:5173',
      INVITED_PLAYERS_FILE: '/run/warwrit/invited-players.txt',
    };
    expect(loadServerConfig(local).identity?.localCompanyLogin).toBe(true);
    for (const NODE_ENV of ['production', 'test', '']) {
      expect(loadServerConfig({ ...local, NODE_ENV }).identity?.localCompanyLogin).toBeUndefined();
    }
    const hosted = {
      ...local,
      OIDC_ISSUER: 'https://identity.example.test',
      OIDC_REDIRECT_URI: 'https://game.example.test/auth/callback',
      PUBLIC_ORIGIN: 'https://game.example.test',
    };
    expect(loadServerConfig(hosted).identity?.localCompanyLogin).toBeUndefined();
    expect(
      loadServerConfig({ ...hosted, HOST: '0.0.0.0' }).identity?.localCompanyLogin,
    ).toBeUndefined();
  });

  it('requires an explicit matching QA world and all Playground guards for campaign time', () => {
    const local = {
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      WORLD_MAP: 'painted-atlas',
      DATABASE_URL: 'postgres://unused:unused@127.0.0.1:54808/qa',
      OIDC_ISSUER: 'http://127.0.0.1:55808/dex',
      OIDC_CLIENT_ID: 'test',
      OIDC_CLIENT_SECRET: 'test',
      OIDC_REDIRECT_URI: 'http://127.0.0.1:53808/auth/callback',
      PUBLIC_ORIGIN: 'http://127.0.0.1:53808',
      PLAYGROUND: '1',
      PLAYGROUND_ACCOUNT_IDS: 'developer',
      PLAYGROUND_CAMPAIGN_WORLD: 'world.porechye.atlas-v1',
    };
    expect(loadServerConfig(local).playground?.campaignTimeWorldId).toBe('world.porechye.atlas-v1');
    expect(() => loadServerConfig({ ...local, PLAYGROUND: '0' })).toThrow('PLAYGROUND=1');
    expect(() =>
      loadServerConfig({ ...local, PLAYGROUND_CAMPAIGN_WORLD: 'another-world' }),
    ).toThrow('configured isolated world');
    for (const NODE_ENV of ['production', 'staging', ''])
      expect(() => loadServerConfig({ ...local, NODE_ENV })).toThrow('Playground');
  });

  it('loads deterministic defaults', () => {
    expect(loadServerConfig({})).toEqual({
      worldId: 'main',
      host: '0.0.0.0',
      port: 3000,
      encounterRealtimePort: 3110,
    });
    expect(loadServerConfig({ WORLD_MAP: 'painted-atlas' }).worldId).toBe(
      'world.porechye.atlas-v1',
    );
    expect(() => loadServerConfig({ WORLD_MAP: 'unknown' })).toThrow('WORLD_MAP');
  });

  it('validates the dedicated encounter realtime port', () => {
    for (const port of ['70000', '3110junk', '0']) {
      expect(() => loadServerConfig({ ENCOUNTER_REALTIME_PORT: port })).toThrow(
        'ENCOUNTER_REALTIME_PORT must be a valid TCP port',
      );
    }
    expect(loadServerConfig({ ENCOUNTER_REALTIME_PORT: '3111' }).encounterRealtimePort).toBe(3111);
  });

  it('rejects invalid ports instead of partially parsing or silently recovering', () => {
    for (const port of ['70000', '3000junk', '3.5', '-1', '']) {
      expect(() => loadServerConfig({ PORT: port })).toThrow('PORT must be a valid TCP port');
    }
  });

  it('refuses the retired standalone lab switch', () => {
    expect(() => loadServerConfig({ COMBAT_LAB: '1', HOST: '127.0.0.1' })).toThrow('retired');
  });

  it('accepts only a complete fixed-origin OIDC configuration with database storage', () => {
    const loopbackIdentity = {
      DATABASE_URL: 'postgres://warwrit:warwrit@127.0.0.1:55433/warwrit',
      OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
      OIDC_CLIENT_ID: 'warwrit-local',
      OIDC_CLIENT_SECRET: 'local-only-secret',
      OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
      PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
    };
    expect(
      loadServerConfig({ ...loopbackIdentity, HOST: '127.0.0.1', PORT: '3107' }),
    ).toMatchObject({
      identity: {
        issuer: 'http://127.0.0.1:5557/dex',
        publicOrigin: 'http://127.0.0.1:3107',
        secureCookies: false,
      },
    });
    expect(() => loadServerConfig(loopbackIdentity)).toThrow('matching loopback listener');
    expect(() =>
      loadServerConfig({
        OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
        OIDC_CLIENT_ID: 'warwrit-local',
      }),
    ).toThrow('configuration must be complete');
    expect(() =>
      loadServerConfig({
        DATABASE_URL: 'postgres://warwrit:warwrit@127.0.0.1:55433/warwrit',
        OIDC_ISSUER: 'https://issuer.example.test',
        OIDC_CLIENT_ID: 'warwrit',
        OIDC_CLIENT_SECRET: 'secret',
        OIDC_REDIRECT_URI: 'https://attacker.example.test/auth/callback',
        PUBLIC_ORIGIN: 'https://game.example.test',
      }),
    ).toThrow('fixed callback');
  });

  it.each(['development', 'test', 'production'])(
    'requires a nonblank database for configured identity in %s',
    (NODE_ENV) => {
      const identity = {
        NODE_ENV,
        HOST: '127.0.0.1',
        OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
        OIDC_CLIENT_ID: 'warwrit-local',
        OIDC_CLIENT_SECRET: 'local-only-secret',
        OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
        PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
        INVITED_PLAYERS_FILE: '/run/warwrit/invited-players.txt',
      };
      for (const DATABASE_URL of [undefined, '', ' \t ']) {
        expect(() => loadServerConfig({ ...identity, DATABASE_URL })).toThrow(
          'OIDC identity requires DATABASE_URL',
        );
      }
      expect(
        loadServerConfig({
          ...identity,
          DATABASE_URL: '  postgres://unused@127.0.0.1:55433/unused  ',
        }).databaseUrl,
      ).toBe('postgres://unused@127.0.0.1:55433/unused');
    },
  );

  it('enables fixture encounter admission only with an explicit local flag and identity', () => {
    const identity = {
      DATABASE_URL: 'postgres://warwrit:warwrit-local-only@127.0.0.1:55433/warwrit_encounter_test',
      OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
      OIDC_CLIENT_ID: 'warwrit-local',
      OIDC_CLIENT_SECRET: 'local-only-secret',
      OIDC_REDIRECT_URI: 'http://127.0.0.1:3107/auth/callback',
      PUBLIC_ORIGIN: 'http://127.0.0.1:3107',
      HOST: '127.0.0.1',
      ENCOUNTER_FIXTURES: '1',
    };
    expect(loadServerConfig(identity).fixtureEncountersEnabled).toBe(true);
    for (const DATABASE_URL of ['', ' \t ']) {
      expect(() => loadServerConfig({ ...identity, DATABASE_URL })).toThrow(
        'database-backed identity',
      );
    }
    expect(() =>
      loadServerConfig({ ...identity, PORT: '3107', ENCOUNTER_REALTIME_PORT: '3107' }),
    ).toThrow('loopback HTTP and realtime listeners');
    expect(() => loadServerConfig({ ENCOUNTER_FIXTURES: '1' })).toThrow(
      'loopback HTTP and realtime listeners',
    );
    expect(() => loadServerConfig({ ...identity, NODE_ENV: 'production' })).toThrow(
      'loopback HTTP and realtime listeners',
    );
  });

  it('permits authenticated encounter runtime configuration in production with fixtures disabled', () => {
    const production = {
      NODE_ENV: 'production',
      HOST: '0.0.0.0',
      PORT: '3000',
      DATABASE_URL: 'postgres://user:secret@db.example.test/warwrit',
      OIDC_ISSUER: 'https://identity.example.test',
      OIDC_CLIENT_ID: 'warwrit',
      OIDC_CLIENT_SECRET: 'secret',
      OIDC_REDIRECT_URI: 'https://game.example.test/auth/callback',
      PUBLIC_ORIGIN: 'https://game.example.test',
      INVITED_PLAYERS_FILE: '/run/warwrit/invited-players.txt',
    };
    const config = loadServerConfig(production);

    expect(config.identity?.invitedPlayersFile).toBe('/run/warwrit/invited-players.txt');
    expect(config.fixtureEncountersEnabled).toBeUndefined();
    expect(config.requestLimitsEnabled).toBe(true);
    for (const INVITED_PLAYERS_FILE of [undefined, ' '])
      expect(() => loadServerConfig({ ...production, INVITED_PLAYERS_FILE })).toThrow(
        'INVITED_PLAYERS_FILE',
      );
  });

  it('accepts only addresses and ranges as trusted proxies', () => {
    expect(
      loadServerConfig({ TRUSTED_PROXIES: '10.0.0.2, 10.91.7.0/28, fd00::/64' }).trustedProxies,
    ).toEqual(['10.0.0.2', '10.91.7.0/28', 'fd00::/64']);
    for (const TRUSTED_PROXIES of ['1', 'true', 'proxy', '0.0.0.0/0', '10.0.0.0/33', '10.0.0.0/'])
      expect(() => loadServerConfig({ TRUSTED_PROXIES })).toThrow('TRUSTED_PROXIES');
  });

  it('requires database-backed OIDC identity before accepting production configuration', () => {
    for (const configuration of [
      {},
      { DATABASE_URL: 'postgres://user:secret@db.example.test/warwrit' },
    ]) {
      expect(() => loadServerConfig({ ...configuration, NODE_ENV: 'production' })).toThrow(
        'Production server requires DATABASE_URL and complete OIDC identity configuration',
      );
    }
  });
});
