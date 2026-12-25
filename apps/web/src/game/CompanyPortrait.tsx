import { PortraitArt } from '../combat-lab/BattleUnitCard.js';
import { companyFighterSkin } from '../combat-lab/fighter-loadouts.js';
import { portraitForFighter } from '../combat-lab/sprite-art.js';

export function CompanyPortrait({
  member,
  founder = false,
}: {
  member: Parameters<typeof companyFighterSkin>[0];
  founder?: boolean;
}) {
  const skin = companyFighterSkin(member, founder);
  return skin ? <PortraitArt art={portraitForFighter(skin)} face={1} /> : null;
}
