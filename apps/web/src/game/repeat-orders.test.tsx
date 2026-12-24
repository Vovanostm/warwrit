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
    expect(full).toContain('У отряда уже два заказа на доставку');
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
