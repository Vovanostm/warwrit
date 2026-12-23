import { useEffect, useState } from 'react';

import type { CompanySummaryDto, FirstHuntReadResponseDto } from '@warwrit/protocol';

import { FirstHunt } from '../FirstHunt.js';
import type { FirstHuntScope } from '../first-hunt-attempt.js';
import { localHuntNews, type ContractVisitProps } from './contract-visits.js';
import { huntDifficulty } from './hunt-advice.js';
import { HostileLootPanel } from './HostileLootPanel.js';

const REFRESH_MS = 15_000;

/** The company's own hunts, then the offers it can most likely win. */
function boardOrder({ contract }: FirstHuntReadResponseDto) {
  if (!contract || contract.yourRole !== 'NONE') return -1;
  return huntDifficulty(contract.instanceId);
}

/** Hunts after FIRST HUNT: shown where offered, and while the company takes part. */
export function HuntList(
  props: ContractVisitProps & {
    readonly scope: FirstHuntScope;
    readonly company: CompanySummaryDto;
    readonly location: string | null;
    readonly refreshKey: number;
    readonly returnedEncounterId?: string | undefined;
    readonly onUnauthorized: () => void;
    readonly onRefreshCompany: () => void;
    readonly onEncounterDiscovered: () => void;
    readonly onRewardPaid?: () => void;
  },
) {
  const [hunts, setHunts] = useState<readonly FirstHuntReadResponseDto[]>([]);
  const { onUnauthorized } = props;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch('/api/contracts/hunts', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        if (!response.ok) return;
        const body = (await response.json()) as {
          readonly schemaVersion: 1;
          readonly hunts: readonly FirstHuntReadResponseDto[];
        };
        if (!cancelled && body.schemaVersion === 1 && Array.isArray(body.hunts))
          setHunts(body.hunts);
      } catch {
        // The list is advisory; each hunt card reports its own failures.
      }
    };
    void load();
    const id = setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [onUnauthorized, props.location, props.refreshKey]);

  const raidOffered = hunts.some(
    ({ contract }) =>
      contract?.instanceId === 'ci.m1.raid-camp.01' && contract.knownState === 'OFFERED',
  );
  const news =
    props.canVisit &&
    props.company.runStatus === 'ACTIVE' &&
    localHuntNews(hunts, props.visit, props.location);
  return (
    <>
      {news && <p className="state-note">{news}</p>}
      {hunts
        .filter(
          ({ contract }) =>
            contract &&
            (contract.yourRole !== 'NONE' ||
              (contract.knownState !== 'SETTLED' &&
                contract.terms.issuerLocation.siteId === props.location)),
        )
        .sort((a, b) => boardOrder(a) - boardOrder(b))
        .map(({ contract }) => {
          if (!contract) return null;
          const scope = { ...props.scope, instanceId: contract.instanceId };
          return (
            <div className="hunt-journey" key={contract.instanceId}>
              <FirstHunt
                visit={props.visit}
                raidOffered={raidOffered}
                returnedEncounterId={props.returnedEncounterId}
                {...(props.onMillHuntChange && {
                  onMillHuntChange: props.onMillHuntChange,
                })}
                {...(props.lightPhase && { lightPhase: props.lightPhase })}
                {...(props.restingFighters && { restingFighters: props.restingFighters })}
                {...(props.objectiveTravel && { objectiveTravel: props.objectiveTravel })}
                canVisit={props.canVisit}
                {...(props.onLocalHunt ? { onLocalHunt: props.onLocalHunt } : {})}
                {...(props.renderHuntEquipment
                  ? { renderHuntEquipment: props.renderHuntEquipment }
                  : {})}
                onJournal={props.onJournal}
                onVisitIssuer={props.onVisitIssuer}
                scope={scope}
                companyRunEnded={props.company.runStatus === 'GAME_OVER'}
                location={props.location}
                onUnauthorized={props.onUnauthorized}
                refreshKey={props.refreshKey}
                onEncounterDiscovered={props.onEncounterDiscovered}
                {...(props.onRewardPaid ? { onRewardPaid: props.onRewardPaid } : {})}
              />
              {contract.terminal?.effects === 'APPLIED' && (
                <HostileLootPanel
                  key={`${props.scope.accountId}:${props.scope.companyId}:${contract.instanceId}`}
                  accountId={props.scope.accountId}
                  company={props.company}
                  instanceId={contract.instanceId}
                  refreshKey={props.refreshKey}
                  onRefresh={props.onRefreshCompany}
                  onUnauthorized={props.onUnauthorized}
                />
              )}
            </div>
          );
        })}
    </>
  );
}
