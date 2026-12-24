import {
  localPrices,
  ROBBED_DAYS,
  settlementMemory,
  type LocalPrices,
  type Situation,
} from '@warwrit/game-core';
import type { Kysely } from 'kysely';

import type { DatabaseSchema } from '../db/database.js';
import { readCompanyRecord } from './company-record.js';
import { readRobbedSites, readSitesBeforeRaid } from './lairs.js';

/** What troubles the settlements on this campaign day. Everybody hears the same news. */
export async function readSituations(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  today: number,
): Promise<readonly Situation[]> {
  const robbed = await readRobbedSites(executor, worldId, today - ROBBED_DAYS + 1);
  const waiting = await readSitesBeforeRaid(executor, worldId, today);
  return [
    ...waiting.map((siteId): Situation => ({ kind: 'EVE', siteId, lastDay: today })),
    ...robbed.map(({ siteId, day }): Situation => ({
      kind: 'ROBBED',
      siteId,
      lastDay: day + ROBBED_DAYS - 1,
    })),
  ];
}

export async function readLocalSituations(
  executor: Kysely<DatabaseSchema>,
  worldId: string,
  siteId: string,
  today: number,
): Promise<readonly Situation[]> {
  return (await readSituations(executor, worldId, today)).filter(
    (situation) => situation.siteId === siteId,
  );
}

/** The one price change that both the quote and the charge of a settlement use. */
export async function readLocalPrices(
  executor: Kysely<DatabaseSchema>,
  input: {
    readonly worldId: string;
    readonly companyId: string;
    readonly siteId: string;
    readonly today: number;
  },
): Promise<LocalPrices> {
  const { worldId, companyId, siteId, today } = input;
  const { priceChangePercent } = settlementMemory(
    await readCompanyRecord(executor, worldId, companyId),
    siteId,
  );
  return localPrices(
    priceChangePercent,
    await readLocalSituations(executor, worldId, siteId, today),
  );
}
