import { describe, expect, it } from 'vitest';

import { createCompanyCombatAggregateFixture } from '@warwrit/testkit';
import {
  COMPANY_CATALOGUE,
  COMPANY_COMMAND_SCHEMA_VERSION,
  COMPANY_RULES,
  COMPANY_RULESET_ID,
  canonicalJson,
  createCombatEncounterApplication,
  createCompanyLearningState,
  createSocialState,
  entityId,
  parseCompanyCommand,
  prepareBeginCombatAggregate,
  prepareCompanyEconomy,
  readCompanyCombatAggregateState,
} from '@warwrit/game-core';
import type {
  CompanyCombatAggregateState,
  EncounterCompanySource,
  EconomyContext,
  ItemInstance,
  PhysicalContainer,
} from '@warwrit/game-core';
import { recoveryFoodForecast } from './recovery-forecast.js';
import {
  prepareEncounterFoodFacts,
  prepareStationaryFoodFacts,
  prepareTravelFoodFacts,
} from './travel-food.js';

function encounterState(): CompanyCombatAggregateState {
  const fixture = createCompanyCombatAggregateFixture();
  return readCompanyCombatAggregateState(fixture.begun.next);
}

function departureState(carrierCharacterId = 'a-leader'): CompanyCombatAggregateState {
  const fixture = createCompanyCombatAggregateFixture(false, 10000, carrierCharacterId);
  return readCompanyCombatAggregateState(fixture.state);
}

function encounterStateWithBackedFractionalCarry(
  stationaryMember = false,
): CompanyCombatAggregateState {
  const fixture = createCompanyCombatAggregateFixture();
  const sources = fixture.f.sources.map((source, index) => {
    const preparedSource =
      stationaryMember && index === 0
        ? {
            ...source,
            root: {
              ...source.root,
              lifecycle: {
                ...source.root.lifecycle,
                characters: source.root.lifecycle.characters.map((character) =>
                  character.identity.characterId === 'a-worker-1'
                    ? {
                        ...character,
                        presence: {
                          ...character.presence,
                          fieldPartyId: null,
                          assignment: 'NONE' as const,
                        },
                      }
                    : character,
                ),
              },
            },
          }
        : source;
    return advanceCompanySource(preparedSource, '1500', `fractional-${index}`);
  });
  const initialRoot = sources[0]!.root;
  const initialState = readCompanyCombatAggregateState({
    economy: initialRoot,
    learning: createCompanyLearningState(),
    social: createSocialState(),
    encounter: createCombatEncounterApplication(),
  });
  const position = {
    ...fixture.f.evidence,
    atTick: initialRoot.lifecycle.campaignTick,
    parties: fixture.f.evidence.parties.map((party) => ({
      ...party,
      revision: sources.find((source) => source.root.lifecycle.companyId === party.companyId)!.root
        .lifecycle.revision,
      members: party.members.filter((member) =>
        sources
          .find((source) => source.root.lifecycle.companyId === party.companyId)!
          .root.lifecycle.characters.some(
            (character) =>
              character.identity.characterId === member.characterId &&
              character.presence.fieldPartyId !== null,
          ),
      ),
    })),
  };
  const begun = prepareBeginCombatAggregate(initialState, sources, fixture.f.request, position);
  if (begun.kind !== 'PREPARED')
    throw new Error(`Encounter fixture could not begin: ${begun.error}`);
  return readCompanyCombatAggregateState(begun.next);
}

