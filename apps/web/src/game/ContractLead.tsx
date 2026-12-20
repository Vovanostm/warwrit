import type { ReactNode } from 'react';
import {
  contractCardId,
  issuerBuilding,
  issuerVenue,
  type ContractVisitProps,
} from './contract-visits.js';
import { formatCrowns } from './format.js';

type LeadProps = Pick<ContractVisitProps, 'canVisit' | 'onVisitIssuer'> & {
  readonly instanceId: string;
  readonly siteId: string;
  readonly title: string;
  readonly issuer: string | undefined;
  readonly rewardQ: string | undefined;
  readonly detail?: ReactNode;
  readonly children?: ReactNode;
  readonly closed?: boolean;
  readonly focusable?: boolean;
};

export function ContractLead(props: LeadProps) {
  const { instanceId, title, issuer } = props;
  const building = issuerBuilding(instanceId);
  return (
    <article
      {...(props.focusable && { id: contractCardId(instanceId), tabIndex: -1 })}
      className="contract-card contract-lead"
      aria-label={title}
    >
      <header>
        <h4>{title}</h4>
        {props.rewardQ !== undefined && (
          <span className="contract-reward">{formatCrowns(props.rewardQ)} кр.</span>
        )}
      </header>
      {issuer && <p className="contract-issuer">{issuer}</p>}
      {props.detail && <p className="lead-detail">{props.detail}</p>}
      {props.children}
      <footer>
        <span>{issuerVenue(instanceId)}</span>
        {building && !props.closed && (
          <button
            type="button"
            className="quiet-action"
            aria-label={`Поговорить → «${title}»`}
            disabled={!props.canVisit}
            onClick={() => props.onVisitIssuer(props.siteId, building, instanceId)}
          >
            Поговорить →
          </button>
        )}
      </footer>
    </article>
  );
}
