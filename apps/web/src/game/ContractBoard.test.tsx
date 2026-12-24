import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { OrdinaryContractDto } from '@warwrit/protocol';
import { ContractConversation, selectFirstJobReading } from './ContractBoard.js';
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
  canWithdraw: true,
  canReturnCargo: false,
  yourCustody: [],
  yourCargo: [],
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
  currentSiteId: string | null = 'bereznyak',
  rations?: number,
  campRecruitment?: ReactNode,
  objectiveTravel?: ContractVisitProps['objectiveTravel'],
  millHuntInJournal = false,
) {
  return renderToStaticMarkup(
    <ContractConversation
      contract={contract}
      currentSiteId={currentSiteId}
      millHuntInJournal={millHuntInJournal}
      {...(rations === undefined ? {} : { rations })}
      campRecruitment={campRecruitment}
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

function buttonWithText(markup: string, text: string) {
  const end = markup.indexOf(`>${text}</button>`);
  if (end < 0) return undefined;
  const start = markup.lastIndexOf('<button', end);
  return markup.slice(start, end + text.length + 10);
}

describe('contract conversation and journal boundaries', () => {
  const atSite = {
    pending: undefined,
    readFailed: false,
    canVisit: true,
    siteId: issuerLocation.siteId,
    companyRunEnded: false,
  };
  const completed = { ...herbs, state: 'COMPLETED', completedByYou: true } as const;

  it('suggests a courier before an investigation and a rescue, only at the current issuer', () => {
    const offer = { ...herbs, state: 'OFFERED', yourRole: 'NONE', canAccept: true } as const;
    const courier: OrdinaryContractDto = {
      ...offer,
      instanceId: 'ci.m1.ferry-nails.01',
      steps: ['collect-parcel', 'deliver-parcel'].map((stepId) => ({ ...herbs.steps[0]!, stepId })),
    };
    const rescue = { ...offer, instanceId: 'ci.m1.mill-worker.01', template: 'RESCUE' } as const;
    const otherCompany = { ...completed, yourRole: 'NONE', completedByYou: false } as const;
    const contracts = [rescue, offer, courier];
    expect(
      selectFirstJobReading({
        ...atSite,
        contracts: [...contracts, herbs, otherCompany, completed],
      }),
    ).toEqual({ active: herbs, offer: courier, completed });
    expect(selectFirstJobReading({ ...atSite, contracts: [rescue, offer] })).toEqual({ offer });
    expect(selectFirstJobReading({ ...atSite, contracts: [rescue] })).toEqual({ offer: rescue });
    expect(selectFirstJobReading({ ...atSite, contracts, canVisit: false })).toEqual({});
    expect(selectFirstJobReading({ ...atSite, contracts, siteId: 'other' })).toEqual({});
    expect(
      selectFirstJobReading({ ...atSite, contracts: [{ ...offer, canAccept: false }] }),
    ).toEqual({});
    expect(
      selectFirstJobReading({
        ...atSite,
        contracts: [...contracts, herbs, completed],
        companyRunEnded: true,
      }),
    ).toEqual({ completed });
  });

  it('prioritizes recovery and still finds an outstanding return after a deadline', () => {
    const empty = { ...atSite, contracts: undefined };
    const pending = {
      schemaVersion: 1,
      commandId: 'pending-command',
      instanceId: herbs.instanceId,
      expectedRevision: herbs.revision,
      type: 'ACCEPT',
      stepId: null,
    } as const;
    expect(selectFirstJobReading({ ...empty, pending, readFailed: true })).toBe('pending');
    expect(selectFirstJobReading({ ...atSite, contracts: [herbs], readFailed: true })).toBe(
      'retry',
    );
    expect(selectFirstJobReading(empty)).toBe('loading');
    expect(selectFirstJobReading({ ...atSite, contracts: [] })).toEqual({});
    const cargo = { ...herbs, state: 'EXPIRED', yourRole: 'NONE', yourCargo: ['parcel'] } as const;
    expect(
      selectFirstJobReading({ ...atSite, contracts: [completed, cargo], canVisit: false }),
    ).toEqual({ active: cargo, completed });
  });

  it('chooses this company’s latest completed job by numeric tick, with untimed and tie fallbacks', () => {
    const tickNine = { ...completed, instanceId: 'ci.m1.older.01', yourCompletionTick: '9' };
    const tickTen = { ...completed, instanceId: 'ci.m1.newer.01', yourCompletionTick: '10' };
    expect(selectFirstJobReading({ ...atSite, contracts: [tickNine, tickTen] })).toEqual({
      completed: tickTen,
    });

    const tieFirst = { ...completed, instanceId: 'ci.m1.tie-first.01', yourCompletionTick: '12' };
    const tieSecond = { ...completed, instanceId: 'ci.m1.tie-second.01', yourCompletionTick: '12' };
    expect(selectFirstJobReading({ ...atSite, contracts: [tieFirst, tieSecond] })).toEqual({
      completed: tieFirst,
    });

    const untimed = { ...completed, instanceId: 'ci.m1.untimed.01' };
    const anotherCompany = {
      ...completed,
      instanceId: 'ci.m1.other-company.01',
      yourRole: 'NONE' as const,
      completedByYou: false,
      yourCompletionTick: '999',
    };
    expect(selectFirstJobReading({ ...atSite, contracts: [anotherCompany, untimed] })).toEqual({
      completed: untimed,
    });
    const returned = {
      ...anotherCompany,
      instanceId: 'ci.m1.dragged-sack.01',
      terminalPayout: 'NO_PAYOUT' as const,
      yourCompletionTick: '20',
    };
    expect(selectFirstJobReading({ ...atSite, contracts: [tickTen, returned] })).toEqual({
      completed: returned,
    });
  });

  it('prioritizes custody for a separate Luka handover even after another company completed the job', () => {
    const handover = {
      ...completed,
      instanceId: 'ci.m1.stretcher-and-sword.01',
      template: 'RESCUE' as const,
      yourRole: 'NONE' as const,
      completedByYou: false,
      yourCustody: ['person.luka.01'],
      yourTravelFoodPersons: 1,
    };
    expect(selectFirstJobReading({ ...atSite, contracts: [completed, handover] })).toEqual({
      active: handover,
      completed,
      travelFoodPersons: 1,
    });
    const second = { ...herbs, yourCustody: ['person.sidor'], yourTravelFoodPersons: 1 };
    const contracts = [handover, second, { ...herbs, yourCustody: ['other'] }];
    expect(selectFirstJobReading({ ...atSite, contracts })).toMatchObject({ travelFoodPersons: 2 });
    expect(selectFirstJobReading({ ...atSite, contracts, readFailed: true })).toBe('retry');
  });

  it('keeps a completed other-company Luka rescue at the elder as a separate unpaid handover', () => {
    const village = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const delivery = {
      ...herbs.steps[0]!,
      action: 'DELIVER',
      location: village,
      stepId: 'deliver-luka',
      completes: true,
    } as const;
    const completedByAnotherCompany = {
      ...completed,
      instanceId: 'ci.m1.stretcher-and-sword.01',
      template: 'RESCUE' as const,
      issuerLocation: village,
      yourRole: 'NONE' as const,
      completedByYou: false,
      canWithdraw: false,
      yourCustody: ['person.luka.01'],
      steps: [delivery],
    };
    const handover = render(
      completedByAnotherCompany,
      { siteId: village.siteId, building: 'elder' },
      village.siteId,
    );
    expect(handover).toContain('Отнести Луку к нашему костру');
    expect(handover).toContain('Без оплаты');
    expect(handover).not.toMatch(/Луку Кондрату|Договориться и взять поручение/);
    const early = { ...completedByAnotherCompany, state: 'ACTIVE', yourRole: 'OWNER' } as const;
    const visit = { siteId: village.siteId, building: 'elder' } as const;
    expect(render(early, visit, village.siteId)).toContain('Без оплаты');
    const normal = {
      ...early,
      steps: [
        { ...delivery, stepId: 'deliver-nastya', doneByYou: true, completes: false },
        delivery,
      ],
    };
    expect(render(normal, visit, village.siteId)).not.toContain('Без оплаты');
  });

  it('routes to the roadside without naming the stranger or sending the party back to the village', () => {
    const find = {
      ...herbs.steps[0]!,
      stepId: 'find-sidor',
      action: 'SEARCH',
      terrainTarget: { mapEdition: 'painted', xFp: -2548, zFp: 1127, radiusFp: 128 },
      blocker: 'WRONG_PLACE',
    } as const;
    const rescue: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.man-by-road.01',
      template: 'RESCUE',
      steps: [find, { ...find, stepId: 'walk-with-stops', blocker: 'MISSING_EVIDENCE' }],
    };
    const travel = {
      mapEdition: 'painted',
      sites: new Set(['bereznyak']),
      start: () => undefined,
      startTerrain: () => undefined,
    };
    const at = (site: string | null, options: ContractVisitProps['objectiveTravel']) =>
      render(rescue, null, site, undefined, undefined, options);
    for (const site of ['bereznyak', 'kamenny-brod', null]) {
      const journal = at(site, travel);
      expect(journal).toContain('К отметке на дороге');
      expect(journal).not.toMatch(/Сидор|Выступить · Березняк|нужно быть в Березняке/);
    }
    expect(at(null, { ...travel, mapEdition: 'other' })).not.toMatch(
      /К отметке на дороге|Выступить/,
    );
    const moving = at(null, {
      ...travel,
      terrainDestination: { instanceId: rescue.instanceId, progress: 'В пути ещё 2 мин' },
    });
    expect(moving).toContain('В пути ещё 2 мин');
    expect(moving).not.toContain('К отметке на дороге');
  });

  it('quotes the accepted rest and keeps a blocked continuation read-only even at the estimated end', () => {
    const rest = {
      ...herbs.steps[0]!,
      stepId: 'continue-after-rest',
      action: 'REST',
      restDurationTicks: '300',
    } as const;
    const view = (steps: OrdinaryContractDto['steps'], tick = 100) =>
      renderToStaticMarkup(
        <ContractConversation
          contract={{ ...herbs, instanceId: 'ci.m1.man-by-road.01', template: 'RESCUE', steps }}
          currentSiteId={null}
          visit={null}
          canVisit={false}
          busy={false}
          campaignClock={{ tick, msPerTick: 21600 }}
          onCommand={() => undefined}
          onVisitIssuer={() => undefined}
          onJournal={() => undefined}
        />,
      );
    expect(
      view([
        { ...rest, stepId: 'walk-with-stops' },
        { ...rest, blocker: 'MISSING_EVIDENCE' },
      ]),
    ).toContain('1 ч 48 мин');
    const waiting = [{ ...rest, restUntilTick: '200', blocker: 'CONDITION_NOT_MET' as const }];
    expect(view(waiting)).toContain('36 мин 00 с');
    expect(view(waiting, 201)).toContain('Проверяем');
    expect(view(waiting, 201)).not.toContain('>Продолжить путь после отдыха</button>');
    expect(view([rest])).toContain('>Продолжить путь после отдыха</button>');
  });

  it('remembers the paid and unpaid rescues separately and never attributes payment to the herbalist', () => {
    const completed = {
      ...herbs,
      instanceId: 'ci.m1.man-by-road.01',
      state: 'COMPLETED',
      template: 'RESCUE',
      canWithdraw: false,
      steps: [],
    } as const;
    const unpaid = { ...completed, terminalPayout: 'NO_PAYOUT' } as const;
    const paid = { ...completed, completedByYou: true, terminalPayout: 'PAID' } as const;
    expect(render(paid, null)).toContain('Сидор отсчитывает вам деньги из короба');
    expect(render(unpaid, null)).not.toContain('последнюю связку');
    expect(contractPlaceFacts([unpaid])[0]?.text).toContain('довели до Березняка');
    expect(contractPlaceFacts([paid])[0]?.text).toContain('у печи');
  });

  it('offers outdoor quest choices in the journal only when the server allows the step', () => {
    const road = {
      stepId: 'walk-with-stops',
      action: 'REPORT',
      location: issuerLocation,
      terrainTarget: { mapEdition: 'test-map', xFp: 100, zFp: 200, radiusFp: 50 },
      doneByYou: false,
      blocker: null,
      completes: false,
    } as const;
    const rescue = { ...herbs, instanceId: 'ci.m1.man-by-road.01', steps: [road] };
    const walk = '>Вести Сидора с остановками</button>';
    expect(render(rescue, null, null)).toContain(walk);
    expect(render(rescue, { siteId: 'bereznyak', building: 'herbalist' })).not.toContain(walk);
    expect(
      render({ ...rescue, steps: [{ ...road, blocker: 'WRONG_PLACE' }] }, null, null),
    ).not.toContain(walk);

    for (const [stepId, label] of [
      ['deliver-on-foot-after-exile', 'Доставить Сидора живым в Березняк'],
      ['deliver-on-stretcher-after-exile', 'Доставить Сидора живым в Березняк на носилках'],
    ] as const) {
      const delivery = {
        ...rescue,
        steps: [
          {
            stepId,
            action: 'DELIVER',
            location: issuerLocation,
            venue: 'OUTDOORS',
            doneByYou: false,
            blocker: null,
            completes: true,
          },
        ],
      } satisfies OrdinaryContractDto;
      expect(render(delivery, null)).toContain(`>${label}</button>`);
      expect(render(delivery, null)).not.toContain('Встретиться · Травник');
      expect(render(delivery, { siteId: 'bereznyak', building: 'herbalist' })).not.toContain(
        `>${label}</button>`,
      );
    }

    const flour = {
      ...herbs,
      instanceId: 'ci.m1.dragged-sack.01',
      steps: [
        {
          stepId: 'leave-flour',
          action: 'REPORT',
          location: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
          venue: 'OUTDOORS',
          doneByYou: false,
          blocker: null,
          completes: false,
        },
      ],
    } satisfies OrdinaryContractDto;
    expect(render(flour, null, 'kamenny-brod')).toContain(
      '>Оставить мальчишкам по шапке муки</button>',
    );
    const full = {
      ...herbs.steps[0]!,
      location: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
      action: 'DELIVER',
      stepId: 'return-full-sack',
      completes: true,
      blocker: 'WRONG_PLACE',
    } as const;
    const found = { ...herbs.steps[0]!, stepId: 'find-boys', doneByYou: true };
    const carrier = { ...flour, yourCargo: ['dragged-sack.01'] };
    const fork = render(
      { ...carrier, steps: [found, ...flour.steps, full] },
      null,
      'kamenny-brod',
      undefined,
      undefined,
      { sites: new Set(['severny-dvor']), start: () => undefined },
    );
    expect(fork).toContain('Как поступить?');
    expect(fork).not.toContain('Как нашли мешок');
    expect(fork).toContain('Вернуть Ерёме полный мешок');
    expect(fork).toContain('Выступить · Северный Двор');
    expect(fork).not.toContain('Евсей');
    const onRoad = render(
      { ...carrier, steps: [found, { ...flour.steps[0]!, blocker: 'WRONG_PLACE' }, full] },
      null,
      null,
      undefined,
      undefined,
      {
        sites: new Set(['severny-dvor', 'kamenny-brod']),
        destination: { siteId: 'severny-dvor', progress: 'Северный Двор · в пути ещё 3 мин' },
        start: () => undefined,
      },
    );
    expect(onRoad).toContain('Северный Двор · в пути ещё 3 мин');
    expect(onRoad).toMatch(
      /Как нашли мешок[\s\S]*Осмотреть ивы[\s\S]*<\/details>[\s\S]*Как поступить\?/,
    );
    expect(onRoad).not.toContain('Выступить · Северный Двор');
    expect(onRoad).toContain('Выступить · Каменный Брод');
  });

  it('explains why an available helper cannot take ownership of an active contract', () => {
    const helperOffer = { ...herbs, yourRole: 'NONE' as const, canHelp: true };
    const meeting = render(helperOffer, { siteId: 'bereznyak', building: 'herbalist' });
    expect(meeting).toContain('Поручение уже взял другой отряд.');
    expect(meeting).toContain('Предложить помощь');
    expect(meeting).not.toContain('Договориться и взять поручение');
  });

  it('shows the finite kit quote and makes its purchase step actionable at the issuer', () => {
    const voice: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.voice-under-boards.01',
      issuerRoleId: 'woodland-village-caller',
      issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
      materialOffer: {
        itemId: 'mill-descent-kit',
        contents: 'lantern-rope-support-boards',
        priceQ: '15000000',
        stock: 2,
        revision: '0',
      },
      steps: [
        {
          stepId: 'buy-descent-kit',
          action: 'BUY',
          location: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
          doneByYou: false,
          blocker: null,
          completes: false,
        },
      ],
    };
    const markup = render(voice, { siteId: 'tikhaya-gat', building: 'elder' });
    expect(markup).toContain('Цена — 15 кр.; в запасе — 2.');
    expect(markup).toContain('Купить комплект для тихого спуска');
  });

  it('shows Kondrat’s refusal only to the refused company and hides acceptance', () => {
    const millWorker: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.mill-worker.01',
      template: 'RESCUE',
      issuerRoleId: 'local-village-steward',
      issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
      yourRole: 'NONE',
      state: 'OFFERED',
      canAccept: false,
      issuerRefusedOffer: true,
      canHelp: false,
      canWithdraw: false,
      steps: [],
    };
    const refused = render(
      millWorker,
      { siteId: 'severny-dvor', building: 'elder' },
      'severny-dvor',
    );
    expect(refused).toContain('Кондрат не поручит вашей компании это дело.');
    expect(refused).not.toContain('Договориться и взять поручение');
    const refusedLead = render(millWorker, null, 'severny-dvor');
    expect(refusedLead).toContain('Кондрат не поручит вашей компании это дело.');
    expect(refusedLead).not.toContain('contract-reward');

    const { issuerRefusedOffer: _refusal, ...availableContract } = millWorker;
    const available = render(
      { ...availableContract, canAccept: true },
      { siteId: 'severny-dvor', building: 'elder' },
      'severny-dvor',
    );
    expect(available).not.toContain('Кондрат не поручит вашей компании');
    expect(available).toContain('Договориться и взять поручение');
  });

  it('says a no-payout ending paid nobody for both the owner and other companies', () => {
    const resolvedWithoutPayout: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.empty-watch-record.01',
      issuerRoleId: 'city-notice-clerk',
      issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
      state: 'COMPLETED',
      terminalPayout: 'NO_PAYOUT',
      completedByYou: false,
    };

    for (const yourRole of ['OWNER', 'NONE'] as const) {
      const markup = render(
        { ...resolvedWithoutPayout, yourRole },
        { siteId: 'kamenny-brod', building: 'market' },
        'kamenny-brod',
      );
      expect(markup).toContain('выполнен, платы не было');
      expect(markup).not.toContain('плату получили вы');
      expect(markup).not.toContain('оплачен другой компании');
    }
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
    expect(lead).toContain('40 кр.');
    expect(lead).toContain('aria-label="Поговорить → «');
    const claimed = render({ ...offered, state: 'ACTIVE', canAccept: false, canHelp: true }, null);
    expect(claimed).toContain('Поручение уже взял другой отряд. Можно предложить помощь.');
    expect(claimed).not.toContain('contract-reward');
    expect(claimed).not.toContain('Предложить помощь</button>');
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
    expect(journal).toContain('Осмотреть луг (только днём)');
    expect(journal).not.toContain('Рассказать Агафье');
    expect(journal).not.toContain('сначала предыдущие шаги');
    expect(journal).not.toContain('Встретиться');
    const ready: OrdinaryContractDto = { ...herbs, steps: [{ ...herbs.steps[1]!, blocker: null }] };
    expect(render(ready, null)).toContain('Встретиться');
    expect(render(ready, null)).not.toContain('Передать результат заказчику');
    expect(render(ready, null, 'severny-dvor')).not.toContain('Встретиться');
    expect(render(ready, { siteId: 'bereznyak', building: 'herbalist' })).toContain(
      'Передать результат заказчику',
    );
  });

  it('opens Pelageya’s offer and shows rescue travel costs once both people are found', () => {
    const ford = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
    const village = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const rescue: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.stretcher-and-sword.01',
      issuerLocation: village,
      template: 'RESCUE',
      rewardQ: '90000000',
      steps: [
        {
          stepId: 'carry-both',
          action: 'SEARCH',
          location: ford,
          doneByYou: false,
          blocker: null,
          completes: false,
        },
        {
          stepId: 'take-only-nastya',
          action: 'SEARCH',
          location: ford,
          doneByYou: false,
          blocker: null,
          completes: false,
        },
      ],
    };
    const offered: OrdinaryContractDto = {
      ...rescue,
      state: 'OFFERED',
      yourRole: 'NONE',
      canAccept: true,
    };
    expect(render(offered, null, village.siteId)).toContain('Дом старейшины');
    expect(
      render(offered, { siteId: village.siteId, building: 'elder' }, village.siteId),
    ).toContain('Договориться и взять поручение');

    const found = render(rescue, null, ford.siteId, 27);
    expect(found).toContain('>Нести обоих</button>');
    expect(found).toContain('>Взять только Настю</button>');
    for (const [label, stepId] of [
      ['Нести обоих', 'carry-both'],
      ['Взять только Настю', 'take-only-nastya'],
    ] as const) {
      const cost = `cost-${rescue.instanceId}-${stepId}`;
      expect(buttonWithText(found, label)).toContain(`aria-describedby="${cost}"`);
      expect(found).toContain(`id="${cost}"`);
    }
    expect(found).toContain('За возвращение Насти Кондрат даст 90 кр.');
    expect(found).toContain('в два с лишним раза дольше');
    expect(found).not.toMatch(/мёртвым|костру|нанять/);
    expect(found).toContain('два рациона');
    expect(found).toContain('Раненый Лука останется у брода.');
    expect(found).toContain('В обозе 27 рационов.');

    const left = render(
      {
        ...rescue,
        steps: rescue.steps.map((step) => ({
          ...step,
          doneByYou: step.stepId === 'take-only-nastya',
          blocker: 'NOT_AVAILABLE',
        })),
        yourCustody: ['person.nastya.01'],
      },
      null,
      ford.siteId,
    );
    expect(left).toContain('С отрядом: Настя');
    expect(left).not.toContain('Нести обоих');
  });

  it('keeps the unpaid return in the journal and the paid road visit separate', () => {
    const ford = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
    const village = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const travel = { sites: new Set([ford.siteId, village.siteId]), start: () => undefined };
    const delivery = {
      ...herbs.steps[0]!,
      action: 'DELIVER',
      location: village,
      stepId: 'deliver-luka',
      completes: true,
    } as const;
    const rescue: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.stretcher-and-sword.01',
      template: 'RESCUE',
      issuerLocation: village,
      yourRole: 'NONE',
      canWithdraw: false,
      yourCustody: ['person.luka.01'],
      steps: [delivery],
    };
    const handover = render(rescue, { siteId: village.siteId, building: 'elder' }, village.siteId);
    expect(handover).toContain('Отнести Луку к нашему костру');
    expect(handover).toContain('Без оплаты');
    expect(handover).not.toMatch(/Луку Кондрату|Отвести человека|Договориться и взять/);
    const unpaid = {
      ...rescue,
      yourRole: 'OWNER',
      state: 'COMPLETED',
      terminalPayout: 'NO_PAYOUT',
      yourCustody: [],
      steps: [],
    } as const;
    expect(contractPlaceFacts([unpaid])).toEqual([]);
    const inspect = {
      ...herbs.steps[0]!,
      stepId: 'inspect-return-road',
      location: ford,
      blocker: 'WRONG_PLACE',
    } as const;
    const paid = {
      ...unpaid,
      terminalPayout: 'PAID',
      completedByYou: true,
      steps: [inspect],
    } as const;
    const journal = render(paid, null, village.siteId, undefined, undefined, travel);
    expect(journal).toContain('Выступить · Каменный Брод');
    expect(journal).not.toMatch(/мёртвым|костру|>Поискать Луку у брода<\/button>/);
    const local = render({ ...paid, steps: [{ ...inspect, blocker: null }] }, null, ford.siteId);
    expect(local).toContain('>Поискать Луку у брода</button>');
    expect(local).not.toContain('мёртвым');
  });

  it('has a camp hiring entry only after the rescued Luka has been observed', () => {
    const village = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    const campStep = {
      stepId: 'inspect-luka-at-camp',
      action: 'INSPECT',
      location: village,
      doneByYou: false,
      blocker: null,
      completes: false,
    } as const;
    const rescued: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.stretcher-and-sword.01',
      issuerLocation: village,
      template: 'RESCUE',
      state: 'COMPLETED',
      steps: [campStep],
    };
    const waiting = render(
      { ...rescued, steps: [{ ...campStep, blocker: 'CONDITION_NOT_MET' }] },
      null,
      village.siteId,
    );
    expect(waiting).toContain('через три дня');
    expect(waiting).not.toMatch(/Оглядеться у костра|Найм у костра/);
    const hiring = <h3>Найм у костра</h3>;
    expect(render(rescued, null, village.siteId, undefined, hiring)).not.toContain('Найм у костра');
    expect(
      render(
        { ...rescued, steps: [{ ...campStep, doneByYou: true }] },
        null,
        village.siteId,
        undefined,
        hiring,
      ),
    ).toContain('Найм у костра');
  });

  it('shows the accepted pre-battle withdrawal choice', () => {
    const html = render(herbs, null);
    expect(html).toContain('Отказаться от поручения');
  });

  it('keeps discoveries out of the offer and uses the evidence already in hand when facing Prokop', () => {
    const siteId = 'kamenny-brod';
    const location = { siteId, areaId: 'kamenny-brod-market' };
    const base = { ...herbs.steps[0]!, location };
    const watch = {
      ...herbs,
      instanceId: 'ci.m1.empty-watch-record.01',
      issuerLocation: location,
      steps: [
        { ...base, stepId: 'read-watch-log' },
        { ...base, stepId: 'find-camp', blocker: 'MISSING_EVIDENCE' as const },
        { ...base, stepId: 'ask-prokop', blocker: 'MISSING_EVIDENCE' as const },
      ],
    };
    const journal = render(watch, { siteId, building: 'market' }, siteId);
    expect(journal).not.toMatch(/шалаш|Спуститься|Прокоп/);
    expect(journal.match(/Сверить журнал караула/gu)).toHaveLength(1);
    const withProof = render(
      {
        ...watch,
        steps: [
          { ...base, stepId: 'inspect-sack', doneByYou: true },
          { ...base, stepId: 'ask-prokop', action: 'ASK' },
        ],
      },
      { siteId, building: 'watch' },
      siteId,
    );
    expect(withProof).toContain('>Показать Прокопу мешок с клеймом</button>');
  });

  it('shows one flour hand-in for the actual contents of the sack', () => {
    const handIn = { ...herbs.steps[0]!, stepId: 'return-short-sack', completes: true };
    const journal = render(
      {
        ...herbs,
        instanceId: 'ci.m1.dragged-sack.01',
        steps: [{ ...handIn, stepId: 'return-full-sack', blocker: 'NOT_AVAILABLE' }, handIn],
      },
      null,
    );
    expect(journal.match(/Отнести Ерёме оставшуюся муку/gu)).toHaveLength(1);
    expect(journal).not.toContain('Вернуть Ерёме полный мешок');
    expect(journal).not.toContain('Как поступить?');
  });

  it('names the watchhouse and distinguishes the two Empty Watch choices', () => {
    const siteId = 'kamenny-brod';
    const location = { siteId, areaId: 'kamenny-brod-market' };
    const emptyWatch: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.empty-watch-record.01',
      issuerLocation: location,
      rewardQ: '65000000',
      steps: [
        {
          stepId: 'read-watch-log',
          action: 'INSPECT',
          location,
          blocker: null,
          doneByYou: false,
          completes: false,
        },
        {
          stepId: 'ask-prokop',
          action: 'ASK',
          location,
          blocker: null,
          doneByYou: true,
          completes: false,
          findingTextKey:
            'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.prokop-confession',
        },
        ...['hand-sack-to-evsey', 'throw-sack-in-river'].map((stepId) => ({
          stepId,
          action: 'REPORT' as const,
          location,
          blocker: null,
          doneByYou: false,
          completes: true,
        })),
      ],
    };
    const market = render(emptyWatch, { siteId, building: 'market' }, siteId);
    const watchhouse = render(emptyWatch, { siteId, building: 'watch' }, siteId);
    expect(market).toContain('>Сверить журнал караула</button>');
    expect(market).toMatch(/Встретиться · .*Караульня/);
    expect(market).toContain('>Отдать мешок Евсею</button>');
    expect(watchhouse).toContain('>Бросить мешок в реку</button>');
    expect(watchhouse).toContain('меня посадят под замок, а их выгонят за реку');
    expect(watchhouse).toMatch(
      /<ol[^>]*>[\s\S]*Прокоп признаётся[\s\S]*<\/ol><section[^>]*>[^]*Как поступить\?/,
    );
    expect(watchhouse).toMatch(/Евсей заплатит .*65.* кр\./);
    expect(watchhouse).not.toContain('Передать результат заказчику');
    const withoutProof = {
      ...emptyWatch,
      steps: emptyWatch.steps.map((step) => ({
        ...step,
        ...(step.completes ? { blocker: 'MISSING_EVIDENCE' as const } : {}),
      })),
    };
    expect(render(withoutProof, { siteId, building: 'watch' }, siteId)).not.toContain(
      'Бросить мешок в реку',
    );

    const reopened = render(
      {
        ...emptyWatch,
        state: 'COMPLETED',
        terminalPayout: 'NO_PAYOUT',
        steps: [
          {
            stepId: 'ask-prokop-about-old-ford',
            action: 'ASK',
            location,
            blocker: 'NOT_AVAILABLE',
            doneByYou: true,
            completes: false,
            findingTextKey:
              'contract.ci.m1.empty-watch-record.01.result.empty-watch-record.old-ford-revealed',
          },
        ],
      },
      null,
      siteId,
    );
    expect(reopened).toContain('Старый брод у ив');
    expect(reopened).toContain('Прокоп сам находит вас у моста');
    expect(reopened).not.toContain('ask-prokop-about-old-ford');
  });

  it('offers only the evidenced Foul Well replies and explains both payment terms', () => {
    const chapel = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
    const truth = {
      stepId: 'tell-nikon-about-ravine',
      action: 'REPORT',
      location: chapel,
      doneByYou: false,
      blocker: null,
      completes: true,
    } as const;
    const well: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.foul-well.01',
      issuerLocation: chapel,
      rewardQ: '120000000',
      steps: [truth, { ...truth, stepId: 'name-aghafya' }],
    };
    const visit = { siteId: chapel.siteId, building: 'chapel' } as const;
    const early = render(
      { ...well, steps: [{ ...truth, blocker: 'MISSING_EVIDENCE' }, well.steps[1]!] },
      visit,
      chapel.siteId,
    );
    expect(early).toContain('Можно вернуться в Березняк и осмотреть овраг.');
    expect(early).not.toContain('Рассказать Никону про овраг');
    const graves = { ...truth, stepId: 'search-ravine', completes: false, doneByYou: true };
    const afterSearch = render(
      { ...well, steps: [graves, { ...truth, blocker: 'MISSING_EVIDENCE' }, well.steps[1]!] },
      visit,
      chapel.siteId,
    );
    expect(afterSearch).toContain('расспросить Фрола Звонаря');
    expect(afterSearch).not.toContain('осмотреть овраг');
    expect(
      contractPlaceFacts([
        { ...well, state: 'COMPLETED', steps: [{ ...truth, doneByYou: true }] },
      ])[0]?.text,
    ).toContain('о могилах над родником');

    const choice = render(well, visit, chapel.siteId);
    expect(choice).toContain('Если обвините Агафью, Никон заплатит 120 кр.');
    expect(choice).toContain('За рассказ про овраг выплаты не будет.');
    expect(choice).toContain('>Рассказать Никону про овраг</button>');
    expect(choice).toContain('>Назвать Никону Агафью</button>');
  });

  it('keeps the boarded drying shed out of the immediate scene and places the chapel price at its issuer', () => {
    const chapel = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
    const well: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.foul-well.01',
      issuerLocation: chapel,
      state: 'COMPLETED',
      steps: [
        {
          stepId: 'name-aghafya',
          action: 'REPORT',
          location: chapel,
          doneByYou: true,
          blocker: 'ALREADY_DONE',
          completes: true,
          findingTextKey: 'contract.ci.m1.foul-well.01.result.foul-well.accusation-ending',
        },
      ],
      publicConsequences: {
        kind: 'FOUL_WELL',
        herbalist: 'IN_VILLAGE',
        herbsAtTrader: 'AVAILABLE',
      },
    };
    const immediate = render(well, { siteId: chapel.siteId, building: 'chapel' }, chapel.siteId);
    expect(immediate).toContain('Никон отсчитывает деньги');
    expect(immediate).not.toContain('заколочена');
    expect(contractPlaceFacts([well]).some((fact) => fact.closedBuilding)).toBe(false);

    const delayed = contractPlaceFacts([
      {
        ...well,
        publicConsequences: { kind: 'FOUL_WELL', herbalist: 'EXILED', herbsAtTrader: 'REMOVED' },
      },
    ]);
    expect(delayed).toContainEqual(
      expect.objectContaining({
        siteId: 'bereznyak',
        closedBuilding: 'herbalist',
        text: expect.stringContaining('заколочена крест-накрест'),
      }),
    );
    const localPrice = contractPlaceFacts([
      {
        ...well,
        publicConsequences: {
          kind: 'FOUL_WELL',
          herbalist: 'IN_VILLAGE',
          herbsAtTrader: 'AVAILABLE',
          chapelCarePriceMultiplier: 2,
        },
      },
    ]);
    expect(localPrice).toContainEqual(
      expect.objectContaining({
        siteId: 'kamenny-brod',
        text: 'В часовне за перевязку теперь просят вдвое.',
      }),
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

  it('separates the two Old Mill leads from the optional watch and the hunt', () => {
    const mill = { siteId: 'staraya-melnitsa', areaId: 'staraya-melnitsa-yard' };
    const inn = { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' };
    const elder = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
    type Step = OrdinaryContractDto['steps'][number];
    const step = (stepId: string, action: Step['action'], location = mill): Step => ({
      stepId,
      action,
      location,
      doneByYou: false,
      blocker: 'WRONG_PLACE',
      completes: action === 'DELIVER',
    });
    const done = (s: Step): Step => ({ ...s, doneByYou: true, blocker: 'ALREADY_DONE' });
    const yard = step('inspect-yard', 'INSPECT');
    const keeper = step('ask-keeper', 'ASK', inn);
    const watch = step('inspect-yard-at-night', 'INSPECT');
    const release = step('release', 'RELEASE');
    const deliver = step('deliver', 'DELIVER', elder);
    const blocked: Step = { ...release, blocker: 'MISSING_EVIDENCE' };
    const pending: Step = { ...deliver, blocker: 'MISSING_EVIDENCE' };
    const quest: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.mill-worker.01',
      template: 'RESCUE',
      issuerLocation: elder,
      steps: [yard, watch, keeper, blocked, pending],
    };
    const journal = (steps: Step[], known = true, hunting = false) =>
      render(
        { ...quest, steps },
        null,
        elder.siteId,
        undefined,
        undefined,
        {
          mapEdition: 'porechye-atlas-lab-v1',
          sites: new Set(known ? [mill.siteId, inn.siteId] : [inn.siteId]),
          start: () => undefined,
        },
        hunting,
      );
    const initial = journal([...quest.steps]);
    const uncharted = journal([...quest.steps], false);
    expect(uncharted).toContain('Спросите дорогу у Фрола');
    expect(uncharted).not.toContain('За Братскими ямами');
    expect(initial).not.toContain('Спросите дорогу у Фрола');
    const hint = 'Об охоте «Ночной зверь у мельницы»';
    const optional = 'Ночной дозор у мельницы (необязательно)';
    expect(initial.match(/Выступить · Старая мельница →/g)).toHaveLength(1);
    expect(initial).toContain(optional);
    expect(initial).not.toContain('Фрол видел ночью');
    expect(initial).not.toContain('Ночной зверь у мельницы');
    expect(initial).not.toContain('Вызволить Сеньку');
    expect(initial).not.toContain('Привести Сеньку');
    const afterInn = journal([yard, watch, done(keeper), blocked, pending], false);
    expect(afterInn).toContain('За Братскими ямами');
    expect(afterInn).not.toContain('Спросите дорогу у Фрола');
    expect(afterInn).not.toContain('Выступить · Старая мельница');
    expect(afterInn).not.toContain(hint);
    expect(journal([done(yard), watch, keeper, blocked, pending])).not.toContain(hint);
    const local = render(
      {
        ...quest,
        steps: [{ ...yard, blocker: null }, { ...watch, blocker: null }, keeper, blocked, pending],
      },
      { siteId: mill.siteId, building: 'mill' },
      mill.siteId,
    );
    expect(local).toContain('>' + optional + '</button>');
    expect(journal([yard, done(watch), keeper, blocked, pending])).toContain(hint);
    const both = [done(yard), watch, done(keeper), release, pending];
    expect(journal(both)).toContain(hint);
    expect(journal(both)).toContain('Выступить к Фролу');
    expect(journal(both)).not.toContain('За Братскими ямами');
    expect(journal(both, true, true)).not.toContain('Выступить к Фролу');
    expect(journal(both, true, true)).toContain('Ночной зверь у мельницы →');
    const freed = render(
      {
        ...quest,
        steps: [done(yard), watch, done(keeper), done(release), { ...deliver, blocker: null }],
        yourCustody: ['person.mill-worker.01'],
      },
      { siteId: elder.siteId, building: 'elder' },
      elder.siteId,
    );
    expect(freed).not.toContain(optional);
    expect(freed).not.toContain(hint);
    expect(freed).toContain('Привести Сеньку к Кондрату');
  });

  it('shows a branch-specific result only after its source-backed observation is known', () => {
    const lightSack: OrdinaryContractDto = {
      ...herbs,
      instanceId: 'ci.m1.light-sack.01',
      issuerRoleId: 'city-granary-clerk',
      issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
      steps: [
        {
          stepId: 'inspect-granary',
          action: 'INSPECT',
          location: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
          doneByYou: false,
          blocker: 'WRONG_PLACE',
          completes: false,
        },
      ],
    };
    expect(render(lightSack, null)).not.toContain('старым ведром');
    const observed: OrdinaryContractDto = {
      ...lightSack,
      steps: [
        {
          ...lightSack.steps[0]!,
          doneByYou: true,
          blocker: 'ALREADY_DONE',
          findingTextKey: 'contract.ci.m1.light-sack.01.result.light-sack.measure-clue',
        },
      ],
    };
    expect(render(observed, null)).toContain('старым ведром с вмятиной на боку');
  });
});