function advanceCompanySource(
  source: EncounterCompanySource,
  toTick: string,
  commandSuffix: string,
  stationary = false,
): EncounterCompanySource {
  const root = source.root;
  const parsed = parseCompanyCommand({
    schemaVersion: COMPANY_COMMAND_SCHEMA_VERSION,
    commandId: `seed-food-advance-${commandSuffix}`,
    type: 'AdvanceCampaign',
    payload: { toTick, authoritativeInputs: [] },
    worldId: root.lifecycle.worldId,
    companyId: root.lifecycle.companyId,
    actorRef: { kind: 'SYSTEM', id: 'world-travel' },
    campaignTick: root.finance.processedTick,
    expectedRevision: root.lifecycle.revision,
    rulesetId: COMPANY_RULESET_ID,
    sourceEventId: `seed-food-event-${commandSuffix}`,
  });
  if (!parsed.ok) throw new Error(`Advance fixture command is invalid: ${parsed.error}`);
  const command = parsed.command;
  const aggregate = readCompanyCombatAggregateState({
    economy: root,
    learning: createCompanyLearningState(),
    social: createSocialState(),
    encounter: createCombatEncounterApplication(),
  });
  const party = root.lifecycle.parties[0];
  if (!party || party.location.kind !== 'AT') throw new Error('Fixture party is not at a site');
  const food = stationary
    ? prepareStationaryFoodFacts(aggregate, toTick, command.commandId)
    : prepareTravelFoodFacts(aggregate, toTick, command.commandId, {
        kind: 'DEPARTURE',
        partyId: party.partyId,
        location: party.location,
        settledThroughTick: toTick,
      });
  if (food.kind !== 'PREPARED')
    throw new Error(`Fixture food could not be settled: ${food.reason}`);
  const context: EconomyContext = {
    worldId: root.lifecycle.worldId,
    companyId: root.lifecycle.companyId,
    principal: command.actorRef,
    publicRevision: root.lifecycle.knowledge.revision,
    canonicalRevision: root.lifecycle.revision,
    atTick: root.lifecycle.campaignTick,
    completeGraph: true,
    contactIds: root.lifecycle.characters.map((character) => character.identity.characterId),
    facts: [],
    financeFacts: [],
    physicalFacts: food.facts,
    internalGrant: {
      commandId: command.commandId,
      sourceEventId: command.sourceEventId!,
      canonicalRequest: canonicalJson(command),
    },
  };
  const advanced = prepareCompanyEconomy(root, command, context);
  if (advanced.kind !== 'PREPARED')
    throw new Error(`Fixture advance could not settle: ${advanced.error}`);
  if (!advanced.next.physical) throw new Error('Fixture advance did not retain physical state');
  const nextRoot = {
    lifecycle: advanced.next.lifecycle,
    finance: advanced.next.finance,
    physical: advanced.next.physical,
  };
  return {
    ...source,
    root: nextRoot,
    context: {
      ...source.context,
      publicRevision: nextRoot.lifecycle.knowledge.revision,
      canonicalRevision: nextRoot.lifecycle.revision,
      atTick: nextRoot.lifecycle.campaignTick,
    },
  };
}

function appendContainer(
  state: CompanyCombatAggregateState,
  container: PhysicalContainer,
): CompanyCombatAggregateState {
  const physical = state.economy.physical!;
  return {
    ...state,
    economy: {
      ...state.economy,
      physical: {
        ...physical,
        containers: [...physical.containers, container],
        knowledge: {
          ...physical.knowledge,
          containerSnapshots: [...physical.knowledge.containerSnapshots, container],
        },
      },
    },
  };
}

function appendStock(
  state: CompanyCombatAggregateState,
  container: PhysicalContainer,
  quantity: number,
  owner: ItemInstance['owner'] = { kind: 'COMPANY', id: state.economy.lifecycle.companyId },
): CompanyCombatAggregateState {
  const item: ItemInstance = {
    itemId: `item-${container.containerId}`,
    definitionId: 'ration',
    owner,
    containerId: container.containerId,
    quantity,
    currentCondition: 10000,
    maximumCondition: 10000,
    contentRevision: '1',
    provenance: { sourceId: 'encounter-food-test', parentItemId: null, ordinal: 0 },
    equipped: null,
    tombstone: null,
  };
  const physical = state.economy.physical!;
  const containers = physical.containers.some(
    (entry) => entry.containerId === container.containerId,
  )
    ? physical.containers.map((entry) =>
        entry.containerId === container.containerId ? container : entry,
      )
    : [...physical.containers, container];
  const containerSnapshots = physical.knowledge.containerSnapshots.some(
    (entry) => entry.containerId === container.containerId,
  )
    ? physical.knowledge.containerSnapshots.map((entry) =>
        entry.containerId === container.containerId ? container : entry,
      )
    : [...physical.knowledge.containerSnapshots, container];
  return {
    ...state,
    economy: {
      ...state.economy,
      physical: {
        ...physical,
        containers,
        items: [...physical.items, item],
        knowledge: {
          ...physical.knowledge,
          containerSnapshots,
          itemSnapshots: [...physical.knowledge.itemSnapshots, item],
        },
      },
    },
  };
}

