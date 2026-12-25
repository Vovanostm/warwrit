import { rosterId } from './roster-id.js';
import { randomInt } from 'node:crypto';
import type {
  CompanyFighterAppearanceDto,
  LocalRecruitOfferDto,
  PersonTraitsDto,
} from '@warwrit/protocol';
import { sql, type Transaction } from 'kysely';
import {
  COMPANY_CATALOGUE,
  compareCodeUnits,
  COMPANY_RULES,
  PHYSICAL_RULES,
  aptitudesFor,
  backgroundOf,
  birthTick,
  drawTraitIds,
  entityId,
  initialSkillProgress,
  campaignDay,
  localPriceQ,
  moneyQ,
  skillLevel,
  ordinaryContractProfile,
  readOrdinaryContractState,
  recruitTerms,
  traitsOf,
  untilTraitsLearned,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  LifecycleCharacter,
  LocalPrices,
  PhysicalVitals,
  UntilLearned,
  Wallet,
} from '@warwrit/game-core';
import type { DatabaseSchema } from '../db/database.js';
import { readLocalPrices } from '../contracts/company-record.js';
import { readWorldClock } from '../world/clock.js';

const RECRUIT_POOL_VERSION = 'local-recruit-pool-1';

/**
 * The hire price and the wage that rises with skill. Both come from the visible past alone, and
 * the settlement changes the price by what it remembers of the company.
 */
export function recruitHireTerms(offer: StoredRecruitOffer, prices: LocalPrices) {
  const { originId } = (offer.candidate as LifecycleCharacter).identity;
  const { signingQ, tryoutQ, dailyWageMilli } = recruitTerms(originId);
  return {
    signingQ: moneyQ(localPriceQ(signingQ, prices.signing)),
    tryoutQ,
    dailyWageMilli,
    rates: COMPANY_RULES.economy.qualificationBands.map((band) => ({
      minimumLevel: band.level,
      dailyWageMilli: ((BigInt(dailyWageMilli) * BigInt(band.multiplierBps)) / 10_000n).toString(),
    })),
  };
}

/** The first person of each place is written; the healer's place is always taken by a healer. */
const profiles = [
  {
    key: 'bereznyak-green-mercenary',
    siteId: 'bereznyak',
    areaId: 'bereznyak-green',
    name: 'Аграфена',
    sex: 'female',
    past: 'deserter',
    appearance: 'W13',
  },
  {
    key: 'kamenny-brod-physician',
    siteId: 'kamenny-brod',
    areaId: 'kamenny-brod-market',
    name: 'Ратко',
    sex: 'male',
    past: 'healer',
  },
  {
    key: 'kamenny-brod-vasilisa',
    siteId: 'kamenny-brod',
    areaId: 'kamenny-brod-market',
    name: 'Василиса',
    sex: 'female',
    past: 'boatman',
    appearance: 'W16',
  },
  {
    key: 'bereznyak-guard',
    siteId: 'bereznyak',
    areaId: 'bereznyak-green',
    name: 'Релл',
    sex: 'male',
    past: 'town-guard',
  },
  {
    key: 'tikhaya-gat-spearman',
    siteId: 'tikhaya-gat',
    areaId: 'tikhaya-gat-bank',
    name: 'Мора',
    sex: 'female',
    past: 'deserter',
  },
  {
    key: 'tikhaya-gat-miron',
    siteId: 'tikhaya-gat',
    areaId: 'tikhaya-gat-bank',
    name: 'Мирон',
    sex: 'male',
    past: 'old-mercenary',
    appearance: 'W17',
  },
  {
    key: 'stretcher-and-sword-luka',
    siteId: 'severny-dvor',
    areaId: 'severny-dvor-yard',
    name: 'Лука',
    sex: 'male',
    past: null,
  },
] as const satisfies readonly {
  key: string;
  siteId: string;
  areaId: string;
  name: string;
  sex: 'male' | 'female';
  /** Null keeps the terms and skills his own story promises. */
  past: string | null;
  appearance?: CompanyFighterAppearanceDto;
}[];
/** Who walks into each settlement looking for work. */
const pastsBySite: Readonly<Record<string, readonly string[]>> = {
  bereznyak: ['runaway-serf', 'shepherd', 'hunter', 'deserter'],
  'kamenny-brod': ['scribe', 'blacksmith', 'town-guard', 'old-mercenary'],
  'tikhaya-gat': ['boatman', 'hunter', 'runaway-serf', 'deserter'],
};

