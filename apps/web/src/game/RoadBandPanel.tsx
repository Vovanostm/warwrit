import type { ReactNode } from 'react';
import type { RoadBandDto, SeenBandDto, WorldFreeMovementV2ResponseDto } from '@warwrit/protocol';

import { formatTickDuration } from './format.js';
import { bandAdviceText } from './hunt-advice.js';
import { areWolves, loneFoeText, roadFoesText, shortFoesText } from './lair-text.js';
import { mainBand } from './road-band.js';
import { relativePosition } from './RoadObservation.js';
import './road-band.css';

/** A map unit is 45 centimetres, and a step is 70. */
const STEPS_PER_FP = 0.64;
const steps = (distanceFp: number) =>
  Math.max(10, Math.round((distanceFp * STEPS_PER_FP) / 10) * 10);

const PEACE_REASONS = {
  ESCAPE: 'Погоня отстала.',
  RETREAT: 'Отряд ушёл с места боя.',
  REFUSED: 'Вас догнали, но драться не стали. Ваш отряд не готов к бою: проверьте людей и оружие.',
  RETURN: 'В дороге могут напасть. Есть время осмотреться.',
};

type LairPlace = NonNullable<NonNullable<RoadBandDto['lastBattle']>['from']>;

/** Where the beaten came from, and who wants that place rid of them. */
const LAIRS: Readonly<Record<LairPlace, readonly [where: string, payer: string]>> = {
  gate: ['Их лагерь у дороги в Березняке', 'Гордей Лапа из Каменного Брода'],
  bridge: ['Их лагерь на Караульном мосту', 'Тихон Бортник из Березняка'],
  mill: ['Их лагерь у Старой мельницы', 'Гордей Лапа из Каменного Брода'],
  tollhouse: ['Их лагерь у Пустой мытарни', 'Гордей Лапа из Каменного Брода'],
  ferry: ['Их лагерь на пристани в Тихой Гати', 'Фрол Звонарь из Тихой Гати'],
  landing: ['Их лагерь на берегу у Тихой Гати', 'Фрол Звонарь из Тихой Гати'],
  pack: ['Стая живёт на берегу у Тихой Гати', 'Фрол Звонарь из Тихой Гати'],
  stray: ['Стая живёт на берегу у Тихой Гати', 'Тихон Бортник из Березняка'],
  graves: ['Стая живёт у Братских ям', 'Фрол Звонарь из Тихой Гати'],
};
function lairText(place: LairPlace) {
  const [where, payer] = LAIRS[place];
  return `${where}, место отмечено на карте. Избавиться от ${where.startsWith('Стая') ? 'неё' : 'него'} просит ${payer}.`;
}

const isAlone = ({ foes }: SeenBandDto) => foes.length === 1 && foes[0]!.count === 1;

/** What a band does, in the same words for the map and for a screen reader. */
function bandDoing(band: SeenBandDto) {
  if (band.pursuing) return isAlone(band) ? 'идёт за вами' : 'идут за вами';
  if (band.busy) return 'идёт бой';
  if (band.moving) return 'в пути';
  return isAlone(band) ? 'стоит' : 'стоят';
}

/** The marker says without colour who they are and what they do. */
export const bandLabel = (band: SeenBandDto) => `${shortFoesText(band.foes)} · ${bandDoing(band)}`;
export const bandDescription = (band: SeenBandDto) =>
  `${roadFoesText(band.foes)} · ${bandDoing(band)}`;