function withoutFoodStock(state: CompanyCombatAggregateState): CompanyCombatAggregateState {
  const physical = state.economy.physical!;
  const foodItemIds = new Set(
    physical.items
      .filter(
        (item) =>
          COMPANY_CATALOGUE.items.find((definition) => definition.id === item.definitionId)
            ?.foodUnits === 1,
      )
      .map((item) => item.itemId),
  );
  return {
    ...state,
    economy: {
      ...state.economy,
      physical: {
        ...physical,
        items: physical.items.filter((item) => !foodItemIds.has(item.itemId)),
        knowledge: {
          ...physical.knowledge,
          itemSnapshots: physical.knowledge.itemSnapshots.filter(
            (item) => !foodItemIds.has(item.itemId),
          ),
        },
      },
    },
  };
}

function departureCarried(
  state: CompanyCombatAggregateState,
  characterId: string,
  location?: PhysicalContainer['location'],
): PhysicalContainer {
  const container = state.economy.physical?.containers.find(
    (entry) =>
      entry.kind === 'CARRIED' &&
      entry.carrier?.kind === 'CHARACTER' &&
      entry.carrier.id === characterId &&
      entry.custodian.kind === 'COMPANY' &&
      entry.access === 'COMPANY',
  );
  if (!container) throw new Error(`Expected company-accessible carried pack for ${characterId}`);
  return location ? { ...container, location } : container;
}

function prepareDepartureFood(
  state: CompanyCombatAggregateState,
  commandId: string,
  additionalFoodPersons = 0,
): ReturnType<typeof prepareTravelFoodFacts> {
  const validated = readCompanyCombatAggregateState(state);
  const party = validated.economy.lifecycle.parties.find(
    (entry) => entry.partyId === validated.economy.lifecycle.characters[0]?.presence.fieldPartyId,
  );
  if (!party || party.location.kind !== 'AT') throw new Error('Expected a stationary party');
  const toTick = (
    BigInt(validated.economy.lifecycle.campaignTick) + BigInt(COMPANY_RULES.ticksPerDay)
  ).toString();
  const boundary = {
    kind: 'DEPARTURE' as const,
    partyId: party.partyId,
    location: party.location,
    settledThroughTick: toTick,
    additionalFoodPersons,
  };
  return prepareTravelFoodFacts(validated, toTick, commandId, boundary, true);
}

function partySupply(state: CompanyCombatAggregateState, containerId: string): PhysicalContainer {
  const binding = state.encounter.active!.binding;
  const participant = binding.participants.find(
    (entry) => entry.companyId === state.economy.lifecycle.companyId,
  )!;
  return {
    containerId,
    kind: 'PARTY_SUPPLY',
    location: binding.location,
    custodian: { kind: 'COMPANY', id: state.economy.lifecycle.companyId },
    carrier: { kind: 'PARTY', id: participant.partyId },
    capacityG: 50000,
    access: 'COMPANY',
    closed: null,
  };
}

function carried(
  state: CompanyCombatAggregateState,
  containerId: string,
  characterId: string,
): PhysicalContainer {
  const binding = state.encounter.active!.binding;
  return {
    containerId,
    kind: 'CARRIED',
    location: binding.location,
    custodian: { kind: 'COMPANY', id: state.economy.lifecycle.companyId },
    carrier: { kind: 'CHARACTER', id: characterId },
    capacityG: 50000,
    access: 'COMPANY',
    closed: null,
  };
}

