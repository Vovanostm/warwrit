import { describe, expect, it } from 'vitest';

import {
  HEAVY_ORDERS,
  HUNT_INSTANCE_IDS,
  LAIR_PLACES,
  SIEGE_ORDERS,
  type HeavyOrderInstanceId,
  type LairInstanceId,
  type SiegeOrderName,
} from '@warwrit/protocol';
import { lookup } from '../i18n/index.js';
import {
  huntTextId,
  issuerBuilding,
  issuerVenue,
  ordinaryStepVenue,
  visitingIssuer,
} from './contract-visits.js';
import { huntAdvice, huntDifficulty } from './hunt-advice.js';

it.each(HUNT_INSTANCE_IDS)('gives %s a title, an offer, a meeting point and advice', (id) => {
  expect(lookup(`contract.${id}.title`)).toBeTruthy();
  expect(lookup(`contract.${id}.brief`)).toBeTruthy();
  expect(issuerBuilding(id)).toBeDefined();
  expect(huntAdvice({ instanceId: id })).toBeDefined();
});

it.each(LAIR_PLACES)(
  'gives every step of the %s lair one title, offer and meeting point',
  (place) => {
    const id: LairInstanceId = `ci.m1.lair-${place}.120.2`;
    expect(huntTextId(id)).toBe(`ci.m1.lair-${place}`);
    expect(lookup(`contract.${huntTextId(id)}.title`)).toBeTruthy();
    expect(lookup(`contract.${huntTextId(id)}.brief`)).toBeTruthy();
    expect(issuerBuilding(id)).toBeDefined();
  },
);

const HEAVY_PAYERS: Readonly<Record<string, string>> = {
  'kamenny-brod': 'watch',
  'tikhaya-gat': 'inn',
  'severny-dvor': 'elder',
  bereznyak: 'elder',
};
it.each(HEAVY_ORDERS)('gives the heavy order %s its own title and a short offer', (name) => {
  const id: HeavyOrderInstanceId = `ci.m1.heavy-${name}.120`;
  expect(huntTextId(id)).toBe(`ci.m1.heavy-${name}`);
  expect(lookup(`contract.${huntTextId(id)}.title`)).toBeTruthy();
  expect(lookup(`contract.${huntTextId(id)}.brief`)!.split(' ').length).toBeLessThanOrEqual(25);
  // In a war each duchy hires where its parcels are handed out.
  const war = /^war-([a-z]+)-(?:siege|garrison)-(.+)$/.exec(name);
  const payer = war
    ? SIEGE_ORDERS[`siege-${war[1]}-${war[2]}` as SiegeOrderName].from
    : name.replace(/-[a-z]+$/, '');
  expect(issuerBuilding(id)).toBe(HEAVY_PAYERS[payer]);
});

it('lists the fight a new company can win before the ones that need help', () => {
  const yard = HUNT_INSTANCE_IDS.filter((id) => /severny-dvor|sheepfold|whose-wolves/.test(id));
  expect(
    yard.toSorted((a, b) => huntDifficulty({ instanceId: a }) - huntDifficulty({ instanceId: b })),
  ).toEqual([
    'ci.m1.bounty-severny-dvor.01',
    'ci.m1.bounty-severny-dvor.02',
    'ci.m1.bounty-severny-dvor.03',
    'ci.m1.sheepfold.01',
    'ci.m1.whose-wolves.01',
  ]);
});

describe('T032 quest meeting points', () => {
  it('sends Savva to the Bereznyak elder and labels his source-backed hunt', () => {
    expect(issuerBuilding('ci.m1.not-one-pack.01')).toBe('elder');
    expect(issuerVenue('ci.m1.not-one-pack.01')).toBe('Дом старейшины');
    expect(lookup('contract.ci.m1.not-one-pack.01.title')).toBe('Вожак с рваным ухом');
    expect(lookup('npc.woodland-village-caller.savva-krivonos.01')).toBe(
      'Савва Кривонос, сосед Тихона Бортника',
    );
  });

  it('sends Gordey to the Kamenny Brod watch and shows both sealed scenario findings', () => {
    const instanceId = 'ci.m1.tracks-over-tracks.01';
    expect(issuerBuilding(instanceId)).toBe('watch');
    expect(issuerVenue(instanceId)).toBe('Караульня');
    expect(
      visitingIssuer({ siteId: 'kamenny-brod', building: 'watch' }, instanceId, 'kamenny-brod'),
    ).toBe(true);
    expect(lookup('contract.ci.m1.tracks-over-tracks.01.title')).toBe('Свежие следы на дороге');
    expect(
      lookup('contract.ci.m1.tracks-over-tracks.01.result.tracks-over-tracks.bandits-fresh-traces'),
    ).toContain('подкованные сапоги');
  });
});

