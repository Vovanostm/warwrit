import { describe, expect, it } from 'vitest';

import {
  COMPANY_CATALOGUE,
  HUNT_PROFILES,
  M1_DOMAIN_BRIDGE_V6_RULESET_ID,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  foeGear,
  huntHostiles,
  huntProfile,
  rollNamedItem,
} from '@warwrit/game-core';

import { readHuntWorldState, type FirstHuntHostileState } from './first-hunt-runtime.js';
import {
  groundSurrenderedHostileGear,
  initializeHostileGearForAdmission,
  claimHostileGearItems,
  recordHostileGearTerminal,
  reconcileHostileGearPools,
} from './first-hunt-gear.js';

const profile = HUNT_PROFILES[0]!;
const worldId = 'world.hostile-gear.test';
const encounterId = 'encounter.hostile-gear.test.01';
const location = { kind: 'AT' as const, ...profile.objectiveLocation };

function world(
  hostiles: readonly unknown[] = profile.hostiles.map((hostile) => ({
    ...hostile,
    currentPools: { ...hostile.initialPools },
  })),
) {
  return readHuntWorldState(worldId, profile, {
    world_id: worldId,
    schema_version: 1,
    profile_id: profile.profileId,
    genesis_source_id: 'first-hunt-world-genesis-v1',
    revision: '0',
    seed: '1',
    issuer_id: profile.issuerId,
    issuer_area_id: profile.issuerLocation.areaId,
    wallet_id: profile.walletId,
    wallet_q: profile.genesisWalletQ,
    hostiles,
  });
}

