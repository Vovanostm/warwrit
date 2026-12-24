/** The duchies that fight for this land, from the south and from the north. */
export const WAR_SIDES = ['zhitnoe', 'polesye'] as const;
export type WarSide = (typeof WAR_SIDES)[number];

/** How far companies moved the scales for each side during one siege. */
export type SiegeDeeds = Readonly<Record<WarSide, number>>;

export type BesiegedSiteId = 'severny-dvor' | 'tikhaya-gat' | 'kamenny-brod';

interface Siege {
  readonly siteId: BesiegedSiteId;
  /** Whose regiment comes first and takes the settlement if no company interferes. */
  readonly ahead?: WarSide;
}

/** The sieges of the war, one after another. Березняк stays out of it. */
export const SIEGES: readonly Siege[] = [
  { siteId: 'severny-dvor', ahead: 'polesye' },
  { siteId: 'tikhaya-gat', ahead: 'zhitnoe' },
  { siteId: 'kamenny-brod' },
];

const SIGNS_DAY = 16;
const WAR_DAY = 20;
const SIEGE_DAYS = 4;
const TRUCE_DAY = WAR_DAY + SIEGES.length * SIEGE_DAYS;
const PEACE_DAY = TRUCE_DAY + 4;

/** The results of the war are fresh news from the truce until this day. */
const OLD_NEWS_DAY = PEACE_DAY + 8;

const siegeDay = (index: number) => WAR_DAY + index * SIEGE_DAYS;

/** Regiments are here or still leave. Fairs and recruiters wait until they are gone. */
export const isWarOn = (today: number) => today >= WAR_DAY && today < PEACE_DAY;

export const isWarOver = (today: number) => today >= PEACE_DAY;

/** The last day whose work still tells how the war went. Later days change nothing. */
export const warDayToRemember = (today: number) => Math.min(today, PEACE_DAY - 1);

/** Everybody still speaks about how the war ended. */
export const isWarFreshNews = (today: number) => today >= TRUCE_DAY && today < OLD_NEWS_DAY;

/** From the first signs until the last siege a company may set its mind on a fight for a duchy. */
export const isWarAhead = (today: number) => today >= SIGNS_DAY && today < TRUCE_DAY;

export type WarPhase =
  | { readonly kind: 'SIGNS' | 'TRUCE'; readonly lastDay: number }
  | { readonly kind: 'SIEGE'; readonly siege: number; readonly lastDay: number };

export function warPhase(today: number): WarPhase | undefined {
  if (today < SIGNS_DAY || today >= PEACE_DAY) return undefined;
  if (today < WAR_DAY) return { kind: 'SIGNS', lastDay: WAR_DAY - 1 };
  if (today >= TRUCE_DAY) return { kind: 'TRUCE', lastDay: PEACE_DAY - 1 };
  const siege = Math.floor((today - WAR_DAY) / SIEGE_DAYS);
  return { kind: 'SIEGE', siege, lastDay: siegeDay(siege + 1) - 1 };
}

/** A parcel for one regiment, a repeat order like any other. */
interface SiegeOrder extends ReturnType<typeof siegeErrand> {
  readonly day: number;
}

/** What both sides ask for on this day of a siege. */
export function siegeOrders(today: number): readonly SiegeOrder[] {
  const phase = warPhase(today);
  if (phase?.kind !== 'SIEGE') return [];
  const { siteId } = SIEGES[phase.siege]!;
  return WAR_SIDES.map((side) => ({ ...siegeErrand(side, siteId), day: today }));
}

/** Everything that both sides have asked for since the war began. Peace forgets it. */
export function siegeOrdersUntil(today: number): readonly SiegeOrder[] {
  const days = isWarOn(today) ? today - WAR_DAY + 1 : 0;
  return Array.from({ length: days }, (_, day) => siegeOrders(WAR_DAY + day)).flat();
}

/** Local people through whom each side sends parcels to its regiment at a besieged settlement. */
const SENDERS_FOR = {
  zhitnoe: {
    'severny-dvor': 'kamenny-brod',
    'tikhaya-gat': 'kamenny-brod',
    'kamenny-brod': 'tikhaya-gat',
  },
  polesye: {
    'severny-dvor': 'bereznyak',
    'tikhaya-gat': 'severny-dvor',
    'kamenny-brod': 'severny-dvor',
  },
} as const satisfies Record<WarSide, Record<BesiegedSiteId, string>>;

