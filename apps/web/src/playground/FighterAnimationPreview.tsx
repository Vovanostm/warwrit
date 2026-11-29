import { useEffect, useState } from 'react';
import type { CombatLabBattleConfig, EncounterMotionCueDto } from '@warwrit/protocol';
import type { DrawnPose } from '../combat-lab/battle-motion.js';
import { BattleView } from '../combat-lab/BattleView.js';
import type { BattlePresentationView, Unit } from '../combat-lab/battle-presentation.js';
import {
  actionLoadoutArt,
  fighterSkinNames,
  fixedFighter,
  fixedFighters,
  isLoadoutFighter,
  type FighterSkin,
} from '../combat-lab/fighter-loadouts.js';

type Weapon = NonNullable<Unit['weaponId']>;
const fighters = [
  ...Object.entries(fighterSkinNames),
  ...Object.entries(fixedFighters).map(([id, details]) => [id, details.name] as const),
];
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
function hasAuthoredMotion(skin: FighterSkin, weapon: Weapon, action: Action): boolean {
  const has = (pose: DrawnPose) => !!actionLoadoutArt(skin, weapon, pose);
  switch (action) {
    case 'attack':
      return weapon === 'bow' ? has('draw') && has('release') : has('windup') && has('strike');
    case 'walk':
      return has('stride-a') && has('stride-b');
    case 'fall':
    case 'evade':
    case 'rally':
      return has(action);
    case 'take-hit':
      return has('hit');
    case 'shield-brace':
      return has('brace');
    case 'armor-pressure':
    case 'reach-thrust':
    case 'aimed-shot': {
      const pose = action === 'aimed-shot' ? 'release' : 'strike';
      const dedicated = actionLoadoutArt(skin, weapon, pose, action);
      return !!dedicated && dedicated !== actionLoadoutArt(skin, weapon, pose);
    }
    case 'defend':
      return false;
  }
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

  const specialist = fixedFighter(skin);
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
  const hasDrawnMotion = hasAuthoredMotion(skin, weapon, action);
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
        name: isLoadoutFighter(skin) ? fighterSkinNames[skin] : fixedFighters[skin].name,
        fighterSkin: skin,
        ...((specialist || skin === 'W08') && { profileId: skin }),
        weaponId: weapon,
        sideId: 'human',
        visualKind: 'human',
        status: fallen ? 'dead' : 'active',
        position: played && action === 'walk' ? destination : start,
        pools: { health: action === 'fall' ? { ...pool, current: fallen ? 0 : 1 } : pool },
      },
      {
        id: target,
        name: fighterSkinNames[otherSkin],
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
              const fixed = fixedFighter(next);
              if (fixed) {
                setWeapon(fixed.weapon);
                setAction('attack');
              } else if (next === 'W05F' || next === 'W08') {
                setWeapon('bow');
                setAction('attack');
              }
              reset();
            }}
          >
            {fighters.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Оружие{' '}
          <select
            value={weapon}
            disabled={specialist !== undefined}
            onChange={(event) => {
              setWeapon(event.target.value as Weapon);
              setAction('attack');
              reset();
            }}
          >
            {(specialist
              ? [[specialist.weapon, specialist.weaponName]]
              : Object.entries(weapons)
            ).map(([id, label]) => (
              <option key={id} value={id}>
                {skin === 'W08' && id === 'bow' ? 'Арбалет' : label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Движение{' '}
          <select
            value={action}
            onChange={(event) => {
              const next = event.target.value as Action;
              setAction(next);
              const allowed = equipment[next];
              if (allowed && !allowed.includes(weapon)) setWeapon(allowed[0]!);
              reset();
            }}
          >
            {Object.entries(actions).map(([id, label]) => (
              <option
                key={id}
                value={id}
                disabled={
                  specialist && equipment[id as Action]?.includes(specialist.weapon) === false
                }
              >
                {label}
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
      </div>
      <div className="playground-scene combat-lab">
        <BattleView
          view={view}
          selectedUnitId={selected}
          selectedHex={null}
          onSelectUnit={setSelected}
          onSelectHex={() => {}}
        >
          <p>
            {hasDrawnMotion
              ? 'Есть отдельные рисунки для этого движения.'
              : 'Движение пока использует общие рисунки бойца.'}
          </p>
        </BattleView>
      </div>
    </section>
  );
}