const lukaRecruitProfile = profiles.find((profile) => profile.key === 'stretcher-and-sword-luka')!;
const lukaContractProfile = ordinaryContractProfile('ci.m1.stretcher-and-sword.01')!;
const LUKA_RECRUITMENT_SLOT = 'stretcher-luka-recruit-offer';

/** World time between arrivals. A place keeps one open offer, so an unhired person blocks the next. */
const RECRUIT_ARRIVAL_TICKS = 3000n;
/** Twelve names and three places per sex: a name returns after four arrivals in one place. */
const newcomerNames = {
  female: [
    'Устинья',
    'Ефросинья',
    'Ульяна',
    'Матрёна',
    'Арина',
    'Варвара',
    'Авдотья',
    'Милица',
    'Настасья',
    'Федосья',
    'Ярина',
    'Горислава',
  ],
  male: [
    'Богдан',
    'Демид',
    'Прохор',
    'Кузьма',
    'Гаврила',
    'Фома',
    'Игнат',
    'Захар',
    'Тимофей',
    'Федот',
    'Пахом',
    'Еремей',
  ],
} as const;

/** Generation 0 is the authored person. Later people take over the same place. */
function arrival(profile: (typeof profiles)[number], generation: number) {
  if (generation === 0) return { key: profile.key, name: profile.name };
  const names = newcomerNames[profile.sex];
  const places = profiles.filter(
    (entry) => entry.sex === profile.sex && entry !== lukaRecruitProfile,
  );
  const index = places.indexOf(profile) + (generation - 1) * places.length;
  return { key: `${profile.key}:${generation}`, name: names[index % names.length]! };
}

export interface StoredRecruitOffer {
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
  readonly consumed_at: Date | null;
}

function stableId(worldId: string, key: string): string {
  return rosterId(RECRUIT_POOL_VERSION, worldId, key);
}

export function recruitFighterAppearance(
  worldId: string,
  characterId: string,
): { readonly appearance?: CompanyFighterAppearanceDto } {
  for (const profile of profiles) {
    if ('appearance' in profile && characterId === stableId(worldId, `character:${profile.key}`)) {
      return { appearance: profile.appearance };
    }
  }
  return {};
}

function offerGenesis(worldId: string, profile: (typeof profiles)[number], generation = 0) {
  const { key, name } = arrival(profile, generation);
  const pasts = pastsBySite[profile.siteId] ?? [];
  const past =
    generation === 0 || profile.past === 'healer'
      ? profile.past
      : (pasts[randomInt(pasts.length)] ?? null);
  // Drawn here and kept in the offer row; a row that already exists wins over this draw.
  const traitIds = past === null ? undefined : drawTraitIds(past, (size) => randomInt(size));
  const characterId = stableId(worldId, `character:${key}`);
  const offerId = stableId(worldId, `offer:${key}`);
  const genesisId = stableId(worldId, `genesis:${key}`);
  const skills =
    past === null
      ? COMPANY_CATALOGUE.candidateTemplates
          .find((entry) => entry.id === 'front')
          ?.skills.map(({ skillId, level }) => [skillId, level] as const)
      : Object.entries(backgroundOf(past)?.skills ?? {});
  const speciesId = COMPANY_CATALOGUE.species.find((entry) => entry.enabled)?.id;
  if (!skills?.length || !speciesId) throw new Error('Recruit genesis definitions are unavailable');
  const location = {
    kind: 'AT' as const,
    siteId: profile.siteId,
    areaId: profile.areaId,
  };
  const candidate: LifecycleCharacter = {
    identity: {
      characterId: entityId<'Character'>(characterId),
      birthName: name,
      sex: profile.sex,
      birthCultureId: entityId('north'),
      birthplaceId: entityId(profile.siteId),
      originId: entityId(past ?? 'broken-company'),
      speciesId: entityId(speciesId),
      bornAt: birthTick('-10000000'),
    },
    presence: {
      characterId: entityId<'Character'>(characterId),
      location,
      availability: 'AVAILABLE',
      assignment: 'NONE',
      fieldPartyId: null,
      encounterBindingId: null,
    },
    skills: Object.fromEntries(
      skills.map(([skillId, level]) => [skillId, initialSkillProgress(level, genesisId)]),
    ),
    aptitudeBySkill: aptitudesFor(traitIds ?? []),
    perks: [],
    conditionIds: [],
    ...(traitIds && { traitIds }),
  };
  const vitals: PhysicalVitals = {
    characterId: entityId<'Character'>(characterId),
    sourceId: genesisId,
    maximumHealth: PHYSICAL_RULES.baseHealth,
    currentHealth: PHYSICAL_RULES.baseHealth,
    healthCarry: '0',
    maximumStamina: PHYSICAL_RULES.baseStamina,
    currentStamina: PHYSICAL_RULES.baseStamina,
    staminaCarry: '0',
    morale: PHYSICAL_RULES.openingMorale,
  };
  const wallet: Wallet = {
    walletId: stableId(worldId, `wallet:${key}`),
    owner: { kind: 'CHARACTER', id: characterId },
    location,
    cashQ: moneyQ('0'),
  };
  return { offerId, characterId, genesisId, candidate, vitals, wallet, location };
}

