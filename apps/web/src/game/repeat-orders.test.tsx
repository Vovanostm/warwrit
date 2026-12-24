import { RELIEF_ORDERS, SIEGE_ORDERS, type OrdinaryContractDto } from '@warwrit/protocol';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { lookupForLocale } from '../i18n/index.js';
import { ContractConversation, selectFirstJobReading } from './ContractBoard.js';
import { issuerBuilding, type ContractVisit } from './contract-visits.js';

const SITES = ['severny-dvor', 'kamenny-brod', 'tikhaya-gat', 'bereznyak'];
const north = { siteId: 'severny-dvor', areaId: 'severny-dvor-yard' };
const city = { siteId: 'kamenny-brod', areaId: 'kamenny-brod-market' };

const step = (stepId: string, location: typeof north) =>
  ({
    stepId,
    action: stepId === 'collect-parcel' ? 'ASK' : 'DELIVER',
    location,
    doneByYou: false,
    blocker: null,
    completes: stepId !== 'collect-parcel',
  }) as const;

const offer: OrdinaryContractDto = {
  instanceId: 'ci.m1.order-severny-dvor-kamenny-brod.12',
  template: 'INVESTIGATE',
  issuerRoleId: 'northern-grain-hauler',
  issuerLocation: north,
  rewardQ: '21000000',
  revision: '0',
  yourRole: 'NONE',
  helperSlot: 'AVAILABLE',
  state: 'OFFERED',
  deadlineTicks: '4000',
  completedByYou: false,
  canAccept: true,
  canHelp: false,
  canWithdraw: false,
  canReturnCargo: false,
  yourCustody: [],
  yourCargo: [],
  steps: [step('collect-parcel', north), step('deliver-parcel', city)],
};

const card = (contract: OrdinaryContractDto, visit: ContractVisit | null) =>
  renderToStaticMarkup(
    <ContractConversation
      contract={contract}
      currentSiteId={visit?.siteId ?? null}
      visit={visit}
      canVisit
      busy={false}
      onCommand={() => undefined}
      onVisitIssuer={() => undefined}
      onJournal={() => undefined}
    />,
  );

