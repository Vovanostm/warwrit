import { techniques } from '../game/techniques.js';
import type { CombatLabHex, EncounterCommandDto, EncounterTechniqueDto } from '@warwrit/protocol';
import { BattleCost } from '../combat-lab/BattleCost.js';
import { CombatIcon, skillIcons, type CombatIconName } from '../combat-lab/CombatIcon.js';

type Intent = EncounterCommandDto['intent'];
type PrimaryIntent = Extract<Intent, { type: 'attack' | 'move' | 'defend' | 'wait' | 'retreat' }>;
type PrimaryIntentType = PrimaryIntent['type'];
type TechniqueOrder = Readonly<{
  technique: EncounterTechniqueDto;
  target: { id: string; name: string } | undefined;
}>;
type Cost = Readonly<{ actionPointCost: number; staminaCost: number }>;

export const primaryCommands: readonly Readonly<{
  label: string;
  icon: CombatIconName;
  intent: PrimaryIntentType;
}>[] = [
  { label: 'Атаковать', icon: 'attack', intent: 'attack' },
  { label: 'Переместиться', icon: 'move', intent: 'move' },
  { label: 'Защищаться', icon: 'defend', intent: 'defend' },
  { label: 'Завершить ход', icon: 'wait', intent: 'wait' },
  { label: 'Отступить', icon: 'retreat', intent: 'retreat' },
];

