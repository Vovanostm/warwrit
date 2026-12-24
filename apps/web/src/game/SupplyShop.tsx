import { useEffect, useRef, useState } from 'react';
import {
  type CompanyHoldingsDto,
  type CompanySummaryDto,
  type SupplyGoodId,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { foodDays, foodReserve, formatCrowns, formatRations } from './format.js';
import { readSupplyPurchaseAttempt } from './supply-purchase-attempt.js';
import {
  shownError,
  SUPPLY_GOODS,
  sendSupplyPurchase,
  supplyPurchaseQuote,
  type SupplyPurchaseAttempt as Purchase,
  type SupplyPurchaseResult,
  type SupplyQuote,
} from './supply-purchase.js';

const apiBaseUrl = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
const rejectionText: Record<string, string> = {
  STALE_REVISION:
    'Цена, запас или состояние отряда изменились. Данные обновлены — выберите покупку снова.',
  INSUFFICIENT_FUNDS: 'На это не хватает денег.',
  CAPACITY: 'Обоз перегружен. Купите меньше товара.',
  OUT_OF_STOCK: 'У торговца не хватает товара. Проверьте, сколько осталось.',
  CONTACT_OR_ACCESS_REQUIRED: 'Отряд должен находиться в этом поселении.',
  INSUFFICIENT_ITEMS: 'Покупка не прошла. Обновите сведения об отряде и попробуйте снова.',
};

type SupplyShopProps = {
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto | undefined;
  readonly travelFoodPersons?: number | undefined;
  readonly siteId: string;
  readonly herbsRemoved?: boolean;
  readonly venueName: string;
  readonly onPurchased: () => void;
};
export function SupplyShop(props: SupplyShopProps) {
  const [lastQuote, setShop] = useState<SupplyShopDto>();
  const shop =
    props.herbsRemoved && lastQuote ? { ...lastQuote, herbalistMedicalUnits: 0 } : lastQuote;
  const [quantity, setQuantity] = useState(10);
  const [goodId, setGoodId] = useState<SupplyGoodId>('RATION');
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const key = `warwrit:supply-purchase:${props.company.companyId}`;
  const [pending, setPending] = useState<Purchase | undefined>(() => {
    try {
      return readSupplyPurchaseAttempt(sessionStorage.getItem(key));
    } catch {
      return undefined;
    }
  });
  async function refresh() {
    const response = await fetch(
      `${apiBaseUrl}/company/supplies/${encodeURIComponent(props.siteId)}`,
      { credentials: 'same-origin', cache: 'no-store' },
    );
    if (!response.ok)
      throw new Error('Не удалось открыть торговца. Обновите страницу или войдите снова.');
    setShop((await response.json()) as SupplyShopDto);
  }
  useEffect(() => {
    setGoodId('RATION');
    setQuantity(10);
  }, [props.siteId]);
  // Another panel of the same market also moves the money and the revision of this shop.
  useEffect(() => {
    let active = true;
    void fetch(`${apiBaseUrl}/company/supplies/${encodeURIComponent(props.siteId)}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Базар недоступен. Обновите страницу или войдите снова.');
        const value = (await response.json()) as SupplyShopDto;
        if (active) setShop(value);
      })
      .catch((error: unknown) => {
        if (active) setMessage(supplyError(error));
      });
    return () => {
      active = false;
    };
  }, [props.siteId, props.company.revision]);
  const quote = supplyPurchaseQuote(
    shop,
    props.holdings,
    quantity,
    pending,
    busy,
    props.company.runStatus === 'ACTIVE',
    goodId,
  );
  async function purchase() {
    if (lock.current) return;
    if (!quote.canPurchase) return;
    lock.current = true;
    setBusy(true);
    setMessage(undefined);
    const attempt = purchaseAttempt(
      pending,
      props,
      shop!,
      quantity,
      goodId,
    ); /* exact retained retry */
    try {
      // Persist before sending. An uncertain result must repeat the same identity and body.
      sessionStorage.setItem(key, JSON.stringify(attempt));
      setPending(attempt);
      const result = await sendSupplyPurchase(apiBaseUrl, props.company.companyId, attempt);
      sessionStorage.removeItem(key);
      setPending(undefined);
      setMessage(purchaseMessage(result, attempt));
      props.onPurchased();
      await refresh();
    } catch (error) {
      setMessage(supplyError(error));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <SupplyShopPanel
      props={props}
      shop={shop}
      quote={quote}
      quantity={quantity}
      setQuantity={setQuantity}
      goodId={goodId}
      setGoodId={setGoodId}
      pending={pending}
      message={message}
      purchase={() => void purchase()}
    />
  );
}

function purchaseAttempt(
  pending: Purchase | undefined,
  props: SupplyShopProps,
  shop: SupplyShopDto,
  quantity: number,
  goodId: SupplyGoodId,
): Purchase {
  return (
    pending ?? {
      schemaVersion: 2,
      commandId: crypto.randomUUID(),
      expectedPublicRevision: props.company.revision,
      type: 'BuySupplies',
      payload: {
        siteId: props.siteId,
        quantity,
        shopRevision: shop.revision,
        unitPriceQ: SUPPLY_GOODS[goodId].priceQ(shop),
        ...(goodId === 'RATION' ? {} : { goodId }),
      },
    }
  );
}
function supplyError(error: unknown): string {
  return shownError(error, 'Связь прервалась. Повторите эту же покупку.');
}
const isRation = (attempt: Purchase) => (attempt.payload.goodId ?? 'RATION') === 'RATION';
const boughtGoods = (attempt: Purchase) =>
  isRation(attempt)
    ? formatRations(attempt.payload.quantity)
    : // The stored attempt of this counter names one of its own goods.
      `${SUPPLY_GOODS[attempt.payload.goodId as SupplyGoodId].counted} — ${attempt.payload.quantity}`;

function purchaseMessage(result: SupplyPurchaseResult, attempt: Purchase): string {
  if (result.ok)
    return isRation(attempt)
      ? `Покупка завершена. ${formatRations(attempt.payload.quantity)} теперь в обозе.`
      : `Теперь в обозе: ${boughtGoods(attempt)}.`;
  return rejectionText[result.code] ?? 'Покупка отклонена. Данные отряда обновлены.';
}
type ShopDetailsProps = {
  readonly pending: Purchase | undefined;
  readonly props: SupplyShopProps;
  readonly shop: SupplyShopDto | undefined;
  readonly quote: SupplyQuote;
  readonly quantity: number;
  readonly setQuantity: (quantity: number) => void;
  readonly goodId: SupplyGoodId;
  readonly setGoodId: (goodId: SupplyGoodId) => void;
};
type ShopPanelProps = ShopDetailsProps & {
  readonly message: string | undefined;
  readonly purchase: () => void;
};
function SupplyShopPanel(panel: ShopPanelProps) {
  return (
    <section className="panel supply-shop" aria-label="Купить припасы">
      <p className="eyebrow">{panel.props.venueName} · припасы в дорогу</p>
      <h2 className="panel-title">Припасы в дорогу</h2>
      <p className="state-note">
        Один рацион кормит одного человека один игровой день. Медицинский набор позволяет перевязать
        раненого, ремонтный — вернуть доспеху 5 единиц прочности. Покупка сразу попадает в обоз.
      </p>
      <SupplyShopDetails {...panel} />
      <PendingPurchase attempt={panel.pending} />
      <button
        type="button"
        className="action"
        disabled={panel.quote.disabled}
        onClick={panel.purchase}
      >
        {panel.quote.buttonText}
      </button>
      {panel.message && (
        <p role="status" className="state-note">
          {panel.message}
        </p>
      )}
    </section>
  );
}
/** What a counter sells besides rations. */
const LOCAL_GOODS: Readonly<Record<string, readonly SupplyGoodId[]>> = {
  bereznyak: ['MEDICAL_UNIT'],
  'kamenny-brod': ['REPAIR_UNIT', 'MEDICAL_UNIT'],
};

function SupplyShopDetails(panel: ShopDetailsProps) {
  const shop = panel.shop;
  if (!shop) return null;
  const supplies = panel.props.holdings?.supplies;
  const local = LOCAL_GOODS[panel.props.siteId];
  const good = SUPPLY_GOODS[panel.goodId];
  const stock = good.stock(shop);
  return (
    <>
      {local && (
        <label className="supply-good">
          Товар
          <select
            value={panel.goodId}
            disabled={panel.quote.inputDisabled}
            onChange={(event) => {
              panel.setGoodId(event.target.value as SupplyGoodId);
              panel.setQuantity(1);
            }}
          >
            {(['RATION', ...local] as const).map((id) => {
              const offer = SUPPLY_GOODS[id];
              return (
                <option key={id} value={id} disabled={id !== 'RATION' && offer.stock(shop) < 1}>
                  {offer.name} · {formatCrowns(offer.priceQ(shop))} кр. · {offer.stock(shop)} шт.
                </option>
              );
            })}
          </select>
        </label>
      )}
      {panel.goodId !== 'RATION' && stock === 0 && !panel.quote.inputDisabled ? (
        <p role="status">
          {panel.goodId === 'MEDICAL_UNIT' && panel.props.herbsRemoved
            ? 'Здесь больше не продают медицинские наборы. Ищите их на базаре Каменного Брода.'
            : 'Наборов нет. Новые привезут на следующий игровой день.'}
        </p>
      ) : (
        <>
          <p>
            {formatCrowns(good.priceQ(shop))} кр. за{' '}
            {panel.goodId === 'RATION' ? 'рацион' : 'набор'} · в наличии {stock}
            {stock === 0 && '. Новые привезут на следующий игровой день'}
          </p>
          <p>У вас: {formatCrowns(shop.availableCashQ ?? '0')} кр.</p>
          {supplies && <p>{foodReserve(supplies, panel.props.travelFoodPersons)}</p>}
          <label className="supply-quantity">
            Количество {good.counted}
            <input
              type="number"
              min="1"
              max={Math.min(100, panel.quote.stock)}
              step="1"
              value={panel.quantity}
              disabled={panel.quote.inputDisabled}
              onChange={(event) => panel.setQuantity(Number(event.target.value))}
            />
          </label>
          <PurchaseTotals
            quote={panel.quote}
            people={supplies?.people ?? 0}
            travelFoodPersons={panel.props.travelFoodPersons}
          />
        </>
      )}
    </>
  );
}
function PurchaseTotals(props: {
  readonly quote: SupplyQuote;
  readonly people: number;
  readonly travelFoodPersons: number | undefined;
}) {
  if (props.quote.hideTotals) return null;
  return (
    <>
      {props.quote.goodId === 'RATION' ? (
        <p>
          Итого {formatCrowns(props.quote.costQ)} кр. · {props.quote.weight} кг
          {props.quote.days > 0 &&
            `. Прибавка ${foodDays(props.quote.days, props.people, props.travelFoodPersons)}`}
        </p>
      ) : (
        <p>
          Итого {formatCrowns(props.quote.costQ)} кр. · {props.quote.weight} кг.
        </p>
      )}
      {!props.quote.affordable && (
        <p className="travel-error">Не хватает денег. Возьмите меньше.</p>
      )}
    </>
  );
}
function PendingPurchase(props: { readonly attempt: Purchase | undefined }) {
  if (!props.attempt) return null;
  return (
    <p className="state-note">
      Вы покупали: {boughtGoods(props.attempt)}. Сначала узнаем, прошла ли покупка.
    </p>
  );
}
