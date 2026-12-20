import { useEffect, useRef, useState } from 'react';
import {
  type CompanyHoldingsDto,
  type CompanySummaryDto,
  type SupplyShopDto,
} from '@warwrit/protocol';
import { foodDays, foodReserve, formatCrowns, formatRations } from './format.js';
import { readSupplyPurchaseAttempt } from './supply-purchase-attempt.js';
import {
  sendSupplyPurchase,
  supplyPurchaseQuote,
  type SupplyPurchaseAttempt as Purchase,
  type SupplyPurchaseResult,
  type SupplyQuote,
} from './supply-purchase.js';

const apiBaseUrl = import.meta.env['VITE_API_BASE_URL'] ?? '/api';
const rejectionText: Record<string, string> = {
  STALE_REVISION:
    'Запас или состояние отряда изменились. Данные обновлены — выберите покупку снова.',
  INSUFFICIENT_FUNDS: 'Недостаточно свободного золота.',
  CAPACITY: 'Обоз перегружен. Купите меньше товара.',
  OUT_OF_STOCK: 'У торговца не хватает товара. Проверьте, сколько осталось.',
  CONTACT_OR_ACCESS_REQUIRED: 'Отряд должен находиться в этом поселении.',
  INSUFFICIENT_ITEMS:
    'Запасов не хватило на прошедшие дни. Новые пайки нельзя выдать задним числом. Деньги остались у отряда.',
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
  const [goodId, setGoodId] = useState<'RATION' | 'MEDICAL_UNIT'>('RATION');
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
    let active = true;
    setGoodId('RATION');
    setQuantity(10);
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
  }, [props.siteId]);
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
  goodId: 'RATION' | 'MEDICAL_UNIT',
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
        ...(goodId === 'MEDICAL_UNIT' ? { goodId } : {}),
      },
    }
  );
}
function supplyError(error: unknown): string {
  return error instanceof Error ? error.message : 'Связь прервалась. Повторите эту же покупку.';
}
function purchaseMessage(result: SupplyPurchaseResult, attempt: Purchase): string {
  if (result.ok)
    return attempt.payload.goodId === 'MEDICAL_UNIT'
      ? `В обоз добавлены медицинские наборы · ${attempt.payload.quantity} шт.`
      : `Покупка завершена. ${formatRations(attempt.payload.quantity)} теперь в обозе.`;
  return rejectionText[result.code] ?? 'Покупка отклонена. Данные отряда обновлены.';
}
type ShopDetailsProps = {
  readonly pending: Purchase | undefined;
  readonly props: SupplyShopProps;
  readonly shop: SupplyShopDto | undefined;
  readonly quote: SupplyQuote;
  readonly quantity: number;
  readonly setQuantity: (quantity: number) => void;
  readonly goodId: 'RATION' | 'MEDICAL_UNIT';
  readonly setGoodId: (goodId: 'RATION' | 'MEDICAL_UNIT') => void;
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
        раненого. Покупка сразу попадает в обоз.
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
function SupplyShopDetails(panel: ShopDetailsProps) {
  const shop = panel.shop;
  if (!shop) return null;
  const supplies = panel.props.holdings?.supplies;
  const medicalStock = shop.herbalistMedicalUnits;
  return (
    <>
      {panel.props.siteId === 'bereznyak' && (
        <label className="supply-good">
          Товар
          <select
            value={panel.goodId}
            disabled={panel.quote.inputDisabled}
            onChange={(event) => {
              panel.setGoodId(event.target.value as 'RATION' | 'MEDICAL_UNIT');
              panel.setQuantity(1);
            }}
          >
            <option value="RATION">
              Рацион · {formatCrowns(shop.rationPriceQ)} кр. · {shop.rations} шт.
            </option>
            <option value="MEDICAL_UNIT" disabled={medicalStock < 1}>
              Медицинский набор · {formatCrowns(shop.medicalUnitPriceQ)} кр. · {medicalStock} шт.
            </option>
          </select>
        </label>
      )}
      {panel.goodId === 'MEDICAL_UNIT' && medicalStock === 0 && !panel.quote.inputDisabled ? (
        <p role="status">Наборов нет. Можно купить рационы.</p>
      ) : (
        <>
          <p>
            {panel.goodId === 'RATION'
              ? `${formatCrowns(shop.rationPriceQ)} кр. за рацион · в наличии ${shop.rations}`
              : `${formatCrowns(shop.medicalUnitPriceQ)} кр. за набор · в наличии ${medicalStock}`}
          </p>
          <p>Доступное золото: {formatCrowns(shop.availableCashQ ?? '0')} кр.</p>
          {supplies && <p>{foodReserve(supplies, panel.props.travelFoodPersons)}</p>}
          {supplies?.elapsedShortfall && !panel.pending && (
            <p className="person-warning">Новые пайки нельзя выдать задним числом.</p>
          )}
          <label className="supply-quantity">
            Количество {panel.goodId === 'RATION' ? 'рационов' : 'медицинских наборов'}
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
        <p className="travel-error">Недостаточно золота — уменьшите количество.</p>
      )}
    </>
  );
}
function PendingPurchase(props: { readonly attempt: Purchase | undefined }) {
  if (!props.attempt) return null;
  return (
    <p className="state-note">
      Незавершённая покупка:{' '}
      {props.attempt.payload.goodId === 'MEDICAL_UNIT'
        ? `медицинские наборы, ${props.attempt.payload.quantity} шт`
        : formatRations(props.attempt.payload.quantity)}
      . Сначала уточним её результат.
    </p>
  );
}
