import type { CompanyStandingDto, OrdinaryContractDto, RenownName } from '@warwrit/protocol';
import { formatCrowns } from './format.js';

export const RENOWN_LABELS: Readonly<Record<RenownName, string>> = {
  UNKNOWN: 'Безвестные',
  HEARD_OF: 'На слуху',
  KNOWN: 'Известные',
  RESPECTED: 'Именитые',
  FAMOUS: 'Прославленные',
};

/** A company as strangers see it: what it is called and how well it is known. */
export const knownCompanyName = (company: {
  readonly companyName: string;
  readonly renown?: RenownName;
}) =>
  company.renown
    ? `${company.companyName} · ${RENOWN_LABELS[company.renown].toLowerCase()}`
    : company.companyName;

function countPoints(points: number): string {
  const form = new Intl.PluralRules('ru').select(points);
  return `${points} ${form === 'one' ? 'очко' : form === 'few' ? 'очка' : 'очков'}`;
}

/** Points, name and what the next name gives, for the owner alone. */
export function CompanyRenown(props: { readonly standing: CompanyStandingDto | undefined }) {
  const { standing } = props;
  if (!standing) return null;
  const { next, payRaisePercent } = standing;
  return (
    <section className="supply-summary" aria-label="Слава отряда">
      <h3>Слава отряда</h3>
      <p>
        <strong>{RENOWN_LABELS[standing.name]}</strong> · {countPoints(standing.points)}
      </p>
      <p>
        {payRaisePercent > 0
          ? `За ежедневные заказы на доставку вам платят на ${payRaisePercent}% больше.`
          : 'За ежедневные заказы на доставку вам платят обычную цену.'}
      </p>
      {next && (
        <p>
          Дальше — «{RENOWN_LABELS[next.name]}», нужно {countPoints(next.points)}. Тогда за доставку
          будут прибавлять {next.payRaisePercent}%.
        </p>
      )}
      <p className="state-note">
        Каждые 20 кр. награды дают очко, любая оплаченная работа — хотя бы одно. Отказ от поручения
        отнимает 2 очка, опоздание — 3. Отказ от заказа, открытого для всех, очков не отнимает.
      </p>
    </section>
  );
}

/** What this settlement remembers of the company, and what that does to its prices. */
export function SettlementMemory(props: {
  readonly standing: CompanyStandingDto | undefined;
  readonly siteId: string;
}) {
  const memory = props.standing?.settlements.find(({ siteId }) => siteId === props.siteId);
  if (!memory) return null;
  const dealings = [
    { count: memory.paid, label: 'оплачено' },
    { count: memory.abandoned, label: 'брошено' },
    { count: memory.expired, label: 'просрочено' },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, label }) => `${label} ${count}`);
  const change = memory.priceChangePercent;
  return (
    <section aria-label="Что о вас помнят">
      <h3 className="panel-subtitle">Что о вас помнят</h3>
      <p>
        {dealings.length > 0
          ? `Последние поручения местных: ${dealings.join(', ')}.`
          : 'Поручений от местных вы ещё не выполняли.'}{' '}
        {change === 0
          ? 'Припасы и найм — по обычной цене.'
          : `Припасы и найм для вас ${change > 0 ? 'дороже' : 'дешевле'} на ${Math.abs(change)}%.`}
      </p>
    </section>
  );
}

export function RenownRaise(props: { readonly contract: OrdinaryContractDto }) {
  const { renownRaiseQ } = props.contract;
  if (renownRaiseQ === undefined) return null;
  return (
    <p className="state-note">
      Плата уже включает {formatCrowns(renownRaiseQ)} кр. за славу отряда.
    </p>
  );
}
