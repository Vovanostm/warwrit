import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GEAR_GOOD_IDS,
  type CompanyHoldingsDto,
  type CompanySummaryDto,
  type GearOfferDto,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { WeaponComparison } from './WeaponComparison.js';
import { takeVerb } from './WagonGear.js';
import { armorGrade, formatCrowns, formatTickDuration, itemTitle, rosterName } from './format.js';
import { readSupplyPurchaseAttempt } from './supply-purchase-attempt.js';
import { sendSupplyPurchase, shownError, type SupplyPurchaseAttempt } from './supply-purchase.js';
import './EquipmentTrader.css';

const API_BASE_URL = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
const SITE_ID = 'kamenny-brod';

type Item = CompanyHoldingsDto['items'][number];
type Fighter = CompanySummaryDto['characters'][number];

const SHELF_UNKNOWN = 'Не удалось узнать, что есть у Нила. Обновите страницу.';
const REFUSALS: Readonly<Record<string, string>> = {
  INSUFFICIENT_FUNDS: 'На это не хватает денег.',
  CAPACITY: 'Обоз этого уже не увезёт. Продайте лишнее или раздайте бойцам.',
  OUT_OF_STOCK: 'Последнее только что забрали.',
  CONTACT_OR_ACCESS_REQUIRED: 'Нил торгует только на базаре Каменного Брода.',
};

/** Why the counter is not the one the player was looking at. */
function whatChanged(before: GearOfferDto | undefined, after: GearOfferDto | undefined): string {
  if (before && after && before.priceQ !== after.priceQ)
    return `Нил просит уже ${formatCrowns(after.priceQ)} кр., а было ${formatCrowns(before.priceQ)}. Деньги пока у вас.`;
  if (after?.left === 0) return REFUSALS['OUT_OF_STOCK']!;
  return 'Покупка не прошла. Цена прежняя, деньги у вас. Купите ещё раз.';
}

const kilograms = (weightG: number) => (weightG / 1000).toLocaleString('ru-RU');

function features({ item, weightG }: GearOfferDto): string {
  const attack = item.ordinaryAttack;
  const nature = attack
    ? [
        `урон ${attack.minimumDamage}–${attack.maximumDamage}`,
        attack.maximumRange > 1 && `достаёт на ${attack.maximumRange} кл.`,
        item.hands === 2 && 'две руки',
        item.requiresOffHand === 'shield' && 'нужен щит',
      ]
    : item.slot === 'OFF_HAND'
      ? ['только с мечом']
      : [`броня ${item.maximumCondition}`, armorGrade(item)];
  return [...nature, `${kilograms(weightG)} кг`].filter(Boolean).join(' · ');
}