describe('canonical hostile gear', () => {
  it('registers the approved Savva hunt on its own profile and unique trophy', () => {
    const profile = HUNT_PROFILES.find((entry) => entry.instanceId === 'ci.m1.not-one-pack.01');
    expect(profile).toMatchObject({
      profileId: 'ct.m1.not-one-pack.v1',
      issuerId: 'npc.woodland-village-caller.savva-krivonos.01',
      issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
      objectiveLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
      walletId: 'wallet.savva-krivonos.bereznyak.01',
      genesisWalletQ: '60000000',
      rewardQ: '60000000',
      proofId: 'proof.not-one-pack.pack-leader.01',
      proofDefinitionId: 'wolf-pelt-trophy',
    });
    expect(profile?.hostiles.map((hostile) => hostile.entityId)).toEqual([
      'world.wolf.krivonos.leader.01',
      'world.wolf.krivonos.02',
      'world.wolf.krivonos.03',
    ]);
  });

  it.each([M1_DOMAIN_BRIDGE_V6_RULESET_ID, M1_DOMAIN_BRIDGE_V7_RULESET_ID])(
    'keeps legacy gear absent until a validated %s admission',
    (rulesetId) => {
      const legacy = world();
      expect(legacy.hostiles.every((hostile) => hostile.gear === undefined)).toBe(true);

      const initialized = initializeHostileGearForAdmission({
        world: legacy,
        encounterId,
        rulesetId,
        location,
      });
      expect(
        initialized.map((hostile) => hostile.gear?.items.map((item) => item.definitionId)),
      ).toEqual([
        ['raider-weapon', 'padded-coat'],
        ['great-weapon', 'padded-coat'],
        ['bow', 'padded-coat'],
      ]);
      expect(initialized[0]!.gear?.items.map((item) => item.currentCondition)).toEqual([10000, 40]);
      expect(
        initialized
          .flatMap((hostile) => hostile.gear!.items)
          .every((item) =>
            COMPANY_CATALOGUE.items.some(
              (definition) => definition.id === item.definitionId && definition.enabled,
            ),
          ),
      ).toBe(true);
      expect(
        initializeHostileGearForAdmission({
          world: { ...legacy, hostiles: initialized },
          encounterId: 'encounter.hostile-gear.test.02',
          rulesetId,
          location,
        }),
      ).toEqual(initialized);
    },
  );

  it('initializes post-retreat armor from its remaining verified pool', () => {
    const raw = rawWorldHostiles();
    const pools = raw[0]!['currentPools'] as Record<string, unknown>;
    raw[0] = { ...raw[0]!, currentPools: { ...pools, armor: 23 } };
    const initialized = initializeHostileGearForAdmission({
      world: world(raw),
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      location,
    });
    expect(initialized[0]!.gear?.items[1]?.currentCondition).toBe(23);
    expect(initialized[0]!.gear?.items[1]?.maximumCondition).toBe(40);
  });

  it('rejects unsupported initialization and leaves beast descriptive gear without loot instances', () => {
    expect(() =>
      initializeHostileGearForAdmission({
        world: world(),
        encounterId,
        rulesetId: 'sprite-prototype-v5',
        location,
      }),
    ).toThrow('validated V3 combat admission');

    const beastProfile = HUNT_PROFILES.find((entry) => entry.instanceId === 'ci.m1.mill-beast.01')!;
    const beastWorld = readHuntWorldState('world.beast-gear.test', beastProfile, {
      world_id: 'world.beast-gear.test',
      instance_id: beastProfile.instanceId,
      schema_version: 1,
      profile_id: beastProfile.profileId,
      genesis_source_id: `hunt-world-genesis-v1:${beastProfile.instanceId}`,
      revision: '0',
      seed: '2',
      issuer_id: beastProfile.issuerId,
      issuer_area_id: beastProfile.issuerLocation.areaId,
      wallet_id: beastProfile.walletId,
      wallet_q: beastProfile.genesisWalletQ,
      hostiles: beastProfile.hostiles.map((hostile) => ({
        ...hostile,
        currentPools: { ...hostile.initialPools },
      })),
    });
    const initialized = initializeHostileGearForAdmission({
      world: beastWorld,
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      location: { kind: 'AT', ...beastProfile.objectiveLocation },
    });
    expect(initialized[0]!.gear).toBeUndefined();
  });

  it('persists explicit surrendered disposition only while the hostile is alive', () => {
    const raw = rawWorldHostiles();
    raw[0] = { ...raw[0]!, disposition: 'surrendered' };
    expect(world(raw).hostiles[0]!.disposition).toBe('surrendered');

    raw[0] = {
      ...raw[0]!,
      currentPools: {
        ...(raw[0]!['currentPools'] as Record<string, unknown>),
        health: 0,
      },
      disposition: 'surrendered',
    };
    expect(() => world(raw)).toThrow('disposition is invalid');
    raw[0] = { ...raw[0]!, disposition: 'escaped' };
    expect(() => world(raw)).toThrow('disposition is invalid');
  });

  it('grounds the same finite gear once under a world-owned terminal bundle', () => {
    const initialized = initializeHostileGearForAdmission({
      world: world(),
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      location,
    });
    const surrendered: FirstHuntHostileState = {
      ...initialized[0]!,
      disposition: 'surrendered',
    };
    const dropped = groundSurrenderedHostileGear({
      worldId,
      profile,
      hostile: surrendered,
      terminalSourceId: 'encounter.hostile-gear.test.terminal',
      terminalRevision: 4,
      location,
    });
    expect(dropped.gear?.status).toBe('DROPPED');
    expect(dropped.gear?.container.kind).toBe('GROUND_BUNDLE');
    expect(dropped.gear?.container.custodian).toEqual({ kind: 'WORLD', id: worldId });
    expect(world([dropped, ...initialized.slice(1)]).hostiles[0]!.gear?.status).toBe('DROPPED');
    expect(dropped.gear?.items.map((item) => item.itemId)).toEqual(
      surrendered.gear!.items.map((item) => item.itemId),
    );
    expect(dropped.gear?.items.every((item) => item.equipped === null)).toBe(true);
    expect(
      groundSurrenderedHostileGear({
        worldId,
        profile,
        hostile: dropped,
        terminalSourceId: 'encounter.hostile-gear.test.terminal',
        terminalRevision: 4,
        location,
      }),
    ).toEqual(dropped);
    expect(() =>
      groundSurrenderedHostileGear({
        worldId,
        profile,
        hostile: dropped,
        terminalSourceId: 'encounter.hostile-gear.test.other-terminal',
        terminalRevision: 4,
        location,
      }),
    ).toThrow('already dropped');
  });

  it('reconciles terminal armor damage before surrender drop and keeps the same source on retry', () => {
    const initialized = initializeHostileGearForAdmission({
      world: world(),
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      location,
    });
    const original = initialized[0]!;
    const reconciled = reconcileHostileGearPools(worldId, profile, original, {
      health: 38,
      armor: 14,
      stamina: 70,
      morale: 85,
    });
    expect(reconciled.gear?.items.map((item) => item.itemId)).toEqual(
      original.gear?.items.map((item) => item.itemId),
    );
    expect(reconciled.gear?.items[0]?.currentCondition).toBe(original.weaponCondition);
    expect(reconciled.gear?.items[1]).toMatchObject({
      currentCondition: 14,
      maximumCondition: 40,
    });
    const persisted = world([reconciled, ...initialized.slice(1)]).hostiles[0]!;
    const surrendered = { ...persisted, disposition: 'surrendered' as const };
    const dropped = groundSurrenderedHostileGear({
      worldId,
      profile,
      hostile: surrendered,
      terminalSourceId: 'encounter.hostile-gear.test.terminal',
      terminalRevision: 5,
      location,
    });
    const retry = groundSurrenderedHostileGear({
      worldId,
      profile,
      hostile: dropped,
      terminalSourceId: 'encounter.hostile-gear.test.terminal',
      terminalRevision: 5,
      location,
    });
    expect(retry.gear?.items[1]).toMatchObject({
      currentCondition: 14,
      maximumCondition: 40,
    });
    expect(retry.gear?.items.map((item) => item.itemId)).toEqual(
      original.gear?.items.map((item) => item.itemId),
    );
  });

  it('makes dead gear available at the verified terminal and removes claimed instances once', () => {
    const initialized = initializeHostileGearForAdmission({
      world: world(),
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      location,
    });
    const dead: FirstHuntHostileState = {
      ...initialized[0]!,
      currentPools: { ...initialized[0]!.currentPools, health: 0 },
    };
    const terminal = recordHostileGearTerminal({
      worldId,
      profile,
      hostile: dead,
      terminalSourceId: 'encounter.hostile-gear.test.terminal',
      terminalRevision: 8,
    });
    expect(terminal.gear?.status).toBe('HELD');
    expect(terminal.gear?.terminalSourceId).toBe('encounter.hostile-gear.test.terminal');
    expect(world([terminal, ...initialized.slice(1)]).hostiles[0]!.gear?.items).toHaveLength(2);

    const claimedId = terminal.gear!.items[0]!.itemId;
    const claimed = claimHostileGearItems({
      worldId,
      profile,
      hostile: terminal,
      itemIds: [claimedId],
      terminalSourceId: 'encounter.hostile-gear.test.terminal',
      terminalRevision: 8,
    });
    expect(claimed.gear?.items.map((item) => item.itemId)).toEqual(
      terminal.gear!.items.slice(1).map((item) => item.itemId),
    );
    expect(claimed.gear?.claimedItemIds).toEqual([claimedId]);
    expect(world([claimed, ...initialized.slice(1)]).hostiles[0]!.gear?.claimedItemIds).toEqual([
      claimedId,
    ]);
    expect(() =>
      claimHostileGearItems({
        worldId,
        profile,
        hostile: claimed,
        itemIds: [claimedId],
        terminalSourceId: 'encounter.hostile-gear.test.terminal',
        terminalRevision: 8,
      }),
    ).toThrow('unavailable');
  });

  it('rejects forged gear identities and ownership when reading saved hostiles', () => {
    const initialized = initializeHostileGearForAdmission({
      world: world(),
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V6_RULESET_ID,
      location,
    });
    const hostiles = rawWorldHostiles(initialized);
    const first = hostiles[0] as Record<string, unknown>;
    const gear = first['gear'] as { items: Record<string, unknown>[] };
    gear.items[0] = { ...gear.items[0]!, owner: { kind: 'COMPANY', id: worldId } };
    expect(() => world(hostiles)).toThrow('item does not match');
  });
});

