import type {
  FirstHuntReadResponseDto,
  LairPlaceId,
  WorldSurroundingsDto,
} from '@warwrit/protocol';
import { creatureArt } from '../combat-lab/creature-art.js';
import { beastOf } from '../encounter/beasts.js';
import {
  huntTargetLabel,
  isSoldier,
  raiderRole,
  recognizedWolfPackId,
} from '../encounter/unit-label.js';
import { lookup } from '../i18n/index.js';
import { huntTextId } from './contract-visits.js';
import { itemLabel } from './format.js';

type Hostile = WorldSurroundingsDto['observedHostiles'][number];
type HuntId = NonNullable<FirstHuntReadResponseDto['contract']>['instanceId'];

// Only recognized members of a public group can point to an existing card.
// A similar weapon, species or location alone cannot identify a hunt.
const grounds = {
  bereznyak: { hunt: 'ci.m1.wolf-trail.01', where: 'На лугу' },
  krivonos: { hunt: 'ci.m1.not-one-pack.01', where: 'На берегу' },
  'tikhaya-gat': { hunt: 'ci.m1.whose-wolves.01', where: 'У мостков' },
  sheepfold: { hunt: 'ci.m1.sheepfold.01', where: 'У овчарни' },
  beast: { hunt: 'ci.m1.mill-beast.01', where: 'Во дворе мельницы' },
  'old-mill': { hunt: 'ci.m1.raider-standard.01', where: 'Во дворе мельницы' },
  'river-camp': { hunt: 'ci.m1.river-camp.01', where: 'У пристани' },
  'raid-camp': { hunt: 'ci.m1.raid-camp.01', where: 'На берегу' },
  'toll-post': { hunt: 'ci.m1.toll-post.01', where: 'У дороги на лугу' },
} satisfies Record<string, { hunt: HuntId; where: string }>;

// Bounty foes are numbered 101-303 on the ground of an authored fight: the first digit is the bounty.
const bountyGrounds = new Map<string, { hunt: HuntId; where: string }>(
  (
    [
      ['wolf.sheepfold', 'severny-dvor', grounds.sheepfold.where],
      ['wolf.bereznyak', 'bereznyak', grounds.bereznyak.where],
      ['raider.raid-camp', 'tikhaya-gat', grounds['raid-camp'].where],
      ['raider.toll-post', 'kamenny-brod', grounds['toll-post'].where],
    ] as const
  ).flatMap(([group, site, where]) =>
    ([1, 2, 3] as const).map((number) => {
      const hunt: HuntId = `ci.m1.bounty-${site}.0${number}`;
      return [`${group}.${number}`, { hunt, where }] as const;
    }),
  ),
);

const lairGrounds: Readonly<Partial<Record<string, string>> & Record<LairPlaceId, string>> = {
  fold: grounds.sheepfold.where,
  'night-fold': grounds.sheepfold.where,
  meadow: grounds.bereznyak.where,
  landing: grounds['raid-camp'].where,
  gate: grounds['toll-post'].where,
  ferry: grounds['river-camp'].where,
  pack: grounds['tikhaya-gat'].where,
  stray: grounds.krivonos.where,
  mill: grounds['old-mill'].where,
  bridge: 'На мосту',
  redoubt: 'За насыпями',
  ruin: 'У разрушенного моста',
  graves: 'У могил',
  tollhouse: 'На дороге у будки',
  oats: 'В овсе за лугом',
  burial: 'У свежих могил',
  hives: 'У ульев за овчарней',
  'clay-bank': 'У размытых могил',
};

/** The hunt of a group. A foe knows the day its lair opened, but not how far it has grown. */
function groundFor(id: string): { readonly hunt: string; readonly where: string } | undefined {
  const lair = /^world\.[a-z]+\.lair-([a-z-]+?)(?:\.[a-z-]+)?\.(\d+)\.\d$/.exec(id);
  if (lair) {
    const where = lairGrounds[lair[1]!];
    return where === undefined ? undefined : { hunt: `ci.m1.lair-${lair[1]}.${lair[2]}.`, where };
  }
  const bounty = /^world\.(wolf|raider)\.([a-z-]+)\.(?:(?:front|bow)\.)?([1-3])0[1-3]$/.exec(id);
  if (bounty) return bountyGrounds.get(`${bounty[1]}.${bounty[2]}.${bounty[3]}`);
  const pack = recognizedWolfPackId(id);
  if (pack) return grounds[pack];
  if (id === 'world.beast.old-mill.01') return grounds.beast;
  if (/^world\.raider\.old-mill\.(front|heavy|bow)\.01$/.test(id)) return grounds['old-mill'];
  if (/^world\.raider\.toll-post\.(front|bow)\.01$/.test(id)) return grounds['toll-post'];
  if (/^world\.raider\.river-camp\.((front|heavy)\.01|bow\.0[12])$/.test(id))
    return grounds['river-camp'];
  if (/^world\.raider\.raid-camp\.(front\.0[12]|heavy\.01)$/.test(id)) return grounds['raid-camp'];
  return undefined;
}