export const siegeErrand = (side: WarSide, siteId: BesiegedSiteId) => ({
  from: SENDERS_FOR[side][siteId],
  to: siteId,
  side,
});

/** The siege during which a side asked for this order. */
export const siegeOfDay = (day: number): number | undefined => {
  const phase = warPhase(day);
  return phase?.kind === 'SIEGE' ? phase.siege : undefined;
};

/** How far one finished piece of work moves the scales. A won fight is worth two parcels. */
export const DEED_STEPS = { PARCEL: 1, FIGHT: 2 } as const;

/** Work that a company finished for one side. */
export interface WarDeed {
  readonly side: WarSide;
  readonly steps: number;
  /** The day of the order, which names its siege. */
  readonly askedOnDay: number;
  readonly doneOnDay: number;
}

/** The deeds of every siege. What was finished after the siege came too late for it. */
export function countSiegeDeeds(deeds: readonly WarDeed[]): readonly SiegeDeeds[] {
  const counts = SIEGES.map(() => ({ zhitnoe: 0, polesye: 0 }));
  for (const { side, steps, askedOnDay, doneOnDay } of deeds) {
    const siege = siegeOfDay(askedOnDay);
    if (siege !== undefined && doneOnDay < siegeDay(siege + 1)) counts[siege]![side] += steps;
  }
  return counts;
}

/** Who takes the settlement if nothing more is done. With equal deeds nobody does. */
export function siegeWinner(siege: number, deeds: SiegeDeeds): WarSide | undefined {
  const { ahead } = SIEGES[siege]!;
  const [south, north] = WAR_SIDES.map((side) => deeds[side] + (side === ahead ? 1 : 0));
  if (south === north) return undefined;
  return south! > north! ? 'zhitnoe' : 'polesye';
}

export interface WarSituation {
  readonly kind: 'WAR_COMES' | 'SIEGE' | 'OCCUPIED' | 'LEAVING';
  readonly siteId: BesiegedSiteId;
  readonly firstDay: number;
  readonly lastDay: number;
  /** Whose regiment holds the settlement. */
  readonly side?: WarSide;
}

/**
 * What the war does to the settlements on this day, given the deeds of every siege so far and
 * the settlements whose garrison was beaten.
 */
export function warSituations(
  today: number,
  deeds: readonly SiegeDeeds[],
  freed: ReadonlySet<string> = new Set(),
): readonly WarSituation[] {
  const phase = warPhase(today);
  if (!phase) return [];
  const besieged = phase.kind === 'SIEGE' ? phase.siege : phase.kind === 'SIGNS' ? -1 : Infinity;
  return SIEGES.flatMap(({ siteId }, index): WarSituation[] => {
    const firstDay = siegeDay(index);
    const lastDay = firstDay + SIEGE_DAYS - 1;
    if (index > besieged + 1) return [];
    if (index === besieged + 1)
      return [
        { kind: 'WAR_COMES', siteId, firstDay: firstDay - SIEGE_DAYS, lastDay: firstDay - 1 },
      ];
    if (index === besieged) return [{ kind: 'SIEGE', siteId, firstDay, lastDay }];
    const side = siegeWinner(index, deeds[index]!);
    if (!side || freed.has(siteId)) return [];
    return phase.kind === 'TRUCE'
      ? [{ kind: 'LEAVING', siteId, firstDay: TRUCE_DAY, lastDay: phase.lastDay, side }]
      : [{ kind: 'OCCUPIED', siteId, firstDay: lastDay + 1, lastDay: TRUCE_DAY - 1, side }];
  });
}

/** What people remember of a siege that is over. */
export interface PastSiege {
  readonly siteId: BesiegedSiteId;
  /** Who took the settlement. Absent when nobody did. */
  readonly winner?: WarSide;
  /** A hired company beat the garrison out of it. */
  readonly freed?: true;
}

export function pastSieges(
  today: number,
  deeds: readonly SiegeDeeds[],
  freed: ReadonlySet<string>,
): readonly PastSiege[] {
  return SIEGES.flatMap(({ siteId }, index): PastSiege[] => {
    if (today < siegeDay(index + 1)) return [];
    const winner = siegeWinner(index, deeds[index]!);
    return [{ siteId, ...(winner && { winner }), ...(freed.has(siteId) && { freed: true }) }];
  });
}