describe('encounter food preparation', () => {
  it('includes an unbound member’s backed meal without borrowing encounter stock', () => {
    const initial = encounterStateWithBackedFractionalCarry(true);
    const state = readCompanyCombatAggregateState(
      appendStock(initial, partySupply(initial, 'bound-party-food'), 10),
    );
    const membership = state.economy.lifecycle.memberships.find(
      (member) => member.characterId === 'a-worker-1',
    )!;
    const person = state.economy.lifecycle.characters.find(
      (character) => character.identity.characterId === membership.characterId,
    )!;
    expect(person.presence.fieldPartyId).toBeNull();
    const result = prepareEncounterFoodFacts(state, '1501', 'unbound-backed-meal');
    expect(result.kind).toBe('PREPARED');
    if (result.kind === 'PREPARED') {
      const fact = result.facts.find((entry) => entry.membershipId === membership.membershipId);
      expect(fact).toMatchObject({
        channel: 'STOCK',
        fromTick: '1500',
        toTick: '1501',
        location: person.presence.location,
      });
      expect(fact?.containerId).toBeUndefined();
    }
    const before = structuredClone(state);
    const exhausted = prepareEncounterFoodFacts(state, '2001', 'unbound-exhausted-meal');
    expect(exhausted.kind).toBe('PREPARED');
    if (exhausted.kind === 'PREPARED')
      expect(
        exhausted.facts
          .filter((entry) => entry.membershipId === membership.membershipId)
          .map(({ fromTick, toTick, containerId, uncoveredTickUnits }) => [
            fromTick,
            toTick,
            containerId,
            uncoveredTickUnits,
          ]),
      ).toEqual([
        ['1500', '2000', undefined, undefined],
        ['2000', '2001', undefined, '1'],
      ]);
    expect(state).toEqual(before);
  });

  it('returns no facts at the current campaign tick and rejects an earlier tick', () => {
    const state = encounterState();
    const currentTick = state.economy.lifecycle.campaignTick;

    expect(prepareEncounterFoodFacts(state, currentTick, 'encounter-food-same-tick')).toEqual({
      kind: 'PREPARED',
      facts: [],
    });
    expect(
      prepareEncounterFoodFacts(
        state,
        (BigInt(currentTick) - 1n).toString(),
        'encounter-food-earlier-tick',
      ),
    ).toEqual({ kind: 'REJECTED', reason: 'INVALID_STATE' });
  });

  it('uses fractional carry and returns byte-identical facts for identical receipt time', () => {
    let state = encounterStateWithBackedFractionalCarry();
    expect(state.economy.physical?.foodCarry.some((entry) => BigInt(entry.tickUnits) > 0n)).toBe(
      true,
    );
    const currentTick = BigInt(state.economy.lifecycle.campaignTick);
    const membershipIds = state.encounter
      .active!.binding.participants.filter(
        (entry) => entry.companyId === state.economy.lifecycle.companyId,
      )
      .map(
        (participant) =>
          state.economy.lifecycle.memberships.find(
            (entry) => entry.characterId === participant.projection.characterId,
          )!.membershipId,
      );
    const source = partySupply(state, 'hunt-party-stock');
    state = readCompanyCombatAggregateState(appendStock(state, source, 10));

    const toTick = (currentTick + 1500n).toString();
    const nextDayBoundary =
      (currentTick / BigInt(COMPANY_RULES.ticksPerDay) + 1n) * BigInt(COMPANY_RULES.ticksPerDay);
    const first = prepareEncounterFoodFacts(state, toTick, 'encounter-food-half-day');
    const repeated = prepareEncounterFoodFacts(state, toTick, 'encounter-food-half-day');
    expect(JSON.stringify(first)).toBe(JSON.stringify(repeated));
    expect(first.kind).toBe('PREPARED');
    if (first.kind === 'PREPARED') {
      expect(first.facts).toHaveLength(membershipIds.length * 2);
      for (const membershipId of membershipIds) {
        expect(
          first.facts
            .filter((fact) => fact.membershipId === membershipId)
            .map(({ fromTick, toTick: intervalEnd }) => [fromTick, intervalEnd]),
        ).toEqual([
          [currentTick.toString(), nextDayBoundary.toString()],
          [nextDayBoundary.toString(), toTick],
        ]);
      }
      // The opened ration covers the first half day; only the next day draws on stock.
      for (const fact of first.facts) {
        expect(fact.containerId).toBe(
          fact.fromTick === currentTick.toString() ? undefined : 'hunt-party-stock',
        );
        expect(fact.uncoveredTickUnits).toBeUndefined();
      }
    }
  });

  it('skips an earlier empty carried bag and allocates from bound-party stock', () => {
    let state = encounterState();
    const participant = state.encounter.active!.binding.participants.find(
      (entry) => entry.companyId === state.economy.lifecycle.companyId,
    )!;
    state = appendContainer(
      state,
      carried(state, 'a-empty-pack', participant.projection.characterId),
    );
    state = appendStock(state, partySupply(state, 'z-party-stock'), 10);
    state = readCompanyCombatAggregateState(state);

    const result = prepareEncounterFoodFacts(
      state,
      (BigInt(state.economy.lifecycle.campaignTick) + 1n).toString(),
      'encounter-food-empty-bag',
    );
    expect(result.kind).toBe('PREPARED');
    if (result.kind === 'PREPARED') {
      expect(result.facts.length).toBeGreaterThan(0);
      expect(result.facts.every((fact) => fact.containerId === 'z-party-stock')).toBe(true);
    }
  });

  it('does not treat static, unrelated, closed or remote stock as encounter supplies', () => {
    const state = encounterState();
    const valid = partySupply(state, 'invalid-supply');
    const providerId = state.economy.lifecycle.characters.find(
      (character) => character.presence.assignment === 'NONE',
    )!.identity.characterId;
    const unusable: PhysicalContainer[] = [
      { ...valid, kind: 'STATIC', carrier: null, containerId: 'static' },
      {
        ...valid,
        containerId: 'closed',
        closed: {
          sourceId: 'closure',
          causeId: 'cause',
          atTick: state.economy.lifecycle.campaignTick,
        },
      },
      {
        ...valid,
        containerId: 'remote',
        location: { kind: 'AT', siteId: 'camp', areaId: 'other-area' },
      },
      {
        ...valid,
        kind: 'CARRIED',
        containerId: 'unrelated-company',
        custodian: { kind: 'CHARACTER', id: providerId },
        carrier: { kind: 'CHARACTER', id: providerId },
        access: 'OWNER',
      },
    ];
    let stocked = state;
    for (const container of unusable) {
      stocked = appendStock(
        stocked,
        container,
        20,
        container.containerId === 'unrelated-company'
          ? { kind: 'CHARACTER', id: providerId }
          : undefined,
      );
    }
    stocked = readCompanyCombatAggregateState(stocked);

    const result = prepareEncounterFoodFacts(
      stocked,
      (BigInt(state.economy.lifecycle.campaignTick) + 1n).toString(),
      'encounter-food-no-invalid-stock',
    );
    expectHungry(result);
  });

  it('settles a battle that outlasted the last ration as hungry time', () => {
    const initial = encounterState();
    const state = readCompanyCombatAggregateState(
      appendContainer(initial, partySupply(initial, 'insufficient-stock')),
    );
    const result = prepareEncounterFoodFacts(
      state,
      (BigInt(state.economy.lifecycle.campaignTick) + 1n).toString(),
      'encounter-food-insufficient',
    );
    expectHungry(result);
  });
});

