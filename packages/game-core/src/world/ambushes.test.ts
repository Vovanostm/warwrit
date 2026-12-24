import { describe, expect, it } from 'vitest';

import { isEntityId } from '../company/values.js';
import {
  convoysOfDay,
  merchantsOfDay,
  ordinaryContractProfile,
  readRepeatOrder,
  repeatOrderId,
} from '../contracts/repeat-orders.js';
import {
  ambushAdvice,
  ambushFor,
  ambushHunt,
  ambushInstanceId,
  isAtAmbush,
  readAmbush,
} from './ambushes.js';
import { bandSettlements, isBandSafeGround, type BandCountry } from './bands.js';
import { MICRO_FP_PER_FP } from './continuous-movement.js';
import { huntProfile, isHuntProfileId, isRoadFight } from './lairs.js';
import { PAINTED_ATLAS_REGION } from './painted-atlas/region.js';

/** Only the places count here, so nobody waits for the walkable ground to be worked out. */
const country = { navigation: { region: PAINTED_ATLAS_REGION } } as BandCountry;
const convoys = Array.from({ length: 24 }, (_, day) => convoysOfDay(day)).flat();

describe('convoys and those who wait for them', () => {
  it('sends one every second day over every road, for five times the pay of a parcel', () => {
    expect(convoysOfDay(7)).toEqual([]);
    expect(convoys).toHaveLength(12);
    expect(new Set(convoys.map(({ from, to }) => `${from}-${to}`)).size).toBe(12);
    for (const convoy of convoys) {
      const id = repeatOrderId(convoy);
      expect(readRepeatOrder(id)).toEqual(convoy);
      const job = ordinaryContractProfile(id)!;
      const parcel = ordinaryContractProfile(id.replace('escort-convoy-', ''))!;
      expect(BigInt(job.rewardQ)).toBe(BigInt(parcel.rewardQ) * 5n);
      expect(job.escort!.people).toHaveLength(3);
      expect(job.escort!.people.every(isEntityId)).toBe(true);
      // Two carts never leave one settlement for another on the same day.
      for (const { from, to } of merchantsOfDay(convoy.day))
        expect([from, to]).not.toEqual([convoy.from, convoy.to]);
    }
  });

  it('describes the ambush by the order alone', () => {
    for (const convoy of convoys) {
      const ambush = ambushFor(repeatOrderId(convoy))!;
      const id = ambushInstanceId(ambush);
      expect(readAmbush(id)).toEqual(ambush);
      const hunt = huntProfile(id)!;
      expect(hunt).toEqual(ambushHunt(ambush));
      expect(isHuntProfileId(hunt.profileId)).toBe(true);
      expect(isRoadFight(id)).toBe(true);
      expect(hunt.hostiles).toHaveLength(3);
      expect(hunt.hostiles.every(({ entityId }) => isEntityId(entityId))).toBe(true);
      expect(ambushAdvice(ambush)).toBe('FOUR');
    }
    // The better armed people wait where the pay is better.
    const roles = (from: 'severny-dvor', to: 'kamenny-brod' | 'tikhaya-gat') =>
      ambushHunt({ from, to, day: 4 }).hostiles.map(({ role }) => role);
    expect(roles('severny-dvor', 'kamenny-brod')).not.toContain('veteran');
    expect(roles('severny-dvor', 'tikhaya-gat')).toContain('veteran');

    const merchant = repeatOrderId(merchantsOfDay(4)[0]!);
    expect(ambushFor(merchant)).toBeUndefined();
    for (const id of [
      merchant,
      'ci.m1.band-ambush-severny-dvor-severny-dvor.4',
      'ci.m1.band-ambush-severny-dvor-kamenny-brod.04',
      'ci.m1.band-ambush-severny-dvor-kamenny-brod.4.1',
    ])
      expect(readAmbush(id)).toBeUndefined();
    expect(isRoadFight('ci.m1.raid-camp.01')).toBe(false);
  });

  it('springs in the open, after a third of the way and before the goal', () => {
    for (const convoy of convoys) {
      const at = (siteId: string) =>
        bandSettlements(country).find((site) => site.siteId === siteId)!.anchorFp;
      const [start, goal] = [at(convoy.from), at(convoy.to)];
      const pointAt = (percent: number) => ({
        xMicroFp: String(
          Math.round((start.xFp + ((goal.xFp - start.xFp) * percent) / 100) * MICRO_FP_PER_FP),
        ),
        zMicroFp: String(
          Math.round((start.zFp + ((goal.zFp - start.zFp) * percent) / 100) * MICRO_FP_PER_FP),
        ),
      });
      const met = Array.from({ length: 101 }, (_, percent) => percent).filter((percent) =>
        isAtAmbush(country, convoy, pointAt(percent)),
      );
      expect(met[0]).toBeGreaterThanOrEqual(35);
      expect(met[0]).toBeLessThanOrEqual(66);
      expect(isBandSafeGround(country, pointAt(met[0]!))).toBe(false);
      expect(met).not.toContain(100);
    }
  });
});