it('opens Tikhon’s receipt quest and requires the right meeting for each clue and report', () => {
  const instanceId = 'ci.m1.two-receipts.01';
  const town = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
  const elder = { siteId: 'bereznyak', building: 'elder' } as const;
  const market = { siteId: town.siteId, building: 'market' } as const;
  const watch = { siteId: town.siteId, building: 'watch' } as const;
  const receipt: OrdinaryContractDto = {
    ...herbs,
    instanceId,
    issuerRoleId: 'woodland-village-caller',
    rewardQ: '60000000',
    steps: [],
  };
  const offered: OrdinaryContractDto = {
    ...receipt,
    state: 'OFFERED',
    yourRole: 'NONE',
    canAccept: true,
  };
  expect(render(offered, null)).toContain('Поговорить');
  expect(render(offered, elder)).toContain('Договориться и взять поручение');
  expect(render(offered, elder)).toContain('Бляха старая, край отбит.');
  expect(render(offered, elder)).not.toContain('Обуха');
  expect(render(offered, { siteId: town.siteId, building: 'elder' }, town.siteId)).not.toContain(
    'Договориться и взять поручение',
  );

  const waypoints = [
    ['inspect-receipt', 'INSPECT', issuerLocation, elder, 'Проверить печать на расписке'],
    ['ask-ledger', 'ASK', town, market, 'Сверить расписку с книгой сборщика'],
    ['ask-gordey', 'ASK', town, watch, 'Расспросить Гордея Лапу о бляхе'],
    ['report-tikhon', 'REPORT', issuerLocation, elder, 'Рассказать только Тихону'],
    ['report-both', 'REPORT', issuerLocation, elder, 'Рассказать и Тихону, и сборщику'],
  ] as const;
  const steps = waypoints.map(([stepId, action, location]) => ({
    stepId,
    action,
    location,
    doneByYou: false,
    blocker: null,
    completes: action === 'REPORT',
  }));
  const active = { ...receipt, steps };
  const firstLead = render(
    {
      ...active,
      steps: steps.map((step, index) => (index ? { ...step, blocker: 'MISSING_EVIDENCE' } : step)),
    },
    elder,
  );
  expect(firstLead).toContain('Проверить печать');
  expect(firstLead).not.toMatch(/Гордея|книгой сборщика|Рассказать только|сначала предыдущие/);
  const returnTrip = render(
    {
      ...active,
      steps: steps.map((step) =>
        step.completes
          ? { ...step, blocker: 'WRONG_PLACE' }
          : { ...step, doneByYou: true, blocker: 'ALREADY_DONE' },
      ),
    },
    null,
    town.siteId,
    undefined,
    undefined,
    { sites: new Set(['bereznyak']), start: () => undefined },
  );
  expect(returnTrip.match(/Выступить · Березняк/gu)).toHaveLength(1);
  expect(returnTrip).not.toMatch(/Рассказать только Тихону|Рассказать и Тихону/);
  for (const [stepId, , , venue, label] of waypoints) {
    const action = `>${label}</button>`;
    expect(render(active, venue, venue.siteId)).toContain(action);
    expect(render(active, null, venue.siteId)).not.toContain(action);
    expect(render(active, { ...venue, building: 'inn' }, venue.siteId)).not.toContain(action);
    if (stepId.startsWith('report-')) {
      const incomplete: OrdinaryContractDto = {
        ...active,
        steps: steps.map((step) =>
          step.completes ? { ...step, blocker: 'MISSING_EVIDENCE' } : step,
        ),
      };
      expect(render(incomplete, elder)).not.toContain(action);
    }
  }
  expect(render(active, null, town.siteId)).toContain('Встретиться · Доска заказов на базаре');
  expect(render(active, null, town.siteId)).toContain('Встретиться · Караульня');

  const findings = [
    'smudged-seal',
    'empty-ledger',
    'stolen-badge',
    'tikhon-only',
    'tikhon-and-collector',
  ];
  const tikhonLine = 'Значит, рожь у Обуха. А платить опять нам.';
  const collectorLine = 'Шесть мешков — до первого снега.';
  for (const [winner, ending, otherEnding] of [
    ['report-tikhon', tikhonLine, collectorLine],
    ['report-both', collectorLine, tikhonLine],
  ] as const) {
    const finished: OrdinaryContractDto = {
      ...active,
      state: 'COMPLETED',
      completedByYou: true,
      steps: steps.map((step, index) => ({
        ...step,
        doneByYou: !step.completes || step.stepId === winner,
        blocker: step.completes && step.stepId !== winner ? 'ALTERNATIVE_CHOSEN' : 'ALREADY_DONE',
        ...((!step.completes || step.stepId === winner) && {
          findingTextKey: `contract.${instanceId}.result.two-receipts.${findings[index]}`,
        }),
      })),
    };
    const readback = render(finished, elder);
    expect(readback).toContain('Печать на расписке смазана');
    expect(readback).toContain('В книге пусто');
    expect(readback).toContain('Бляху с отбитым краем люди Обуха забрали');
    expect(readback).toContain(ending);
    expect(readback).not.toContain(otherEnding);
    expect(readback).toContain('выполнен, плату получили вы');
    expect(readback).not.toContain(
      winner === 'report-tikhon' ? 'Рассказать и Тихону' : 'Рассказать только Тихону',
    );
    const memory = contractPlaceFacts([finished])[0]?.text;
    expect(memory).toContain(winner === 'report-tikhon' ? 'только Тихону' : 'Тихон и сборщик');
    expect(contractPlaceFacts([{ ...finished, yourRole: 'NONE', completedByYou: false }])).toEqual(
      [],
    );
  }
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
  const atIssuer = render(scout, watch, watch.siteId, undefined, undefined, travel);
  expect(atIssuer).toContain('Гордей расправляет карту');
  const toTikhayaGat = buttonWithText(atIssuer, 'Выступить · Тихая Гать →');
  expect(toTikhayaGat).toBeDefined();
  expect(toTikhayaGat).not.toContain('aria-label=');
  expect(atIssuer).not.toContain('Выступить · Каменный Брод →');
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
  const onBank = render(recovered, null, bank.siteId, undefined, undefined, travel);
  expect(onBank).toContain('Свои били');
  expect(onBank).toContain('С отрядом: Ивашка Рябой');
  const toKamennyBrod = buttonWithText(onBank, 'Выступить · Каменный Брод →');
  expect(toKamennyBrod).toBeDefined();
  expect(toKamennyBrod).not.toContain('aria-label=');
  expect(onBank).not.toContain('Гордей подхватывает Ивашку');

  const delivered: OrdinaryContractDto = {
    ...recovered,
    state: 'COMPLETED',
    completedByYou: true,
    yourCustody: [],
    steps: recovered.steps.map((step) => ({ ...step, doneByYou: true })),
  };
  const after = render(delivered, watch, watch.siteId, undefined, undefined, travel);
  expect(after).toContain('Гордей подхватывает Ивашку');
  expect(after).toContain('выполнен, плату получили вы');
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

it('shows shared empty-watch camp and watchman state only after the world choice', () => {
  const emptyWatch: OrdinaryContractDto = {
    ...herbs,
    instanceId: 'ci.m1.empty-watch-record.01',
    issuerRoleId: 'city-notice-clerk',
    issuerLocation: { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' },
    yourRole: 'NONE',
    state: 'COMPLETED',
  };
  expect(contractPlaceFacts([emptyWatch])).toEqual([]);
  expect(
    contractPlaceFacts([
      {
        ...emptyWatch,
        publicConsequences: {
          kind: 'EMPTY_WATCH_RECORD',
          refugeeCamp: 'REMOVED',
          watchman: 'IN_CUSTODY',
        },
      },
    ]),
  ).toEqual([
    {
      instanceId: 'ci.m1.empty-watch-record.01:camp',
      siteId: 'kamenny-brod',
      text: 'Через два дня под мостом остаются только чёрные круги от костров.',
    },
    {
      instanceId: 'ci.m1.empty-watch-record.01:watchman',
      siteId: 'kamenny-brod',
      text: 'Прокопа посадили под замок.',
    },
  ]);
  expect(
    contractPlaceFacts([
      {
        ...emptyWatch,
        publicConsequences: {
          kind: 'EMPTY_WATCH_RECORD',
          refugeeCamp: 'PRESENT',
          watchman: 'ON_DUTY',
        },
      },
    ]).map((fact) => fact.text),
  ).toEqual([
    'Под мостом шалаши. В них живут семь семей с того берега, из Полесского герцогства.',
    'Прокоп остаётся на службе.',
  ]);
});

it('shows returned sack custody and the saved grain and company knowledge consequences', () => {
  const draggedSack: OrdinaryContractDto = {
    ...herbs,
    instanceId: 'ci.m1.dragged-sack.01',
    issuerRoleId: 'northern-grain-hauler',
    issuerLocation: { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' },
    deadlineTicks: '1000',
    yourCargo: ['dragged-sack.01'],
  };
  const activeSackView = render(
    draggedSack,
    { siteId: 'severny-dvor', building: 'elder' },
    'severny-dvor',
  );
  expect(activeSackView).toContain('мешок с мукой');
  expect(activeSackView).toContain(
    'один игровой день (6 часов). Отсчёт начнётся, когда вы возьмёте поручение',
  );
  const timed = (tick: number, overrides: Partial<OrdinaryContractDto> = {}) =>
    renderToStaticMarkup(
      <ContractConversation
        contract={{ ...draggedSack, deadlineAtTick: '1010', ...overrides }}
        currentSiteId={null}
        visit={null}
        canVisit={false}
        busy={false}
        campaignClock={{ tick, msPerTick: 21600 }}
        onCommand={() => undefined}
        onVisitIssuer={() => undefined}
        onJournal={() => undefined}
      />,
    );
  expect(timed(510)).toContain('До конца срока около 3 ч 00 мин');
  expect(timed(1009, { yourRole: 'HELPER' })).toContain('меньше минуты');
  expect(timed(1010)).toContain('Дождитесь обновления журнала');
  expect(timed(1010)).not.toContain('срок вышел, платы не будет');
  expect(timed(510, { yourRole: 'NONE' })).not.toContain('До конца срока');
  expect(timed(1011, { state: 'EXPIRED' })).not.toContain('Дождитесь обновления');
  expect(activeSackView).not.toContain('Вёз муку из Каменного Брода');
  expect(render(draggedSack, null, 'kamenny-brod')).not.toContain('Найдите мешок');
  const offer = render(
    { ...draggedSack, yourCargo: [], yourRole: 'NONE', state: 'OFFERED', canAccept: true },
    { siteId: 'severny-dvor', building: 'elder', instanceId: draggedSack.instanceId },
    'severny-dvor',
  );
  expect(offer).toContain('Вёз муку из Каменного Брода');
  expect(offer).toContain('>— Где потерял?</p>');
  expect(offer).toContain('Отнесите мешок Ерёме в дом старейшины');
  expect(offer).not.toContain('Соберите сведения');
  expect(offer).not.toMatch(/мальчиш|заснул/u);

  const withdrawnCargo: OrdinaryContractDto = {
    ...draggedSack,
    canReturnCargo: true,
    yourRole: 'NONE',
    state: 'OFFERED',
  };
  const issuerView = render(
    withdrawnCargo,
    { siteId: 'severny-dvor', building: 'elder' },
    'severny-dvor',
  );
  expect(issuerView).toContain('Отнесите мешок заказчику в Северный Двор.');
  expect(issuerView).toContain('Вернуть мешок заказчику без выплаты');
  expect(render(withdrawnCargo, null, 'kamenny-brod')).not.toContain(
    'Вернуть мешок заказчику без выплаты',
  );

  const expiredCargo: OrdinaryContractDto = {
    ...draggedSack,
    state: 'EXPIRED',
    deadlineTicks: '1000',
    canWithdraw: false,
    canReturnCargo: true,
  };
  const expiredView = render(
    expiredCargo,
    { siteId: 'severny-dvor', building: 'elder' },
    'severny-dvor',
  );
  expect(expiredView).toContain('срок вышел, платы не будет');
  expect(expiredView).toContain('Вернуть мешок заказчику без выплаты');
  expect(expiredView).not.toContain('один день с момента принятия поручения');

  const shortReturn: OrdinaryContractDto = {
    ...draggedSack,
    yourCargo: [],
    state: 'COMPLETED',
    terminalPayout: 'NO_PAYOUT',
    terminalFindingTextKey:
      'contract.ci.m1.dragged-sack.01.result.dragged-sack.returned-after-withdrawal',
    publicConsequences: {
      kind: 'DRAGGED_SACK',
      northernDvorGrain: 'SHORT_SACK',
      yourCompanyKnowsYeremaSlept: true,
    },
  };
  expect(
    render(shortReturn, { siteId: 'severny-dvor', building: 'elder' }, 'severny-dvor'),
  ).toContain('Ерёма забирает мешок. Платить он не будет: вы отказались от поручения.');
  expect(contractPlaceFacts([shortReturn])).toEqual([
    {
      instanceId: 'ci.m1.dragged-sack.01',
      siteId: 'severny-dvor',
      text: 'Ерёма снова повёз муку в город.',
    },
    {
      instanceId: 'ci.m1.dragged-sack.01:grain',
      siteId: 'severny-dvor',
      text: 'В амбар вернули не всю муку: мальчишкам оставили по шапке.',
    },
    {
      instanceId: 'ci.m1.dragged-sack.01:sleep',
      siteId: 'severny-dvor',
      text: 'Вы знаете: Ерёма заснул на телеге. Лошадь сама довезла его домой.',
    },
  ]);
  const otherCompanyFacts = contractPlaceFacts([
    {
      ...shortReturn,
      publicConsequences: {
        kind: 'DRAGGED_SACK',
        northernDvorGrain: 'SHORT_SACK',
        yourCompanyKnowsYeremaSlept: false,
      },
    },
  ]);
  expect(otherCompanyFacts).toHaveLength(2);
  expect(otherCompanyFacts.map((fact) => fact.instanceId)).not.toContain(
    'ci.m1.dragged-sack.01:sleep',
  );
});

it('shows a physical unpaid return action for a withdrawn rescue holder', () => {
  const issuer = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };
  const returnedPerson: OrdinaryContractDto = {
    ...herbs,
    instanceId: 'ci.m1.lost-scout.01',
    template: 'RESCUE',
    issuerRoleId: 'city-watch-contact',
    issuerLocation: issuer,
    rewardQ: '80000000',
    yourRole: 'NONE',
    state: 'ACTIVE',
    canWithdraw: false,
    yourCustody: ['person.lost-scout.01'],
    steps: [
      {
        stepId: 'deliver',
        action: 'DELIVER',
        location: issuer,
        doneByYou: false,
        blocker: null,
        completes: true,
      },
    ],
  };
  const issuerVisit = { siteId: issuer.siteId, building: 'watch' as const };
  const activeMarkup = render(returnedPerson, issuerVisit, issuer.siteId);
  expect(activeMarkup).toContain('С отрядом: Ивашка Рябой, ранен');
  expect(activeMarkup).not.toContain('С отрядом: person.');
  expect(activeMarkup).toContain('Верните человека заказчику; за этот возврат платить не будут.');
  expect(activeMarkup).toContain('Отвести человека заказчику без выплаты');
  expect(activeMarkup).not.toContain('Отказаться от поручения');

  const completed = render(
    { ...returnedPerson, state: 'COMPLETED', terminalPayout: 'NO_PAYOUT', yourCustody: [] },
    issuerVisit,
    issuer.siteId,
  );
  expect(completed).toContain('выполнен, платы не было');
});

it('keeps the unpaid return in the journal and hands it back only at the sender’s inn', () => {
  const letter: OrdinaryContractDto = {
    ...herbs,
    instanceId: 'ci.m1.watch-letter.01',
    issuerRoleId: 'local-warning-keeper',
    issuerLocation: { siteId: 'tikhaya-gat', areaId: 'tikhaya-gat-bank' },
    rewardQ: '35000000',
    yourRole: 'NONE',
    state: 'OFFERED',
    canWithdraw: false,
    yourCargo: ['watch-letter.01'],
    steps: [],
  };
  const away = render(letter, null, 'kamenny-brod');
  expect(away).toContain('запечатанное письмо');
  expect(away).toContain('верните письмо Фролу');
  expect(away).not.toContain('35 кр.');
  expect(away).not.toContain('Поговорить');
  const back = { ...letter, canReturnCargo: true };
  const siteId = 'tikhaya-gat';
  expect(render(back, null, siteId)).toContain('Вернуться · Трактир');
  expect(render(back, null, siteId)).not.toContain('Вернуть письмо Фролу без оплаты');
  expect(render(back, { siteId, building: 'inn' }, siteId)).toContain(
    'Вернуть письмо Фролу без оплаты',
  );
});