describe('repeat orders on the board', () => {
  it.each([
    ...SITES.flatMap((from) => SITES.filter((to) => to !== from).map((to) => `${from}-${to}`)),
    ...Object.keys(RELIEF_ORDERS),
    ...Object.keys(SIEGE_ORDERS),
  ])('has every line for the order %s, whatever the day', (name) => {
    const slug = `order-${name}`;
    const parts = [
      'title',
      'issuer',
      'brief',
      'terms',
      'step.collect-parcel',
      'action.collect-parcel',
      'step.deliver-parcel',
      'action.deliver-parcel',
      'step.return-cargo-after-withdrawal',
      `cargo.${slug}.01`,
      'cargo-return-hint',
      `result.${slug}.collected`,
      `result.${slug}.delivered`,
      `result.${slug}.returned`,
      'done',
    ];
    for (const part of parts) {
      const line = lookupForLocale('ru', `contract.ci.m1.${slug}.12.${part}`);
      expect(line, part).toBeTruthy();
      expect(lookupForLocale('en', `contract.ci.m1.${slug}.${part}`), part).toBe(line);
    }
    expect(issuerBuilding(`ci.m1.${slug}.12`)).toBeDefined();
  });

  it('tells what help changes and how long it is wanted, and starts at the sender', () => {
    const line = (name: string, part: string) =>
      lookupForLocale('ru', `contract.ci.m1.order-${name}.12.${part}`);
    expect(line('robbed-tikhaya-gat', 'terms')).toContain(
      'Успеете, пока люди не оправились от набега, и товары в Тихой Гати сразу подешевеют.',
    );
    expect(line('recruiters-bereznyak', 'terms')).toContain(
      'новые люди в Березняке снова попросят',
    );
    expect(line('fair-bereznyak', 'terms')).not.toContain('Успеете');
    expect(issuerBuilding('ci.m1.order-plague-kamenny-brod.8')).toBe('elder');
    expect(issuerBuilding('ci.m1.order-recruiters-kamenny-brod.8')).toBe('market');

    const plague = { ...offer, instanceId: 'ci.m1.order-plague-kamenny-brod.8' };
    const open = card(plague, { siteId: 'severny-dvor', building: 'elder' });
    expect(open).toContain('Отвар для городского скота');
    expect(open).toContain('Заказ ждёт, пока болеет скот.');
  });

  it('says which side a parcel helps and refuses whoever serves the other', () => {
    const visit: ContractVisit = { siteId: 'bereznyak', building: 'elder' };
    const parcel = {
      ...offer,
      instanceId: 'ci.m1.order-siege-polesye-severny-dvor.21',
      issuerLocation: { siteId: 'bereznyak', areaId: 'bereznyak-green' },
    };
    const open = card(parcel, visit);
    expect(open).toContain('полесскому полку будет легче занять Северный Двор');
    expect(open).toContain('житный полк вас не наймёт');
    const refused = card({ ...parcel, canAccept: false, servesOtherSide: true }, visit);
    expect(refused).toContain('вы уже служите другому полку');
    expect(refused).not.toContain('Договориться и взять поручение');
  });

  it('shows words, pay and term to the visitor and says when two orders are enough', () => {
    const visit: ContractVisit = { siteId: 'severny-dvor', building: 'elder' };
    const open = card(offer, visit);
    expect(open).toContain('Три головки сыра');
    expect(open).toContain('21 кр.');
    expect(open).toContain('Срок — четыре игровых дня (24 часа)');
    expect(open).toContain('Договориться и взять поручение');

    const full = card({ ...offer, canAccept: false, orderLimitReached: true }, visit);
    expect(full).toContain('У отряда уже два заказа.');
    expect(full).not.toContain('Договориться и взять поручение');
  });

  it('lets the carrier hand the parcel over where the receiver works', () => {
    const carried = {
      ...offer,
      state: 'ACTIVE',
      yourRole: 'OWNER',
      canAccept: false,
      yourCargo: ['order-severny-dvor-kamenny-brod.01'],
    } as const;
    expect(card(carried, { siteId: 'kamenny-brod', building: 'market' })).toContain(
      'Отдать сыр Нилу →',
    );
    expect(card(carried, null)).toContain('три головки сыра');
  });

  it.each<readonly [kind: string, from: string, to: string]>([
    ...SITES.flatMap((from) =>
      SITES.filter((to) => to !== from).flatMap((to) => [
        ['merchant', from, to] as const,
        ['convoy', from, to] as const,
      ]),
    ),
    ['refugees', 'severny-dvor', 'bereznyak'],
    ['refugees', 'kamenny-brod', 'tikhaya-gat'],
    ['refugees', 'tikhaya-gat', 'kamenny-brod'],
    ['refugees', 'bereznyak', 'severny-dvor'],
    ['wounded', 'severny-dvor', 'bereznyak'],
    ['wounded', 'kamenny-brod', 'bereznyak'],
    ['wounded', 'tikhaya-gat', 'bereznyak'],
    ['wounded', 'bereznyak', 'kamenny-brod'],
  ])('has words for the escort of %s from %s to %s', (kind, from, to) => {
    const slug = `order-escort-${kind}-${from}-${to}`;
    const instanceId = `ci.m1.${slug}.7`;
    for (const part of [
      'title',
      'issuer',
      'brief',
      'terms',
      'done',
      'step.gather-people',
      'action.gather-people',
      'step.bring-people',
      'action.bring-people',
      `result.${slug}.gathered`,
      `result.${slug}.brought`,
    ])
      expect(lookupForLocale('ru', `contract.${instanceId}.${part}`), part).toBeTruthy();
    expect(issuerBuilding(instanceId)).toBe(issuerBuilding(`ci.m1.order-${from}-${to}.7`));
  });

  it('says who is still with the company and what they are worth', () => {
    const id = 'severny-dvor-kamenny-brod.12';
    const [merchant, driver] = [
      `escort.merchant.merchant-${id}.1`,
      `escort.driver.merchant-${id}.2`,
    ];
    const people = (...lost: string[]) => ({
      people: [merchant, driver].map((personId) => ({ personId, lost: lost.includes(personId) })),
      ownFood: true,
    });
    const escorted: OrdinaryContractDto = {
      ...offer,
      instanceId: `ci.m1.order-escort-merchant-${id}`,
      rewardQ: '42000000',
      steps: [step('gather-people', north), step('bring-people', city)],
      escort: { ...people(), paysNowQ: '42000000' },
    };
    const visit: ContractVisit = { siteId: 'severny-dvor', building: 'elder' };
    const open = card(escorted, visit);
    expect(open).toContain('42 кр.');
    expect(open).toContain('Там вам заплатят за тех, кто дошёл');
    expect(open).toContain('Пока вы ведёте людей, вас видно издалека');
    expect(open).toContain('Купец ждёт до конца игрового дня');
    expect(card({ ...escorted, canAccept: false, orderLimitReached: true }, visit)).toContain(
      'Вести можно только одну группу людей',
    );

    const led = { ...escorted, state: 'ACTIVE', yourRole: 'OWNER', canAccept: false } as const;
    const onRoad = card({ ...led, yourCustody: [merchant, driver] }, null);
    expect(onRoad).toContain('С отрядом: купец, работник');
    expect(onRoad).toContain('Отказаться можно только в поселении');
    const hurt = { ...led, escort: { ...people(driver), paysNowQ: '21000000' } };
    const half = card(
      { ...hurt, yourCustody: [merchant], canWithdraw: true },
      { siteId: 'kamenny-brod', building: 'market' },
    );
    expect(half).toContain('21 кр.');
    expect(half).toContain('Погиб работник.');
    expect(half).toContain('Получить плату →');
    expect(half).not.toContain('спасённых');

    const nobody = { ...led, escort: { ...people(merchant, driver), paysNowQ: '0' } };
    const over = card({ ...nobody, state: 'EXPIRED', terminalPayout: 'NO_PAYOUT' }, null);
    expect(over).toContain('никто не дошёл, платы не будет');
    expect(over).toContain('Погибли купец, работник.');
  });

  it('warns about an ambush until the convoy has set out', () => {
    const id = 'kamenny-brod-bereznyak.6';
    const people = ['merchant', 'driver', 'driver'].map(
      (role, index) => `escort.${role}.convoy-${id}.${index + 1}`,
    );
    const convoy: OrdinaryContractDto = {
      ...offer,
      instanceId: `ci.m1.order-escort-convoy-${id}`,
      issuerLocation: city,
      steps: [step('gather-people', city), step('bring-people', north)],
      escort: {
        people: people.map((personId) => ({ personId, lost: false })),
        ownFood: true,
        paysNowQ: offer.rewardQ,
        ambushAdvice: 'FOUR',
      },
    };
    const visit: ContractVisit = { siteId: 'kamenny-brod', building: 'market' };
    const warning = 'В пути на них нападут. Нужны четверо бойцов.';
    const open = card(convoy, visit);
    expect(open).toContain(warning);
    expect(open).toContain('Купцу надо отвезти в Березняк сундук с деньгами.');
    const led = { ...convoy, state: 'ACTIVE', yourRole: 'OWNER', canAccept: false } as const;
    expect(card(led, visit)).toContain(warning);
    const [gather, bring] = led.steps;
    const onRoad = card(
      { ...led, steps: [{ ...gather!, doneByYou: true }, bring!], yourCustody: people },
      null,
    );
    expect(onRoad).toContain('С отрядом: купец, двое работников');
    expect(onRoad).not.toContain('нападут');
  });

  it('still leads a new company to a written job first', () => {
    const written = {
      ...offer,
      instanceId: 'ci.m1.two-receipts.01',
      steps: [step('inspect-receipt', north)],
    };
    const reading = {
      pending: undefined,
      readFailed: false,
      canVisit: true,
      siteId: north.siteId,
      companyRunEnded: false,
    };
    expect(selectFirstJobReading({ ...reading, contracts: [offer, written] })).toEqual({
      offer: written,
    });
    expect(selectFirstJobReading({ ...reading, contracts: [offer] })).toEqual({ offer });
  });
});
