import type { FirstHuntReadResponseDto, WorldSurroundingsDto } from '@warwrit/protocol';
import { creatureArt } from '../combat-lab/creature-art.js';
import { huntTargetLabel, recognizedWolfPackId } from '../encounter/unit-label.js';
import { lookup } from '../i18n/index.js';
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

function groundFor(id: string) {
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
  if (entityId.startsWith('world.wolf.'))
    return entityId.includes('.leader.') ? 'Вожак волчьей стаи' : 'Волк';
  if (entityId.startsWith('world.beast.')) return 'Огромный зверь';
  const weapon = itemLabel(weaponItemId);
  return weapon === weaponItemId ? 'Налётчик' : `Налётчик · ${weapon.toLowerCase()}`;
}

export function nearbyKinds(observed: readonly Hostile[]) {
  const kinds = new Set(
    observed.map(({ entityId }) =>
      entityId.startsWith('world.wolf.')
        ? 'волки'
        : entityId.startsWith('world.beast.')
          ? 'огромный зверь'
          : 'налётчики',
    ),
  );
  return [...kinds].join(', ');
}

function summary(members: Hostile[]) {
  const first = members[0]!;
  if (members.length === 1) {
    const label = hostileLabel(first);
    return groundFor(first.entityId) ? label.toLowerCase() : label;
  }
  if (recognizedWolfPackId(first.entityId)) {
    const tornEar = members.some(({ entityId }) => entityId === 'world.wolf.krivonos.leader.01');
    return `${members.length} ${members.length < 5 ? 'волка' : 'волков'}${tornEar ? '. У вожака рваное ухо' : ''}`;
  }
  return `${members.length} налётчика`;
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
  const groups = new Map<ReturnType<typeof groundFor> | string, Hostile[]>();
  for (const entry of props.observed) {
    const key = groundFor(entry.entityId) ?? entry.entityId;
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
      {[...groups].map(([group, members]) => {
        const ground = typeof group === 'string' ? undefined : group;
        const id = ground?.hunt;
        const title = id && props.localHunts.has(id) && lookup(`contract.${id}.title`);
        return (
          <div className="local-group" key={id ?? members[0]!.entityId}>
            <details>
              <summary>
                {ground && <strong>{ground.where}</strong>} {summary(members)}
              </summary>
              <ul className="supplies hostiles">
                {observedRows(members).map((entry) => {
                  const art = recognizedWolfPackId(entry.entityId)
                    ? 'B001'
                    : entry.entityId === 'world.beast.old-mill.01'
                      ? 'B053'
                      : undefined;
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
                          ? `${art === 'B001' ? 'Волки' : entry.entityId.includes('.bow.') ? 'Лучники' : 'Топорники'} · ${entry.count}`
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
