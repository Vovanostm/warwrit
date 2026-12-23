// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type {
  CompanySummaryDto,
  FirstHuntReadResponseDto,
  HostileLootAvailabilityDto,
} from '@warwrit/protocol';
import { HuntList } from './HuntList.js';

vi.mock('../FirstHunt.js', () => ({ FirstHunt: () => null }));

let root: Root | undefined;
let container: HTMLDivElement | undefined;

const company: CompanySummaryDto = {
  companyId: 'company-one',
  revision: '8',
  companyPresentation: null,
  leaderId: 'mora',
  runStatus: 'ACTIVE',
  characters: [
    {
      characterId: 'mora',
      name: 'Мора',
      nicknameTextKey: null,
      perkIds: [],
      knownStatus: 'AVAILABLE',
    },
  ],
};

const mixedTerminal = {
  schemaVersion: 1,
  publicRevision: '8',
  contract: {
    instanceId: 'ci.m1.raider-standard.01',
    definitionEdition: 'v1',
    termsDigest: 'terms-one',
    terms: {
      profileId: 'ct.m1.raider-standard.v1',
      issuerId: 'watch',
      issuerLocation: { siteId: 'kamenny-brod', areaId: 'market' },
      objectiveLocation: { siteId: 'staraya-melnitsa', areaId: 'yard' },
      rewardQ: '100000000',
      claimPolicy: 'UNIQUE_CURRENT_BEARER',
      maximumHelpers: 1,
    },
    yourRole: 'OWNER',
    knownState: 'ACTIVE',
    yourJoinIntent: false,
    helperSlot: 'AVAILABLE',
    encounterId: 'encounter-one',
    terminal: { effects: 'APPLIED', hostileRetreated: true },
    pickupTargets: [],
    yourProof: null,
  },
} satisfies FirstHuntReadResponseDto;

const bowAvailability: HostileLootAvailabilityDto = {
  schemaVersion: 1,
  publicRevision: '8',
  sources: [
    {
      hostileId: 'world.raider.old-mill.bow.01',
      terminalSourceId: 'terminal-one',
      terminalRevision: 1,
      location: { siteId: 'staraya-melnitsa', areaId: 'yard' },
      items: [
        {
          itemId: 'bow-one',
          definitionId: 'bow',
          currentCondition: 10000,
          maximumCondition: 10000,
        },
      ],
    },
  ],
  targetContainerIds: ['party-pack'],
};

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.unstubAllGlobals();
});

async function renderHunts(
  terminal: NonNullable<NonNullable<FirstHuntReadResponseDto['contract']>['terminal']>,
  availability: HostileLootAvailabilityDto,
) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const contract = {
    ...mixedTerminal.contract!,
    terminal,
  };
  const hunts: FirstHuntReadResponseDto[] = [{ ...mixedTerminal, contract }];
  const fetchCalls: string[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    fetchCalls.push(input);
    if (input === '/api/contracts/hunts') return Response.json({ schemaVersion: 1, hunts });
    if (input === '/api/auth/session') return Response.json({ accountId: 'account-one' });
    if (input.endsWith('/company/hostile-loot/ci.m1.raider-standard.01'))
      return Response.json(availability);
    if (input === '/api/company')
      return Response.json({
        company,
        holdings: {
          transfer: {
            containers: [
              { containerId: 'party-pack', carrierCharacterId: null, kind: 'PARTY_SUPPLY' },
            ],
          },
        },
      });
    throw new Error(`Unexpected UI request: ${input}`);
  });

  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <HuntList
        scope={{ accountId: 'account-one', companyId: company.companyId }}
        company={company}
        location="staraya-melnitsa"
        visit={null}
        canVisit
        refreshKey={0}
        onUnauthorized={vi.fn()}
        onRefreshCompany={vi.fn()}
        onEncounterDiscovered={vi.fn()}
        onVisitIssuer={vi.fn()}
        onJournal={vi.fn()}
      />,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return fetchCalls;
}

it('shows eligible loot after a mixed terminal with a dead bow carrier and another escape', async () => {
  await renderHunts(mixedTerminal.contract!.terminal!, bowAvailability);

  expect(container?.textContent).toContain('Добыча после боя');
  expect(container?.textContent).toContain('Лук');
  expect(container?.textContent).toContain('Состояние 100%');
  // One container needs no choice: the item can be taken at once.
  expect(container?.querySelector('select')?.value).toBe('party-pack');
  expect(container?.querySelector<HTMLButtonElement>('.gear-action')?.disabled).toBe(false);
});

it('keeps the loot panel hidden when an applied terminal has no available items', async () => {
  const calls = await renderHunts(mixedTerminal.contract!.terminal!, {
    ...bowAvailability,
    sources: [],
    targetContainerIds: [],
  });
  expect(calls).toContain('/api/company/hostile-loot/ci.m1.raider-standard.01');
  expect(container?.textContent).not.toContain('Добыча после боя');
});

it('does not request or show loot while terminal effects are pending', async () => {
  const calls = await renderHunts({ effects: 'PENDING', hostileRetreated: true }, bowAvailability);

  expect(calls).not.toContain('/api/company/hostile-loot/ci.m1.raider-standard.01');
  expect(container?.textContent).not.toContain('Добыча после боя');
  expect(container?.textContent).not.toContain('Лук');
});
