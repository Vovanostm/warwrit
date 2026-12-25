import type {
  SettlementSituationDto,
  SiegeDto,
  WarSideDto,
  WorldLabCartographyDto,
  WorldPointMicroFpDto,
  WorldSurroundingsDto,
} from '@warwrit/protocol';
import { WAR_SIDES } from '@warwrit/protocol';

/** The regiment of each duchy in the cases that the news and the map need. */
export const REGIMENTS: Readonly<
  Record<WarSideDto, { readonly who: string; readonly to: string; readonly patrol: string }>
> = {
  zhitnoe: { who: 'житный полк', to: 'житному полку', patrol: 'житный дозор' },
  polesye: { who: 'полесский полк', to: 'полесскому полку', patrol: 'полесский дозор' },
};

const capitalized = (text: string) => text[0]!.toUpperCase() + text.slice(1);

export const regimentName = (side: WarSideDto) => capitalized(REGIMENTS[side].who);

/** Whom the captain sees on the road. The town watch serves neither duchy. */
export function roadPeopleName({
  kind,
  side,
}: Pick<NonNullable<WorldSurroundingsDto['roadSightings']>[number], 'kind' | 'side'>) {
  if (kind === 'ARMED_GROUP') return 'Вооружённый отряд';
  return side ? capitalized(REGIMENTS[side].patrol) : 'Дозор';
}

/** A regiment that stands somewhere, as everybody hears it in the news. */
export interface StandingRegiment {
  readonly side: WarSideDto;
  readonly siteId: string;
  readonly stands: 'CAMP' | 'QUARTERS';
  readonly point: WorldPointMicroFpDto;
}

/** Tents beside a besieged settlement, and soldiers inside a taken one. */
export function standingRegiments(
  situations: readonly SettlementSituationDto[],
  siege: SiegeDto | undefined,
  known: WorldLabCartographyDto['sites'],
): readonly StandingRegiment[] {
  return situations.flatMap(({ kind, siteId, side }): readonly StandingRegiment[] => {
    // A place that is not on the player's map yet stays off it.
    const site = known.find((entry) => entry.siteId === siteId);
    if (!site) return [];
    if (kind === 'SIEGE' && siege?.siteId === siteId)
      return WAR_SIDES.map((each) => ({
        side: each,
        siteId,
        stands: 'CAMP',
        point: {
          xMicroFp: String(siege.camps[each].xFp * 65_536),
          zMicroFp: String(siege.camps[each].zFp * 65_536),
        },
      }));
    return side ? [{ side, siteId, stands: 'QUARTERS', point: site.point }] : [];
  });
}