export function GearShop(props: {
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto | undefined;
  readonly campaignClock: { readonly tick: number; readonly msPerTick: number };
  readonly onPurchased: () => void;
  readonly equipBusy: boolean;
  readonly equipMessage: string | undefined;
  readonly onEquip: (characterId: string, item: Item) => void;
}) {
  const { companyId, revision } = props.company;
  const storageKey = `warwrit:gear-purchase:${companyId}`;
  const [shop, setShop] = useState<SupplyShopDto>();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [boughtId, setBoughtId] = useState<string>();
  /** The answer stands beside the thing that was asked for. */
  const [askedId, setAskedId] = useState<string>();
  const [fighterId, setFighterId] = useState<string>();
  const [pending, setPending] = useState<SupplyPurchaseAttempt | undefined>(() => {
    try {
      return readSupplyPurchaseAttempt(sessionStorage.getItem(storageKey), GEAR_GOOD_IDS);
    } catch {
      return undefined;
    }
  });
  const lock = useRef(false);
  const lastRead = useRef(0);

  const load = useCallback(async () => {
    const read = ++lastRead.current;
    const response = await fetch(`${API_BASE_URL}/company/supplies/${SITE_ID}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(SHELF_UNKNOWN);
    const next = (await response.json()) as SupplyShopDto;
    if (read === lastRead.current) setShop(next);
    return next;
  }, []);

  const offers = shop?.gear ?? [];
  const { tick, msPerTick } = props.campaignClock;
  const delivered = offers.some(({ nextAtTick }) => nextAtTick && tick > Number(nextAtTick));
  // Another panel here or the turn of the day changes the money and the shelf as well.
  useEffect(() => {
    void load().catch(() => setMessage(SHELF_UNKNOWN));
  }, [load, revision, delivered]);

  async function buy(offer?: GearOfferDto) {
    const attempt =
      pending ??
      (offer && shop
        ? {
            schemaVersion: 2 as const,
            commandId: crypto.randomUUID(),
            expectedPublicRevision: revision,
            type: 'BuySupplies' as const,
            payload: {
              siteId: SITE_ID,
              goodId: offer.goodId,
              quantity: 1,
              shopRevision: shop.revision,
              unitPriceQ: offer.priceQ,
            },
          }
        : undefined);
    if (!attempt || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(undefined);
    setBoughtId(undefined);
    setAskedId(attempt.payload.goodId);
    try {
      // Persist before sending. An uncertain result must repeat the same identity and body.
      sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      setPending(attempt);
      const result = await sendSupplyPurchase(API_BASE_URL, companyId, attempt);
      sessionStorage.removeItem(storageKey);
      setPending(undefined);
      props.onPurchased();
      if (result.ok) {
        setMessage(`Куплено: ${boughtTitle(attempt)}.`);
        // The server names a bought thing after the order that bought it.
        setBoughtId(attempt.commandId);
        // The new balance also reloads the shelf, so a failed read here changes nothing.
        await load().catch(() => undefined);
        return;
      }
      const fresh = await load();
      const same = ({ goodId }: GearOfferDto) => goodId === attempt.payload.goodId;
      if (result.code === 'STALE_REVISION')
        setMessage(whatChanged(offers.find(same), fresh.gear?.find(same)));
      else setMessage(REFUSALS[result.code] ?? 'Нил не продал. Попробуйте ещё раз.');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const { company, holdings } = props;
  const fighters = company.characters.filter(
    (person) =>
      person.inFieldParty &&
      person.knownStatus === 'AVAILABLE' &&
      !holdings?.people.some((entry) => entry.characterId === person.characterId && entry.fallen),
  );
  const fighter = fighters.find(({ characterId }) => characterId === fighterId) ?? fighters[0];
  const bought = holdings?.items.find(({ itemId }) => itemId === boughtId);
  const cashQ = BigInt(shop?.availableCashQ ?? '0');

  const owner = company.characters.find(({ characterId }) => characterId === bought?.equippedBy);
  const notice = message && (
    <div className="equipment-trader-answer">
      <p role="status" className="state-note">
        {message}
        {bought &&
          (owner
            ? ` ${takeVerb(bought) === 'взять' ? 'В руках' : 'Надето'} · ${rosterName(owner)}.`
            : ' Лежит в обозе.')}
        {bought && props.equipMessage && ` ${props.equipMessage}`}
      </p>
      {bought && fighter && !owner && (
        <button
          type="button"
          className="action"
          disabled={busy || props.equipBusy}
          onClick={() => props.onEquip(fighter.characterId, bought)}
        >
          {takeVerb(bought) === 'взять' ? 'Дать в руки' : 'Надеть'} · {rosterName(fighter)}
        </button>
      )}
    </div>
  );

  return (
    <section className="panel equipment-trader" aria-label="Оружие и доспехи">
      <h2 className="panel-title">Оружие и доспехи</h2>
      <p className="state-note">
        Нил торгует новыми вещами. Прилавок один на всех: что забрал чужой отряд, вам уже не
        достанется.
      </p>
      {shop && (
        <p className="equipment-trader-funds">У вас: {formatCrowns(cashQ.toString())} кр.</p>
      )}
      {pending && (
        <div className="equipment-trader-pending" role="status">
          <p>
            {busy
              ? `Покупаем: ${boughtTitle(pending)}.`
              : `Вы покупали: ${boughtTitle(pending)}. Ответ не пришёл.`}
          </p>
          <button type="button" className="action" disabled={busy} onClick={() => void buy()}>
            {busy ? 'Спрашиваем…' : 'Повторить эту же покупку'}
          </button>
        </div>
      )}
      {!offers.some(({ goodId }) => goodId === askedId) && notice}
      {fighter && offers.length > 0 && (
        <label className="supply-good">
          Для кого смотрим
          <select
            value={fighter.characterId}
            onChange={(event) => setFighterId(event.target.value)}
          >
            {fighters.map((person) => (
              <option key={person.characterId} value={person.characterId}>
                {rosterName(person)}
              </option>
            ))}
          </select>
        </label>
      )}
      {[false, true].map((better) => {
        const shelf = offers.filter(({ item }) => Boolean(item.tier) === better);
        if (shelf.length === 0) return null;
        return (
          <div key={String(better)}>
            <h3 className="panel-subtitle">{better ? 'Получше' : 'Простые вещи'}</h3>
            <ul className="equipment-trader-items">
              {shelf.map((offer) => {
                const { goodId, item, left, nextAtTick, priceQ } = offer;
                const affordable = cashQ >= BigInt(priceQ);
                return (
                  <li key={goodId}>
                    <div>
                      <strong>{itemTitle(item)}</strong>
                      <span className="equipment-trader-detail">{features(offer)}</span>
                      <span className="equipment-trader-detail">
                        {left > 0 ? `Осталось: ${left}.` : 'Всё раскупили.'}
                        {nextAtTick &&
                          ` Ещё одну вещь привезут через ${formatTickDuration(Math.max(0, Number(nextAtTick) - tick), msPerTick)}.`}
                      </span>
                      {left > 0 && !offer.fitsWagon && (
                        <span className="equipment-trader-refusal">
                          В обозе не хватит места ещё на {kilograms(offer.weightG)} кг.
                        </span>
                      )}
                      {left > 0 && !affordable && (
                        <span className="equipment-trader-refusal">Не хватает денег.</span>
                      )}
                      {fighter && holdings && (
                        <Comparison
                          item={item}
                          fighter={fighter}
                          company={company}
                          holdings={holdings}
                        />
                      )}
                    </div>
                    <div className="equipment-trader-price">
                      <span>{formatCrowns(priceQ)} кр.</span>
                      <button
                        type="button"
                        className="action action-quiet"
                        aria-label={`Купить · ${itemTitle(item)}`}
                        disabled={
                          busy ||
                          Boolean(pending) ||
                          company.runStatus !== 'ACTIVE' ||
                          left === 0 ||
                          !affordable ||
                          !offer.fitsWagon
                        }
                        onClick={() => void buy(offer)}
                      >
                        Купить
                      </button>
                    </div>
                    {goodId === askedId && notice}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function boughtTitle(attempt: SupplyPurchaseAttempt): string {
  return itemTitle({ definitionId: attempt.payload.goodId ?? '' });
}

function errorText(error: unknown): string {
  return shownError(error, 'Связь прервалась. Повторите эту же покупку.');
}

/** The thing on the shelf beside the one this fighter wears or holds now. */
function Comparison(props: {
  readonly item: Item;
  readonly fighter: Fighter;
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto;
}) {
  const { item, fighter, holdings } = props;
  if (item.ordinaryAttack)
    return (
      <WeaponComparison
        fighter={fighter}
        company={props.company}
        holdings={holdings}
        offer={item}
        onTransfer={undefined}
      />
    );
  const worn = holdings.items.filter(({ equippedBy }) => equippedBy === fighter.characterId);
  const current = worn.find(({ slot }) => slot === item.slot);
  if (item.slot === 'OFF_HAND')
    return (
      <span className="equipment-trader-detail">
        {fighter.name}: {current ? 'щит уже есть' : 'щита нет'}.
      </span>
    );
  const burden = (items: readonly Item[]) => items.reduce((sum, { burden = 0 }) => sum + burden, 0);
  const now = burden(worn);
  const then = now - (current?.burden ?? 0) + (item.burden ?? 0);
  const loss = (value: number) => (value > 0 ? `−${value}` : '0');
  const row = (label: string, before: string | number, after: string | number) => (
    <tr>
      <th scope="row">{label}</th>
      <td>{before}</td>
      <td>{after}</td>
    </tr>
  );
  return (
    <details className="weapon-comparison">
      <summary aria-label={`Сравнить доспех · ${itemTitle(item)} · ${rosterName(fighter)}`}>
        Сравнить доспех
      </summary>
      <table>
        <thead>
          <tr>
            <th scope="col">{fighter.name}</th>
            <th scope="col">
              {current ? itemTitle(current) : 'Ничего'}
              <small>Сейчас</small>
            </th>
            <th scope="col">
              {itemTitle(item)}
              <small>У Нила</small>
            </th>
          </tr>
        </thead>
        <tbody>
          {row(
            'Броня',
            current ? `${current.currentCondition} из ${current.maximumCondition}` : 0,
            item.maximumCondition,
          )}
          {row('Выносливость в бою', loss(now), loss(then))}
          {row('Инициатива в бою', loss(Math.floor(now / 2)), loss(Math.floor(then / 2)))}
        </tbody>
      </table>
    </details>
  );
}