export function localCompanyContacts(
  state: CompanyCombatAggregateState,
  companyId: string,
  location:
    { readonly kind: string; readonly siteId?: string; readonly areaId?: string } | undefined,
): string[] {
  if (location?.kind !== 'AT') return [];
  const lifecycle = state.economy.lifecycle;
  return lifecycle.characters
    .filter(
      (character) =>
        lifecycle.memberships.some(
          (membership) =>
            membership.companyId === companyId &&
            membership.characterId === character.identity.characterId &&
            membership.endedAt === null,
        ) &&
        character.presence.availability === 'AVAILABLE' &&
        character.presence.encounterBindingId === null &&
        character.presence.location.kind === 'AT' &&
        character.presence.location.siteId === location.siteId &&
        character.presence.location.areaId === location.areaId,
    )
    .map((character) => character.identity.characterId);
}

function isOfferHireRequest(requestKey: string, offerId: string): boolean {
  try {
    const request = JSON.parse(requestKey) as {
      readonly type?: unknown;
      readonly payload?: { readonly offerId?: unknown };
    } | null;
    return request?.type === 'Recruit' && request.payload?.offerId === offerId;
  } catch {
    return false;
  }
}

/** Idempotently materialize the world-owned people due by `tick`, without touching a company root. */
export async function ensureWorldRecruitPool(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  tick = '0',
): Promise<void> {
  const rows = await transaction
    .selectFrom('world_recruit_offers')
    .select(['offer_id', 'consumed_at'])
    .where('world_id', '=', worldId)
    .execute();
  const hired = new Map(rows.map((row) => [row.offer_id, row.consumed_at !== null]));
  const arrivals = Number(BigInt(tick) / RECRUIT_ARRIVAL_TICKS);
  for (const profile of profiles) {
    const last = profile === lukaRecruitProfile ? 0 : arrivals;
    for (let generation = 0; generation <= last; generation += 1) {
      const genesis = offerGenesis(worldId, profile, generation);
      const taken =
        hired.get(genesis.offerId) ?? (await insertRecruitOffer(transaction, worldId, genesis));
      if (!taken) break;
    }
  }
}

/** Returns whether an accepted hire already took this person. */
async function insertRecruitOffer(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  genesis: ReturnType<typeof offerGenesis>,
): Promise<boolean> {
  // Offer rows may be lost by migration rollback. Immutable accepted receipts
  // survive that rollback, including after a recruit leaves or dies.
  const possibleHires = await transaction
    .selectFrom('company_receipts')
    .select(['company_id', 'command_id', 'created_at', 'request_key'])
    .where('world_id', '=', worldId)
    .where('request_key', 'like', `%${genesis.offerId}%`)
    .where(sql<string>`response ->> 'ok'`, '=', 'true')
    .execute();
  const priorHires = possibleHires.filter((receipt) =>
    isOfferHireRequest(receipt.request_key, genesis.offerId),
  );
  if (priorHires.length > 1) throw new Error('Recruit offer has multiple accepted hires');
  const priorHire = priorHires[0];
  await transaction
    .insertInto('world_recruit_offers')
    .values({
      world_id: worldId,
      offer_id: genesis.offerId,
      offer_revision: '1',
      site_id: genesis.location.siteId,
      area_id: genesis.location.areaId,
      character_id: genesis.characterId,
      candidate: genesis.candidate,
      vitals: genesis.vitals,
      wallet: genesis.wallet,
      consumed_company_id: priorHire?.company_id ?? null,
      consumed_command_id: priorHire?.command_id ?? null,
      consumed_at: priorHire?.created_at ?? null,
    })
    .onConflict((conflict) => conflict.columns(['world_id', 'offer_id']).doNothing())
    .execute();
  return priorHire !== undefined;
}