describe('gear of better bandits', () => {
  const mill = huntProfile('ci.m1.lair-mill.0.3')!;
  const captain = mill.hostiles[3]!;
  const namedIn = (id: string) => foeGear(id, captain)!.find(({ named }) => named)?.definitionId;
  const worldWith = (definitionId: string | undefined) =>
    Array.from({ length: 200 }, (_, index) => `world.named.${index}`).find(
      (id) => namedIn(id) === definitionId,
    )!;
  const read = (id: string, hostiles: readonly unknown[]) =>
    readHuntWorldState(id, mill, {
      world_id: id,
      instance_id: mill.instanceId,
      schema_version: 1,
      profile_id: mill.profileId,
      genesis_source_id: `hunt-world-genesis-v1:${mill.instanceId}`,
      revision: '0',
      seed: '2',
      issuer_id: mill.issuerId,
      issuer_area_id: mill.issuerLocation.areaId,
      wallet_id: mill.walletId,
      wallet_q: mill.genesisWalletQ,
      hostiles: JSON.parse(JSON.stringify(hostiles)),
    });
  const admitted = (id: string) =>
    initializeHostileGearForAdmission({
      world: read(
        id,
        huntHostiles(id, mill.hostiles).map((foe) => ({ ...foe, currentPools: foe.initialPools })),
      ),
      encounterId,
      rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
      location: { kind: 'AT', ...mill.objectiveLocation },
    });

  it('spends the body armour first and keeps the rest of the gear whole', () => {
    const id = worldWith(undefined);
    const [deserter] = admitted(id);
    const worn = reconcileHostileGearPools(id, mill, deserter!, {
      ...deserter!.currentPools,
      health: 0,
      armor: 52,
    });
    expect(
      worn.gear!.items.map((item) => [
        item.definitionId,
        item.currentCondition,
        item.maximumCondition,
      ]),
    ).toEqual([
      ['knight-sword', 10000, 10000],
      ['mail-coat', 7, 85],
      ['mail-helmet', 45, 45],
      ['shield', 10000, 10000],
    ]);
  });

  it('refuses a named item that this captain could not carry', () => {
    const id = worldWith('plate-coat');
    const hostiles = admitted(id);
    const plate = hostiles[3]!.gear!.items[1]!;
    expect(plate.named).toEqual(rollNamedItem(id, captain.entityId, 'plate-coat'));
    expect(plate.currentCondition).toBe(plate.maximumCondition);
    expect(read(id, hostiles).hostiles).toEqual(hostiles);

    const changed = (
      foe: number,
      index: number,
      change: (item: Record<string, unknown>) => void,
    ) => {
      const copy = structuredClone(hostiles);
      change(copy[foe]!.gear!.items[index] as unknown as Record<string, unknown>);
      return () => read(id, copy);
    };
    const { armorPointsPercent = 0, burdenPercent = 0 } = plate.named!.bonuses;
    for (const named of [
      { ...plate.named!, nameId: plate.named!.nameId === 'oak-door' ? 'dry-road' : 'oak-door' },
      {
        ...plate.named!,
        bonuses: { armorPointsPercent, burdenPercent: burdenPercent === -50 ? -49 : -50 },
      },
      undefined,
    ])
      expect(
        changed(3, 1, (item) => {
          if (named) item['named'] = named;
          else delete item['named'];
        }),
      ).toThrow('item does not match');
    // Neither his other gear nor his men carry a name.
    expect(
      changed(3, 0, (item) => {
        item['named'] = rollNamedItem(id, captain.entityId, 'great-sword');
      }),
    ).toThrow('item does not match');
    expect(
      changed(0, 1, (item) => {
        item['named'] = rollNamedItem(id, mill.hostiles[0]!.entityId, 'mail-coat');
      }),
    ).toThrow('item does not match');
  });

  it('refuses a stored foe with another role, helmet or strength', () => {
    const id = worldWith('plate-coat');
    const hostiles = admitted(id);
    for (const change of [
      { role: 'veteran' },
      { role: undefined },
      { helmetItemId: 'kettle-helmet' },
      { attributes: captain.attributes, initialPools: captain.initialPools },
    ])
      expect(() => read(id, [...hostiles.slice(0, 3), { ...hostiles[3], ...change }])).toThrow(
        'does not match its retained genesis',
      );
  });
});

function rawWorldHostiles(
  values: readonly unknown[] = profile.hostiles.map((hostile) => ({
    ...hostile,
    currentPools: { ...hostile.initialPools },
  })),
): Record<string, unknown>[] {
  return values.map((hostile) => structuredClone(hostile) as Record<string, unknown>);
}
