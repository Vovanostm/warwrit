import type { CombatLabEvent } from '@warwrit/protocol';
import type { BattlePresentationView, Unit } from './battle-presentation.js';
const statusLabels = {
  active: 'В строю',
  dead: 'Погиб',
  retreated: 'Отступил',
  surrendered: 'Сдался',
};
const femaleStatus = {
  active: 'В строю',
  dead: 'Погибла',
  retreated: 'Отступила',
  surrendered: 'Сдалась',
};
/** Until the battle ends nobody knows which of our fallen will be found alive. */
export function unitStatus(
  view: Pick<BattlePresentationView, 'status' | 'controlledSideId'>,
  {
    status,
    sex,
    survived,
    sideId,
    eaten,
  }: Pick<Unit, 'status' | 'sex' | 'survived' | 'sideId' | 'eaten'>,
) {
  if (survived) return sex === 'female' ? 'Выжила' : 'Выжил';
  if (status === 'dead' && view.status === 'active' && sideId === view.controlledSideId && !eaten)
    return sex === 'female' ? 'Упала' : 'Упал';
  return (sex === 'female' ? femaleStatus : statusLabels)[status];
}
export const poolLabels = {
  health: 'Здоровье',
  armor: 'Броня',
  stamina: 'Силы',
  morale: 'Мораль',
};

/** Side numbering stays fixed as manual sandbox control passes between sides. */
export function battleSideLabel(view: BattlePresentationView, sideId: string): string {
  const sideIds = view.sides?.map((side) => side.id) ?? [
    ...new Set(view.units.map((unit) => unit.sideId)),
  ];
  const index = sideIds.indexOf(sideId);
  if (sideIds.length > 2 || view.viewerSideKnown === false)
    return index < 0 ? 'Сторона' : `Сторона ${index + 1}`;
  return sideId === view.controlledSideId ? 'Союзник' : 'Противник';
}

export function battlefieldGateLabels(view: BattlePresentationView) {
  const { fieldExits, sides } = view;
  if (!fieldExits) return [];
  return (['human', 'opponent'] as const).map((flank) => {
    const gate = fieldExits[flank];
    const owners =
      sides && sides.length > 2
        ? sides
            .filter((side) =>
              side.retreatHexes?.some(({ q, r }) =>
                gate.hexes.some((hex) => hex.q === q && hex.r === r),
              ),
            )
            .map((side) => battleSideLabel(view, side.id))
        : [flank === 'human' ? 'Левый отряд' : 'Правый отряд'];
    return {
      ...gate,
      label: owners.length ? `${owners.join(' / ')} · ${gate.name}` : gate.name,
    };
  });
}

const eventLabels: Record<string, string> = {
  'battle.started': 'Бой начался',
  'round.started': 'Новый раунд',
  'activation.started': 'Ход бойца',
  'activation.ended': 'Активация завершена',
  'unit.moved': 'Перемещение',
  'attack.resolved': 'Атака',
  'unit.damaged': 'Получен урон',
  'unit.fire-damaged': 'Урон от огня',
  'unit.wounded': 'Ранение',
  'unit.defended': 'Защита',
  'unit.pushed': 'Отброшен ударом с разбега',
  'unit.fed': 'Ест тело',
  'threat.prepared': 'Готовит тяжёлый удар',
  'threat.retargeted': 'Изменил цель тяжёлого удара',
  'threat.cancelled': 'Тяжёлый удар отменён',
  'threat.executed': 'Тяжёлый удар',
  'unit.morale-changed': 'Изменилась мораль',
  'battle.resolved': 'Бой завершён',
};

export const damageRange = ({
  minimum,
  maximum,
}: {
  readonly minimum: number;
  readonly maximum: number;
}) => (minimum === maximum ? `${minimum}` : `${minimum}–${maximum}`);

type Event = CombatLabEvent;
function logUnitName(view: BattlePresentationView, id: string | null): string | undefined {
  const unit = view.units.find((candidate) => candidate.id === id);
  return unit?.name ?? unit?.id;
}
function eventSubject(view: BattlePresentationView, event: Event): string | undefined {
  const actor = logUnitName(view, event.unitId);
  const target = logUnitName(view, event.targetId);
  if ((event.type === 'attack.resolved' || event.type === 'unit.fed') && actor && target)
    return `${actor} → ${target}`;
  if (event.type.startsWith('threat.')) {
    return `${actor ?? 'Тварь'}${target ? ` → ${target}` : ''}`;
  }
  return target ?? actor;
}
const skillNames: Record<string, string> = {
  'shield-brace': 'Упор щитом',
  'armor-pressure': 'Удар по броне',
  'reach-thrust': 'Дальний укол',
  'aimed-shot': 'Прицельный выстрел',
  rally: 'Собраться',
};
function eventSkill(view: BattlePresentationView, event: Event): string {
  const skill = view.skills?.find((candidate) => candidate.skillId === event.skillId);
  const name = skill?.name ?? skillNames[event.skillId ?? ''] ?? 'Приём';
  const actor = logUnitName(view, event.unitId) ?? 'Боец';
  const rank = event.rank ? ` · ранг ${event.rank}` : '';
  return `${actor} применяет «${name}»${rank}${event.moraleGain ? ` · мораль +${event.moraleGain}` : ''}`;
}
function eventOutcome(event: Event): string {
  if (event.type !== 'attack.resolved') return '';
  if (event.hit === true) return ' · попадание';
  return event.hit === false ? ' · промах' : '';
}
function eventDamage(event: Event): string {
  const health = event.healthDamage ? ` · здоровье −${event.healthDamage}` : '';
  const armor = event.armorDamage ? ` · броня −${event.armorDamage}` : '';
  return health + armor;
}
const departures: Partial<Record<Event['type'], Unit['status']>> = {
  'unit.died': 'dead',
  'unit.retreated': 'retreated',
  'unit.surrendered': 'surrendered',
};
export function eventText(view: BattlePresentationView, event: Event): string {
  if (event.type === 'skill.used') return eventSkill(view, event);
  const departure = departures[event.type];
  if (departure) {
    const unit = view.units.find(({ id }) => id === event.unitId);
    if (!unit) return statusLabels[departure];
    const label = unit.survived
      ? unit.sex === 'female'
        ? 'Упала без сознания'
        : 'Упал без сознания'
      : unitStatus(view, { ...unit, status: departure });
    return `${label} · ${unit.name ?? unit.id}`;
  }
  const subject = eventSubject(view, event);
  return `${eventLabels[event.type] ?? 'Событие'}${subject ? ` · ${subject}` : ''}${eventOutcome(event)}${eventDamage(event)}`;
}
