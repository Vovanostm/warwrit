import { formatStamina } from '../game/format.js';
export function BattleCost({
  cost,
}: {
  cost: { readonly actionPointCost: number; readonly staminaCost: number };
}) {
  return (
    <span
      className="battle-action-cost"
      aria-label={`${cost.actionPointCost} ОД · ${formatStamina(cost.staminaCost)}`}
    >
      <span>{cost.actionPointCost} ОД</span>
      <span>{formatStamina(cost.staminaCost)}</span>
    </span>
  );
}
