import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { OrdinaryContractDto } from '@warwrit/protocol';
import { ContractConversation } from './ContractBoard.js';
import { contractPlaceFacts } from './contract-visits.js';
import type { ContractVisit, ContractVisitProps } from './contract-visits.js';

const issuerLocation = { siteId: 'bereznyak', areaId: 'bereznyak-green' };
const herbs: OrdinaryContractDto = {
  instanceId: 'ci.m1.missing-herbs.01',
  template: 'INVESTIGATE',
  issuerRoleId: 'village-provisioner',
  issuerLocation,
  rewardQ: '40000000',
  revision: '1',
  yourRole: 'OWNER',
  helperSlot: 'AVAILABLE',
  state: 'ACTIVE',
  completedByYou: false,
  canAccept: false,
  canHelp: false,
  yourCustody: [],
  steps: [
    {
      stepId: 'inspect-green',
      action: 'INSPECT',
      location: issuerLocation,
      doneByYou: false,
      blocker: null,
      completes: false,
    },
    {
      stepId: 'report',
      action: 'REPORT',
      location: issuerLocation,
      doneByYou: false,
      blocker: 'MISSING_EVIDENCE',
      completes: true,
    },
  ],
};

function render(
  contract: OrdinaryContractDto,
  visit: ContractVisit | null,
  currentSiteId = 'bereznyak',
  objectiveTravel?: ContractVisitProps['objectiveTravel'],
) {
  return renderToStaticMarkup(
    <ContractConversation
      contract={contract}
      currentSiteId={currentSiteId}
      visit={visit}
      canVisit
      busy={false}
      onCommand={() => undefined}
      onVisitIssuer={() => undefined}
      onJournal={() => undefined}
      {...(objectiveTravel && { objectiveTravel })}
    />,
  );
}

describe('contract conversation and journal boundaries', () => {
  it('explains why an available helper cannot take ownership of an active contract', () => {
    const helperOffer = { ...herbs, yourRole: 'NONE' as const, canHelp: true };
    const meeting = render(helperOffer, { siteId: 'bereznyak', building: 'herbalist' });
    expect(meeting).toContain('Поручение уже взял другой отряд.');
    expect(meeting).toContain('Предложить помощь');
    expect(meeting).not.toContain('Договориться и взять поручение');
  });

  it('shows a local lead outside a conversation and fixed terms only at its issuer', () => {
    const offered = {
      ...herbs,
      yourRole: 'NONE' as const,
      state: 'OFFERED' as const,
      canAccept: true,
    };
    const lead = render(offered, null);
    expect(lead).toContain('Поговорить');
    expect(lead).not.toContain('Договориться и взять поручение');
    expect(render(offered, { siteId: 'bereznyak', building: 'forge' })).not.toContain(
      'Договориться и взять поручение',
    );
    const meeting = render(offered, { siteId: 'bereznyak', building: 'herbalist' });
    expect(meeting).toContain('Договориться и взять поручение');
    expect(meeting).toContain('40 кр.');
    expect(meeting).toContain('лично доложите заказчику');
  });

  it('does not invite an early hand-in, then routes an evidenced report to its issuer', () => {
    const journal = render(herbs, null);
    expect(journal).toContain('сначала предыдущие шаги');
    expect(journal).not.toContain('Встретиться');
    const ready: OrdinaryContractDto = { ...herbs, steps: [{ ...herbs.steps[1]!, blocker: null }] };
    expect(render(ready, null)).toContain('Встретиться');
    expect(render(ready, null)).not.toContain('Передать результат заказчику');
    expect(render(ready, null, 'severny-dvor')).not.toContain('Встретиться');
    expect(render(ready, { siteId: 'bereznyak', building: 'herbalist' })).toContain(
      'Передать результат заказчику',
    );
  });

  it('keeps green inspection out of village mills and issuer meetings, while allowing real mill field work', () => {
    expect(render(herbs, null)).toContain('class="gear-action"');
    for (const building of ['mill', 'herbalist'] as const) {
      const inside = render(herbs, { siteId: 'bereznyak', building });
      expect(inside).not.toContain('class="gear-action"');
      expect(inside).toContain('Выйти на площадь и продолжить');
    }
    const millPlace = { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' };
    const rescue: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.mill-worker.01',
      template: 'RESCUE',
      steps: [
        {
          stepId: 'release',
          action: 'RELEASE',
          location: millPlace,
          doneByYou: false,
          blocker: null,
          completes: false,
        },
      ],
      yourCustody: ['person.mill-worker.01'],
    };
    expect(render(rescue, { siteId: 'staraya-melnitsa', building: 'mill' })).toContain(
      'class="gear-action"',
    );
  });
});

it('shows the scout’s next destination and reveals each scene only when established', () => {
  const guardhouse = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
  const bank = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
  const watch = { siteId: 'kamenny-brod', building: 'watch' } as const;
  const scout: OrdinaryContractDto = {
    ...herbs,
    instanceId: 'ci.m1.lost-scout.01',
    template: 'RESCUE',
    issuerLocation: guardhouse,
    steps: [
      {
        stepId: 'search',
        action: 'SEARCH',
        location: bank,
        doneByYou: false,
        blocker: 'WRONG_PLACE',
        completes: false,
      },
      {
        stepId: 'deliver',
        action: 'DELIVER',
        location: guardhouse,
        doneByYou: false,
        blocker: 'MISSING_EVIDENCE',
        completes: true,
      },
    ],
  };
  const travel = { sites: new Set([bank.siteId, guardhouse.siteId]), start: () => undefined };
  const atIssuer = render(scout, watch, watch.siteId, travel);
  expect(atIssuer).toContain('Гордей расправляет карту');
  expect(atIssuer).toContain('Выступить к цели «Тихая Гать»');
  expect(atIssuer).not.toContain('Выступить к цели «Каменный Брод»');
  expect(atIssuer).not.toContain('Свои били');
  expect(render(scout, watch, watch.siteId)).not.toContain('Выступить');

  const recovered: OrdinaryContractDto = {
    ...scout,
    yourCustody: ['person.lost-scout.01'],
    steps: [
      { ...scout.steps[0]!, doneByYou: true, blocker: 'ALREADY_DONE' },
      { ...scout.steps[1]!, blocker: 'WRONG_PLACE' },
    ],
  };
  const onBank = render(recovered, null, bank.siteId, travel);
  expect(onBank).toContain('Свои били');
  expect(onBank).toContain('С отрядом: Ивашка Рябой');
  expect(onBank).toContain('Выступить к цели «Каменный Брод»');
  expect(onBank).not.toContain('Гордей подхватывает Ивашку');

  const delivered: OrdinaryContractDto = {
    ...recovered,
    state: 'COMPLETED',
    completedByYou: true,
    yourCustody: [],
    steps: recovered.steps.map((step) => ({ ...step, doneByYou: true })),
  };
  const after = render(delivered, watch, watch.siteId, travel);
  expect(after).toContain('Гордей подхватывает Ивашку');
  expect(after).toContain('выполнен, оплачен вам');
  expect(after).not.toContain('Выступить');
});

it('shows place memory only for established completion known to the company', () => {
  expect(contractPlaceFacts([herbs])).toEqual([]);
  expect(contractPlaceFacts([{ ...herbs, state: 'COMPLETED', yourRole: 'NONE' }])).toEqual([]);
  expect(contractPlaceFacts([{ ...herbs, state: 'COMPLETED' }])).toEqual([
    {
      instanceId: herbs.instanceId,
      siteId: 'bereznyak',
      text: 'Агафья знает: травы унесли в сторону Северного Двора.',
    },
  ]);
});
