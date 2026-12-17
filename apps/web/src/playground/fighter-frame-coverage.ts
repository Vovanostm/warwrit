import {
  actionLoadoutArt,
  fighterWeapons,
  fixedFighters,
  isLoadoutFighter,
  loadoutFighters,
  loadoutWeapons,
  type FighterSkin,
} from '../combat-lab/fighter-loadouts.js';
import type { DrawnPose } from '../combat-lab/battle-motion.js';
import type { Unit } from '../combat-lab/battle-presentation.js';

type Weapon = NonNullable<Unit['weaponId']>;
export type FrameResolver = typeof actionLoadoutArt;
export const fighters = [...Object.entries(loadoutFighters), ...Object.entries(fixedFighters)] as [
  FighterSkin,
  { readonly name: string; readonly weapon: Weapon; readonly weaponName?: string },
][];

export const weapons = {
  'sword-shield': 'Меч и щит',
  spear: 'Копьё',
  bow: 'Лук',
  raider: 'Одноручный топор',
  'great-weapon': 'Двуручный меч',
  fists: 'Без оружия',
} satisfies Record<Weapon, string>;

export const actions = {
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
export type Action = keyof typeof actions;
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
  defend: ['guard'],
  'take-hit': ['hit'],
  evade: ['evade'],
  'shield-brace': ['brace'],
  'armor-pressure': ['windup', 'strike'],
  'reach-thrust': ['windup', 'strike'],
  'aimed-shot': ['draw', 'release'],
  rally: ['rally'],
} as const satisfies Record<Action, readonly DrawnPose[]>;

export function availableActions(weapon: Weapon): Action[] {
  return (Object.keys(actions) as Action[]).filter((id) => equipment[id]?.includes(weapon) ?? true);
}

function techniqueFor(action: Action) {
  return action === 'armor-pressure' || action === 'reach-thrust' || action === 'aimed-shot'
    ? action
    : undefined;
}

function expectedFrameId(skin: FighterSkin, weapon: Weapon, pose: DrawnPose, technique?: Action) {
  const weaponName = skin.startsWith('B') ? 'natural' : weapon;
  return `${skin}-${weaponName}-${technique ? `${technique}-` : ''}${pose}`;
}

export function framesFor(
  skin: FighterSkin,
  weapon: Weapon,
  action: Action,
  resolveArt: FrameResolver = actionLoadoutArt,
) {
  const technique = techniqueFor(action);
  const phases =
    action === 'attack' && weapon === 'bow'
      ? (['draw', 'release', 'recover'] as const)
      : poses[action];
  return phases.map((pose) => {
    const basic = resolveArt(skin, weapon, pose);
    const drawing = technique ? resolveArt(skin, weapon, pose, technique) : basic;
    const dedicated = !!drawing && (!technique || drawing !== basic);
    const missingFrameIds = dedicated
      ? []
      : technique
        ? [
            ...(!basic ? [expectedFrameId(skin, weapon, pose)] : []),
            expectedFrameId(skin, weapon, pose, technique),
          ]
        : [expectedFrameId(skin, weapon, pose)];
    return { pose, dedicated, missingFrameIds, ...(technique && { technique }) };
  });
}

export type MissingFrameManifest = {
  readonly schemaVersion: 1;
  readonly groups: readonly {
    readonly fighter: { readonly id: FighterSkin; readonly name: string };
    readonly weapon: { readonly id: Weapon; readonly name: string };
    readonly missingFrames: readonly {
      readonly id: string;
      readonly fileName: string;
      readonly uses: readonly {
        readonly action: Action;
        readonly pose: DrawnPose;
        readonly technique?: Action;
      }[];
    }[];
  }[];
};

export function missingFrameManifest(
  resolveArt: FrameResolver = actionLoadoutArt,
): MissingFrameManifest {
  const groups: MissingFrameManifest['groups'][number][] = [];
  for (const [fighterId, fighter] of fighters) {
    for (const weapon of fighterWeapons(fighterId)) {
      const missing = new Map<string, { action: Action; pose: DrawnPose; technique?: Action }[]>();
      for (const action of availableActions(weapon)) {
        for (const frame of framesFor(fighterId, weapon, action, resolveArt)) {
          for (const id of frame.missingFrameIds) {
            const uses = missing.get(id) ?? [];
            const use = {
              action,
              pose: frame.pose,
              ...(frame.technique && { technique: frame.technique }),
            };
            uses.push(use);
            missing.set(id, uses);
          }
        }
      }
      if (missing.size === 0) continue;
      const weaponName =
        fighter.weaponName ??
        (fighterId === 'W08' && weapon === 'bow' ? 'Арбалет' : weapons[weapon]);
      groups.push({
        fighter: { id: fighterId, name: fighter.name },
        weapon: { id: weapon, name: weaponName },
        missingFrames: [...missing].map(([id, uses]) => ({ id, fileName: `${id}.webp`, uses })),
      });
    }
  }
  return { schemaVersion: 1, groups };
}

export function missingReadyFrameManifest() {
  const groups = fighters.flatMap(([fighterId, fighter]) => {
    if (!isLoadoutFighter(fighterId)) return [];
    const available = fighterWeapons(fighterId);
    return loadoutWeapons
      .filter((weapon) => !available.includes(weapon))
      .map((weapon) => {
        const id = `${fighterId}-${weapon}-ready`;
        return {
          fighter: { id: fighterId, name: fighter.name },
          weapon: { id: weapon, name: weapons[weapon] },
          missingFrames: [
            { id, fileName: `${id}.webp`, uses: [{ action: 'loadout', pose: 'ready' }] },
          ],
        };
      });
  });
  return { schemaVersion: 1 as const, groups };
}

export function phaseName(pose: DrawnPose, skin: FighterSkin) {
  if (pose === 'draw' && skin === 'W08') return 'взведение арбалета';
  return {
    windup: 'подготовка удара',
    strike: 'удар',
    'low-strike': 'удар по низкой цели',
    recover: 'возврат в стойку',
    draw: 'натяжение тетивы',
    release: 'выстрел',
    hit: 'реакция на попадание',
    evade: 'уклонение',
    guard: 'стойка в защите',
    brace: 'упор щитом',
    rally: 'призыв к соратнику',
    'stride-a': 'шаг с опорой на переднюю ногу',
    'stride-b': 'перенос задней ноги',
    fall: 'падение',
  }[pose];
}
