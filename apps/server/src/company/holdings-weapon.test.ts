import { describe, expect, it } from 'vitest';

import {
  COMPANY_CATALOGUE,
  M1_DOMAIN_BRIDGE_V7_RULESET_ID,
  previewCombatAttacks,
  startBattleV3,
  combatRules,
  weaponProfile,
} from '@warwrit/game-core';
import { createCompanyCombatAggregateFixture } from '@warwrit/testkit';

import { projectCompanyHoldings } from './holdings.js';

describe('company holdings ordinary weapon comparison', () => {
  it('projects all V7 main-hand profiles and armor damage from the combat rules', () => {
    const { state, begun } = createCompanyCombatAggregateFixture();
    const base = begun.next.encounter.active!.binding.setup;
    const companyId = state.economy.lifecycle.companyId;
    const memberIds = state.economy.lifecycle.characters
      .filter((character) => character.presence.fieldPartyId !== null)
      .map((character) => character.identity.characterId);
    const ownerCharacterId = memberIds[0];
    const physical = state.economy.physical;
    const template = physical?.items.find((item) => item.owner.kind === 'CHARACTER');
    if (!ownerCharacterId || !physical || !template)
      throw new Error('Company fixture needs a field member and a carried item');

    const weaponDefinitionIds = [
      'sword',
      'spear',
      'great-weapon',
      'bow',
      'raider-weapon',
      'war-axe',
      'war-spear',
      'knight-sword',
      'great-sword',
      'war-bow',
    ] as const;
    const weaponItems = weaponDefinitionIds.map((definitionId, index) => ({
      ...template,
      itemId: `holdings-weapon-${index}`,
      definitionId,
      owner: { kind: 'CHARACTER' as const, id: ownerCharacterId },
      equipped: null,
    }));
    const withWeapons = {
      ...state,
      economy: {
        ...state.economy,
        physical: { ...physical, items: [...physical.items, ...weaponItems] },
      },
    };
    const holdings = projectCompanyHoldings(withWeapons, companyId, memberIds);
    const projectedWeapons = holdings.items.filter((item) =>
      weaponItems.some((weapon) => weapon.itemId === item.itemId),
    );
    const rules = combatRules(M1_DOMAIN_BRIDGE_V7_RULESET_ID);

    expect(projectedWeapons).toHaveLength(10);
    for (const item of projectedWeapons) {
      const definition = COMPANY_CATALOGUE.items.find((entry) => entry.id === item.definitionId);
      if (
        !definition ||
        definition.kind !== 'weapon' ||
        definition.slot !== 'MAIN_HAND' ||
        definition.weaponProfile === undefined
      )
        throw new Error(`Missing main-hand profile for ${item.definitionId}`);
      const weapon = weaponProfile(rules, definition.weaponProfile);
      const numbers = definition.weaponNumbers;
      // Compare legal adjacent attacks with the actual campaign forecast, without
      // reimplementing the damage formula in this test.
      function forecast(armor: number) {
        const battle = startBattleV3({
          ...base,
          schemaVersion: 3,
          rulesetId: M1_DOMAIN_BRIDGE_V7_RULESET_ID,
          map: { ...base.map, tiles: [] },
          parties: base.sides.map(({ id }) => ({ id, sideId: id, kind: 'npc' })),
          units: base.sides.map(({ id }, index) => {
            const unit = base.units.find((candidate) => candidate.sideId === id)!;
            return {
              ...unit,
              partyId: id,
              position: { q: index, r: 0 },
              weaponId: index === 0 ? weapon.id : unit.weaponId,
              ...(index === 0 && numbers ? { weapon: numbers } : {}),
              attributes: { ...unit.attributes, initiative: index === 0 ? 80 : 1 },
              initialPools: { ...unit.initialPools, armor },
              skillRanks: {},
              moralePolicy: 'human',
              capabilities: { move: true, attack: true, defend: true, retreat: true },
            };
          }),
        });
        return previewCombatAttacks(battle.state)[0]!;
      }
      const unarmored = forecast(0);
      const armored = forecast(40);
      expect(item.ordinaryAttack).toEqual({
        minimumRange: weapon.minimumRange,
        maximumRange: weapon.maximumRange,
        actionPointCost: armored.actionPointCost,
        staminaCost: armored.staminaCost,
        minimumDamage: unarmored.damage.health.minimum,
        maximumDamage: unarmored.damage.health.maximum,
        accuracyModifier: weapon.accuracyModifier,
        defenseModifier: weapon.defenseModifier,
        ...(numbers?.ignoresShieldGuard ? { ignoresShieldGuard: true } : {}),
        actionPointsPerActivation: rules.actionPointsPerActivation,
        againstArmor: {
          armor: 40,
          minimumHealthDamage: armored.damage.health.minimum,
          maximumHealthDamage: armored.damage.health.maximum,
          minimumArmorDamage: armored.damage.armor.minimum,
          maximumArmorDamage: armored.damage.armor.maximum,
        },
      });
    }

    expect(
      projectedWeapons.find((item) => item.definitionId === 'bow')?.ordinaryAttack,
    ).toMatchObject({ actionPointCost: 3 });
    expect(
      projectedWeapons.find((item) => item.definitionId === 'war-bow')?.ordinaryAttack,
    ).toMatchObject({ actionPointCost: 4, staminaCost: 18, minimumDamage: 18, maximumDamage: 26 });
    expect(holdings.items.find((item) => item.definitionId === 'shield')).not.toHaveProperty(
      'ordinaryAttack',
    );
  });

  it('sends the name, tier and lighter burden of a named coat', () => {
    const { state } = createCompanyCombatAggregateFixture();
    const { companyId } = state.economy.lifecycle;
    const physical = state.economy.physical!;
    const coat = {
      ...physical.items[0]!,
      itemId: 'named-coat',
      definitionId: 'plate-coat',
      owner: { kind: 'COMPANY' as const, id: companyId },
      currentCondition: 90,
      maximumCondition: 126,
      equipped: null,
      named: { nameId: 'warm-stove', bonuses: { armorPointsPercent: 10, burdenPercent: -30 } },
    };
    const items = [...physical.items, coat];
    const holdings = projectCompanyHoldings(
      { ...state, economy: { ...state.economy, physical: { ...physical, items } } },
      companyId,
      [],
    );
    expect(holdings.items.find((item) => item.itemId === 'named-coat')).toMatchObject({
      nameId: 'warm-stove',
      tier: 4,
      burden: 12,
      maximumCondition: 126,
    });
  });
});
