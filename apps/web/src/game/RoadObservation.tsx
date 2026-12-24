import { useState } from 'react';
import type { WorldFreeMovementV2ResponseDto, WorldSurroundingsDto } from '@warwrit/protocol';

import { roadPeopleName } from './regiments.js';

type Sighting = NonNullable<WorldSurroundingsDto['roadSightings']>[number];
type Point = WorldFreeMovementV2ResponseDto['point'];

export const ROAD_SIGHT_MAX_AGE_MS = 18_000;

const bearings = [
  'к северу',
  'к северо-востоку',
  'к востоку',
  'к юго-востоку',
  'к югу',
  'к юго-западу',
  'к западу',
  'к северо-западу',
];

export function relativePosition(point: Point, observer: Point) {
  const east = (Number(point.xMicroFp) - Number(observer.xMicroFp)) / 65_536;
  const north = (Number(point.zMicroFp) - Number(observer.zMicroFp)) / 65_536;
  const distance = Math.hypot(east, north);
  const sector = Math.round((Math.atan2(east, north) * 4) / Math.PI);
  return { distance, bearing: distance < 1 ? 'рядом' : bearings[(sector + 8) % 8] };
}

// Mounted only for consecutive fresh sightings at one halt. Never estimate a future position.
function RangeChange({ at, distance }: { at: number; distance: number }) {
  const [sample, setSample] = useState({ at, distance, change: 0 });
  if (Number.isFinite(at) && sample.at !== at) {
    const gap = at - sample.at;
    setSample({
      at,
      distance,
      change: gap > 0 && gap < ROAD_SIGHT_MAX_AGE_MS ? distance - sample.distance : 0,
    });
  }
  if (Math.abs(sample.change) < 1) return null;
  return <>{sample.change < 0 ? ' · стал ближе' : ' · отошёл дальше'}</>;
}

export function RoadObservation(props: {
  sightings: readonly Sighting[];
  age: number;
  observedAt: number;
  movement: WorldFreeMovementV2ResponseDto | null;
  canOrder: boolean;
  onWalk: (xFp: number, zFp: number) => void;
}) {
  const { sightings, movement, age } = props;
  if (!sightings.length) return null;
  const halted = movement?.mode === 'STATIONARY_TERRAIN';
  const contacts = sightings.map((sighting) => ({
    ...sighting,
    position: movement?.point && relativePosition(sighting.point, movement.point),
  }));
  return (
    <section className="road-observation" aria-label="Замечены на дороге">
      <h3 className="panel-subtitle">На дороге · {age ? `${age} с назад` : 'только что'}</h3>
      {contacts.map((contact) => {
        const { id, kind, state, point, position } = contact;
        return (
          <div key={id}>
            <p>
              {roadPeopleName(contact)} {state === 'MOVING' ? 'в пути' : 'на стоянке'}
              {position && ` · ${position.bearing}`}
              {halted && position && (
                <RangeChange
                  key={movement.movementEpoch}
                  at={props.observedAt}
                  distance={position.distance}
                />
              )}
            </p>
            {halted && position && position.distance >= 1 && (
              <button
                type="button"
                className="action"
                disabled={!props.canOrder}
                onClick={() =>
                  props.onWalk(
                    Math.round(Number(point.xMicroFp) / 65_536),
                    Math.round(Number(point.zMicroFp) / 65_536),
                  )
                }
              >
                {kind === 'ARMED_GROUP'
                  ? 'К месту, где видели отряд →'
                  : 'К месту, где видели дозор →'}
              </button>
            )}
          </div>
        );
      })}
      {halted && contacts.some(({ position }) => position && position.distance >= 1) && (
        <small>
          {movement.haltedJourney && 'Новый приказ заменит прежнюю цель. '}
          Отряд остановится там, где вы заметили людей.
        </small>
      )}
    </section>
  );
}
