import { useEffect, useState } from 'react';
import type { CombatLabBattleConfig, EncounterMotionCueDto } from '@warwrit/protocol';
import { BattleView } from '../combat-lab/BattleView.js';
import { downloadFile } from '../combat-lab/field-downloads.js';
import type { BattlePresentationView, Unit } from '../combat-lab/battle-presentation.js';
import {
  fighterWeapons,
  fixedFighters,
  isLoadoutFighter,
  loadoutFighters,
  type FighterSkin,
} from '../combat-lab/fighter-loadouts.js';
import {
  actions,
  availableActions,
  fighters,
  framesFor,
  missingFrameManifest,
  missingReadyFrameManifest,
  phaseName,
  weapons,
  type Action,
} from './fighter-frame-coverage.js';

type Weapon = NonNullable<Unit['weaponId']>;

function downloadQueue(
  filename: string,
  manifest: ReturnType<typeof missingFrameManifest | typeof missingReadyFrameManifest>,
) {
  downloadFile(
    new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
    filename,
  );
}

const missingReady = missingReadyFrameManifest();

const fighter = 'preview-fighter';
const target = 'preview-target';
const pool = { current: 80, maximum: 80 };
const start = { q: 3, r: 5 };
const destination = { q: start.q + 1, r: start.r };

function cueFor(action: Action): EncounterMotionCueDto {
  switch (action) {
    case 'walk':
      return { kind: 'move', unitId: fighter, path: [start, destination] };
    case 'fall':
      return { kind: 'fall', unitId: fighter };
    case 'defend':
    case 'shield-brace':
      return { kind: 'gesture', unitId: fighter, targetId: fighter, action };
    case 'take-hit':
    case 'evade':
      return { kind: 'attack', unitId: target, targetId: fighter, hit: action === 'take-hit' };
    case 'rally':
      return { kind: 'gesture', unitId: fighter, targetId: target, action };
    default:
      return {
        kind: 'attack',
        unitId: fighter,
        targetId: target,
        hit: true,
        ...(action !== 'attack' && { skillId: action }),
      };
  }
}