it.each([
  ['toll-post', 'watch', 'Плата за проезд'],
  ['river-camp', 'inn', 'Лучники у пристани'],
  ['raid-camp', 'inn', 'После набата'],
  ['sheepfold', 'elder', 'Волки у овчарни'],
] as const)(
  'opens %s at the issuing building with a tactical briefing',
  (slug, building, title) => {
    const instanceId = `ci.m1.${slug}.01`;
    expect(issuerBuilding(instanceId)).toBe(building);
    expect(lookup(`contract.${instanceId}.title`)).toBe(title);
    expect(lookup(`contract.${instanceId}.terms`)).toBeTruthy();
  },
);

describe('courier contract meeting points', () => {
  it('uses the pickup, handover, and return venues for all parcels', () => {
    const contracts = [
      {
        instanceId: 'ci.m1.toll-notice.01',
        issuerSite: 'kamenny-brod',
        pickup: 'watch',
        deliverySite: 'bereznyak',
        delivery: 'elder',
      },
      {
        instanceId: 'ci.m1.river-arrows.01',
        issuerSite: 'tikhaya-gat',
        pickup: 'inn',
        deliverySite: 'kamenny-brod',
        delivery: 'watch',
      },
      {
        instanceId: 'ci.m1.fold-bells.01',
        issuerSite: 'severny-dvor',
        pickup: 'elder',
        deliverySite: 'kamenny-brod',
        delivery: 'market',
      },
      {
        instanceId: 'ci.m1.ferry-nails.01',
        issuerSite: 'kamenny-brod',
        pickup: 'market',
        deliverySite: 'tikhaya-gat',
        delivery: 'inn',
      },
      {
        instanceId: 'ci.m1.watch-letter.01',
        issuerSite: 'tikhaya-gat',
        pickup: 'inn',
        deliverySite: 'kamenny-brod',
        delivery: 'watch',
      },
    ] as const;

    for (const contract of contracts) {
      expect(issuerBuilding(contract.instanceId)).toBe(contract.pickup);
      expect(issuerVenue(contract.instanceId)).toBeDefined();
      expect(
        visitingIssuer(
          { siteId: contract.issuerSite, building: contract.pickup },
          contract.instanceId,
          contract.issuerSite,
        ),
      ).toBe(true);
      const step = (stepId: string, siteId: string) => ({
        stepId,
        action: stepId === 'collect-parcel' ? ('ASK' as const) : ('DELIVER' as const),
        location: { siteId, areaId: `${siteId}-area` },
        doneByYou: false,
        blocker: null,
        completes: false,
      });
      expect(
        ordinaryStepVenue(contract.instanceId, step('collect-parcel', contract.issuerSite)),
      ).toBe(contract.pickup);
      expect(
        ordinaryStepVenue(contract.instanceId, step('deliver-parcel', contract.deliverySite)),
      ).toBe(contract.delivery);
      expect(
        ordinaryStepVenue(
          contract.instanceId,
          step('return-cargo-after-withdrawal', contract.issuerSite),
        ),
      ).toBe(contract.pickup);
    }
  });

  it('has a named item and unpaid return guidance for each parcel', () => {
    for (const [instanceId, cargoId] of [
      ['ferry-nails', 'ferry-nails.01'],
      ['watch-letter', 'watch-letter.01'],
      ['toll-notice', 'toll-notice.01'],
      ['river-arrows', 'river-arrows.01'],
      ['fold-bells', 'fold-bells.01'],
    ]) {
      const prefix = `contract.ci.m1.${instanceId}.01`;
      expect(lookup(`${prefix}.cargo.${cargoId}`)).toBeTruthy();
      expect(lookup(`${prefix}.cargo-return-hint`)).toBeTruthy();
      expect(lookup(`${prefix}.step.return-cargo-after-withdrawal`)).toBeTruthy();
    }
  });
});

