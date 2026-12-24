import { useEffect, useState } from 'react';

import type { CompanySummaryDto, FirstHuntReadResponseDto } from '@warwrit/protocol';

import { FirstHunt } from '../FirstHunt.js';
import type { FirstHuntScope } from '../first-hunt-attempt.js';
import { huntSeries, localHuntNews, type ContractVisitProps } from './contract-visits.js';
import { huntDifficulty } from './hunt-advice.js';
import { HostileLootPanel } from './HostileLootPanel.js';

const REFRESH_MS = 15_000;

/** The company's own hunts, then the offers it can most likely win, then old results. */
function boardOrder({ contract }: FirstHuntReadResponseDto) {
  const over = contract?.knownState === 'SETTLED' || contract?.knownState === 'EXPIRED';
  if (over && (contract.lair || contract.heavy)) return Number.MAX_SAFE_INTEGER;
  if (
    !contract ||
    contract.yourRole !== 'NONE' ||
    contract.lair?.takenOver ||
    contract.startedWithoutYou
  )
    return -1;
  return huntDifficulty(contract);
}

/**
 * A lair can be taken at its payer or on the spot, and won back from anywhere. A helper that was
 * left behind reads about it wherever it is.
 */
function isOffered(
  { knownState, terms, lair, startedWithoutYou }: NonNullable<FirstHuntReadResponseDto['contract']>,
  location: string | null,
) {
  return (
    knownState !== 'SETTLED' &&
    (terms.issuerLocation.siteId === location ||
      startedWithoutYou === true ||
      (lair !== undefined &&
        (lair.takenOver === true || terms.objectiveLocation.siteId === location)))
  );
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
  const [replaced, setReplaced] = useState<{ readonly series: string; readonly notice: string }>();
  const [reloads, setReloads] = useState(0);
  const { onUnauthorized } = props;

  useEffect(() => setReplaced(undefined), [props.location]);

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
  }, [onUnauthorized, props.location, props.refreshKey, reloads]);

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
            contract && (contract.yourRole !== 'NONE' || isOffered(contract, props.location)),
        )
        .sort((a, b) => boardOrder(a) - boardOrder(b))
        .map(({ contract }) => {
          if (!contract) return null;
          const scope = { ...props.scope, instanceId: contract.instanceId };
          const series = huntSeries(contract.instanceId);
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
                {...(props.campaignClock && { campaignClock: props.campaignClock })}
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
                notice={replaced?.series === series ? replaced.notice : undefined}
                onReplaced={(notice) => {
                  if (notice) setReplaced({ series, notice });
                  setReloads((count) => count + 1);
                }}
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
