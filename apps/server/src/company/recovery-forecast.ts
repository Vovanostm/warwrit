import {
  accrueFinance,
  assessPhysicalFoodStock,
  campaignTick,
  COMPANY_RULES,
  type CompanyCombatAggregateState,
} from '@warwrit/game-core';
import { prepareStationaryFoodFacts } from './travel-food.js';

/** Read forecast only. The actual settlement still uses its own timed command and food facts. */
export function recoveryFoodForecast(state: CompanyCombatAggregateState, ticks: number) {
  const { lifecycle, finance, physical } = state.economy;
  if (!physical || ticks > Number(COMPANY_RULES.ticksPerDay)) return undefined;

  const to = campaignTick((BigInt(lifecycle.campaignTick) + BigInt(ticks)).toString());
  const provision = prepareStationaryFoodFacts(state, to, 'recovery-food-forecast', {
    allowShortfall: false,
  });
  if (provision.kind === 'REJECTED' && provision.reason !== 'INSUFFICIENT_ITEMS') return undefined;

  const requirements = accrueFinance(finance, lifecycle, to).requirements.filter(
    (requirement) => requirement.kind === 'FOOD_CONSUMPTION',
  );
  const stock = assessPhysicalFoodStock(physical, requirements, [], lifecycle.companyId);
  return { newRations: Number(stock.requiredUnits), sufficient: provision.kind === 'PREPARED' };
}
