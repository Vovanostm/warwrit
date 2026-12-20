import { formatStamina } from '../game/format.js';
import { techniques } from '../game/techniques.js';
import type { CombatLabHex, CombatLabSkillId } from '@warwrit/protocol';
import { lethalRoute, type BattlePresentationView, type Unit } from './battle-presentation.js';
import { Icon } from './BattleUnitCard.js';
import { battleUnitMarker } from './battle-framing.js';
import { damageRange, poolLabels } from './battle-hud-format.js';
import { combatSkillReasonText } from './controller.js';
import { hexDistance } from './hex-distance.js';

function attackBudgetHint(view: BattlePresentationView, actor: Unit, move?: Props['forecastMove']) {
  const cost = view.ordinaryAttackCost;
  const ap = view.activation?.actionPoints?.current;
  const stamina = actor.pools.stamina?.current;
  if (!cost || ap === undefined || stamina === undefined) return undefined;
  const leftAP = ap - (move?.actionPointCost ?? 0);
  const leftStamina = stamina - (move?.staminaCost ?? 0);
  const shortAP = leftAP < cost.actionPointCost;
  const shortStamina = leftStamina < cost.staminaCost;
  if (!shortAP && !shortStamina) return undefined;
  const resources = (points: number, strength: number) =>
    [shortAP && `${points} ОД`, shortStamina && formatStamina(strength)]
      .filter(Boolean)
      .join(' и ');
  const required = resources(cost.actionPointCost, cost.staminaCost);
  const available = resources(leftAP, leftStamina);
  return `Для удара нужно ${required}. ${move ? 'Останется' : 'Есть'} ${available}.`;
}

function attackHint(view: BattlePresentationView, actor: Unit, target: Unit) {
  const reach = actor.weaponReach;
  if (!reach || target.status !== 'active' || actor.sideId === target.sideId) return undefined;
  const distance = hexDistance(actor.position, target.position);
  if (distance > reach.maximumRange) return 'Слишком далеко. Подойдите ближе.';
  if (
    distance >= reach.minimumRange &&
    (actor.weaponId === 'bow' || actor.weaponId === 'spear') &&
    !reach.cells.some(({ q, r }) => q === target.position.q && r === target.position.r)
  )
    return 'Линия до цели перекрыта. Смените позицию.';
  return attackBudgetHint(view, actor);
}

interface Props {
  view: BattlePresentationView;
  blockedCell: CombatLabHex | undefined;
  selectedSkillId: CombatLabSkillId | null;
  forecastSkill: NonNullable<BattlePresentationView['skillPreview']>[number] | undefined;
  forecastAttack: NonNullable<BattlePresentationView['attackPreview']>[number] | undefined;
  forecastMove: NonNullable<BattlePresentationView['movementPreview']>[number] | undefined;
  target: Unit | undefined;
  attackId: string | null | undefined;
  remainingAP: number | undefined;
  activeActor: Unit | undefined;
}
export function BattleForecast({
  view,
  blockedCell,
  selectedSkillId,
  forecastSkill,
  forecastAttack,
  forecastMove,
  target,
  attackId,
  remainingAP,
  activeActor,
}: Props) {
  const positionHint =
    view.status === 'active' &&
    view.attackPreview &&
    activeActor &&
    !activeActor.panicking &&
    view.controlledUnitIds.includes(activeActor.id) &&
    target &&
    !forecastAttack &&
    !forecastMove &&
    !selectedSkillId &&
    !blockedCell &&
    attackHint(view, activeActor, target);
  return (
    <>
      {positionHint && (
        <aside
          className="battle-target-forecast battle-position-hint"
          aria-label="Почему нельзя атаковать"
        >
          <p className="battle-forecast-heading">Обычная атака · {target.name ?? attackId}</p>
          <p>{positionHint}</p>
        </aside>
      )}
      {view.status === 'active' && blockedCell && !selectedSkillId && (
        <aside className="battle-target-forecast" aria-label="Непроходимая клетка">
          <p className="battle-forecast-heading">
            Завал · клетка {blockedCell.q}, {blockedCell.r}
          </p>
          <p>
            <strong>Непроходимо</strong>
          </p>
          <small>Выберите соседнюю свободную клетку</small>
        </aside>
      )}
      <SkillForecast view={view} forecastSkill={forecastSkill} />
      {(forecastAttack || forecastMove) && (
        <aside
          className={`battle-target-forecast ${forecastMove ? 'battle-move-forecast' : 'battle-attack-forecast'}`}
          aria-label="Предпросмотр действия"
        >
          {forecastAttack && (
            <p className="battle-forecast-heading">Обычная атака · {target?.name ?? attackId}</p>
          )}
          <AttackDetails forecastAttack={forecastAttack} target={target} />
          <MoveDetails
            forecastMove={forecastMove}
            view={view}
            remainingAP={remainingAP}
            activeActor={activeActor}
          />
          {forecastAttack && (
            <footer>
              <span>ПКМ — атаковать</span>
              <b>
                {forecastAttack.actionPointCost} ОД · {formatStamina(forecastAttack.staminaCost)}
              </b>
            </footer>
          )}
          {forecastMove && <small>ПКМ — идти</small>}
        </aside>
      )}
    </>
  );
}