/** Nobody outside the party's own stock is charged, and the gap is stored. */
function expectHungry(result: ReturnType<typeof prepareTravelFoodFacts>) {
  expect(result.kind).toBe('PREPARED');
  if (result.kind !== 'PREPARED') return;
  expect(result.facts.some((fact) => BigInt(fact.uncoveredTickUnits ?? '0') > 0n)).toBe(true);
  expect(result.facts.every((fact) => !fact.containerId && !fact.containerIds)).toBe(true);
}

describe('departure food preparation', () => {
  it('charges actual company food demand for custody guests', () => {
    const state = readCompanyCombatAggregateState(withoutFoodStock(departureState()));
    const toTick = (BigInt(state.economy.lifecycle.campaignTick) + 1000n).toString();
    const baseline = prepareStationaryFoodFacts(state, toTick, 'guest-food-baseline');
    const withGuest = prepareStationaryFoodFacts(state, toTick, 'guest-food-extra', {
      additionalFoodPersons: 1,
    });
    expect(baseline.kind).toBe('PREPARED');
    expect(withGuest.kind).toBe('PREPARED');
    if (baseline.kind !== 'PREPARED' || withGuest.kind !== 'PREPARED') return;
    const uncovered = (result: typeof baseline) =>
      result.facts.reduce((total, fact) => total + BigInt(fact.uncoveredTickUnits ?? '0'), 0n);
    expect(uncovered(withGuest)).toBeGreaterThan(uncovered(baseline));
  });

  it('retains prepaid food when no container is accessible, then records hunger', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const funded = advanceCompanySource(fixture.f.sources[0]!, '1001', 'departure-backed-meal');
    const state = readCompanyCombatAggregateState({
      economy: {
        ...funded.root,
        physical: {
          ...funded.root.physical,
          containers: funded.root.physical.containers.map((container) => ({
            ...container,
            location: { kind: 'AT', siteId: 'kamenny-brod', areaId: 'remote-food' },
          })),
        },
      },
      learning: createCompanyLearningState(),
      social: createSocialState(),
      encounter: createCombatEncounterApplication(),
    });
    const party = state.economy.lifecycle.parties[0]!;
    const boundary = {
      kind: 'DEPARTURE' as const,
      partyId: party.partyId,
      location: party.location,
      settledThroughTick: '1002',
    };
    const result = prepareTravelFoodFacts(state, '1002', 'backed-local-meal', boundary);
    expect(result.kind).toBe('PREPARED');
    if (result.kind === 'PREPARED') {
      expect(result.facts.length).toBeGreaterThan(0);
      expect(result.facts.every((fact) => fact.containerId === undefined)).toBe(true);
    }
    expectHungry(
      prepareTravelFoodFacts(
        state,
        '2001',
        'exhausted-local-meal',
        { ...boundary, settledThroughTick: '2001' },
        true,
      ),
    );
  });

  it('forecasts new recovery rations from opened portions and reports actual stock shortfalls', () => {
    const initial = withoutFoodStock(departureState());
    const party = initial.economy.lifecycle.parties[0]!;
    const carrier = initial.economy.lifecycle.characters.find(
      (character) => character.presence.fieldPartyId === party.partyId,
    )!;
    const state = appendStock(initial, departureCarried(initial, carrier.identity.characterId), 20);
    const before = canonicalJson(state);
    expect(recoveryFoodForecast(state, 57)).toEqual({ newRations: 3, sufficient: true });
    expect(canonicalJson(state)).toBe(before);
    expect(recoveryFoodForecast(initial, 57)).toEqual({ newRations: 3, sufficient: false });

    const physical = initial.economy.physical!;
    const opened = {
      ...initial,
      economy: {
        ...initial.economy,
        physical: {
          ...physical,
          foodCarry: initial.economy.lifecycle.memberships.map((member) => ({
            membershipId: member.membershipId,
            tickUnits: '950',
          })),
        },
      },
    };
    expect(recoveryFoodForecast(opened, 50)).toEqual({ newRations: 0, sufficient: true });
    expect(recoveryFoodForecast(opened, 51)).toEqual({ newRations: 3, sufficient: false });
  });

  it('lets one co-located current party carrier feed the entire party', () => {
    const initial = withoutFoodStock(departureState());
    const party = initial.economy.lifecycle.parties[0]!;
    const carrier = initial.economy.lifecycle.characters.find(
      (character) => character.presence.fieldPartyId === party.partyId,
    )!;
    const state = appendStock(initial, departureCarried(initial, carrier.identity.characterId), 20);

    const result = prepareDepartureFood(state, 'departure-party-share');

    expect(result.kind).toBe('PREPARED');
    if (result.kind === 'PREPARED') {
      const expectedMembershipIds = initial.economy.lifecycle.memberships
        .filter((membership) =>
          initial.economy.lifecycle.characters.some(
            (character) =>
              character.identity.characterId === membership.characterId &&
              character.presence.fieldPartyId === party.partyId,
          ),
        )
        .map((membership) => membership.membershipId);
      expect(new Set(result.facts.map((fact) => fact.membershipId))).toEqual(
        new Set(expectedMembershipIds),
      );
      expect(result.facts.every((fact) => fact.containerId === 'aggregate-departure-pack')).toBe(
        true,
      );
    }
  });

  it('does not let a co-located carrier from another party supply this departure', () => {
    let initial = withoutFoodStock(departureState('a-worker-0'));
    const party = initial.economy.lifecycle.parties[0]!;
    const carrier = initial.economy.lifecycle.characters.find(
      (character) => character.identity.characterId === 'a-worker-0',
    )!;
    const otherPartyId = entityId<'FieldParty'>('other-food-party');
    initial = {
      ...initial,
      economy: {
        ...initial.economy,
        lifecycle: {
          ...initial.economy.lifecycle,
          parties: [
            ...initial.economy.lifecycle.parties,
            { partyId: otherPartyId, location: party.location },
          ],
          characters: initial.economy.lifecycle.characters.map((character) =>
            character.identity.characterId === carrier.identity.characterId
              ? {
                  ...character,
                  presence: { ...character.presence, fieldPartyId: otherPartyId },
                }
              : character,
          ),
          knowledge: {
            ...initial.economy.lifecycle.knowledge,
            characters: initial.economy.lifecycle.knowledge.characters.map((character) =>
              character.identity.characterId === carrier.identity.characterId
                ? {
                    ...character,
                    presence: { ...character.presence, fieldPartyId: otherPartyId },
                  }
                : character,
            ),
          },
        },
      },
    };
    const pack = departureCarried(initial, carrier.identity.characterId);
    const state = appendStock(initial, pack, 20);
    const carrierMembershipId = state.economy.lifecycle.memberships.find(
      (member) => member.characterId === carrier.identity.characterId,
    )!.membershipId;

    const result = prepareDepartureFood(state, 'departure-other-party');
    expect(result.kind).toBe('PREPARED');
    if (result.kind !== 'PREPARED') return;
    const others = result.facts.filter((fact) => fact.membershipId !== carrierMembershipId);
    expect(others.some((fact) => BigInt(fact.uncoveredTickUnits ?? '0') > 0n)).toBe(true);
    expect(others.every((fact) => !fact.containerId && !fact.containerIds)).toBe(true);
  });

  it.each([
    ['remote site', { kind: 'AT' as const, siteId: 'far-site', areaId: 'square' }],
    ['remote area', { kind: 'AT' as const, siteId: 'village', areaId: 'far-area' }],
  ])('does not let a same-party carrier at a %s supply the departure', (_label, location) => {
    const initial = withoutFoodStock(departureState());
    const party = initial.economy.lifecycle.parties[0]!;
    const carrier = initial.economy.lifecycle.characters.find(
      (character) => character.presence.fieldPartyId === party.partyId,
    )!;
    const state = appendStock(
      initial,
      departureCarried(initial, carrier.identity.characterId, location),
      20,
    );

    expectHungry(prepareDepartureFood(state, `departure-${_label.replace(' ', '-')}`));
  });
});

