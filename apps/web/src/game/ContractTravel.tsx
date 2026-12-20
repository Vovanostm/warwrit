import type { ComponentProps } from 'react';
import type { ContractVisitProps } from './contract-visits.js';

type TravelProps = Pick<
  ComponentProps<'button'>,
  'children' | 'className' | 'disabled' | 'aria-label'
> & {
  readonly travel: ContractVisitProps['objectiveTravel'];
  readonly siteId: string;
};

export function ContractTravel({ travel, siteId, ...button }: TravelProps) {
  if (!travel?.sites.has(siteId)) return null;
  if (travel.destination?.siteId === siteId)
    return <span className="contract-enroute">{travel.destination.progress}</span>;
  return <button type="button" {...button} onClick={() => travel.start(siteId)} />;
}
