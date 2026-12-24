import { useState } from 'react';
import type { CompanyHoldingsDto } from '@warwrit/protocol';
import './deceased-payroll.css';
import { formatCrowns } from './format.js';

/** Asks once before a fighter leaves for good. The server decides what is paid. */
export function PartingAction(props: {
  readonly characterId: string;
  readonly name: string;
  readonly holdings: CompanyHoldingsDto;
  readonly busy: boolean;
  readonly onDismiss: (characterId: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button
        type="button"
        className="quiet-action"
        aria-label={`Расстаться · ${props.name}`}
        disabled={props.busy}
        onClick={() => setAsking(true)}
      >
        Расстаться
      </button>
    );
  const { payroll } = props.holdings;
  const owedQ = (payroll?.claims ?? [])
    .filter((claim) => claim.payee.id === props.characterId)
    .reduce((sum, claim) => sum + BigInt(claim.pendingQ) + BigInt(claim.unsecuredQ), 0n);
  const purseQ = (payroll?.pools ?? []).reduce((sum, pool) => sum + BigInt(pool.spendableQ), 0n);
  return (
    <div
      className="deceased-payroll-confirm"
      role="group"
      aria-label={`Подтвердить расставание · ${props.name}`}
    >
      <p>
        {props.name} уйдёт навсегда, нанять этого человека снова не получится. Вещи отряда останутся
        в обозе.
      </p>
      <p>
        {owedQ === 0n
          ? 'Долга по жалованью нет.'
          : `Заработано и не выдано: ${formatCrowns(owedQ.toString())} кр. Выплатим при расставании.`}
        {owedQ > purseQ &&
          ` В казне только ${formatCrowns(purseQ.toString())} кр. Остаток станет долгом, выдать его можно будет только в этом поселении.`}
      </p>
      <div>
        <button
          type="button"
          className="action"
          disabled={props.busy}
          onClick={() => {
            setAsking(false);
            props.onDismiss(props.characterId);
          }}
        >
          Расстаться навсегда
        </button>
        <button type="button" className="quiet-action" onClick={() => setAsking(false)}>
          Отмена
        </button>
      </div>
    </div>
  );
}
