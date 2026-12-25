import { createHash, randomUUID } from 'node:crypto';
import { PassThrough } from 'node:stream';

import { afterAll, describe, expect, it } from 'vitest';

import { buildApp } from '../app.js';
import { loadServerConfig } from '../config.js';
import { createDatabase } from '../db/database.js';
import { createLogger } from '../logger.js';

const connectionString = process.env['DATABASE_URL'];
const origin = 'http://127.0.0.1:3107';

describe.skipIf(connectionString === undefined)('player reports (PostgreSQL)', () => {
  const database = createDatabase(connectionString ?? 'postgres://unused@127.0.0.1:9/unused');
  let output = '';
  const stream = new PassThrough();
  stream.setEncoding('utf8').on('data', (chunk: string) => (output += chunk));
  const config = loadServerConfig({
    DATABASE_URL: connectionString ?? 'postgres://unused@127.0.0.1:9/unused',
    OIDC_ISSUER: 'http://127.0.0.1:5557/dex',
    OIDC_CLIENT_ID: 'warwrit-local',
    OIDC_CLIENT_SECRET: 'local-only-secret',
    OIDC_REDIRECT_URI: `${origin}/auth/callback`,
    PUBLIC_ORIGIN: origin,
    HOST: '127.0.0.1',
  });
  const app = buildApp({
    logger: createLogger(stream),
    buildId: 'server-1',
    identity: { config: config.identity!, database },
    company: { database, worldId: config.worldId },
  });
  afterAll(async () => {
    await app.close();
    await database.destroy();
  });

  it('writes feedback and client errors to the log for signed-in players only', async () => {
    const accountId = randomUUID();
    const session = randomUUID();
    await database
      .insertInto('identity_accounts')
      .values({ id: accountId, issuer: 'reports-test', subject: accountId })
      .execute();
    await database
      .insertInto('identity_sessions')
      .values({
        token_digest: createHash('sha256').update(session).digest(),
        account_id: accountId,
        expires_at: new Date(Date.now() + 60_000),
      })
      .execute();
    const send = (url: string, payload: object, cookie = `warwrit_session=${session}`) =>
      app.inject({ method: 'POST', url, headers: { origin, cookie }, payload });
    const feedback = { screen: 'travel', buildId: 'web-1', text: 'Мост не пускает отряд' };
    const failure = { screen: 'battle', buildId: 'web-1', kind: 'render', message: 'boom' };

    expect((await send('/feedback', feedback, '')).statusCode).toBe(401);
    expect(output).not.toContain(feedback.text);
    expect((await send('/feedback', feedback)).statusCode).toBe(204);
    expect((await send('/client-errors', failure)).statusCode).toBe(204);
    expect((await send('/feedback', { ...feedback, text: '' })).statusCode).toBe(400);
    expect((await send('/feedback', { ...feedback, text: 'я'.repeat(2001) })).statusCode).toBe(400);
    expect((await send('/feedback', { ...feedback, text: 'я'.repeat(9000) })).statusCode).toBe(413);

    const events = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(events.filter(({ event }) => event === 'player.feedback')).toMatchObject([
      { ...feedback, companyId: null, serverBuildId: 'server-1' },
    ]);
    expect(events.filter(({ event }) => event === 'client.error')).toMatchObject([failure]);
    // The request log names routes and leaves out player addresses.
    expect(output).toContain('"route":"/feedback"');
    expect(output).not.toContain('127.0.0.1');
    expect(output).not.toContain(session);
  });
});
