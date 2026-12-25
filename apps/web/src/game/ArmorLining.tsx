import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LINING_IDS,
  isCompanyEntityId,
  type CompanyHoldingsDto,
  type CompanySummaryDto,
  type LiningId,
  type LiningOfferDto,
  type OrdinaryPlayerCompanyCommandV2Dto,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { LININGS, formatCrowns, itemLabel, itemTitle, rosterName } from './format.js';
import { sendSupplyPurchase } from './supply-purchase.js';
import './EquipmentTrader.css';

const API_BASE_URL = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
const SITE_ID = 'kamenny-brod';

type Item = CompanyHoldingsDto['items'][number];
type Numbers = Pick<Item, 'currentCondition' | 'maximumCondition' | 'burden' | 'defense'>;
type Order = Extract<OrdinaryPlayerCompanyCommandV2Dto, { type: 'LineArmor' }>;

const PRICES_UNKNOWN = 'Не удалось узнать, что возьмёт мастер. Обновите страницу.';
const NO_ANSWER =
  'Ответ не пришёл. Повторите этот же заказ. Второй раз ни денег, ни шкур не возьмут.';
const REFUSALS: Readonly<Record<string, string>> = {
  STALE_REVISION: 'Что-то изменилось, пока вы выбирали. Шкуры и деньги у вас. Закажите ещё раз.',
  INSUFFICIENT_ITEMS: 'На этот заказ не хватает шкур или костей.',
  INSUFFICIENT_FUNDS: 'На это не хватает денег.',
  CONTACT_OR_ACCESS_REQUIRED:
    'Мастер берёт доспех из обоза или с бойца, который пришёл с вами в Каменный Брод.',
};
const UNFIT = {
  SAME_LINING: 'Уже на этом доспехе.',
  NO_BURDEN: 'Этот доспех и так не отнимает сил. Мех ничего не даст.',
} as const;

const canonicalNumber = (value: unknown) =>
  typeof value === 'string' && /^(0|[1-9][0-9]{0,127})$/u.test(value);

/** Restore only a complete exact order; damaged storage cannot become a retry. */
function readOrder(stored: string | null): Order | undefined {
  try {
    const value = JSON.parse(stored ?? 'null') as Order | null;
    return value?.type === 'LineArmor' &&
      value.schemaVersion === 2 &&
      isCompanyEntityId(value.commandId) &&
      canonicalNumber(value.expectedPublicRevision) &&
      value.payload.siteId === SITE_ID &&
      isCompanyEntityId(value.payload.itemId) &&
      LINING_IDS.includes(value.payload.liningId) &&
      canonicalNumber(value.payload.shopRevision)
      ? value
      : undefined;
  } catch {
    return undefined;
  }
}