async function lockRecruitOffer(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  offerId: string,
): Promise<StoredRecruitOffer | undefined> {
  return transaction
    .selectFrom('world_recruit_offers')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('offer_id', '=', offerId)
    .forUpdate()
    .executeTakeFirst();
}

/** The named offer, locked, if this company stands beside the person and may hire them. */
export async function lockLocalRecruitOffer(
  transaction: Transaction<DatabaseSchema>,
  state: CompanyCombatAggregateState,
  companyId: string,
  request: { readonly offerId: string; readonly offerRevision: string },
): Promise<StoredRecruitOffer | undefined> {
  const { worldId, parties } = state.economy.lifecycle;
  const location = parties.length === 1 ? parties[0]?.location : undefined;
  const offer = await lockRecruitOffer(transaction, worldId, request.offerId);
  if (
    !offer ||
    offer.consumed_at !== null ||
    offer.offer_revision !== request.offerRevision ||
    location?.kind !== 'AT' ||
    offer.site_id !== location.siteId ||
    offer.area_id !== location.areaId ||
    localCompanyContacts(state, companyId, location).length === 0
  )
    return undefined;
  return !isLukaRecruitOffer(worldId, offer.offer_id) ||
    (await companyHasLukaRecruitEntitlement(transaction, worldId, companyId))
    ? offer
    : undefined;
}

export async function readSiteRecruitOffers(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  siteId: string,
  areaId: string,
  companyId: string,
  tried: ReadonlySet<string>,
): Promise<readonly LocalRecruitOfferDto[]> {
  const { tick } = await readWorldClock(transaction, worldId);
  await ensureWorldRecruitPool(transaction, worldId, tick);
  const rows = await transaction
    .selectFrom('world_recruit_offers')
    .selectAll()
    .where('world_id', '=', worldId)
    .where('site_id', '=', siteId)
    .where('area_id', '=', areaId)
    .where('consumed_at', 'is', null)
    .orderBy('offer_id')
    .execute();
  const lukaOfferId = offerGenesis(worldId, lukaRecruitProfile).offerId;
  const canRecruitLuka =
    siteId === lukaRecruitProfile.siteId &&
    areaId === lukaRecruitProfile.areaId &&
    (await companyHasLukaRecruitEntitlement(transaction, worldId, companyId));
  const prices = await readLocalPrices(transaction, {
    worldId,
    companyId,
    siteId,
    today: campaignDay(tick),
  });
  return rows
    .filter((row) => row.offer_id !== lukaOfferId || canRecruitLuka)
    .map((row) => projectRecruitOffer(row, tried.has(row.character_id), prices));
}

/** Luka's world-owned offer stays hidden until its company observes him after the delay. */
async function companyHasLukaRecruitEntitlement(
  transaction: Transaction<DatabaseSchema>,
  worldId: string,
  companyId: string,
): Promise<boolean> {
  const row = await transaction
    .selectFrom('ordinary_contracts')
    .select(['profile_id', 'state'])
    .where('world_id', '=', worldId)
    .where('instance_id', '=', lukaContractProfile.instanceId)
    .executeTakeFirst();
  if (!row || row.profile_id !== lukaContractProfile.definitionId) return false;
  const state = readOrdinaryContractState(lukaContractProfile, row.state, row.profile_id);
  return (
    state.outcome?.companyId === companyId &&
    state.facts.some(
      (fact) => fact.companyId === companyId && fact.slotId === LUKA_RECRUITMENT_SLOT,
    )
  );
}

function isLukaRecruitOffer(worldId: string, offerId: string): boolean {
  return offerGenesis(worldId, lukaRecruitProfile).offerId === offerId;
}

/**
 * The only way a person's traits reach the browser. `until` says what is still hidden; for
 * somebody who serves no longer, the hidden part stays unknown for good.
 */