export function FighterAnimationPreview({ map }: { readonly map: CombatLabBattleConfig['map'] }) {
  const [skin, setSkin] = useState<FighterSkin>('W01');
  const [weapon, setWeapon] = useState<Weapon>('sword-shield');
  const [action, setAction] = useState<Action>('attack');
  const [playback, setPlayback] = useState<{
    readonly revision: number;
    readonly phase: 'ready' | 'resetting' | 'played';
  }>({ revision: 0, phase: 'ready' });
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (playback.phase !== 'resetting') return;
    const frame = requestAnimationFrame(() =>
      setPlayback({ revision: playback.revision + 1, phase: 'played' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [playback]);

  const details = isLoadoutFighter(skin) ? loadoutFighters[skin] : fixedFighters[skin];
  const gear = fighterWeapons(skin);
  const movements = availableActions(weapon);
  const close =
    action === 'take-hit' || action === 'evade' || action === 'fall' || action === 'rally';
  const distance = close
    ? 1
    : action === 'aimed-shot' || action === 'reach-thrust' || action === 'walk'
      ? 2
      : weapon === 'bow'
        ? 3
        : 1;
  const otherSkin = skin === 'W01S' ? 'W01F' : 'W01S';
  const played = playback.phase === 'played';
  const fallen = played && action === 'fall';
  const view: BattlePresentationView = {
    sceneKey: `animation-preview:${skin}:${weapon}:${distance}:${action === 'rally'}`,
    label: 'Просмотр анимации',
    sceneEnvironment: 'old-mill',
    frameAllUnits: true,
    controlledSideId: 'human',
    controlledUnitIds: [fighter],
    viewerSideKnown: true,
    viewRevision: playback.revision,
    ...(played && { motion: [cueFor(action)] }),
    status: 'active',
    round: 1,
    map: { tiles: map.tiles, hexes: map.tiles, blocked: map.tiles.filter((tile) => tile.blocked) },
    units: [
      {
        id: fighter,
        name: details.name,
        fighterSkin: skin,
        profileId: skin,
        weaponId: weapon,
        sideId: 'human',
        visualKind: 'human',
        status: fallen ? 'dead' : 'active',
        position: played && action === 'walk' ? destination : start,
        pools: { health: action === 'fall' ? { ...pool, current: fallen ? 0 : 1 } : pool },
      },
      {
        id: target,
        name: loadoutFighters[otherSkin].name,
        fighterSkin: otherSkin,
        weaponId: 'sword-shield',
        sideId: action === 'rally' ? 'human' : 'opponent',
        visualKind: 'human',
        status: 'active',
        position: { q: start.q + distance, r: start.r },
        pools: { health: pool },
      },
    ],
    initiativeOrder: [fighter, target],
    activation: { id: 'preview-activation', actorId: fighter },
  };
  const reset = () => {
    setPlayback({ revision: 0, phase: 'ready' });
    setSelected(null);
  };
  return (
    <section className="fighter-animation-preview" aria-label="Предпросмотр спрайтов">
      <div className="playground-controls fighter-animation-controls">
        <label>
          Боец{' '}
          <select
            value={skin}
            onChange={(event) => {
              const next = event.target.value as FighterSkin;
              setSkin(next);
              setWeapon(
                (isLoadoutFighter(next) ? loadoutFighters[next] : fixedFighters[next]).weapon,
              );
              setAction('attack');
              reset();
            }}
          >
            {fighters.map(([id, fighter]) => (
              <option key={id} value={id}>
                {fighter.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Оружие{' '}
          <select
            value={weapon}
            disabled={gear.length === 1}
            onChange={(event) => {
              setWeapon(event.target.value as Weapon);
              setAction('attack');
              reset();
            }}
          >
            {gear.map((id) => (
              <option key={id} value={id}>
                {'weaponName' in details
                  ? details.weaponName
                  : skin === 'W08' && id === 'bow'
                    ? 'Арбалет'
                    : weapons[id]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Движение{' '}
          <select
            value={action}
            onChange={(event) => {
              setAction(event.target.value as Action);
              reset();
            }}
          >
            {movements.map((id) => (
              <option key={id} value={id}>
                {actions[id]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={playback.phase === 'resetting'}
          onClick={() => {
            const needsReset = played && (action === 'walk' || action === 'fall');
            setPlayback(({ revision }) => ({
              revision: revision + 1,
              phase: needsReset ? 'resetting' : 'played',
            }));
          }}
        >
          Проиграть анимацию
        </button>
        <details className="fighter-animation-coverage">
          <summary>Кадры для художников</summary>
          <p>
            В списке указаны точные имена отсутствующих файлов для всех бойцов, комплектов и
            доступных им движений.
          </p>
          <button
            type="button"
            onClick={() =>
              downloadQueue('warwrit-missing-fighter-frames.json', missingFrameManifest())
            }
          >
            Скачать список недостающих кадров
          </button>
          {missingReady.groups.length > 0 ? (
            <button
              type="button"
              onClick={() => downloadQueue('warwrit-missing-ready-stances.json', missingReady)}
            >
              Скачать список недостающих стоек ({missingReady.groups.length})
            </button>
          ) : (
            <p>Все стойки для нового оружия готовы.</p>
          )}
          <dl>
            {movements.map((id) => {
              const frames = framesFor(skin, weapon, id);
              const missing = frames.filter(({ dedicated }) => !dedicated);
              return (
                <div key={id}>
                  <dt>{actions[id]}</dt>
                  <dd>
                    {missing.length === 0
                      ? 'Все фазы нарисованы'
                      : `Дорисовать — ${missing.map(({ pose }) => phaseName(pose, skin)).join(', ')}`}
                  </dd>
                </div>
              );
            })}
          </dl>
        </details>
      </div>
      <div className="playground-scene combat-lab">
        <BattleView
          view={view}
          selectedUnitId={selected}
          selectedHex={null}
          onSelectUnit={setSelected}
          onSelectHex={() => {}}
        />
      </div>
    </section>
  );
}
