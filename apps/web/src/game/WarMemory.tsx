import { WAR_SIDES, type PastSiegeDto, type WarMemoryDto } from '@warwrit/protocol';

import { REGIMENTS } from './regiments.js';
import { PLACES, stepsText } from './SettlementNews.js';

/** Who took a settlement, and whether anybody drove them out again. */
function outcome({ siteId, winner, freedBy }: PastSiegeDto) {
  const { taken } = PLACES[siteId]!;
  const place = taken[0]!.toUpperCase() + taken.slice(1);
  if (!winner) return `${place} не занял никто.`;
  const freed =
    freedBy === 'YOU' ? ', но вы его выбили' : freedBy ? ', но его выбил наёмный отряд' : '';
  return `${place} занял ${REGIMENTS[winner].who}${freed}.`;
}

const known = ({ pastSieges }: WarMemoryDto) => pastSieges.filter(({ siteId }) => PLACES[siteId]);

/** What everybody says about the end of the war, in any settlement. */
export function WarNews({ memory }: { readonly memory: WarMemoryDto | undefined }) {
  if (!memory?.isFreshNews) return null;
  const sieges = known(memory);
  const [south, north] = WAR_SIDES.map(
    (side) => sieges.filter(({ winner, freedBy }) => winner === side && !freedBy).length,
  );
  return (
    <section aria-label="Чем кончилась война">
      <h3 className="panel-subtitle">Чем кончилась война</h3>
      <p>
        {sieges.map(outcome).join(' ')}{' '}
        {south === north
          ? 'Ни одно герцогство не взяло верх.'
          : `Верх взяло ${south! > north! ? 'Житное' : 'Полесское'} герцогство.`}
      </p>
    </section>
  );
}

/** The war in the company book, for a company that took part in it. */
export function CompanyWar({ memory }: { readonly memory: WarMemoryDto | undefined }) {
  const sieges = memory && known(memory);
  if (!sieges?.some(({ yourSide, freedBy }) => yourSide || freedBy === 'YOU')) return null;
  return (
    <section className="supply-summary" aria-label="Война герцогств">
      <h3>Война герцогств</h3>
      {sieges.map((siege) => (
        <p key={siege.siteId}>
          {outcome(siege)}
          {siege.yourSide &&
            ` В этой осаде вы помогли ${REGIMENTS[siege.yourSide].to} на ${stepsText(siege.yourSteps ?? 0)}.`}
        </p>
      ))}
    </section>
  );
}
