import type { OrdinaryContractDto } from '@warwrit/protocol';

import { escortedNames, lostPeopleText } from '../encounter/unit-label.js';

/** Who of the group still walks with the company, who does not, and where it can leave them. */
export function EscortedPeople({ contract }: { readonly contract: OrdinaryContractDto }) {
  const { escort, yourCustody, canWithdraw } = contract;
  if (!escort) return null;
  const lost = escort.people.filter((person) => person.lost).map(({ personId }) => personId);
  const leads = yourCustody.length > 0;
  return (
    <>
      {leads && <p className="contract-custody">С отрядом: {escortedNames(yourCustody)}</p>}
      {lost.length > 0 && <p className="contract-custody">{lostPeopleText(lost)}</p>}
      {leads && (
        <p className="contract-custody">
          {canWithdraw
            ? 'Если откажетесь, люди останутся в этом поселении.'
            : 'В дороге людей не бросить. Отказаться можно только в поселении.'}
        </p>
      )}
    </>
  );
}
