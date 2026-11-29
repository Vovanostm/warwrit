import { useEffect, useState } from 'react';
import type { CombatLabBattleConfig, EncounterMotionCueDto } from '@warwrit/protocol';
import type { DrawnPose } from '../combat-lab/battle-motion.js';
import { BattleView } from '../combat-lab/BattleView.js';
import type { BattlePresentationView, Unit } from '../combat-lab/battle-presentation.js';
import {
  actionLoadoutArt,
  fighterWeapons,
  fixedFighters,
  isLoadoutFighter,
  loadoutFighters,
  type FighterSkin,
} from '../combat-lab/fighter-loadouts.js';

type Weapon = NonNullable<Unit['weaponId']>;
const fighters = [...Object.entries(loadoutFighters), ...Object.entries(fixedFighters)];
const weapons = {
  'sword-shield': 'Меч и щит',
  spear: 'Копьё',
  bow: 'Лук',
  raider: 'Одноручный топор',
  'great-weapon': 'Двуручный меч',
  fists: 'Без оружия',
} satisfies Record<Weapon, string>;
const actions = {
  attack: 'Обычная атака',
  walk: 'Шаг',
  fall: 'Падение',
  defend: 'Защита',
  'take-hit': 'Попадание по бойцу',
  evade: 'Уклонение от удара',
  'shield-brace': 'Упор щитом',
  'armor-pressure': 'Удар по броне',
  'reach-thrust': 'Дальний укол',
  'aimed-shot': 'Прицельный выстрел',
  rally: 'Собраться',
} as const;
type Action = keyof typeof actions;
const equipment: Partial<Record<Action, readonly Weapon[]>> = {
  'shield-brace': ['sword-shield'],
  'armor-pressure': ['sword-shield', 'great-weapon', 'raider'],
  'reach-thrust': ['spear'],
  'aimed-shot': ['bow'],
  rally: ['sword-shield', 'spear', 'bow', 'raider', 'great-weapon'],
};
const poses = {
  attack: ['windup', 'strike', 'recover'],
  walk: ['stride-a', 'stride-b'],
  fall: ['fall'],
  defend: [],
  'take-hit': ['hit'],
  evade: ['evade'],
  'shield-brace': ['brace'],
  'armor-pressure': ['windup', 'strike'],
  'reach-thrust': ['windup', 'strike'],
  'aimed-shot': ['draw', 'release'],
  rally: ['rally'],
} as const satisfies Record<Action, readonly DrawnPose[]>;

const phaseNames = {
  windup: 'подготовка удара',
  strike: 'удар',
  recover: 'возврат в стойку',
  draw: 'натяжение тетивы',
  release: 'выстрел',
  hit: 'реакция на попадание',
  evade: 'уклонение',
  brace: 'упор щитом',
  rally: 'призыв к соратнику',
  'stride-a': 'шаг с опорой на переднюю ногу',
  'stride-b': 'перенос задней ноги',
  fall: 'падение',
} satisfies Record<DrawnPose, string>;

function framesFor(skin: FighterSkin, weapon: Weapon, action: Action) {
  const phases =
    action === 'attack' && weapon === 'bow'
      ? (['draw', 'release', 'recover'] as const)
      : poses[action];
  const technique =
    action === 'armor-pressure' || action === 'reach-thrust' || action === 'aimed-shot'
      ? action
      : undefined;
  return phases.map((pose) => {
    const basic = actionLoadoutArt(skin, weapon, pose);
    const drawing = technique ? actionLoadoutArt(skin, weapon, pose, technique) : basic;
    return { pose, dedicated: !!drawing && (!technique || drawing !== basic) };
  });
}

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
  const movements = (Object.keys(actions) as Action[]).filter(
    (id) => equipment[id]?.includes(weapon) ?? true,
  );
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
          <summary>Кадры для выбранного оружия</summary>
          <dl>
            {movements.map((id) => {
              const frames = framesFor(skin, weapon, id);
              const missing = frames.filter(({ dedicated }) => !dedicated);
              return (
                <div key={id}>
                  <dt>{actions[id]}</dt>
                  <dd>
                    {frames.length === 0
                      ? 'Общее движение'
                      : missing.length === 0
                        ? 'Все фазы нарисованы'
                        : `Дорисовать — ${missing.map(({ pose }) => phaseNames[pose]).join(', ')}`}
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