/** Only what the lining changes, as it is now and as it would be. */
function changes(now: Numbers, after: Numbers): string {
  const row = (label: string, before: string, then: string) =>
    before !== then && `${label} ${before} → ${then}`;
  const armor = (item: Numbers) => `${item.currentCondition}/${item.maximumCondition}`;
  const signed = (sign: string, value = 0) => (value ? `${sign}${value}` : '0');
  return [
    row('броня', armor(now), armor(after)),
    row('выносливость', signed('−', now.burden), signed('−', after.burden)),
    row('защита', signed('+', now.defense), signed('+', after.defense)),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The master at the market: hides, bones and money for one better coat. */
export function ArmorLining(props: {
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto | undefined;
  readonly onLined: () => void;
}) {
  const { company, holdings } = props;
  const { companyId, revision } = company;
  const storageKey = `warwrit:armor-lining:${companyId}`;
  const [shop, setShop] = useState<SupplyShopDto>();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [chosenId, setChosenId] = useState<string>();
  const [pending, setPending] = useState<Order | undefined>(() => {
    try {
      return readOrder(sessionStorage.getItem(storageKey));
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
    if (!response.ok) throw new Error(PRICES_UNKNOWN);
    const next = (await response.json()) as SupplyShopDto;
    if (read === lastRead.current) setShop(next);
  }, []);
  useEffect(() => {
    void load().catch(() => setMessage(PRICES_UNKNOWN));
  }, [load, revision]);

  const offers = shop?.linings ?? [];
  const within = new Set(offers[0]?.coats.map(({ itemId }) => itemId));
  const coats = holdings?.items.filter(({ itemId }) => within.has(itemId)) ?? [];
  const coat = coats.find(({ itemId }) => itemId === chosenId) ?? coats[0];
  const cashQ = BigInt(shop?.availableCashQ ?? '0');
  const wearer = ({ carrierCharacterId }: Item) => {
    const person = company.characters.find((entry) => entry.characterId === carrierCharacterId);
    return person ? rosterName(person) : 'в обозе';
  };
  const ordered = ({ payload }: Order) => {
    const item = holdings?.items.find(({ itemId }) => itemId === payload.itemId);
    const name = LININGS[payload.liningId][0];
    return item ? `${name} · ${itemLabel(item.definitionId)}` : name;
  };

  async function send(liningId?: LiningId) {
    const attempt: Order | undefined =
      pending ??
      (liningId && coat && shop
        ? {
            schemaVersion: 2,
            commandId: crypto.randomUUID(),
            expectedPublicRevision: revision,
            type: 'LineArmor',
            payload: {
              siteId: SITE_ID,
              itemId: coat.itemId,
              liningId,
              shopRevision: shop.revision,
            },
          }
        : undefined);
    if (!attempt || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      // Persist before sending. An uncertain result must repeat the same identity and body.
      sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      setPending(attempt);
      const result = await sendSupplyPurchase(API_BASE_URL, companyId, attempt);
      sessionStorage.removeItem(storageKey);
      setPending(undefined);
      setMessage(
        result.ok
          ? `Готово: ${ordered(attempt)}.`
          : (REFUSALS[result.code] ?? 'Мастер не взял заказ. Попробуйте ещё раз.'),
      );
      props.onLined();
      await load().catch(() => undefined);
    } catch {
      setMessage(NO_ANSWER);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="panel equipment-trader" aria-label="Подбить доспех">
      <h2 className="panel-title">Подбить доспех</h2>
      <p className="state-note">
        Нил знает мастера, который подбивает доспехи шкурами и костью. Работа готова сразу.
      </p>
      {pending && (
        <div className="equipment-trader-pending" role="status">
          <p>{busy ? `Заказываем: ${ordered(pending)}.` : `Вы заказывали: ${ordered(pending)}.`}</p>
          <button type="button" className="action" disabled={busy} onClick={() => void send()}>
            {busy ? 'Ждём ответа…' : 'Повторить этот же заказ'}
          </button>
        </div>
      )}
      {message && (
        <p className="state-note" role="status">
          {message}
        </p>
      )}
      {offers.length > 0 && offers.every(({ part }) => part.held === 0) && (
        <p className="state-note">
          Шкур и костей у вас нет. Их оставляют убитые звери и костяные сторожа. Забирайте их с поля
          вместе с добычей.
        </p>
      )}
      {shop && holdings && !coat && (
        <p className="state-note">
          Подбивают только доспех на тело. Такого нет ни в обозе, ни на бойцах рядом с вами.
        </p>
      )}
      {coat && (
        <>
          <label className="supply-good">
            Какой доспех
            <select value={coat.itemId} onChange={(event) => setChosenId(event.target.value)}>
              {coats.map((item) => (
                <option key={item.itemId} value={item.itemId}>
                  {itemTitle(item)} · {wearer(item)}
                </option>
              ))}
            </select>
          </label>
          {coat.liningId && (
            <p className="equipment-trader-warning">
              Сейчас на нём: {LININGS[coat.liningId][0].toLowerCase()}. При новом заказе это
              пропадёт.
            </p>
          )}
          <ul className="equipment-trader-items">
            {offers.map((offer) => (
              <Offer
                key={offer.liningId}
                offer={offer}
                coat={coat}
                affordable={cashQ >= BigInt(offer.priceQ)}
                disabled={busy || Boolean(pending) || company.runStatus !== 'ACTIVE'}
                onOrder={() => void send(offer.liningId)}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Offer(props: {
  readonly offer: LiningOfferDto;
  readonly coat: Item;
  readonly affordable: boolean;
  readonly disabled: boolean;
  readonly onOrder: () => void;
}) {
  const { offer, coat, affordable } = props;
  const { needed, held, definitionId } = offer.part;
  const [name] = LININGS[offer.liningId];
  const result = offer.coats.find(({ itemId }) => itemId === coat.itemId);
  if (!result) return null;
  const fits = 'after' in result;
  return (
    <li>
      <div>
        <strong>{name}</strong>
        {fits && <span className="equipment-trader-detail">{changes(coat, result.after)}</span>}
        <span className="equipment-trader-detail">
          {itemLabel(definitionId)}: {held} из {needed}
        </span>
        {!fits && <span className="equipment-trader-warning">{UNFIT[result.refusal]}</span>}
        {fits && held < needed && (
          <span className="equipment-trader-warning">Не хватает ещё {needed - held}.</span>
        )}
        {fits && !affordable && <span className="equipment-trader-warning">Не хватает денег.</span>}
      </div>
      <div className="equipment-trader-price">
        <span>{formatCrowns(offer.priceQ)} кр.</span>
        <button
          type="button"
          className="action action-quiet"
          aria-label={`Заказать · ${name} · ${itemTitle(coat)}`}
          disabled={props.disabled || !fits || held < needed || !affordable}
          onClick={props.onOrder}
        >
          Заказать
        </button>
      </div>
    </li>
  );
}
