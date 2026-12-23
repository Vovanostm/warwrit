import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { createDatabase } from '../db/database.js';
import { createRequestLimiter, REQUEST_BUDGETS } from './request-limits.js';

const proxy = '10.0.0.2';
const origin = 'http://127.0.0.1:3107';
const closers: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
});

function limitedApp() {
  const config = loadServerConfig({
    // Nothing listens here: these requests must stop before the database.
    DATABASE_URL: 'postgres://unused:unused@127.0.0.1:9/unused',
    OIDC_ISSUER: 'http://127.0.0.1:9/dex',
    OIDC_CLIENT_ID: 'warwrit-local',
    OIDC_CLIENT_SECRET: 'local-only-secret',
    OIDC_REDIRECT_URI: `${origin}/auth/callback`,
    PUBLIC_ORIGIN: origin,
    HOST: '127.0.0.1',
    REQUEST_LIMITS: '1',
    TRUSTED_PROXIES: proxy,
  });
  const database = createDatabase(config.databaseUrl!);
  const app = buildApp({
    logger: false,
    requestLimitsEnabled: config.requestLimitsEnabled!,
    trustedProxies: config.trustedProxies!,
    identity: { config: config.identity!, database },
  });
  closers.push(
    () => app.close(),
    () => database.destroy(),
  );
  return app;
}

describe('request limiter', () => {
  it('admits a burst, then refills at the sustained rate', () => {
    let now = 0;
    const take = createRequestLimiter({ burst: 3, perMinute: 60 }, () => now);
    expect([take('a'), take('a'), take('a'), take('b')]).toEqual([0, 0, 0, 0]);
    expect(take('a')).toBe(1);
    now += 1000;
    expect(take('a')).toBe(0);
    expect(take('a')).toBe(1);
  });

  it('allows three orders a second for ten minutes from one browser', () => {
    let now = 0;
    const session = createRequestLimiter(REQUEST_BUDGETS.commandsPerSession, () => now);
    let refused = 0;
    // A fast player: three orders each second for ten seconds out of every twenty.
    for (let second = 0; second < 600; second++, now += 1000)
      if (second % 20 < 10) for (let order = 0; order < 3; order++) refused += session('a') && 1;
    expect(refused).toBe(0);
  });
});

describe('limited routes', () => {
  it('counts sign-in attempts per player address behind the trusted proxy', async () => {
    const app = limitedApp();
    const login = (address: string, remoteAddress = proxy, headers = {}) =>
      app.inject({
        url: '/auth/callback',
        remoteAddress,
        headers: { 'x-forwarded-for': address, ...headers },
      });
    for (let i = 0; i < REQUEST_BUDGETS.signInPerAddress.burst; i++)
      expect((await login('203.0.113.5')).statusCode).toBe(400);
    const refused = await login('203.0.113.5');
    expect(refused.statusCode).toBe(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    const page = await login('203.0.113.5', proxy, { 'sec-fetch-mode': 'navigate' });
    expect(page.headers.location).toBe(`${origin}/?login=unavailable`);
    expect((await login('203.0.113.6')).statusCode).toBe(400);

    // Someone reaching the server directly cannot pick an address by header.
    const direct = '198.51.100.9';
    for (let i = 0; i < REQUEST_BUDGETS.signInPerAddress.burst; i++)
      await login(`203.0.113.${i + 10}`, direct);
    expect((await login('203.0.113.99', direct)).statusCode).toBe(429);
  });

  it('never limits the reads that an open game page polls', async () => {
    const app = limitedApp();
    for (let i = 0; i < 700; i++)
      expect((await app.inject({ url: '/auth/session', remoteAddress: proxy })).statusCode).toBe(
        401,
      );
  });

  it('limits writes that keep inventing session cookies', async () => {
    const app = limitedApp();
    const write = (cookie: string) =>
      app.inject({
        method: 'POST',
        url: '/auth/logout',
        remoteAddress: proxy,
        headers: { cookie: `warwrit_session=${cookie}`, origin: 'http://elsewhere.test' },
      });
    const statuses = [];
    for (let i = 0; i < REQUEST_BUDGETS.writesPerAddress.burst + 50; i++)
      statuses.push((await write(String(i))).statusCode);
    expect(statuses[0]).toBe(403);
    expect(statuses.at(-1)).toBe(429);
  });
});
