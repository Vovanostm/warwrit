import type {
  CompanyGoalId,
  CompanyStandingDto,
  HuntHeavyOrderDto,
  RenownName,
} from '@warwrit/protocol';
import { formatCrowns } from './format.js';
import { goalNickname } from './goals.js';
import { OTHER_SIDE_TEXT } from './use-ordinary-contract-board.js';

const RENOWN_LABELS: Readonly<Record<RenownName, string>> = {
  UNKNOWN: 'Безвестные',
  HEARD_OF: 'На слуху',
  KNOWN: 'Известные',
  RESPECTED: 'Именитые',
  FAMOUS: 'Прославленные',
};

/** A company as strangers see it: its name, the nickname of its last goal and its renown. */
export const knownCompanyName = (company: {
  readonly companyName: string;
  readonly renown?: RenownName;
  readonly goalId?: CompanyGoalId;
}) => {
  const { companyName, renown, goalId } = company;
  const name = goalId ? `${companyName} «${goalNickname(goalId)}»` : companyName;
  return renown ? `${name} · ${RENOWN_LABELS[renown].toLowerCase()}` : name;
};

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
          ? `За ежедневные доставки${standing.name === 'HEARD_OF' ? '' : ' и личные боевые заказы'} вам платят на ${payRaisePercent}% больше.`
          : 'За ежедневные заказы на доставку вам платят обычную цену.'}
      </p>
      {next && (
        <p>
          Дальше — «{RENOWN_LABELS[next.name]}», нужно {countPoints(next.points)}. Тогда за такую
          работу будут прибавлять {next.payRaisePercent}%.
          {next.name === 'KNOWN' &&
            ' В Каменном Броде и Тихой Гати вам начнут давать личные боевые заказы.'}
        </p>
      )}
      <p className="state-note">
        Каждые 20 кр. награды дают очко, любая оплаченная работа — хотя бы одно. Отказ от поручения
        отнимает 2 очка, опоздание — 3. Отказ от заказа, открытого для всех, очков не отнимает.
        Достигнутая цель отряда приносит от 5 до 20 очков.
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
          ? 'На цены это не влияет.'
          : `Товары и найм для вас ${change > 0 ? 'дороже' : 'дешевле'} на ${Math.abs(change)}%.`}
      </p>
    </section>
  );
}

export function RenownRaise({ raiseQ }: { readonly raiseQ: string | undefined }) {
  if (raiseQ === undefined) return null;
  return (
    <p className="state-note">Плата уже включает {formatCrowns(raiseQ)} кр. за славу отряда.</p>
  );
}

/** What a company lacks before a payer gives it a personal battle order. */
export function heavyOrderRefusal(refusal: NonNullable<HuntHeavyOrderDto['refusal']>): string {
  if (refusal.kind === 'OTHER_SIDE') return OTHER_SIDE_TEXT;
  return refusal.kind === 'RENOWN'
    ? `Такую работу дают только известным отрядам. Нужно ${countPoints(refusal.needed)} славы, у вас ${refusal.points}. Их приносит любая оплаченная работа.`
    : 'Вы слишком часто подводили здешних заказчиков. Чтобы получить такую работу, сначала выполните здесь обычные заказы.';
}
