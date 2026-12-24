import { useState } from 'react';
import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import { itemTitle, rosterName } from './format.js';
import { focusPanelTarget } from './panel-focus.js';
import './weapon-comparison.css';

type Item = CompanyHoldingsDto['items'][number];
type Attack = NonNullable<Item['ordinaryAttack']>;
type Fighter = CompanySummaryDto['characters'][number];

function range(low: number, high: number) {
  return low === high ? String(low) : `${low}–${high}`;
}

function modifier(value: number) {
  return value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0';
}

function handNote(item: Item, shield: boolean) {
  if (item.requiresOffHand) return shield ? 'Со щитом' : 'Нужен щит';
  if (shield) return 'Щит в обоз';
  return item.hands === 2 ? 'Две руки' : 'Без щита';
}

export function WeaponComparison({
  fighter,
  company,
  holdings,
  offer,
  onTake,
  onTransfer,
}: {
  fighter: Fighter;
  company: CompanySummaryDto;
  holdings: CompanyHoldingsDto;
  /** A weapon on a shelf, compared instead of the company's own spare ones. */
  offer?: Item;
  /** Takes a free weapon at once; one in a friend's hands has to be handed over. */
  onTake?: ((item: Item) => void) | undefined;
  onTransfer: ((itemId: string) => void) | undefined;
}) {
  const [selected, select] = useState<string>();
  const current = fighter.characterId;
  const shield = holdings.items.some(
    (item) => item.equippedBy === current && item.slot === 'OFF_HAND',
  );
  const choices = holdings.items.flatMap((item) => {
    if (item.slot !== 'MAIN_HAND' || !item.ordinaryAttack) return [];
    const carrier = company.characters.find(
      (member) => member.characterId === item.carrierCharacterId,
    );
    const own = carrier?.characterId === current;
    if (
      !own &&
      !item.inPartySupply &&
      (!carrier?.inFieldParty ||
        carrier.knownStatus !== 'AVAILABLE' ||
        !holdings.people.some(
          (person) => person.characterId === carrier.characterId && !person.fallen,
        ))
    )
      return [];
    const from = own
      ? item.equippedBy === current
        ? 'В руках'
        : 'В сумке'
      : carrier
        ? carrier.name
        : 'Обоз';
    return [{ item, attack: item.ordinaryAttack, from, own }];
  });
  const primary =
    choices.find(({ item }) => item.equippedBy === current) ?? choices.find(({ own }) => own);
  const alternatives = offer?.ordinaryAttack
    ? [{ item: offer, attack: offer.ordinaryAttack, from: 'У Нила', own: false }]
    : choices.filter(
        ({ item }) =>
          item.definitionId !== primary?.item.definitionId || item.nameId !== primary.item.nameId,
      );
  const other =
    alternatives.find(({ item }) => item.itemId === selected) ??
    alternatives.find(({ own }) => own) ??
    alternatives.find(({ item }) => !item.equippedBy) ??
    alternatives[0];
  const shown = [primary, other].filter((choice) => choice !== undefined);
  const first = shown[0];
  if (!first) return null;
  const title = !primary
    ? offer
      ? 'Рассмотреть'
      : 'Выбрать оружие'
    : other
      ? 'Сравнить оружие'
      : 'Обычная атака';
  const row = (label: string, value: (attack: Attack, item: Item) => string | number) => (
    <tr>
      <th scope="row">{label}</th>
      {shown.map(({ attack, item }) => (
        <td key={item.itemId}>{value(attack, item)}</td>
      ))}
    </tr>
  );
  return (
    <details
      className="weapon-comparison"
      onToggle={(event) => {
        const details = event.currentTarget;
        if (details.open && details.contains(document.activeElement))
          focusPanelTarget(details.querySelector('summary'));
      }}
    >
      <summary
        aria-label={[title, ...(offer ? [itemTitle(offer)] : []), rosterName(fighter)].join(' · ')}
      >
        {title}
      </summary>
      {alternatives.length > 1 && (
        <select
          aria-label={`${primary ? 'С чем сравнить' : 'Оружие'} · ${rosterName(fighter)}`}
          value={other?.item.itemId}
          onChange={(event) => select(event.target.value)}
        >
          {alternatives.map(({ item, from }) => (
            <option key={item.itemId} value={item.itemId}>
              {itemTitle(item)} · {from}
            </option>
          ))}
        </select>
      )}
      <table>
        <thead>
          <tr>
            <th scope="col">Обычная атака</th>
            {shown.map(({ item, from }) => (
              <th scope="col" key={item.itemId}>
                {itemTitle(item)}
                <small>{from}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row('Хват', (_, item) => handNote(item, shield))}
          {row('Дальность, кл.', (attack) => range(attack.minimumRange, attack.maximumRange))}
          {row(
            'Цена в ОД',
            (attack) => `${attack.actionPointCost} из ${attack.actionPointsPerActivation}`,
          )}
          {row('Выносливость', (attack) => attack.staminaCost)}
          {row('К точности', (attack) => modifier(attack.accuracyModifier))}
          {row('К защите', (attack) => modifier(attack.defenseModifier))}
          {row('Урон без брони', (attack) => range(attack.minimumDamage, attack.maximumDamage))}
        </tbody>
        <tbody>
          <tr>
            <th colSpan={shown.length + 1}>Если у врага {first.attack.againstArmor.armor} брони</th>
          </tr>
          {row('По здоровью', ({ againstArmor: a }) =>
            range(a.minimumHealthDamage, a.maximumHealthDamage),
          )}
          {row('По броне', ({ againstArmor: a }) =>
            range(a.minimumArmorDamage, a.maximumArmorDamage),
          )}
        </tbody>
      </table>
      {shown
        .filter(({ attack }) => attack.ignoresShieldGuard)
        .map(({ item }) => (
          <p key={item.itemId}>{itemTitle(item)}: поднятый щит врага не смягчает удар.</p>
        ))}
      {!shield && shown.some(({ item }) => item.requiresOffHand === 'shield') && (
        <p className="person-warning">
          Здесь показан меч со щитом. Без щита мечника в бой не пустят.
        </p>
      )}
      <p>
        Урон указан для попадания по врагу, который не защищается. В бою выберите цель, чтобы узнать
        шанс попадания.
      </p>
      {other && !offer && !other.item.equippedBy && onTake && (
        <button type="button" className="gear-action" onClick={() => onTake(other.item)}>
          Взять · {itemTitle(other.item)}
        </button>
      )}
      {other && !other.own && (other.item.equippedBy || !onTake) && onTransfer && (
        <button type="button" className="gear-action" onClick={() => onTransfer(other.item.itemId)}>
          К передаче · {itemTitle(other.item)} → {fighter.name}
        </button>
      )}
    </details>
  );
}