/** The bands on the road in words: who, how far, and what the company can do about them. */
export function RoadBandPanel(props: {
  readonly road: RoadBandDto;
  /** World time by the last answer, moved on by the local clock. */
  readonly nowMs: number;
  readonly movement: WorldFreeMovementV2ResponseDto | null;
  readonly canOrder: boolean;
  readonly refuge: { readonly siteId: string; readonly name: string } | undefined;
  readonly message: string | undefined;
  /** Who of the company is not ready for the fight that the advice counts on. */
  readonly unready?: ReactNode;
  readonly onRefuge: (siteId: string) => void;
  readonly onAttack: (bandId: string) => void;
  readonly loot: (instanceId: string) => ReactNode;
}) {
  const { road, movement, refuge } = props;
  const { bands, pursued, truce, lastBattle, carriesParcel, leadsPeople } = road;
  if (road.encounterId) return null;
  const inPlace = movement?.mode === 'STATIONARY_SITE';
  const moving = movement?.mode === 'MOVING';
  const peace =
    truce && Number(truce.untilMs) > props.nowMs
      ? formatTickDuration(Number(truce.untilMs) - props.nowMs, 1)
      : undefined;

  const band = mainBand(road);
  const attacking = band?.attacked === true;
  const whereIs = (seen: SeenBandDto) => {
    const bearing = movement && relativePosition(seen.point, movement.point).bearing;
    const direction = bearing && bearing !== 'рядом' ? ` ${bearing} от вас` : '';
    const [they, to] = isAlone(seen) ? ['Он', 'него'] : ['Они', 'них'];
    const who = roadFoesText(seen.foes);
    const distance = `до ${to} шагов ${steps(seen.distanceFp)}`;
    if (seen.foes.length === 1) return `${who}${direction}, ${distance}.`;
    return `${who}. ${direction ? `${they}${direction}, ${distance}` : `До ${to} шагов ${steps(seen.distanceFp)}`}.`;
  };
  const where = band && whereIs(band);
  const advice = band?.advice && (
    <>
      <p>{bandAdviceText(band.advice)}</p>
      {props.unready}
    </>
  );
  const others = bands.filter((seen) => seen !== band);
  const farther = others.length > 0 && <p>Видны и другие. {others.map(whereIs).join(' ')}</p>;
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
          onClick={() => props.onAttack(band.bandId)}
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

  if (pursued) {
    // Whoever is in sight may be somebody else, while a wood hides the pursuit.
    const pursuer = band?.pursuing ? band : undefined;
    return (
      <section className="road-band road-band--chase" aria-label="Погоня">
        <h3 role="alert">
          <span aria-hidden="true">! </span>
          {pursuer?.attacked ? 'Вас заметили' : 'За вами погоня'}
        </h3>
        <p>{pursuer ? where : 'Сейчас погоню не видно, но она не отстала.'}</p>
        <p>
          {pursuer?.attacked
            ? 'Встретитесь — начнётся бой.'
            : `Догонят — начнётся бой. В поселение за вами не пойдут. Уходите от погони: дольше ${pursuer && areWolves(pursuer.foes) ? 'минуты' : carriesParcel || leadsPeople ? 'трёх минут' : 'двух минут'} гнаться не станут.`}
        </p>
        {pursuer && advice}
        {pursuer ? farther : band && <p>Видны и другие. {bands.map(whereIs).join(' ')}</p>}
        {orders}
        {answer}
      </section>
    );
  }

  if (lastBattle) {
    const { instanceId, won, from } = lastBattle;
    const wolves = instanceId.startsWith('ci.m1.band-grey-pack.');
    // Only the southern road gets other people every day.
    const daily = instanceId.startsWith('ci.m1.band-south-road.');
    return (
      <section className="road-band" aria-label="После боя">
        <h3>{won ? 'Вы победили' : 'Бой окончен'}</h3>
        <p>
          {won
            ? `${wolves ? 'Эти волки больше не нападут.' : 'Этот враг больше не нападёт.'}${daily ? ' На другой день могут прийти новые.' : ''}`
            : peace
              ? `Враг уходит. Вас не тронут ещё ${peace}. Уведите отряд подальше.`
              : 'Враг ушёл, но может вернуться. Уведите отряд подальше.'}
        </p>
        {from && <p>{lairText(from)}</p>}
        {/* The company may stay here for days, and by then others walk this road. */}
        {band && <p>{where}</p>}
        {band && farther}
        {props.loot(instanceId)}
        {(band || !won) && orders}
        {answer}
      </section>
    );
  }

  if (band) {
    const alone = isAlone(band);
    const wolves = areWolves(band.foes);
    return (
      <section className="road-band" aria-label={wolves ? 'Волки' : 'Вооружённые люди'}>
        <h3>
          {alone
            ? `Виден ${loneFoeText(band.foes)}`
            : wolves
              ? 'Видны волки'
              : 'Видны вооружённые люди'}
        </h3>
        <p>{where}</p>
        {advice}
        <p>
          {band.busy
            ? 'Там уже идёт бой.'
            : attacking
              ? 'Встретитесь — начнётся бой.'
              : inPlace
                ? 'Здесь вас не тронут.'
                : peace
                  ? `${truce?.reason === 'RETURN' ? 'Есть время осмотреться: вас' : 'Вас'} не тронут ещё ${peace}, если не нападёте сами.`
                  : (carriesParcel || leadsPeople) && !wolves
                    ? `За вами пока не идут. Но ${leadsPeople ? 'с вами люди под охраной, и вас' : 'вы везёте посылку, и её'} заметят издалека.`
                    : 'За вами пока не идут. Окажетесь ближе — могут заметить.'}
        </p>
        {farther}
        {orders}
        {answer}
      </section>
    );
  }

  // Nobody is in sight, but the player should know why the chase ended or why it is quiet.
  if (!peace || !truce || truce.reason === 'WIN') return null;
  if (truce.reason === 'RETURN' && (!movement || inPlace)) return null;
  return (
    <section className="road-band" aria-label="Передышка">
      <p>
        {PEACE_REASONS[truce.reason]}{' '}
        {inPlace
          ? `Здесь вас не тронут. В дороге не тронут ещё ${peace}.`
          : `Вас не тронут ещё ${peace}.`}
      </p>
    </section>
  );
}