describe('stationary food recovery', () => {
  it('reads legacy stock and checks the exact carry of a saved passenger interval', () => {
    const source = createCompanyCombatAggregateFixture().f.sources[0]!;
    const { root } = advanceCompanySource(source, '1500', 'guest-history');
    const physical = root.physical!;
    const meal = physical.food.find((item) => item.fromTick === '1000' && item.toTick === '1500')!;
    expect(meal.unitsConsumed).toBe('1');
    const load = (fields: object, carry: string) =>
      readCompanyCombatAggregateState({
        ...departureState(),
        economy: {
          ...root,
          physical: {
            ...physical,
            food: physical.food.map((item) => (item === meal ? { ...item, ...fields } : item)),
            foodCarry: physical.foodCarry.map((entry) =>
              entry.membershipId === meal.membershipId ? { ...entry, tickUnits: carry } : entry,
            ),
          },
        },
      });
    expect(() => load({}, '500')).not.toThrow();
    expect(() => load({ travelGuestsV1: 1 }, '0')).not.toThrow();
    expect(() => load({ travelGuestsV1: 1 }, '500')).toThrow();
    // A hungry tick is missed by the member and the guest together.
    expect(() => load({ travelGuestsV1: 1, uncoveredTickUnits: '1' }, '998')).not.toThrow();
    expect(() => load({ travelGuestsV1: 1, uncoveredTickUnits: '1' }, '999')).toThrow();
    expect(() => load({ travelGuestsV1: 1, uncoveredTickUnits: '501' }, '0')).toThrow();
    for (const travelGuestsV1 of [0, -1, 0.5, 9, '1', null])
      expect(() => load({ travelGuestsV1 }, '0')).toThrow();
  });

  it('wraps backed food carry to zero at an exact day boundary without opening another ration', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const halfway = advanceCompanySource(fixture.f.sources[0]!, '1500', 'food-carry-halfway');
    const aggregate = withoutFoodStock(
      readCompanyCombatAggregateState({
        economy: halfway.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      }),
    );
    expect(aggregate.economy.physical!.foodCarry.some((entry) => entry.tickUnits === '500')).toBe(
      true,
    );
    const source = {
      ...halfway,
      root: { ...halfway.root, physical: aggregate.economy.physical! },
    };

    const advanced = advanceCompanySource(source, '2000', 'food-carry-wrap', true);
    const boundaryFood = advanced.root.physical!.food.filter(
      (entry) => entry.fromTick === '1500' && entry.toTick === '2000',
    );
    expect(boundaryFood.length).toBeGreaterThan(0);
    expect(boundaryFood.every((entry) => entry.unitsConsumed === '0')).toBe(true);
    expect(boundaryFood.every((entry) => entry.uncoveredTickUnits === undefined)).toBe(true);
    expect(advanced.root.physical!.foodCarry.every((entry) => entry.tickUnits === '0')).toBe(true);
  });

  it('records an uncovered interval with no stock while a forecast stays strict', () => {
    const state = readCompanyCombatAggregateState(withoutFoodStock(departureState()));
    const toTick = (BigInt(state.economy.lifecycle.campaignTick) + 1000n).toString();
    const stationary = prepareStationaryFoodFacts(state, toTick, 'stationary-empty-food');
    expect(stationary.kind).toBe('PREPARED');
    if (stationary.kind === 'PREPARED') {
      expect(stationary.facts.length).toBeGreaterThan(0);
      expect(stationary.facts.every((fact) => fact.uncoveredTickUnits === '1000')).toBe(true);
    }
    expect(
      prepareStationaryFoodFacts(state, toTick, 'forecast-empty-food', { allowShortfall: false }),
    ).toEqual({ kind: 'REJECTED', reason: 'INSUFFICIENT_ITEMS' });
  });

  it('debits the remaining ration once and records the other members’ shortfall', () => {
    const fixture = createCompanyCombatAggregateFixture();
    const original = fixture.f.sources[0]!;
    const aggregate = withoutFoodStock(
      readCompanyCombatAggregateState({
        economy: original.root,
        learning: createCompanyLearningState(),
        social: createSocialState(),
        encounter: createCombatEncounterApplication(),
      }),
    );
    const party = aggregate.economy.lifecycle.parties[0]!;
    if (party.location.kind !== 'AT') throw new Error('Expected a party at a site');
    const stocked = appendStock(
      aggregate,
      {
        containerId: 'stationary-last-ration',
        kind: 'STATIC',
        location: party.location,
        custodian: { kind: 'COMPANY', id: aggregate.economy.lifecycle.companyId },
        carrier: null,
        capacityG: 50000,
        access: 'COMPANY',
        closed: null,
      },
      1,
    );
    const source = {
      ...original,
      root: { ...original.root, physical: stocked.economy.physical! },
    };
    const toTick = (BigInt(source.root.lifecycle.campaignTick) + 1000n).toString();
    const advanced = advanceCompanySource(source, toTick, 'stationary-shortfall-settle', true);
    const food = advanced.root.physical!.food;
    expect(food.length).toBeGreaterThan(0);
    expect(food.filter((entry) => entry.unitsConsumed === '1')).toHaveLength(1);
    expect(food.filter((entry) => entry.uncoveredTickUnits === '1000')).toHaveLength(2);
    expect(advanced.root.physical!.foodCarry.every((entry) => entry.tickUnits === '0')).toBe(true);
    const settled = readCompanyCombatAggregateState({
      economy: advanced.root,
      learning: createCompanyLearningState(),
      social: createSocialState(),
      encounter: createCombatEncounterApplication(),
    });
    expect(prepareStationaryFoodFacts(settled, toTick, 'stationary-repeat')).toEqual({
      kind: 'PREPARED',
      facts: [],
    });
  });

  it('spends stock across accessible containers before leaving later intervals uncovered', () => {
    let state = readCompanyCombatAggregateState(withoutFoodStock(departureState()));
    const party = state.economy.lifecycle.parties[0]!;
    if (party.location.kind !== 'AT') throw new Error('Expected party at a site');
    const makeContainer = (containerId: string): PhysicalContainer => ({
      containerId,
      kind: 'STATIC',
      location: party.location,
      custodian: { kind: 'COMPANY', id: state.economy.lifecycle.companyId },
      carrier: null,
      capacityG: 50000,
      access: 'COMPANY',
      closed: null,
    });
    state = appendStock(state, makeContainer('stationary-ration-a'), 1);
    state = appendStock(state, makeContainer('stationary-ration-b'), 1);
    state = readCompanyCombatAggregateState(state);
    const toTick = (
      BigInt(state.economy.lifecycle.campaignTick) + BigInt(COMPANY_RULES.ticksPerDay)
    ).toString();
    const result = prepareStationaryFoodFacts(state, toTick, 'stationary-split-food');
    expect(result.kind).toBe('PREPARED');
    if (result.kind === 'PREPARED') {
      expect(result.facts[0]?.containerId).toBe('stationary-ration-a');
      expect(result.facts[1]?.containerId).toBe('stationary-ration-b');
      expect(result.facts.slice(2).every((fact) => fact.uncoveredTickUnits === '1000')).toBe(true);
    }
  });
});