export function EncounterCommandDesk({
  suggestedIntent,
  techniques: orders = [],
  targetLabel,
  targetId,
  destinationLabel,
  destination,
  attackCost,
  defendCost,
  moveCost,
  moveAllowed,
  attackAllowed,
  defendAllowed,
  waitAllowed,
  retreatAllowed,
  retreatRequirement,
  retreatChoices,
  autoplayAllowed,
  fleeAllowed,
  fleeBlocked,
  surrenderAllowed,
  feedback,
  busy,
  onAct,
}: {
  readonly suggestedIntent?: PrimaryIntentType | undefined;
  /** Each known order with the figure it would be used on. */
  readonly techniques?: readonly TechniqueOrder[];
  readonly targetLabel: string;
  readonly targetId: string;
  readonly destinationLabel: string;
  readonly destination: Readonly<{ q: number; r: number }> | null;
  readonly attackCost?: Cost;
  readonly defendCost?: Cost;
  readonly moveCost?: Cost;
  readonly moveAllowed: boolean;
  readonly attackAllowed: boolean;
  readonly defendAllowed: boolean;
  readonly waitAllowed: boolean;
  readonly retreatAllowed: boolean;
  readonly retreatRequirement?: string;
  readonly retreatChoices?: {
    /** A cell without a price is out of reach this turn. */
    readonly cells: readonly (CombatLabHex & {
      readonly here: boolean;
      readonly actionPointCost?: number;
    })[];
    readonly onSelect: (hex: CombatLabHex) => void;
  };
  readonly autoplayAllowed: boolean;
  readonly fleeAllowed: boolean;
  readonly fleeBlocked?: boolean;
  readonly surrenderAllowed: boolean;
  readonly feedback?: string;
  readonly busy: boolean;
  readonly onAct: (intent: Intent) => void;
}) {
  const allowed: Record<Intent['type'], boolean> = {
    attack: attackAllowed,
    move: moveAllowed,
    defend: defendAllowed,
    wait: waitAllowed,
    retreat: retreatAllowed,
    flee: fleeAllowed,
    surrender: surrenderAllowed,
    autoplay: autoplayAllowed,
    'use-skill': orders.length > 0,
    'prepare-threat': false,
    'retarget-threat': false,
    'execute-threat': false,
  };
  const costs: Record<PrimaryIntentType, Cost | undefined> = {
    attack: attackCost,
    move: moveCost,
    defend: defendCost,
    wait: undefined,
    retreat: undefined,
  };
  const panicOrder = [];
  if (!retreatAllowed && fleeAllowed)
    panicOrder.push(
      fleeBlocked
        ? 'Путь отрезан. По приказу «Бежать» боец останется на месте и потеряет ход.'
        : '«Бежать» — попытаться уйти к выходу. Враги могут ударить вслед.',
    );
  if (surrenderAllowed) panicOrder.push('Можно сдаться.');
  const messages = [panicOrder.join(' ') || feedback, retreatRequirement].filter(Boolean);
  return (
    <section className="combat-lab-controls" aria-label="Приказы текущего участника">
      <div className="battle-command-group">
        <small>ПРИКАЗЫ · {destination ? destinationLabel : targetLabel}</small>
        <div className="combat-lab-actions">
          {primaryCommands.map((action) => (
            <PrimaryCommand
              key={action.intent}
              action={action}
              suggested={action.intent === suggestedIntent}
              reason={commandReason(busy, allowed[action.intent])}
              cost={costs[action.intent]}
              targetId={targetId}
              targetLabel={targetLabel}
              destination={destination}
              destinationLabel={destinationLabel}
              onAct={onAct}
            />
          ))}
          {orders.map((order) => (
            <TechniqueCommand key={order.technique.skillId} {...order} busy={busy} onAct={onAct} />
          ))}
        </div>
      </div>
      <div className="battle-secondary-actions" role="group" aria-label="Дополнительные приказы">
        {secondaryActions.map((action) => (
          <SecondaryCommand
            key={action.intent}
            action={action}
            reason={commandReason(busy, allowed[action.intent])}
            onAct={onAct}
          />
        ))}
      </div>
      {(messages.length > 0 || retreatChoices) && (
        <div className="battle-feedback-row" role={retreatChoices ? undefined : 'status'}>
          {messages.map((message) => (
            <p key={message} role={retreatChoices ? 'status' : undefined}>
              {message}
            </p>
          ))}
          {retreatChoices && (
            <div
              className="battle-retreat-choices"
              role="group"
              aria-label="Клетки отхода вашей стороны"
            >
              <span aria-hidden="true">К краю поля</span>
              {retreatChoices.cells.map(({ q, r, here, actionPointCost }) => (
                <button
                  key={`${q},${r}`}
                  className="battle-control"
                  type="button"
                  aria-label={`Клетка отхода (${q}, ${r})`}
                  aria-pressed={destination?.q === q && destination.r === r}
                  disabled={busy || actionPointCost === undefined}
                  onClick={() => retreatChoices.onSelect({ q, r })}
                >
                  {here
                    ? 'здесь'
                    : actionPointCost === undefined
                      ? 'далеко'
                      : `${actionPointCost} ОД`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function techniqueRefusal({ skillId, refusal, ...cost }: EncounterTechniqueDto) {
  switch (refusal) {
    case 'ACTION_POINTS':
      return `Не хватает ОД. Нужно ${cost.actionPointCost}.`;
    case 'STAMINA':
      return `Не хватает сил. Нужно ${cost.staminaCost}.`;
    case 'ALREADY_ACTIVE':
      return 'Боец уже прикрылся щитом.';
    case 'BLOCKED_LINE':
      return 'Прямую линию к цели что-то закрывает.';
    default:
      return techniques[skillId].none;
  }
}

function TechniqueCommand({
  technique,
  target,
  busy,
  onAct,
}: TechniqueOrder & { busy: boolean; onAct: (intent: Intent) => void }) {
  const { skillId, targets } = technique;
  const { name, range, effect, pick } = techniques[skillId];
  const tooltipId = `technique-tooltip-${skillId}`;
  const preview = targets.find((entry) => entry.targetId === target?.id);
  const reason = busy
    ? 'Ожидаем ответ сервера'
    : !targets.length
      ? techniqueRefusal(technique)
      : preview
        ? ''
        : pick;
  const detail =
    preview?.hitChance !== undefined
      ? ` · ${preview.hitChance}%`
      : preview?.moraleGain !== undefined
        ? ` · +${preview.moraleGain} морали`
        : '';
  const hint = reason || `${target?.name}${detail}`;
  return (
    <div className="battle-command battle-control-slot">
      <button
        type="button"
        className="battle-control battle-control--icon"
        aria-label={`${name} · ${hint}`}
        aria-disabled={!!reason}
        aria-describedby={tooltipId}
        onClick={() => {
          if (!reason && preview) onAct({ type: 'use-skill', skillId, targetId: preview.targetId });
        }}
      >
        <CombatIcon name={skillIcons[skillId]} />
      </button>
      <BattleCost cost={technique} />
      <span className="battle-command-tooltip" role="tooltip" id={tooltipId}>
        <strong>
          {name} · {hint}
        </strong>
        <span>{range}</span>
        <span>{effect}</span>
      </span>
    </div>
  );
}

const secondaryActions = [
  { intent: 'autoplay', label: 'Автобой: одно действие' },
  { intent: 'flee', label: 'Бежать' },
  { intent: 'surrender', label: 'Сдаться' },
] as const;

function commandReason(busy: boolean, allowed: boolean) {
  return busy ? 'Ожидаем ответ сервера' : allowed ? '' : 'Сейчас недоступно';
}

function PrimaryCommand({
  suggested,
  action,
  reason,
  cost,
  targetId,
  targetLabel,
  destination,
  destinationLabel,
  onAct,
}: {
  suggested: boolean;
  action: (typeof primaryCommands)[number];
  reason: string;
  cost: Cost | undefined;
  targetId: string;
  targetLabel: string;
  destination: Readonly<{ q: number; r: number }> | null;
  destinationLabel: string;
  onAct: (intent: PrimaryIntent) => void;
}) {
  const { label, icon, intent } = action;
  const command = reason ? null : primaryCommandPayload(intent, targetId, destination);
  const enabled = command !== null;
  const explainDefense = intent === 'defend' && cost !== undefined;
  return (
    <div className="battle-command battle-control-slot">
      <button
        className="battle-control battle-control--icon"
        type="button"
        aria-label={label}
        aria-describedby={explainDefense ? 'defend-tooltip' : undefined}
        data-suggested={(suggested && enabled) || undefined}
        aria-disabled={!enabled}
        onClick={() => {
          if (command !== null) onAct(command);
        }}
        title={
          explainDefense
            ? undefined
            : reason ||
              (intent === 'move' ? destinationLabel : intent === 'attack' ? targetLabel : label)
        }
        disabled={!enabled}
      >
        <CombatIcon name={icon} />
      </button>
      <span className="battle-command-label">{intent === 'move' ? destinationLabel : label}</span>
      {cost && <BattleCost cost={cost} />}
      {explainDefense && (
        <span className="battle-command-tooltip" role="tooltip" id="defend-tooltip">
          <strong>Защищаться</strong>
          <span>Боец завершит ход. До своего следующего хода он получит меньше урона.</span>
          {reason && <small>{reason}</small>}
        </span>
      )}
      {reason && <small className="battle-command-reason">{reason}</small>}
    </div>
  );
}

function primaryCommandPayload(
  intent: PrimaryIntentType,
  targetId: string,
  destination: Readonly<{ q: number; r: number }> | null,
): PrimaryIntent | null {
  if (intent === 'attack') return targetId ? { type: 'attack', targetId } : null;
  if (intent === 'move') return destination ? { type: 'move', to: destination } : null;
  return { type: intent };
}

function SecondaryCommand({
  action,
  reason,
  onAct,
}: {
  action: (typeof secondaryActions)[number];
  reason: string;
  onAct: (intent: Intent) => void;
}) {
  return (
    <button
      className="battle-control"
      type="button"
      disabled={reason.length > 0}
      title={reason || action.label}
      onClick={() => onAct({ type: action.intent })}
    >
      {action.label}
    </button>
  );
}
