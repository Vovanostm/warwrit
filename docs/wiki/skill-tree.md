---
title: Skill tree
created: 2026-12-23
updated: 2026-12-23
type: spec
tags: [combat, progression]
---

# Skill tree

**Status: PROVISIONAL.** Built on `codex/beta-readiness-plan`, awaiting owner approval.
Players read the same rules in Russian in the
[combat guide](combat-guide.md#как-выбрать-специализацию).

## What the player gets

Practising a weapon opens that weapon's own order. A fighter can know two orders:
one from Defense 3 and one from level 5 of a weapon skill. Both show in battle with their
own price, targets and refusal reason. Every choice is free and final, except
Blades 25, which the paid course in Каменный Брод can switch.

Defence grows from an enemy blow that misses the fighter. On guard, a blow that lands
teaches as well. Each gives 20 points, half of a hit with a weapon. Before 2026-12-24 only
blows on guard counted, and in 25 fights nobody gained more than one level. A landed blow
off guard teaches nothing, so nobody trains by taking wounds.

A choice is a pair, and a fighter takes one side. Level 15 offers the side of the
level 5 pair that the fighter passed over.

## Tree

Prices are action points (AP) and stamina. A fighter has 4 AP per activation.
"Worn coat" means the body armour is damaged or missing when the battle starts.
"Later" options are not in the game and the player never sees them.

| Discipline                               | Level  | Option A                       | Option B            | Status                 |
| ---------------------------------------- | ------ | ------------------------------ | ------------------- | ---------------------- |
| Defense (any weapon)                     | 3      | Shield brace, 2 AP / 12        | Rally, 2 AP / 14    | Built                  |
|                                          | 5      | +2 defense                     | +3 initiative       | Built                  |
|                                          | 10     | +6 initiative with a worn coat | Cover a neighbour   | A built, B later       |
|                                          | 15     | The level 5 option passed over |                     | Built                  |
| Blades (sword and shield, raider weapon) | 5      | Armour pressure, 4 AP / 22     | +3 initiative       | Built                  |
|                                          | 10     | +5 defense with a worn coat    | Disengage           | A built, B later       |
|                                          | 15     | The level 5 option passed over |                     | Built                  |
| Polearms (spear)                         | 5      | Reach thrust, 4 AP / 20        | +5 accuracy         | Built                  |
|                                          | 10     | +6 initiative with a worn coat | Set spear           | A built, B later       |
|                                          | 15     | The level 5 option passed over |                     | Built                  |
| Archery (bow)                            | 5      | Aimed shot, 4 AP / 24          | +5 accuracy         | Built                  |
|                                          | 10     | +6 initiative with a worn coat | Shoot and withdraw  | A built, B later       |
|                                          | 15     | The level 5 option passed over |                     | Built                  |
| Heavy (great weapon)                     | 5      | +3 initiative                  | +2 defense          | Built                  |
|                                          | 10     | +5 accuracy with a worn coat   | Cleave              | A built, B later       |
|                                          | 15     | The level 5 option passed over |                     | Built                  |
| Command (leader)                         | 5      | Fourth party slot, automatic   |                     | Built                  |
|                                          | 10     | +3 party morale                | Captain knows Rally | Later                  |
| All combat skills and Command            | 25, 60 | Unchanged pairs                |                     | Built, earlier content |

Until its second side exists, level 10 offers one option. A captain who gets Rally
at Command 10 could know three orders, so that option needs a decision on the limit first.

### Which orders fit together

An order needs its weapon in hand. The fighter keeps it after changing weapon, and the
button returns with the weapon.

| Weapon           | From Defense 3 | From level 5       |
| ---------------- | -------------- | ------------------ |
| Sword and shield | Brace or Rally | Armour pressure    |
| Raider weapon    | Rally          | Armour pressure    |
| Spear            | Rally          | Reach thrust       |
| Bow              | Rally          | Aimed shot         |
| Great weapon     | Rally          | None, two passives |

A spear takes both hands, so a spearman cannot use Shield brace. An order from
level 5 costs all 4 AP and one from Defense 3 costs 2 AP. The player picks one of them each turn.

## Counterplay

| Option          | What beats it                                                                             |
| --------------- | ----------------------------------------------------------------------------------------- |
| Armour pressure | Beasts and others with little armour. It takes 4 AP, so any step rules it out             |
| Reach thrust    | An enemy in contact, or anything that makes the spearman step first                       |
| Aimed shot      | An enemy in contact, cover on the line, or a forced step                                  |
| Shield brace    | Attacks on a neighbour. It costs 12 stamina and a turn returns 10                         |
| Rally           | Distance: it reaches two hexes and needs a clear line. The fighter gives up a full attack |
| Worn-coat bonus | A repair kit. The bonus is off while the coat is whole                                    |

## Measured effect

Win rate of a starting party of three over the nine hunts of the original study.
Each row is 300 seeds per hunt, 2700 fights, with the tactical AI on both sides. The
standard error of a row is about 0.9 points, so differences under about 2 points are
not evidence. All rows use the same seeds. Human play is NOT_MEASURED. With one order
each, both swordsmen know Brace and the spearman knows Thrust. With two, the swordsmen
add Armour pressure and the spearman adds Rally.

| Party                                      | Wins, % |
| ------------------------------------------ | ------- |
| Nothing chosen                             | 59.9    |
| One order each (before)                    | 63.3    |
| **Two orders each (after)**                | 64.0    |
| Defense 3 order and a level 5 passive      | 63.7    |
| Every choice through level 15, whole coats | 71.4    |
| Every choice through level 15, worn coats  | 72.6    |
| Fourth fighter, looted weapon, half coat   | 79.6    |
| Fourth fighter, full kit                   | 90.3    |
| One order each and a looted fourth         | 79.0    |
| Two orders each and a looted fourth        | 79.9    |

One fighter changed, all others without choices:

| Fighter                 | Option                                      | Wins, % | Against |
| ----------------------- | ------------------------------------------- | ------- | ------- |
| Front, sword and shield | Brace                                       | 61.1    | 59.9    |
|                         | Rally                                       | 61.1    | 59.9    |
|                         | Armour pressure                             | 61.1    | 59.9    |
|                         | +3 initiative                               | 63.4    | 59.9    |
|                         | Brace and pressure                          | 61.7    | 59.9    |
|                         | Rally and pressure                          | 62.3    | 59.9    |
|                         | Brace and +3 initiative                     | 62.7    | 59.9    |
|                         | +2 defense                                  | 60.1    | 59.9    |
|                         | +3 initiative twice (Blades 5, Defense 5)   | 64.7    | 59.9    |
| Front, worn coat        | +5 defense (Blades 10)                      | 59.8    | 59.1    |
|                         | +6 initiative (Defense 10)                  | 63.7    | 59.1    |
|                         | +12 initiative (Blades 5, Defense 5 and 10) | 64.8    | 59.1    |
| Spear                   | Thrust                                      | 63.2    | 59.9    |
|                         | +5 accuracy                                 | 60.8    | 59.9    |
|                         | Rally                                       | 59.7    | 59.9    |
|                         | Rally and thrust                            | 63.2    | 59.9    |
|                         | Thrust and +5 accuracy                      | 63.7    | 59.9    |
| Bow                     | Aimed shot                                  | 60.4    | 57.9    |
|                         | +5 accuracy                                 | 58.6    | 57.9    |
|                         | Rally and aimed shot                        | 60.2    | 57.9    |
| Great weapon            | +3 initiative                               | 68.4    | 65.2    |
|                         | +2 defense                                  | 65.9    | 65.2    |

What the numbers say:

- A second order adds 0.7 points, which is inside the noise. It widens the choice
  each turn without making the party stronger. Neither a single option nor the whole
  tree through level 15 is worth a fourth fighter.
- Initiative is the strongest passive for a front fighter. It does not run away: +6 gives
  64.7 and +12 gives 64.8. Watch how often players pick it at Blades 5 and Defense 5
  before changing a number.
- +2 defense, +5 defense with a worn coat and Rally on a spear or bow are within noise
  of zero. The AI almost never uses Rally on these hunts, so its value is unproven.
  +2 defense lowers the enemy's hit chance by two points. These options need human play first.

The script is `two-orders.ts` in `output/readiness-2026-12-23/scratch-progression/`, next to
`dominance.ts`. That directory is local and not tracked.

## Retired options

Retired options are no longer offered. They stay in the catalogue, so a fighter who has
one keeps it, sees it in the sheet and gets its effect in battle.

| Retired                                   | Why                                             |
| ----------------------------------------- | ----------------------------------------------- |
| Weapon orders at Defense 3                | They moved to level 5 of their weapon           |
| Extra maximum stamina at levels 5 to 15   | Measured effect was zero                        |
| +2 accuracy at levels 5, 10 and 15        | Replaced by +5 accuracy where the tree keeps it |
| Bonuses that need a whole coat, level 10  | They switch off after about one fight           |
| "Tired" bonuses and old pairs at level 15 | Replaced by the level 5 option passed over      |

- A retired choice fills its level. The holder does not pick there again.
- The same lesson cannot be learned twice: neither one order from two skills, nor the
  level 5 bonus again at level 15 of the same skill.
- An old Armour pressure from Defense 3 still works with a great weapon. The Blades 5
  version needs a blade.
- A fighter who holds a weapon order from Defense 3 and takes that weapon's passive at
  level 5 has nothing left to pick at level 15.

`RETIRED_PERK_IDS` in `packages/game-core/src/company/definitions.ts` is the full list of
24 ids. `fighterPerkTree` and `openPerkChoices` in `perk-selection.ts` decide what a
fighter sees and can take. The server uses them for the sheet and for the command.

## Saves, replay and rollback

- Existing perk ids keep their value and condition. New options have new `v4-*` ids.
- `COMPANY_CATALOGUE_VERSION` is unchanged and there is no migration.
- There is no V8 ruleset. The V1–V7 kernel already accepts any number of known orders.
  Only the check on entering a battle limited a campaign fighter to one. That check now allows
  two rank-one orders in V7 and still allows one in V6. Every stored battle has one at
  most, so no replay changes. A V8 copy of the same rules would add a version to
  maintain and change nothing for the player.
- The battle message carries `techniques`, a list, in place of the single `technique`. Server
  and web must ship together, and tabs opened earlier must be reloaded.
- **Rollback.** A server from before this change cannot read a `v4-*` perk or a battle with two
  orders. After players have made such choices, roll forward.

## Next

1. Owner review of this table and of the player text. Heavy and Defense still offer extra
   stamina at levels 25 and 60, which were out of scope. It is likely as weak there.
2. Human play: pick rates at Blades 5 and Defense 5, and use of Rally.
3. The second side of level 10. Disengage, Cover, Set spear and Cleave change battle
   rules and need a V8 ruleset.
4. Switching any pair, and one free switch for holders of a retired option.
