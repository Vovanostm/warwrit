import type { CompanyHoldingsDto, CompanySummaryDto } from '@warwrit/protocol';
import './payroll.css';
import { lookup } from '../i18n/index.js';
import { formatCrowns, formatDailyWage } from './format.js';
import {
  payrollDeadline,
  payrollPaymentDescription,
  payrollPayeeName,
} from './payroll-presentation.js';
import { usePayroll } from './use-payroll.js';

type Props = {
  readonly accountId: string;
  readonly company: CompanySummaryDto;
  readonly holdings: CompanyHoldingsDto | undefined;
  readonly payrollSiteId?: string | null | undefined;
  readonly ticksPerDay: number;
  readonly onRefresh: () => void;
};

export function PayrollPanel(props: Props) {
  const state = usePayroll(props.accountId, props.company, props.holdings, props.onRefresh);
  const payroll = state.payroll;
  if (!payroll)
    return (
      <section className="payroll-panel" aria-label="Жалованье">
        <h3 className="panel-subtitle">Жалованье</h3>
        <p className="state-note" role="status">
          {state.message ??
            (state.fresh
              ? 'Сведения о жалованье пока недоступны.'
              : 'Загружаем сведения о жалованье…')}
        </p>
        <button
          type="button"
          className="quiet-action"
          disabled={state.busy}
          onClick={() => void state.refresh()}
        >
          Обновить сведения о жалованье
        </button>
      </section>
    );

  const pending = state.pending;
  const rate = payroll.agreedDailyWageMilli;
  const duePeople = new Set(
    payroll.claims
      .filter(
        (claim) =>
          claim.payee.kind === 'CHARACTER' &&
          BigInt(claim.dueAt) <= BigInt(payroll.atTick) &&
          (BigInt(claim.pendingQ) > 0n || BigInt(claim.unsecuredQ) > 0n),
      )
      .map((claim) => claim.payee.id),
  );
  // People in the field party carry their purse, so wages reach them where they stand.
  const absentPayees = [
    ...props.company.characters.filter((person) => !person.inFieldParty),
    ...(props.company.former ?? []),
  ].filter((person) => duePeople.has(person.characterId));
  const history = [...payroll.claims].sort((a, b) => comparePayrollHistory(a, b, props.company));
  const settled = history.filter(isSettled);
  const rows = payroll.pools.map((pool) => {
    const due = payroll.claims.filter(
      (claim) => claim.poolId === pool.poolId && BigInt(claim.dueAt) <= BigInt(payroll.atTick),
    );
    const payeeAmounts = new Map<string, { id: string; amountQ: bigint }>();
    for (const claim of due) {
      const unpaidQ = BigInt(claim.unsecuredQ);
      if (unpaidQ === 0n) continue;
      const existing = payeeAmounts.get(claim.payee.id) ?? { id: claim.payee.id, amountQ: 0n };
      existing.amountQ += unpaidQ;
      payeeAmounts.set(claim.payee.id, existing);
    }
    const dueAmountQ = due.reduce((sum, claim) => sum + BigInt(claim.unsecuredQ), 0n);
    return {
      pool,
      hasHeldWages: due.some((claim) => BigInt(claim.pendingQ) > 0n),
      dueAmountQ: dueAmountQ.toString(),
      paymentLimitQ: (dueAmountQ < BigInt(pool.spendableQ)
        ? dueAmountQ
        : BigInt(pool.spendableQ)
      ).toString(),
      payees: [...payeeAmounts.values()].filter((payee) => payee.amountQ > 0n),
    };
  });
  const canAct =
    (props.company.runStatus === 'ACTIVE' || Boolean(pending)) && state.fresh && !state.busy;
  const hasPayableClaims = rows.some(({ dueAmountQ }) => BigInt(dueAmountQ) > 0n);
  const pay = (poolId: string, amountQ: string, mode: 'DEFAULT' | 'TARGETED', payeeId?: string) =>
    void state.pay({ poolId, amountQ, mode, ...(payeeId === undefined ? {} : { payeeId }) });

  return (
    <section className="payroll-panel" aria-label="Жалованье">
      <h3 className="panel-subtitle">Жалованье</h3>
      <p className="state-note">
        {state.fresh &&
          typeof rate === 'string' &&
          /^[0-9]+$/u.test(rate) &&
          `По договору за день — ${formatDailyWage(rate)} кр. `}
        {payroll.owedQ === '0'
          ? 'Долгов по жалованью нет.'
          : `Не выдано ${formatCrowns(payroll.owedQ)} кр.`}
        {payroll.dueQ !== '0' && (
          <strong> К выплате сейчас — {formatCrowns(payroll.dueQ)} кр.</strong>
        )}
        {payroll.dueQ !== payroll.duePayableQ &&
          hasPayableClaims &&
          ` Осталось распределить ${formatCrowns(payroll.duePayableQ)} кр.`}
      </p>
      {payroll.claims.some((claim) => BigInt(claim.pendingQ) > 0n) && (
        <p className="state-note">
          Зарезервировано, но ещё не выдано:{' '}
          {formatCrowns(
            payroll.claims.reduce((sum, claim) => sum + BigInt(claim.pendingQ), 0n).toString(),
          )}{' '}
          кр.
        </p>
      )}
      {hasPayableClaims && absentPayees.length > 0 && (
        <p className="state-note">{lookup('journey.payroll.access')}</p>
      )}
      {props.payrollSiteId &&
        props.holdings?.wallets.map(({ walletId, ownerCharacterId, siteId }) => {
          if (siteId === props.payrollSiteId) return null;
          const place = siteId && lookup(`place.${siteId}.name`);
          const person = absentPayees.find((entry) => entry.characterId === ownerCharacterId);
          return place && person ? (
            <p className="state-note" key={walletId}>
              {person.name} · кошелёк в другом месте — {place}.
            </p>
          ) : null;
        })}
      {pending ? (
        <div className="payroll-pending" role="status">
          <p>
            Выплата {payrollPaymentDescription(pending, props.company)} ещё не подтверждена. Сначала
            повторите тот же приказ.
          </p>
          <button
            type="button"
            className="action"
            disabled={!canAct}
            onClick={() =>
              pay(
                pending.payload.poolId,
                pending.payload.amountQ,
                pending.payload.mode,
                pending.payload.payeeId,
              )
            }
          >
            {state.busy ? 'Проверяем выплату…' : 'Повторить эту же выплату'}
          </button>
        </div>
      ) : (
        <div className="payroll-pools">
          {rows.map(({ pool, dueAmountQ, paymentLimitQ, payees, hasHeldWages }) => {
            const wallet = props.holdings?.wallets.find(
              (entry) => entry.walletId === pool.walletId,
            );
            const poolName = wallet?.ownerCharacterId
              ? (props.company.characters.find(
                  (character) => character.characterId === wallet.ownerCharacterId,
                )?.name ?? 'Кошелёк участника')
              : 'Казна компании';
            const walletSiteId = pool.location['siteId'];
            const accessMessage = payrollAccessMessage(pool, props.payrollSiteId);
            return (
              <div className="payroll-pool" key={pool.poolId}>
                <div className="payroll-pool-head">
                  <strong>{poolName}</strong>
                  <span className="payroll-pool-balance">
                    Свободно {formatCrowns(pool.spendableQ)} кр.
                  </span>
                </div>
                {BigInt(dueAmountQ) > 0n && pool.location.kind === 'AT' && walletSiteId && (
                  <p className="state-note">
                    {lookup('journey.payroll.wallet-place').replace(
                      '{place}',
                      () => lookup(`place.${walletSiteId}.name`) ?? walletSiteId,
                    )}
                  </p>
                )}
                {BigInt(dueAmountQ) > 0n && accessMessage && (
                  <p className="state-note">{accessMessage}</p>
                )}
                {BigInt(dueAmountQ) > 0n && BigInt(paymentLimitQ) > 0n ? (
                  <>
                    <button
                      type="button"
                      className="quiet-action"
                      disabled={!canAct || Boolean(accessMessage)}
                      onClick={() => pay(pool.poolId, paymentLimitQ, 'DEFAULT')}
                    >
                      {lookup('journey.payroll.allocate').replace(
                        '{amount}',
                        formatCrowns(paymentLimitQ),
                      )}
                    </button>
                    {payees.map((payee) => {
                      const targetLimitQ =
                        payee.amountQ < BigInt(pool.spendableQ)
                          ? payee.amountQ
                          : BigInt(pool.spendableQ);
                      const name = payrollPayeeName(
                        payee.id,
                        payroll.claims.find((claim) => claim.payee.id === payee.id)?.payee.kind,
                        props.company,
                      );
                      return (
                        <div className="payroll-target" key={payee.id}>
                          <button
                            type="button"
                            className="quiet-action"
                            disabled={!canAct || Boolean(accessMessage)}
                            onClick={() =>
                              pay(pool.poolId, targetLimitQ.toString(), 'TARGETED', payee.id)
                            }
                          >
                            {lookup('journey.payroll.target')
                              .replace('{amount}', formatCrowns(targetLimitQ.toString()))
                              .replace('{name}', () => name)}
                          </button>
                        </div>
                      );
                    })}
                  </>
                ) : BigInt(dueAmountQ) > 0n ? (
                  <p className="state-note">В этом кошельке нет свободных денег для выплаты.</p>
                ) : hasHeldWages ? (
                  <p className="state-note">Деньги отложены. Жалованье ещё не выдано.</p>
                ) : (
                  <p className="state-note">Просроченного жалованья для этого кошелька нет.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
      {state.message && (
        <p className="state-note" role="status">
          {state.message}
        </p>
      )}
      {!state.fresh && (
        <button
          type="button"
          className="quiet-action"
          disabled={state.busy}
          onClick={() => void state.refresh()}
        >
          Обновить сведения о жалованье
        </button>
      )}
      <PayrollHistory
        {...props}
        label="История жалованья"
        claims={history.filter((claim) => !isSettled(claim))}
      />
      {settled.length > 0 && (
        <details>
          <summary>Выплачено раньше · {settled.length}</summary>
          <PayrollHistory {...props} label="Выплаченное жалованье" claims={settled} />
        </details>
      )}
    </section>
  );
}

function isSettled(claim: NonNullable<CompanyHoldingsDto['payroll']>['claims'][number]) {
  return BigInt(claim.pendingQ) === 0n && BigInt(claim.unsecuredQ) === 0n;
}

function PayrollHistory(
  props: Pick<Props, 'company' | 'ticksPerDay'> & {
    readonly label: string;
    readonly claims: NonNullable<CompanyHoldingsDto['payroll']>['claims'];
  },
) {
  return (
    <ul className="payroll-history" aria-label={props.label}>
      {props.claims.map((claim) => (
        <li key={claim.claimId}>
          <span>
            {payrollPayeeName(claim.payee.id, claim.payee.kind, props.company)} · срок:{' '}
            {payrollDeadline(claim.dueAt, props.ticksPerDay)}
          </span>
          <span className="payroll-history-balance">
            Выдано {formatCrowns(claim.cashPaidQ)} кр. · зарезервировано{' '}
            {formatCrowns(claim.pendingQ)} кр. · долг {formatCrowns(claim.unsecuredQ)} кр.
          </span>
        </li>
      ))}
    </ul>
  );
}

function comparePayrollHistory(
  a: NonNullable<CompanyHoldingsDto['payroll']>['claims'][number],
  b: NonNullable<CompanyHoldingsDto['payroll']>['claims'][number],
  company: CompanySummaryDto,
) {
  const aName = payrollPayeeName(a.payee.id, a.payee.kind, company);
  const bName = payrollPayeeName(b.payee.id, b.payee.kind, company);
  const byName = aName.localeCompare(bName, 'ru');
  if (byName !== 0) return byName;
  const byId = a.payee.id.localeCompare(b.payee.id, 'ru');
  if (byId !== 0) return byId;
  const aDue = BigInt(a.dueAt);
  const bDue = BigInt(b.dueAt);
  if (aDue !== bDue) return aDue > bDue ? -1 : 1;
  return a.claimId.localeCompare(b.claimId, 'ru');
}

function payrollAccessMessage(
  pool: NonNullable<CompanyHoldingsDto['payroll']>['pools'][number],
  payrollSiteId: string | null | undefined,
): string | undefined {
  if (payrollSiteId === undefined) return undefined;
  if (payrollSiteId === null)
    return 'Отряд сейчас не стоит в поселении. Для выплаты доберитесь до кошелька.';
  if (pool.location.kind !== 'AT')
    return 'Кошелёк ещё в пути. Проверьте его местонахождение после остановки.';
  const walletSiteId = pool.location['siteId'];
  if (typeof walletSiteId !== 'string')
    return 'Место кошелька пока неизвестно. Обновите «Жалованье» в «Отряде».';
  return walletSiteId !== payrollSiteId
    ? 'Отряд и кошелёк сейчас в разных поселениях. Для выплаты доберитесь до кошелька.'
    : undefined;
}