import type { OrdinaryContractBoardDto } from '@warwrit/protocol';

import { contractTerrainTargetMarkers, knowsMillDirections } from './contract-visits.js';

const target = {
  mapEdition: 'porechye-atlas-lab-v1',
  xFp: -2548,
  zFp: 1127,
  radiusFp: 128,
};

function board(overrides: Partial<OrdinaryContractBoardDto['contracts'][number]> = {}) {
  const contract: OrdinaryContractBoardDto['contracts'][number] = {
    instanceId: 'ci.m1.man-by-road.01',
    template: 'RESCUE',
    issuerRoleId: 'herbalist',
    issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    rewardQ: '25000000',
    revision: '0',
    yourRole: 'OWNER',
    helperSlot: 'AVAILABLE',
    state: 'ACTIVE',
    completedByYou: false,
    canAccept: false,
    canReturnCargo: false,
    yourCargo: [],
    canHelp: false,
    canWithdraw: false,
    steps: [
      {
        stepId: 'find-sidor',
        action: 'SEARCH',
        location: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
        terrainTarget: target,
        doneByYou: false,
        blocker: null,
        completes: false,
      },
    ],
    yourCustody: [],
    ...overrides,
  };
  return { schemaVersion: 1 as const, contracts: [contract] };
}

it('requires personal testimony on the active mill rescue for the bearing', () => {
  const instanceId = 'ci.m1.mill-worker.01';
  const step = { ...board().contracts[0]!.steps[0]!, stepId: 'ask-keeper', doneByYou: true };
  const rescue = { instanceId, steps: [step] };
  expect(knowsMillDirections(board(rescue))).toBe(true);
  for (const hidden of [
    undefined,
    board({ steps: [step] }),
    board({ ...rescue, yourRole: 'NONE' }),
    board({ ...rescue, state: 'COMPLETED' }),
    board({ instanceId, steps: [{ ...step, doneByYou: false }] }),
    board({ instanceId, steps: [{ ...step, stepId: 'inspect-yard' }] }),
  ])
    expect(knowsMillDirections(hidden)).toBe(false);
});

describe('contract terrain targets', () => {
  it('marks the active roadside target once at its authored painted-map point', () => {
    expect(contractTerrainTargetMarkers(board())).toEqual([
      {
        label: 'Человек на обочине',
        instanceId: 'ci.m1.man-by-road.01',
        atTarget: true,
        mapEdition: 'porechye-atlas-lab-v1',
        xFp: -2548,
        zFp: 1127,
      },
    ]);
  });

  it('distinguishes travel from a rest at the marker and drops future and spent leads', () => {
    const step = board().contracts[0]!.steps[0]!;
    const markers = (blocker: typeof step.blocker) =>
      contractTerrainTargetMarkers(board({ steps: [{ ...step, blocker }] }));
    expect(markers('WRONG_PLACE')[0]?.atTarget).toBe(false);
    expect(markers('CONDITION_NOT_MET')[0]?.atTarget).toBe(true);
    expect(markers('MISSING_EVIDENCE')).toEqual([]);
    expect(markers('ALREADY_DONE')).toEqual([]);
  });

  it('hides private, completed, done, and mutually excluded targets', () => {
    const hidden = [
      board({ yourRole: 'NONE' }),
      board({ state: 'COMPLETED' }),
      board({ steps: [{ ...board().contracts[0]!.steps[0]!, doneByYou: true }] }),
      board({ steps: [{ ...board().contracts[0]!.steps[0]!, blocker: 'ALTERNATIVE_CHOSEN' }] }),
    ];
    for (const value of hidden) expect(contractTerrainTargetMarkers(value)).toEqual([]);
  });
});