function AttackDetails({ forecastAttack, target }: Pick<Props, 'forecastAttack' | 'target'>) {
  if (!forecastAttack) return null;
  const { hitChance, damage } = forecastAttack;
  return (
    <div className="battle-attack-summary">
      <div
        className="battle-chance-ring"
        style={{ background: `conic-gradient(#785424 ${hitChance}%, #ac9878 0)` }}
      >
        <strong aria-label={`Шанс попадания ${hitChance}%`}>{hitChance}%</strong>
      </div>
      {damage ? (
        <table className="battle-damage-channels" aria-label="Урон при попадании">
          <thead>
            <tr>
              <td />
              <th scope="col">Сейчас</th>
              <th scope="col">Урон</th>
            </tr>
          </thead>
          <tbody>
            {(['health', 'armor'] as const).map((key) => (
              <tr key={key}>
                <th scope="row">
                  <Icon name={key} />
                  {poolLabels[key]}
                </th>
                <td>{target?.pools[key]?.current ?? '—'}</td>
                <td>
                  <strong>{damageRange(damage[key])}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <span>Ожидаемый урон недоступен</span>
      )}
    </div>
  );
}

function routeEnemy(view: BattlePresentationView, unit: Unit | undefined) {
  if (!unit?.name) return 'Противник';
  const marker = battleUnitMarker(view.units, unit.id);
  return (
    <span className="battle-route-enemy">
      <span className="battle-route-mark" role="img" aria-label={`Метка ${marker}`}>
        {marker}
      </span>
      {unit.name}
    </span>
  );
}

function followUpHint(
  view: BattlePresentationView,
  actor: Unit | undefined,
  move: NonNullable<Props['forecastMove']>,
) {
  if (!move.attackAffordableAfter)
    return (actor && attackBudgetHint(view, actor, move)) ?? 'После перехода удар недоступен.';
  if (!move.attackTargetIdsAfter) return 'На удар хватит ОД и сил.';
  if (!move.attackTargetIdsAfter.length) return 'С этой клетки врага не достать.';
  const targets = move.attackTargetIdsAfter.map((id) => view.units.find((unit) => unit.id === id));
  if (targets.some((target) => !target?.name)) return 'На удар хватит ОД и сил.';
  return (
    <>
      В пределах удара —{' '}
      {targets.map((target, index) => (
        <span key={target?.id}>
          {index > 0 && ', '}
          {routeEnemy(view, target)}
        </span>
      ))}
      .
    </>
  );
}

function defenseBudgetHint(
  cost: BattlePresentationView['defendCost'],
  move: NonNullable<Props['forecastMove']>,
  remainingAP: number | undefined,
  stamina: number | undefined,
) {
  if (!cost || remainingAP === undefined || stamina === undefined) return null;
  if (move.attackAffordableAfter && move.attackTargetIdsAfter?.length !== 0) return null;
  const shortAP = remainingAP < cost.actionPointCost;
  const tired = stamina - move.staminaCost < cost.staminaCost;
  if (!shortAP && !tired) return ' На защиту хватит.';
  if (shortAP && tired) return ' На защиту не хватит ОД и сил.';
  return shortAP ? ' На защиту не хватит ОД.' : ' На защиту не хватит сил.';
}

type Reaction = NonNullable<NonNullable<Props['forecastMove']>['reactions']>[number];

function ReactionDamage({ damage }: Pick<Reaction, 'damage'>) {
  return (
    <span className="battle-reaction-damage">
      {(['health', 'armor'] as const).map((key) => (
        <span key={key} aria-label={`${poolLabels[key]} −${damageRange(damage[key])}`} role="img">
          <Icon name={key} />
          {damageRange(damage[key])}
        </span>
      ))}
    </span>
  );
}

function MoveDetails({
  forecastMove,
  view,
  remainingAP,
  activeActor,
}: Pick<Props, 'forecastMove' | 'view' | 'remainingAP' | 'activeActor'>) {
  const strikes = forecastMove?.reactions;
  const attacker = (id: string) =>
    routeEnemy(
      view,
      view.units.find((unit) => unit.id === id),
    );
  const lethal = forecastMove && lethalRoute(forecastMove, activeActor?.pools.health?.current);
  const canBraceFirst =
    !lethal &&
    forecastMove &&
    !!strikes?.length &&
    view.afterBrace &&
    view.afterBrace.actionPoints >= forecastMove.actionPointCost &&
    view.afterBrace.stamina >= forecastMove.staminaCost;
  return (
    <>
      {' '}
      {forecastMove && (
        <>
          <div className="battle-move-ap">
            <span>Путь</span>
            <strong>
              {forecastMove.actionPointCost} ОД · {formatStamina(forecastMove.staminaCost)}
            </strong>
          </div>
          {(lethal || (forecastMove.fireDamage ?? 0) > 0) && (
            <p className="battle-danger-warning">
              {lethal
                ? 'Боец погибнет на пути и не достигнет клетки.'
                : `Огонь: −${forecastMove.fireDamage} здоровья.`}
            </p>
          )}
          {strikes?.length ? (
            <div className="battle-danger-warning">
              <strong>
                {strikes.length === 1 ? 'Свободный удар' : `Удары при отходе · ${strikes.length}`}
              </strong>
              {strikes.map(({ attackerId, hitChance, damage }, index) => (
                <p key={attackerId} className="battle-reaction">
                  <span>
                    {attacker(attackerId)} · {index > 0 && '≈'}
                    {hitChance}%
                  </span>
                  {strikes.length === 1 && <ReactionDamage damage={damage} />}
                </p>
              ))}
            </div>
          ) : forecastMove.reactionCount ? (
            <div className="battle-danger-warning">
              <strong>Свободных ударов при отходе — {forecastMove.reactionCount}</strong>
            </div>
          ) : null}
          {canBraceFirst && (
            <p className="battle-follow-up">
              «{techniques['shield-brace'].name}» до шага смягчит удар.
            </p>
          )}
          {!lethal && forecastMove.attackAffordableAfter !== undefined && (
            <p className="battle-follow-up">
              {canBraceFirst && <strong>Без приёма · </strong>}
              {followUpHint(view, activeActor, forecastMove)}
              {defenseBudgetHint(
                view.defendCost,
                forecastMove,
                remainingAP,
                activeActor?.pools.stamina?.current,
              )}
            </p>
          )}
          {strikes && strikes.length > 1 && (
            <>
              <strong>Урон при попадании</strong>
              {strikes.map(({ attackerId, damage }) => (
                <p key={attackerId} className="battle-reaction">
                  <span>{attacker(attackerId)}</span>
                  <ReactionDamage damage={damage} />
                </p>
              ))}
            </>
          )}
          {!lethal && !!strikes?.length && (
            <small>
              {strikes.length === 1 && 'Урон указан при попадании. '}
              Если боец выживет, он продолжит путь.
              {strikes.length > 1 &&
                ' После первого удара может измениться шанс попадания. Повреждённая броня защитит хуже.'}
            </small>
          )}
          {view.activation?.actionPoints?.maximum !== undefined && (
            <div
              className="battle-move-pips"
              aria-label={
                remainingAP === undefined
                  ? `Будет потрачено ${forecastMove.actionPointCost} ОД`
                  : `Будет потрачено ${forecastMove.actionPointCost} ОД, останется ${remainingAP} из ${view.activation.actionPoints.maximum}`
              }
            >
              {Array.from({ length: view.activation.actionPoints.maximum }, (_, index) => (
                <i
                  key={index}
                  data-ap={
                    index < forecastMove.actionPointCost
                      ? 'spent'
                      : index < (view.activation?.actionPoints?.current ?? 0)
                        ? 'remaining'
                        : 'empty'
                  }
                />
              ))}
            </div>
          )}
          <p className="battle-path">
            {forecastMove.path.length}{' '}
            {forecastMove.path.length === 1
              ? 'клетка'
              : forecastMove.path.length < 5
                ? 'клетки'
                : 'клеток'}
            {remainingAP !== undefined && <span>останется {remainingAP} ОД</span>}
          </p>
          <TerrainRouteDetails view={view} forecastMove={forecastMove} activeActor={activeActor} />
        </>
      )}
    </>
  );
}

function TerrainRouteDetails({
  view,
  forecastMove,
  activeActor,
}: Pick<Props, 'view' | 'forecastMove' | 'activeActor'>) {
  if (!forecastMove || !activeActor) return null;

  const tileAt = (hex: CombatLabHex) =>
    view.map.tiles?.find((tile) => tile.q === hex.q && tile.r === hex.r);
  const start = activeActor.position;
  const startTile = tileAt(start);
  let previousHeight = startTile?.height ?? 0;
  let climbs = 0;
  let mudCrossings = 0;

  for (const [index, hex] of forecastMove.path.entries()) {
    if (index === 0 && hex.q === start.q && hex.r === start.r) continue;
    const tile = tileAt(hex);
    const height = tile?.height ?? 0;
    if (height > previousHeight) climbs += 1;
    if (tile?.terrain === 'mud') mudCrossings += 1;
    previousHeight = height;
  }

  const destinationHeight = tileAt(forecastMove.to)?.height ?? 0;
  if (!climbs && !mudCrossings && !destinationHeight && !startTile?.height) return null;
  return (
    <p className="battle-path-terrain">
      Высота {destinationHeight}
      {climbs > 0 && ` · подъёмы ×${climbs}`}
      {mudCrossings > 0 && ` · грязь ×${mudCrossings}`}
    </p>
  );
}

function SkillForecast({ view, forecastSkill }: Pick<Props, 'view' | 'forecastSkill'>) {
  return (
    <>
      {' '}
      {forecastSkill && (
        <aside className="battle-target-forecast" aria-label="Предпросмотр приёма">
          <p className="battle-forecast-heading">
            {forecastSkill.name} · ранг {forecastSkill.rank}
          </p>
          <strong>
            {view.units.find((unit) => unit.id === forecastSkill.targetId)?.name ??
              forecastSkill.targetId}
          </strong>
          {forecastSkill.hitChance !== undefined && <p>Попадание {forecastSkill.hitChance}%</p>}
          {forecastSkill.damage && (
            <p>
              Здоровье {damageRange(forecastSkill.damage.health)} · броня{' '}
              {damageRange(forecastSkill.damage.armor)}
            </p>
          )}
          {forecastSkill.moraleGain !== undefined && <p>Мораль +{forecastSkill.moraleGain}</p>}
          {forecastSkill.damageReductionPercent !== undefined && (
            <p>Сила входящего удара −{forecastSkill.damageReductionPercent}%</p>
          )}
          <p>
            {forecastSkill.actionPointCost} ОД · {formatStamina(forecastSkill.staminaCost)}
          </p>
          <small>
            {forecastSkill.legal
              ? 'ПКМ — применить приём'
              : combatSkillReasonText(forecastSkill.reason)}
          </small>
        </aside>
      )}
    </>
  );
}
