import { describe, expect, it } from 'vitest';

import { buildNavigationField, findTravelPath } from '../world/continuous-movement.js';
import { PAINTED_ATLAS_REGION, PAINTED_ATLAS_SITES } from '../world/painted-atlas/region.js';
import { ordinaryContractGenesis, readOrdinaryContractState } from './ordinary.js';
import {
  contractTextId,
  ORDER_SETTLEMENT_IDS,
  ordinaryContractProfile,
  ordinaryContractProfileVersion,
  readRepeatOrder,
  reliefOrder,
  repeatOrderId,
  repeatOrdersOfDay,
  type OrderSettlementId,
} from './repeat-orders.js';

const roads = ORDER_SETTLEMENT_IDS.flatMap((from) =>
  ORDER_SETTLEMENT_IDS.filter((to) => to !== from).map((to) => ({ from, to })),
);

function roadLength(
  field: ReturnType<typeof buildNavigationField>,
  from: OrderSettlementId,
  to: OrderSettlementId,
): number {
  const at = (id: string) => PAINTED_ATLAS_SITES.find(({ siteId }) => siteId === id)!.anchorFp;
  const path = findTravelPath(field, at(from), at(to))!;
  return path
    .slice(1)
    .reduce(
      (sum, step, i) => sum + Math.hypot(step.xFp - path[i]!.xFp, step.zFp - path[i]!.zFp),
      0,
    );
}

describe('repeat orders', () => {
  it('sends one parcel from every settlement and reaches each of the others in three days', () => {
    for (let day = 0; day < 9; day += 1) {
      const orders = repeatOrdersOfDay(day);
      expect(orders.map(({ from }) => from)).toEqual(ORDER_SETTLEMENT_IDS);
      expect(new Set(orders.map(({ to }) => to)).size).toBe(4);
      expect(orders.every((order) => order.from !== order.to && order.day === day)).toBe(true);
    }
    const threeDays = [4, 5, 6].flatMap(repeatOrdersOfDay);
    expect(new Set(threeDays.map(({ from, to }) => `${from}-${to}`)).size).toBe(roads.length);
    expect(repeatOrdersOfDay(3).map(({ to }) => to)).toEqual(
      repeatOrdersOfDay(0).map(({ to }) => to),
    );
  });

  it.each(roads)('rebuilds the order from $from to $to from its ID alone', (road) => {
    const order = { ...road, day: 9_999_999 };
    const id = repeatOrderId(order);
    const profile = ordinaryContractProfile(id)!;

    expect(readRepeatOrder(id)).toEqual(order);
    expect(contractTextId(id)).toBe(`ci.m1.order-${road.from}-${road.to}`);
    expect(profile).toMatchObject({
      instanceId: id,
      definitionId: `ct.m1.order-${road.from}-${road.to}.v1`,
      issuerPlace: { siteId: road.from },
      deadlineTicks: '4000',
      allowHelper: false,
    });
    expect(profile.steps.map(({ stepId, place }) => [stepId, place.siteId])).toEqual([
      ['collect-parcel', road.from],
      ['deliver-parcel', road.to],
      ['return-cargo-after-withdrawal', road.from],
    ]);
    expect(ordinaryContractProfileVersion(id, profile.definitionId)).toEqual(profile);
    expect(ordinaryContractProfileVersion(id, 'ct.m1.ferry-nails.v1')).toBeUndefined();

    const genesis = ordinaryContractGenesis(profile);
    expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(genesis)))).toEqual(
      genesis,
    );
  });

  it.each(
    (['ROBBED', 'PLAGUE', 'RECRUITERS', 'FAIR'] as const).flatMap((kind) =>
      ORDER_SETTLEMENT_IDS.map((siteId) => ({ kind, siteId })),
    ),
  )('rebuilds help with $kind in $siteId and pays half as much again', ({ kind, siteId }) => {
    const order = reliefOrder(kind, siteId, 12);
    const id = repeatOrderId(order);
    const profile = ordinaryContractProfile(id)!;
    const usual = ordinaryContractProfile(
      repeatOrderId({ from: order.from, to: order.to, day: 12 }),
    )!;

    expect(id).toBe(`ci.m1.order-${kind.toLowerCase()}-${siteId}.12`);
    expect(readRepeatOrder(id)).toEqual(order);
    expect(contractTextId(id)).toBe(id.replace('.12', ''));
    expect(order.from).not.toBe(order.to);
    expect(kind === 'RECRUITERS' ? order.from : order.to).toBe(siteId);
    expect(profile.steps.map(({ place }) => place)).toEqual(usual.steps.map(({ place }) => place));
    expect(profile.issuerPlace).toEqual(usual.issuerPlace);
    const crowns = (q: string) => Number(q) / 1_000_000;
    expect(crowns(profile.rewardQ)).toBe(Math.ceil(crowns(usual.rewardQ) * 1.5));
    const genesis = ordinaryContractGenesis(profile);
    expect(readOrdinaryContractState(profile, JSON.parse(JSON.stringify(genesis)))).toEqual(
      genesis,
    );
  });

  it('pays by the length of the road, from 20 crowns to 35', () => {
    const field = buildNavigationField(PAINTED_ATLAS_REGION);
    const measured = roads.map((road) => {
      const profile = ordinaryContractProfile(repeatOrderId({ ...road, day: 0 }))!;
      const pay = Number(profile.rewardQ) / 1_000_000;
      expect(Number(profile.genesisWalletQ)).toBe(pay * 1_200_000);
      return { length: roadLength(field, road.from, road.to), pay };
    });
    const lengths = measured.map(({ length }) => length);
    const [shortest, longest] = [Math.min(...lengths), Math.max(...lengths)];
    for (const { length, pay } of measured) {
      expect(pay).toBe(Math.round(20 + (15 * (length - shortest)) / (longest - shortest)));
    }
  }, 20_000);

  it.each([
    'ci.m1.order-severny-dvor-bereznyak.01',
    'ci.m1.order-severny-dvor-bereznyak.-1',
    'ci.m1.order-severny-dvor-bereznyak.10000000',
    'ci.m1.order-severny-dvor-bereznyak.1 ',
    'ci.m1.order-severny-dvor-bereznyak',
    'ci.m1.order-severny-dvor-severny-dvor.1',
    'ci.m1.order-severny-dvor-mill.1',
    'ci.m1.order-constructor.1',
    'ci.m1.order-eve-bereznyak.4',
    'ci.m1.order-plague-mill.4',
    'ci.m1.order-PLAGUE-bereznyak.4',
  ])('refuses %s', (id) => {
    expect(readRepeatOrder(id)).toBeUndefined();
    expect(ordinaryContractProfile(id)).toBeUndefined();
  });
});
