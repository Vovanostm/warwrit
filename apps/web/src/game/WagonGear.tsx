import type { CompanyHoldingsDto } from '@warwrit/protocol';
import { armorGrade, itemTitle } from './format.js';

type Item = CompanyHoldingsDto['items'][number];

const SLOTS: readonly (string | null)[] = ['MAIN_HAND', 'OFF_HAND', 'HEAD', 'BODY'];

export const takeVerb = ({ slot }: Pick<Item, 'slot'>) =>
  slot === 'HEAD' || slot === 'BODY' ? 'надеть' : 'взять';

function features(item: Item) {
  if (item.ordinaryAttack)
    return `урон ${item.ordinaryAttack.minimumDamage}–${item.ordinaryAttack.maximumDamage}`;
  if (item.slot === 'OFF_HAND') return 'только с мечом';
  return [`броня ${item.currentCondition}/${item.maximumCondition}`, armorGrade(item)]
    .filter(Boolean)
    .join(' · ');
}

/** What this fighter can put on straight from the wagon. */
export function WagonGear(props: {
  readonly fighterName: string;
  readonly items: readonly Item[];
  readonly disabled: boolean;
  readonly onTake: (item: Item) => void;
}) {
  const gear = props.items
    .filter((item) => item.inPartySupply && !item.equippedBy && SLOTS.includes(item.slot))
    .toSorted((left, right) => SLOTS.indexOf(left.slot) - SLOTS.indexOf(right.slot));
  if (gear.length === 0) return null;
  return (
    <details className="weapon-comparison">
      <summary aria-label={`Взять из обоза · ${props.fighterName}`}>
        Взять из обоза · {gear.length}
      </summary>
      <p className="state-note">Снятое вернётся в обоз.</p>
      <ul className="person-gear">
        {gear.map((item) => (
          <li key={item.itemId}>
            <span className="gear-carried">
              {itemTitle(item)} · {features(item)}
            </span>
            <button
              type="button"
              className="gear-action"
              aria-label={`${takeVerb(item)} · ${itemTitle(item)} · ${props.fighterName}`}
              disabled={props.disabled}
              onClick={() => props.onTake(item)}
            >
              {takeVerb(item)}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
