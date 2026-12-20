import { useState } from 'react';
import type { OrdinaryContractDto } from '@warwrit/protocol';
import { lookup } from '../i18n/index.js';
import {
  issuerBuilding,
  separateLukaHandover,
  type ContractVisitProps,
  type FirstJobReading,
} from './contract-visits.js';
import { formatCrowns } from './format.js';

type Preference = 'open' | 'hidden' | 'new';

function preference(key: string): Preference {
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'open' || saved === 'hidden') return saved;
  } catch {
    // Guidance also works for the lifetime of this screen.
  }
  return 'new';
}

type JobProps = Pick<ContractVisitProps, 'onJournal' | 'onVisitIssuer'> & {
  readonly siteId: string | undefined;
  readonly travelling: boolean;
  readonly destinationSiteId: string | undefined;
  readonly job: FirstJobReading;
};

export function FirstSteps(
  props: JobProps & {
    readonly accountId: string;
    readonly companyId: string;
    readonly equipment: { name: string; item: string; open: () => void } | undefined;
    readonly retryEquipment: (() => void) | undefined;
  },
) {
  const key = `warwrit:first-steps:v1:${encodeURIComponent(props.accountId)}:${encodeURIComponent(props.companyId)}`;
  const [mode, setMode] = useState(() => preference(key));
  const open = mode === 'open';
  function toggle() {
    const next = open ? 'hidden' : 'open';
    setMode(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // No player state or commands depend on this preference.
    }
  }

  return (
    <div className="first-steps">
      <button
        id="first-steps-toggle"
        type="button"
        className="quiet-action"
        aria-expanded={open}
        onClick={toggle}
      >
        {open ? 'Скрыть' : mode === 'hidden' ? 'Продолжить подсказки' : 'Первые шаги'}
      </button>
      {open && (
        <section aria-label="Первые шаги">
          <h3 className="panel-subtitle">Первые шаги</h3>
          {props.retryEquipment ? (
            <button type="button" className="quiet-action" onClick={props.retryEquipment}>
              Не удалось проверить снаряжение. Повторить
            </button>
          ) : (
            props.equipment && (
              <>
                <p>
                  В сумке — {props.equipment.item.toLowerCase()}. Снарядите бойца до выхода. В пути
                  сменить снаряжение нельзя.
                </p>
                <button type="button" className="gear-action" onClick={props.equipment.open}>
                  К снаряжению · {props.equipment.name}
                </button>
              </>
            )
          )}
          <JobHint {...props} />
        </section>
      )}
    </div>
  );
}

function title(contract: OrdinaryContractDto) {
  return lookup(`contract.${contract.instanceId}.title`) ?? 'Поручение';
}

function currentOrder(
  contract: OrdinaryContractDto,
  travelling: boolean,
  destinationSiteId: string | undefined,
) {
  if (separateLukaHandover(contract))
    return 'Лука ещё с вами. Отнесите его к костру в Северном Дворе. За это не заплатят.';
  if (contract.yourRole === 'NONE' || contract.state === 'EXPIRED')
    return 'Платы уже не будет. Откройте журнал, чтобы закончить дело.';
  const leads = contract.steps.filter(
    (step) => !step.doneByYou && (step.blocker === null || step.blocker === 'WRONG_PLACE'),
  );
  if (leads.length > 1) return 'Загляните в журнал и сравните варианты, прежде чем действовать.';
  const step = leads[0];
  if (!step) return 'Проверьте в журнале, что мешает продолжить.';
  const label = lookup(`contract.${contract.instanceId}.step.${step.stepId}`);
  const place = !step.terrainTarget && lookup(`place.${step.location.siteId}.name`);
  const objective = label && place ? `${place} · ${label}` : label;
  let how =
    step.blocker === 'WRONG_PLACE'
      ? 'Проверьте в журнале, как добраться до цели.'
      : 'Откройте поручение и выберите действие.';
  if (travelling) {
    if (!destinationSiteId || step.terrainTarget) return objective;
    how =
      destinationSiteId === step.location.siteId
        ? 'На месте снова откройте поручение.'
        : 'Отряд идёт в другое место. Цель перехода можно сменить на карте.';
  }
  return (
    <>
      {objective && (
        <strong>
          {objective}
          <br />
        </strong>
      )}
      {how}
    </>
  );
}

function JobHint({
  job,
  siteId,
  travelling,
  destinationSiteId,
  onJournal,
  onVisitIssuer,
}: JobProps) {
  if (job === 'loading') return <p>Сверяем журнал…</p>;
  if (job === 'retry' || job === 'pending')
    return (
      <>
        <p>
          {job === 'retry'
            ? 'Не удалось прочитать журнал. Обновите поручения.'
            : 'Проверьте в журнале, принят ли прошлый приказ.'}
        </p>
        <button type="button" className="gear-action" onClick={() => onJournal()}>
          Открыть журнал
        </button>
      </>
    );
  const { active, completed, offer } = job;
  if (active) {
    return (
      <>
        <p>{currentOrder(active, travelling, destinationSiteId)}</p>
        <button type="button" className="gear-action" onClick={() => onJournal(active.instanceId)}>
          В журнале · {title(active)}
        </button>
      </>
    );
  }
  const building = offer && issuerBuilding(offer.instanceId);
  return (
    <>
      {completed && (
        <>
          <p>
            «{title(completed)}» ·{' '}
            {completed.terminalPayout === 'NO_PAYOUT'
              ? 'выполнено без оплаты.'
              : completed.completedByYou
                ? `отряд получил ${formatCrowns(completed.rewardQ)} кр. Казна указана рядом с названием компании.`
                : 'выполнено другим отрядом.'}
          </p>
          <button
            type="button"
            className="quiet-action"
            onClick={() => onJournal(completed.instanceId)}
          >
            Итоги поручения
          </button>
        </>
      )}
      {offer && building && siteId && siteId === offer.issuerLocation.siteId ? (
        <>
          <p>
            За работу предлагают {formatCrowns(offer.rewardQ)} кр. Выслушайте заказчика, прежде чем
            соглашаться.
          </p>
          <button
            type="button"
            className="gear-action"
            onClick={() => onVisitIssuer(siteId, building, offer.instanceId)}
          >
            К заказчику · {title(offer)}
          </button>
        </>
      ) : (
        <p>
          {siteId
            ? 'Откройте раздел «Место». Там собраны наводки и журнал отряда.'
            : 'В поселении откройте «Место», чтобы узнать, кто ищет наёмников.'}
        </p>
      )}
    </>
  );
}
