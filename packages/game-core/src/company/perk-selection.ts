import { COMPANY_CATALOGUE, RETIRED_PERK_IDS, type CompanyCatalogue } from './definitions.js';
import { perkOrder } from './perk-effects.js';
import { skillLevel } from './skill-progress.js';
import {
  companyMember,
  event,
  person,
  replacePerson,
  requireLifecycle,
} from './lifecycle-state.js';
import type {
  CommandOf,
  LifecycleChange,
  LifecycleContext,
  LifecycleState,
} from './lifecycle-types.js';

function perkDefinition(perkId: string) {
  const perk = COMPANY_CATALOGUE.perks.find((entry) => entry.id === perkId);
  requireLifecycle(perk, 'INVALID_ARGUMENT');
  return perk;
}

type Perk = CompanyCatalogue['perks'][number];
const sameTier = (a: Perk, b: Perk) => a.skillId === b.skillId && a.milestone === b.milestone;
/** An order learned anywhere, or a standing bonus shared by levels 5 and 15 of one skill. */
function sameLesson(a: Perk, b: Perk): boolean {
  if (perkOrder(a.id) || perkOrder(b.id)) return perkOrder(a.id) === perkOrder(b.id);
  return (
    a.skillId === b.skillId &&
    [a, b].every(({ milestone }) => milestone === 5 || milestone === 15) &&
    a.effect.attribute === b.effect.attribute &&
    a.effect.value === b.effect.value
  );
}

/**
 * The tree one fighter can still read: held choices, plus current options that would teach
 * something new. A held retired choice closes its tier. Levels are not checked here.
 */
export function fighterPerkTree(heldIds: readonly string[]): readonly Perk[] {
  const held = heldIds.map(perkDefinition);
  return COMPANY_CATALOGUE.perks.filter((perk) => {
    if (held.includes(perk)) return true;
    return (
      !RETIRED_PERK_IDS.has(perk.id) &&
      !held.some(
        (known) =>
          sameLesson(known, perk) || (sameTier(known, perk) && RETIRED_PERK_IDS.has(known.id)),
      )
    );
  });
}

/** Choices this fighter may take, once the skill reaches their level. */
export function openPerkChoices(heldIds: readonly string[]): readonly Perk[] {
  const held = heldIds.map(perkDefinition);
  return fighterPerkTree(heldIds).filter((perk) => !held.some((known) => sameTier(known, perk)));
}

/**
 * Select one catalogue perk for one real skill milestone.
 * Effects are deliberately not evaluated here; B02 owns their application.
 */
export function preparePerkSelection(
  state: LifecycleState,
  command: CommandOf<'ChoosePerk'>,
  context: LifecycleContext,
): LifecycleChange {
  const { characterId, perkId, milestone } = command.payload;
  const character = person(state, characterId);
  const perk = perkDefinition(perkId);

  requireLifecycle(companyMember(state, characterId), 'CONTACT_OR_ACCESS_REQUIRED');
  requireLifecycle(perk.milestone === milestone, 'INVALID_ARGUMENT');

  const mastery = character.skills[perk.skillId];
  requireLifecycle(
    mastery !== undefined && skillLevel(mastery) >= perk.milestone,
    'INVALID_ARGUMENT',
  );

  requireLifecycle(openPerkChoices(character.perks).includes(perk), 'INVALID_ARGUMENT');

  const chosen = event(command.commandId, 'PerkChosen', context.atTick, [
    characterId,
    perk.id,
    `${perk.skillId}:${perk.milestone}`,
  ]);
  return {
    next: replacePerson(state, { ...character, perks: [...character.perks, perk.id] }),
    events: [chosen],
    requirements: [],
  };
}