function hostileLabel({ entityId, weaponItemId }: Hostile): string {
  const identifiedTarget = huntTargetLabel(entityId);
  if (identifiedTarget) return identifiedTarget;
  if (entityId.startsWith('world.wolf.') && entityId.includes('.leader.'))
    return 'Вожак волчьей стаи';
  const beast = beastOf(entityId);
  if (beast) return beast.one;
  if (entityId.startsWith('world.beast.')) return 'Огромный зверь';
  const weapon = itemLabel(weaponItemId);
  return weapon === weaponItemId ? 'Налётчик' : `Налётчик · ${weapon.toLowerCase()}`;
}

export function nearbyKinds(observed: readonly Hostile[]) {
  const kinds = new Set(
    observed.map(
      ({ entityId }) =>
        beastOf(entityId)?.plural.toLowerCase() ??
        (entityId.startsWith('world.beast.')
          ? 'огромный зверь'
          : isSoldier(entityId)
            ? 'солдаты'
            : 'налётчики'),
    ),
  );
  return [...kinds].join(', ');
}

const several: Readonly<Record<string, string>> = {
  bow: 'Лучники',
  heavy: 'Налётчики с двуручниками',
  veteran: 'Ветераны налётчиков',
  deserter: 'Дезертиры',
  'deserter-archer': 'Дезертиры-лучники',
};

function summary(members: Hostile[]) {
  const first = members[0]!;
  if (members.length === 1) {
    const label = hostileLabel(first);
    return groundFor(first.entityId) ? label.toLowerCase() : label;
  }
  const beast = beastOf(first.entityId);
  if (beast) {
    const tornEar = members.some(({ entityId }) => entityId === 'world.wolf.krivonos.leader.01');
    return `${members.length} ${members.length < 5 ? beast.few : beast.many}${tornEar ? '. У вожака рваное ухо' : ''}`;
  }
  const deserters = members.some(({ entityId }) => raiderRole(entityId)?.startsWith('deserter'));
  const [few, many] = deserters ? ['врага', 'врагов'] : ['налётчика', 'налётчиков'];
  return `${members.length} ${members.length < 5 ? few : many}`;
}

function observedRows(members: Hostile[]) {
  const rows: (Hostile & { count: number })[] = [];
  for (const entry of members) {
    if (entry.entityId.endsWith('.leader.01')) {
      rows.unshift({ ...entry, count: 1 });
      continue;
    }
    const row = rows.find(
      (candidate) =>
        !candidate.entityId.endsWith('.leader.01') &&
        candidate.wounded === entry.wounded &&
        hostileLabel(candidate) === hostileLabel(entry),
    );
    if (row) row.count += 1;
    else rows.push({ ...entry, count: 1 });
  }
  return rows;
}

export function LocalSightings(props: {
  readonly observed: readonly Hostile[];
  readonly localHunts: ReadonlySet<string>;
  readonly onOpen: (id: string) => void;
}) {
  if (!props.observed.length) return null;
  const groups = new Map<string, Hostile[]>();
  for (const entry of props.observed) {
    const key = groundFor(entry.entityId)?.hunt ?? entry.entityId;
    const members = groups.get(key);
    if (members) members.push(entry);
    else groups.set(key, [entry]);
  }
  return (
    <section
      id="local-sightings"
      className="local-sightings"
      aria-label="Окрестности"
      tabIndex={-1}
    >
      <h3 className="panel-subtitle panel-subtitle-danger">В окрестностях</h3>
      {[...groups].map(([key, members]) => {
        const ground = groundFor(members[0]!.entityId);
        const id =
          ground &&
          [...props.localHunts].find(
            (hunt) => hunt === ground.hunt || (key.endsWith('.') && hunt.startsWith(key)),
          );
        const title = id && lookup(`contract.${huntTextId(id)}.title`);
        return (
          <div className="local-group" key={key}>
            <details>
              <summary>
                {ground && <strong>{ground.where}</strong>} {summary(members)}
              </summary>
              <ul className="supplies hostiles">
                {observedRows(members).map((entry) => {
                  const beast = beastOf(entry.entityId);
                  const art =
                    beast?.art ??
                    (entry.entityId === 'world.beast.old-mill.01' ? 'B053' : undefined);
                  const plural = entry.count > 1;
                  return (
                    <li key={entry.entityId}>
                      {art && (
                        <img
                          className="observed-hostile-art"
                          data-art={art}
                          src={creatureArt[art].url}
                          alt=""
                        />
                      )}
                      <span>
                        {plural
                          ? `${beast?.plural ?? several[raiderRole(entry.entityId) ?? ''] ?? 'Топорники'} · ${entry.count}`
                          : hostileLabel(entry)}
                      </span>
                      <span>
                        {entry.wounded ? (plural ? 'ранены' : 'ранен') : plural ? 'целы' : 'цел'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
            {id && title && (
              <button type="button" className="quiet-action" onClick={() => props.onOpen(id)}>
                «{title}» →
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
