import type { ReactNode } from 'react';
import type { RoadBandDto, WorldFreeMovementV2ResponseDto } from '@warwrit/protocol';

import { formatTickDuration } from './format.js';
import { relativePosition } from './RoadObservation.js';
import './road-band.css';

/** A map unit is 45 centimetres, and a step is 70. */
const STEPS_PER_FP = 0.64;
const steps = (distanceFp: number) =>
  Math.max(10, Math.round((distanceFp * STEPS_PER_FP) / 10) * 10);

type Band = NonNullable<RoadBandDto['band']>;

const PEACE_REASONS = {
  ESCAPE: 'Погоня отстала.',
  RETREAT: 'Отряд ушёл с места боя.',
  REFUSED: 'Вас догнали, но боя не было: отряд не готов драться. Проверьте людей и оружие.',
  RETURN: 'Есть время осмотреться.',
};

export const bandPeople = ({ count }: Pick<Band, 'count'>) =>
  count === 1 ? 'Один с топором' : count === 2 ? 'Двое с топорами' : `Люди с топорами: ${count}`;

/** The marker says without colour what these people do. */
export function bandLabel(band: Band, pursued: boolean) {
  const [chasing, walking, standing] =
    band.count === 1 ? ['идёт за вами', 'в пути', 'стоит'] : ['идут за вами', 'в пути', 'стоят'];
  const doing = pursued ? chasing : band.busy ? 'идёт бой' : band.moving ? walking : standing;
  return `${bandPeople(band)} · ${doing}`;
}

/** The band on the road in words: who, how far, and what the company can do about it. */
export function RoadBandPanel(props: {
  readonly road: RoadBandDto;
  /** World time by the last answer, moved on by the local clock. */
  readonly nowMs: number;
  readonly movement: WorldFreeMovementV2ResponseDto | null;
  readonly canOrder: boolean;
  readonly refuge: { readonly siteId: string; readonly name: string } | undefined;
  readonly message: string | undefined;
  readonly onRefuge: (siteId: string) => void;
  readonly onAttack: () => void;
  readonly loot: (instanceId: string) => ReactNode;
}) {
  const { road, movement, refuge } = props;
  const { band, pursued, attacking, truce, lastBattle } = road;
  if (road.encounterId) return null;
  const inPlace = movement?.mode === 'STATIONARY_SITE';
  const moving = movement?.mode === 'MOVING';
  const peace =
    truce && Number(truce.untilMs) > props.nowMs
      ? formatTickDuration(Number(truce.untilMs) - props.nowMs, 1)
      : undefined;

  const bearing = band && movement && relativePosition(band.point, movement.point).bearing;
  const where =
    band &&
    `${bandPeople(band)}${bearing && bearing !== 'рядом' ? ` ${bearing} от вас` : ''}, до них шагов ${steps(band.distanceFp)}.`;
  const attackable = band && !band.busy && !inPlace && !(attacking && moving);
  const orders = (attackable || (refuge && !inPlace)) && (
    <div className="road-band-orders">
      {refuge && !inPlace && (
        <button
          type="button"
          className={pursued ? 'action action-primary' : 'action'}
          disabled={!props.canOrder}
          onClick={() => props.onRefuge(refuge.siteId)}
        >
          Повернуть в поселение · {refuge.name}
        </button>
      )}
      {attackable && (
        <button
          type="button"
          className="action"
          disabled={!props.canOrder}
          onClick={props.onAttack}
        >
          Напасть первыми
        </button>
      )}
    </div>
  );
  const answer = props.message && (
    <p className="travel-error" role="alert">
      {props.message}
    </p>
  );

  if (pursued)
    return (
      <section className="road-band road-band--chase" aria-label="Погоня">
        <h3 role="alert">
          <span aria-hidden="true">! </span>За вами погоня
        </h3>
        <p>{where || 'Сейчас погоню не видно, но она не отстала.'}</p>
        <p>
          {attacking
            ? 'Встретитесь — начнётся бой.'
            : 'Догонят — начнётся бой. В поселение за вами не пойдут.'}
          {!attacking && moving && ' Можно идти дальше: иногда погоня отстаёт.'}
        </p>
        {orders}
        {answer}
      </section>
    );

  if (lastBattle)
    return (
      <section className="road-band" aria-label="После боя на дороге">
        <h3>{lastBattle.won ? 'Вы победили' : 'Бой окончен'}</h3>
        <p>
          {lastBattle.won ? 'Сегодня дорога свободна.' : 'Враг уходит.'}
          {!lastBattle.won && peace && ` Вас не тронут ещё ${peace}. Уведите отряд подальше.`}
        </p>
        {props.loot(lastBattle.instanceId)}
        {!lastBattle.won && orders}
        {answer}
      </section>
    );

  if (band)
    return (
      <section className="road-band" aria-label="Вооружённые люди на дороге">
        <h3>{band.count === 1 ? 'На дороге человек с топором' : 'На дороге вооружённые люди'}</h3>
        <p>{where}</p>
        <p>
          {band.busy
            ? 'Там уже идёт бой.'
            : attacking
              ? 'Встретитесь — начнётся бой.'
              : inPlace
                ? 'Здесь вас не тронут.'
                : peace
                  ? `${truce?.reason === 'RETURN' ? 'Есть время осмотреться: вас' : 'Вас'} не тронут ещё ${peace}, если не нападёте сами.`
                  : 'За вами пока не идут. Подойдёте ближе — заметят.'}
        </p>
        {orders}
        {answer}
      </section>
    );

  // Nobody is in sight, but the player should know why the chase ended or why it is quiet.
  if (!peace || !truce || truce.reason === 'WIN') return null;
  if (truce.reason === 'RETURN' && (!movement || inPlace)) return null;
  return (
    <section className="road-band" aria-label="Передышка на дороге">
      <p>
        {PEACE_REASONS[truce.reason]} Вас не тронут ещё {peace}.
      </p>
    </section>
  );
}