export function projectTraits(
  candidate: Pick<LifecycleCharacter, 'identity' | 'traitIds'>,
  until: { readonly traits: UntilLearned | null; readonly talent: UntilLearned | null },
  serving = true,
): { readonly backgroundId?: string; readonly traits?: PersonTraitsDto } {
  const { traitIds, talent } = traitsOf(candidate.traitIds);
  const after = (part: 'traitsAfter' | 'talentAfter', { battles, ticks }: UntilLearned) =>
    serving && {
      [part]: { battles, days: Math.ceil(Number(ticks) / Number(COMPANY_RULES.ticksPerDay)) },
    };
  return {
    ...(backgroundOf(candidate.identity.originId) && {
      backgroundId: candidate.identity.originId,
    }),
    ...(candidate.traitIds && {
      traits: {
        ...(until.traits ? after('traitsAfter', until.traits) : { traitIds }),
        ...(until.talent ? after('talentAfter', until.talent) : talent && { talent }),
      },
    }),
  };
}

const LEARNED = { traits: null, talent: null } as const;
/** A stranger has not served a day yet. */
const NOTHING_LEARNED = untilTraitsLearned([], [], '', '0');

function projectRecruitOffer(
  row: StoredRecruitOffer,
  tried: boolean,
  prices: LocalPrices,
): LocalRecruitOfferDto {
  const candidate = row.candidate as LifecycleCharacter;
  const vitals = row.vitals as PhysicalVitals;
  if (
    candidate.identity.characterId !== row.character_id ||
    vitals.characterId !== row.character_id ||
    vitals.maximumHealth <= 0 ||
    vitals.maximumStamina <= 0
  )
    throw new TypeError('Stored recruit genesis does not match its offer');
  const skills = Object.entries(candidate.skills)
    .map(([skillId, progress]) => ({ skillId, level: skillLevel(progress) }))
    .sort((a, b) => compareCodeUnits(a.skillId, b.skillId));
  const terms = recruitHireTerms(row, prices);
  return {
    offerId: row.offer_id,
    offerRevision: row.offer_revision,
    characterId: row.character_id,
    name: candidate.identity.birthName,
    sex: candidate.identity.sex,
    ...recruitFighterAppearance(row.world_id, row.character_id),
    ...projectTraits(candidate, tried ? LEARNED : NOTHING_LEARNED),
    ...(candidate.traitIds && !tried && { tryoutQ: terms.tryoutQ }),
    skills,
    // Practice speed gives the talent away; the field stays for older clients.
    aptitudes: [],
    health: { current: vitals.currentHealth, maximum: vitals.maximumHealth },
    stamina: { current: vitals.currentStamina, maximum: vitals.maximumStamina },
    conditions: [...candidate.conditionIds],
    signingQ: terms.signingQ,
    dailyWageMilli: terms.dailyWageMilli,
    physician: (candidate.skills['medicine'] ? skillLevel(candidate.skills['medicine']) : 0) > 0,
  };
}

/** Insert the world-owned genesis facts into a draft only inside the atomic hire transaction. */
export function attachRecruitGenesis(
  state: CompanyCombatAggregateState,
  row: StoredRecruitOffer,
): CompanyCombatAggregateState | undefined {
  const { lifecycle, finance, physical } = state.economy;
  if (
    lifecycle.worldId !== row.world_id ||
    row.consumed_at !== null ||
    lifecycle.characters.some((entry) => entry.identity.characterId === row.character_id) ||
    finance.wallets.some((entry) => entry.walletId === (row.wallet as Wallet).walletId) ||
    !physical
  )
    return undefined;
  const candidate = structuredClone(row.candidate as LifecycleCharacter);
  const vitals = structuredClone(row.vitals as PhysicalVitals);
  const wallet = structuredClone(row.wallet as Wallet);
  if (
    candidate.identity.characterId !== row.character_id ||
    candidate.presence.location.kind !== 'AT' ||
    candidate.presence.location.siteId !== row.site_id ||
    candidate.presence.location.areaId !== row.area_id ||
    vitals.characterId !== row.character_id ||
    wallet.owner.kind !== 'CHARACTER' ||
    wallet.owner.id !== row.character_id
  )
    return undefined;
  return {
    ...state,
    economy: {
      ...state.economy,
      lifecycle: { ...lifecycle, characters: [...lifecycle.characters, candidate] },
      finance: { ...finance, wallets: [...finance.wallets, wallet] },
      physical: { ...physical, vitals: [...physical.vitals, vitals] },
    },
  };
}
