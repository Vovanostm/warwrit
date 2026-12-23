# M1 campaign battle — S4 and multiple conflict sides

**Status** IN_PROGRESS / LOCAL. The painted candidate already supports the
three-side editor. This bridge targets the two-sided campaign hunts through
their ordinary board and map entry. Candidate evidence is recorded below.

## Compare weapons before an order

20 December 2026 · [Campaign depth 3B](CAMPAIGN-DEPTH.md#3-tactical-roles-and-terrain).
The roster showed reach for an equipped spear and defense for a complete
sword and shield. A captain could not compare ordinary attacks before
moving gear between fighters. Let the player compare the company's
weapons before committing to a transfer or a hunt.

- In «Отряд», open the comparison on an available fighter's card.
  Start with the equipped weapon, otherwise the first in the bag.
  Compare with a different weapon carried by a field fighter or in the
  wagon. Show who has it and whether a shield is required or displaced.
  Do not offer remote, abandoned or dead fighters' gear as a ready swap.
  Only existing transfer and equip commands can move items. Keep the
  comparison available for planning on the road. No orders on inspection.
- Server holdings project an optional private `ordinaryAttack` per owned
  main-hand weapon using the catalogue profile and V6 campaign rules.
  Include attack AP, stamina, range, raw damage bounds, accuracy and
  defense modifiers. For a second example use core combatAttackDamage
  against 40 armor without guarding. Show both health and armor loss
  for that example instead of making players interpret coefficients. Web
  compares base values. Explain turn cost and distinguish raw damage
  from a target forecast. No claim of an open line or hit chance.
  Keep the existing entry warnings and the live combat preview authoritative.
- The web comparison uses fresh holdings. Missing older data hides
  unavailable values. On transfer, re-equip or reload use current
  ownership and equipment. Keep no persisted selection. No changes
  to opponent knowledge, combat rules, saves, money or replay.
- Check all five catalogue profiles, incomplete equipment, a single
  weapon, a second carrier, wagon, stale selection and absent data.
  Test keyboard operation, narrow landscape, moving an item and reload.
  Compare with a legal attack cost in the combat engine. Actual role
  balance remains a separate field test.

The 844 × 390 trial put two identical swords in different hands.
After choosing Rell's sword for Mora the transfer list required finding
that exact sword again among twelve entries. Add a link from the chosen
column to the existing transfer form at a settlement. Preselect only
the exact item and the recipient's bag on a matching current reading.
Focus for review, never submit. An unavailable or stale pairing must
not leave another order selected. Keep uncertain transfers recoverable.
Identify a weapon taken out of someone else's hands before confirmation.
If the fighter carries no weapon, offer a single candidate at a time
and prefer a spare to disarming a companion. Explain that the sword values
require a shield even if only the sword is in hand. When a new reading
changes the revision, discard the proposed handoff before confirmation.

### Recover a weapon after a mixed outcome

The hunt list suppressed the entire equipment panel when even one
hostile fled. The loot endpoint evaluates each defeated or surrendered
enemy separately. After applied effects on a visible hunt, allow the
existing panel to read that list. With no available items it stays
hidden. An escape never grants a proof, payment or the fleeing fighter's
gear. Leave pending outcomes, participant scope, pickup receipts and
container checks alone. Check a bow left by another enemy, an empty
reply, a pending result and retry. Tell players where to look for bows
and heavy weapons in the corresponding skill tips without promising a drop.

### Local checks over `3e123560`

- In Chrome with a separate copy of the paid campaign, opened the roster
  by keyboard at 1280 × 720 and compared the two distinct swords at
  844 × 390. Reviewed [the captain's sword](../engineering/evidence/weapons-20261220/gear-transfer.jpg)
  without sending an order. Chose Rell's spare instead and transferred it
  to Mora. Rell's empty weapon slot offered Mora's spare spear first.
  Transferred and equipped it. Saw [the missing shield](../engineering/evidence/weapons-20261220/gear-incomplete.jpg)
  and passed Rell's loose shield to Mora. After equipping and reloading,
  [the three kits](../engineering/evidence/weapons-20261220/gear-reload.jpg)
  persisted with 800 crowns. [Mora's comparison](../engineering/evidence/weapons-20261220/gear-final.jpg)
  shows the cost of switching back. See the [player guide](../wiki/combat-guide.md).
- The server test compares all five projected weapons against legal
  adjacent V6 attacks on an unguarded target with 0 and 40 armor.
  Mounted web tests cover an older reading, absent and remote carriers,
  an empty hand, exact bag selection, stale data and an unknown response.
- In the hunt list, mounted checks used a mixed result, pending effects
  and an empty response. A separate PostgreSQL route fixture returned
  the dead archer's bow, refused the escaped heavy's weapon and preserved
  single ownership through competing claims and retry. A live mixed
  encounter through pickup was NOT_RUN. Next compare the four roles in
  matched open and obstructed fights. Relative balance is NOT_MEASURED.

### Ordinary attack probes for 3B

V6, two units from the aggregate fixture at (0,0) and (d,0), radius 5,
flat ground, no skills or guard, 80 stamina. Change only the weapon,
distance, obstruction or target armor. These are legal attack previews,
not observed wins. Pairs are health loss and armor loss on hit.

| Kit           | d=1, armor 40 | d=1, armor 5 | Open d=2 / d=4 | At 14 stamina, d=1 |
| ------------- | ------------- | ------------ | -------------- | ------------------ |
| Sword, shield | 3–5 / 15–21   | 13–21 / 5    | no / no        | yes                |
| Spear         | 2–3 / 16–21   | 12–18 / 5    | yes / no       | yes                |
| Heavy         | 9–12 / 33–40  | 22–32 / 5    | no / no        | no                 |
| Bow           | 2–4 / 12–18   | 9–17 / 5     | yes / yes      | no                 |
| Raider        | 3–5 / 14–20   | 12–20 / 5    | no / no        | yes                |

Use 4 starting stamina for 14 on activation. A blocked hex at (1,0)
prevents the bow shot at d=2 and d=4 but V6 still allows an ordinary
spear hit at d=2. The special thrust already tests the line. This violates
the proposed 3B counterplay. Preserve the old result in existing fights.

### A clear thrust in new campaign fights

The player should be able to take cover from a long spear behind a
solid obstacle. Use the existing rounded terrain ray for ordinary spear
attacks under `m1-domain-bridge-v7`, matching the learned thrust. A blocked
hex or intervening ground above the ray breaks the line. An allied
fighter on otherwise clear ground still permits second-rank support.
Adjacent attacks, bows, skills, costs, equipment and initiative stay as
before. No new command, status, RNG draw, item, map, SQL shape or UI mode.

1. Extend [ADR 0002](../architecture/0002-deterministic-combat-kernel.md)
   through the existing ruleset field of setup schema 3. Core, company
   readers and server must understand both versions before the first V7
   write. Retain the exact version through binding, projection, journal,
   replay, practice and terminal effects. Keep older fights and diagnostic
   presets on their own version. Reject mixed evidence. Roll back new writes
   only to a reader that understands V7 once a V7 encounter exists.
2. Select V7 only for new campaign admissions. Show legal reach and
   targets from the same rule used by AI routes and execution. If a
   blocked attack is submitted, reject with `BLOCKED_LINE_OF_SIGHT` and
   preserve the whole turn. Reposition for an open line and retry.
   Reload/reconnect must preserve the rules, reach and remaining actions.
3. Check V6 and V7 against the same blocked board, a raised middle
   hex, flat ground, a friendly screen and adjacent contact. Check
   canonical replay, stored admission and reload, a rejected command,
   one legal order and the UI reason. Until a new V7 writer is verified,
   this gap stays open. Do not convert an old fight on resume.

**Reader · 20 December 2026 · LOCAL over `a6432ddd`.** New JOINs still
use V6 at this step. The combat engine, company state, server and protocol
read both versions. The same blocked and raised setups replay a legal V6
hit and reject V7 without changing state. Open, adjacent and screened
thrusts succeed. Both AI selectors now issue legal V7 orders, including
the fallback which initially chose the blocked target. The save reader
refuses a V6 projection in a V7 binding even with a recomputed digest.
Isolated PostgreSQL confirmed V6 JOIN, access, replay and application
reconstruction. The focused run found two test problems, an attempted
write to a frozen fixture and obsolete gear error text. Both were fixed
and the affected suites passed.

Chrome, controlled V7 boards, 1280 × 720. Inspect the same enemy
[behind a rock](../engineering/evidence/weapons-20261220/spear-blocked.jpg),
[too far away](../engineering/evidence/weapons-20261220/spear-distant.jpg)
and [in the open](../engineering/evidence/weapons-20261220/spear-open.jpg).
Only the open attack shows 80%, 3 AP and 14 stamina. The web panel reads
the actor's published reach, while the private preview determines whether
the order is available. The explanation initially clipped. It now fits
on [844 × 390](../engineering/evidence/weapons-20261220/spear-narrow.jpg)
as well. The command desk in these shots is for inspection only. A live
campaign thrust around an obstacle and comparative role trials remain open.

**Writer · 20 December 2026 · LOCAL.** New campaign JOINs and roster
comparisons now use V7. Retain reader `100c5efe` or later for any
installation that has written V7. Preserve saved setups, the editor and
sandbox presets. There is no migration or change to weapon prices or
damage. See the [player guide](../wiki/combat-guide.md) and
[weapon rules](../wiki/mechanics/weapons.md).

On separate PostgreSQL databases, the mixed unarmed admission reloaded
the V7 setup and all six matching fighter projections. Two incomplete
loadout checks preserved the chance to complete JOIN. At Wolf Trail all
six fighters withdrew alive through their own exits. The stored fight
replayed before and after settlement. Both companies kept the actual
health and stamina losses, repeated settlement changed nothing, and no
proof was awarded. The automated withdrawal uses the HTTP routes. It
does not establish the result of a manual fight. The five weapon
comparisons match the V7 legal forecasts against 0 and 40 armor.

On the Wolf Trail and Not One Pack maps, use a controlled two-unit
position mid-fight. Put the spearman at (0,2) and the target at the
leader's slot (2,0). The obstacle at (1,1) blocks a thrust. Step to
(1,2) for 1 AP and 4 stamina. With 18 stamina at activation the 3 AP,
14 stamina attack succeeds and both commands replay. With 17 the move
still works, the strike is refused for stamina and the post-move state
is intact. These are authored maps with test fighters. No claim about
how often a live pack leaves that lane open.

**Matched alternatives · 3B.** On those two fields, use the company
aggregate fixture, 20 accuracy against an unguarded raider with 5 defense
and 40 armor at (2,0), no skills. Keep 4 AP and vary only the weapon,
starting hex and stamina. The V7 engine forecasts agreed with command
acceptance on all 48 samples. Percentages describe the forecast.

- From (0,2) after the step above, only the spear can attack with 18
  starting stamina (70%). At 20, the bow also has 70%. Both melee
  alternatives are out of range.
- Starting adjacent at (2,1) with 20 stamina, sword and shield have
  75% for 12 stamina versus the spear's 70% for 14. The heavy weapon
  trades accuracy (65%) and the entire turn for 33–40 armor damage.
- From (0,0) with 20 stamina both spear and bow have 70%. From
  (−1,0) or (−1,1) only the bow can reach. It gets 70% on Wolf Trail,
  but the higher ground on Not One Pack blocks both shots.

Next measure lane protection, incoming damage and the cost of leaving
formation through actual campaign turns. These checks cover individual
orders, not the balance of a whole encounter.

## Check the company before confirming readiness

**20 December · over `7f53854c`.** At [the mill](M1-QUESTS.md#a-watch-at-the-mill)
the helper had three weapons in bags. The travel review showed the gap.
The invitation to confirm readiness in the journal gave no warning.

1. At the objective, use the same field members and equipment as the
   departure review. Before the owner's or helper's available JOIN,
   including a repeat or while waiting for night, identify any fighter
   without a weapon, missing a required off-hand item or carrying usable
   gear for an empty slot. Show only the company's own information. No
   advice on unknown holdings, dead fighters, reserves or a pending order.
2. Select a name to open the existing roster card. Allow deliberate
   equipment changes through the existing command and recovery UI. Keep
   a direct way back to that hunt while still there. Drop the shortcut on
   leaving the roster or losing the card. Recalculate from current gear
   on return and reload. Never equip or confirm readiness by navigating.
3. GameShell owns selection and the temporary return target. FirstHunt
   and HuntList use the existing visit context. No new fetch, stored
   state, admission rule or replay change. Check the helper in Chrome,
   the unarmed and incomplete pair warnings, focus, stale data and night
   gate. Keep all existing legal choices.

### When a shield gets in the way

Review on 20 December. A shield in the left hand and a raider weapon in
the right can both be equipped. The combat projection refuses that set.
The departure and readiness cards previously treated it as complete.
Also, taking a shield after a spear puts the spear back in the bag.

Project the weapon's optional hand count from the catalogue through owner
holdings. Older reads retain the previous advice. Use the same rule in
the roster, departure and hunt cards. When an equipped one-handed weapon
takes no companion item, warn about a separate shield. Explain how to
transfer it away. If a carried weapon uses both hands, it can replace the
shield. A missing required item in the bag can replace an incorrect one.
After a transfer or an equipment order check the new reading, including
the other fighter. Navigation cannot change equipment or admit a party.
No new command, persisted field, combat rule or replay change.

Chrome 159 on the [first orders run](BETA-READINESS.md#from-the-bag-to-the-ford).
At 844 × 390, Rell passed his shield to Mora. With the shield alone
the guide [found her spear](../engineering/evidence/first-steps-20261220/order-mora-guide.jpg).
Taking it put the shield back in the bag and restored the two-cell
hint. Checked the [reverse warning](../engineering/evidence/first-steps-20261220/order-mora-reverse.jpg),
switched back and forth and returned Rell's shield.

At 1280 × 720 Степан passed his shield to Kest, who equipped it with
a raider weapon. «Путь» and the [roster](../engineering/evidence/first-steps-20261220/order-clash-detail.jpg)
showed the conflict and the captain's missing shield separately. After
the transfer back the guide found the captain's shield. Equipping it
cleared both warnings and the gear survived restart. Pre-JOIN advice
and replacement of a different shield were checked in tests only.
No live battle admission or new item definitions in this check.

### Two companies before sunset

Chrome 159, local Dex and a retained copy of the two companies. Чёрные
дрозды followed the accepted order from the bank for a displayed 12 min
42 s, through a patrol and a moving armed group. Речные вороны waited
at the mill. At [the second sunset](../engineering/evidence/grounds-20261220/mill-both-night.jpg)
the new sample was 151 ms into the night, after a day sample at 594187 ms.
The helper could see two visitors at the mill. The owner's card carried
no warning about the helper's private kit.

- At 844 × 390, selecting Мирон in the journal focused [his equipment](../engineering/evidence/grounds-20261220/mill-kit-shield.jpg).
  Equipping a sword alone [showed the missing shield](../engineering/evidence/grounds-20261220/mill-kit-half2.jpg).
  The first implementation also lost the return shortcut because the card
  briefly withdrew during the revision change. Now the shortcut waits for
  the same local card to reappear. A tab or location change clears selection.
- Took the shield and returned directly to the same order. Only his
  packed helmet and coat remained on the list. Put both on. At 1280 × 720
  [two fighters still had empty hands](../engineering/evidence/grounds-20261220/mill-kit-night.jpg).
  Equipped each from their own bag and returned twice. Warnings went from
  two to one to zero. Confirming readiness remained a separate choice.
- Restarted the API and preview, reloaded and dismissed the return report.
  [Eight equipped items](../engineering/evidence/grounds-20261220/mill-kit-reload.jpg)
  persisted. Opening the [helper order](../engineering/evidence/grounds-20261220/mill-kit-restart.jpg)
  showed no stale warning. No JOIN or equipment change from navigation.
  Combat and payment NOT_RUN in this check. The next comparison needs
  an uncoached player to assess the warnings under time pressure.

Focused web and gear tests, web build, types and lint passed. Vite's
chunk warning remains. No server, command or database changes in this step.

## Cut off the pack at the footbridge

**20 December · over `0c0f6674`.** Give the captain a chance to move
and strike a panicked survivor in «Чьи волки». In the [rested company's
two pursuits](#what-changed-for-the-player) the opening reactions decided
both battles. Moving only the wolves to the flank left a lone swordsman
six hexes away after the first flight. In a copy of the saved setup,
starting the line in the middle let him step to (0,0) and attack at
(0,1). Waiting should still let the quarry escape.

- After [saved consequences and a fresh JOIN](../wiki/mechanics/retreat.md)
  at Тихая Гать, use the same nine allied cells, filling from the middle
  of the bank. Put the first two surviving wolves on the open flank
  (−2,2) and (−2,3). Leave room for all six. This supersedes the
  [front pair placement](M1-QUESTS.md#pursuing-the-survivors) for new
  pursuits here only. Keep the four exits on each side. The farther
  wolf may get away while the captain deals with the nearer one.
- The core hunt profile owns the optional allied order. Server admission
  checks capacity and assigns positions in the existing stable order.
  Keep the original pools, initiative, panic, terrain, reactions, RNG
  and command rules. Preserve first fights, «Волчья тропа», every other
  hunt and frozen setups on reconnect or replay. No new player input,
  permissions, timer, save field or fee. No proof until all targets die.
- Check the full roster for collisions, solo and company openings against
  one and two survivors, a legal move and strike, and a missed opportunity.
  Check real JOIN retries, replay, physical proof and payment in PostgreSQL.
  In Chrome resume the same company, issue orders and inspect the outcome
  and next available action. A legal attack can miss. Do not promise
  a controllable turn for an exhausted or panicked company.

### Tell an escape from a kill

The captain held position. The only wolf escaped untouched and the
result led with «Победа». It also explained an imaginary ten-point wound
when all three fighters still had 60 of 60. In the participant's settled
two-sided battle view, lead with the unfinished hunt if every opponent
retreated. Keep the tactical win clear below it and in the log. If some
died, keep both results in the heading. Name escaped wolves only from
the public pack list and direct the player to check the order for a retry.
Never infer the next admission or payment. Preserve lab, observer, draw,
loss and all-killed cases.

Show actual field health against its public maximum on survivor cards
when known. Explain how field losses carry over when health is below that
maximum or the limit is unknown. The guide keeps the worked example.
Never calculate a roster value from missing starting health. Check a
full-health escape, mixed result, missing data, allies and deaths in
BattleOutcome and the encounter projection. Inspect the result, log and
return button at 1280 × 720 in Chrome. Presentation only.

At 844 × 390 the result covered half the open log and pushed the return
button below the first view. On short landscape displays tighten the same
desktop card, keep each number intact and make room for the open log.
Keep scrolling for longer names, joint parties and succession.

### What happened on the bank

Local Chrome runs on two copies of the six-round save, 20 December.
The first company rested before the pursuit. The second went back at
night with Mora still hurt, then rested before the last attack. QA
advanced recovery and travel time. Traces 21–26 and 29.

| Order                                                                                                  | Observed result                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Move Мирон between the wolves and the open bank                                                        | He hit the nearer animal. It died to his reaction on round two. The other fled. The hunt stayed open without a trophy.                                                                                                                                                                                                                        |
| End the next turns in place                                                                            | [The last wolf escaped unharmed](../engineering/evidence/footbridge-20261220/chase-hold-mobile.jpg). The next admission kept 40 health, 10 armour, 8 morale and the remaining 61 stamina. The field log and return control fit at 1280 × 720, 844 × 390 and 667 × 375 after correcting wrapped digits and the overlapping log.                |
| Rest, return and [step to the centre](../engineering/evidence/footbridge-20261220/bank-final-step.jpg) | The step took 1 AP and 4 stamina. The [sword forecast](../engineering/evidence/footbridge-20261220/bank-final-aim.jpg) quoted 93% for 3 AP and 12 stamina. [Events 5–13](../engineering/evidence/footbridge-20261220/bank-final-log.jpg) showed 16 health and 10 armour lost, then 24 health on departure. All three fighters ended at 60/60. |
| Take the hides, travel and return to Кондрат                                                           | [One payment](../engineering/evidence/footbridge-20261220/chase-pay.jpg) took the treasury from 800 to 880 crowns. After restarting the server the contract was complete, the report remained and there was no second handover.                                                                                                               |

Core tests exercise ordinary V6 movement and attacks for one to three
fighters against one or two zero-morale wolves, plus the same solo
opening with a wait. The ten-case PostgreSQL matrix passed. In its
two-company fixture the new escape path left the survivor at 10 health,
zero armour, 64 stamina and zero morale. The old expectation of 62
stamina failed. The revised check asserts the actual positions and exact
pools across attempts, replay and settlement. A diagnostic using legacy
autoplay produced an invalid path. Current V6 tactical autoplay ran the
same samples successfully. No change to legacy AI. Retained legacy games
with that geometry NOT_RUN.

161 focused tests, scoped lint and formatting, three package typechecks
and web build passed. The main bundle warning remains. Unaided player
comprehension and frequency of escape loops NOT_MEASURED. Next compare
the decision with a two-person company that has no guide.

## Keep keyboard control on the field

On `a63d70d5` in two sheepfold openings, Shift+Tab from the canvas
focused «Выйти» behind the field. Enter there could sign out mid-turn.
While the full-screen encounter or result covers the campaign, keep
the top bar, company recovery, settlement and map out of keyboard and
pointer navigation. Keep the report, battle help, retry and succession
available. Escape from battle help must not leave the building behind
the battle. When the field closes, restore ordinary campaign access.

Use the existing full-screen state in the web shell styles and contain
Escape inside EncounterPanel. Describe Tab and Enter in battle help.
Focus and portrait selection must never issue an order. Keep opt-in
guidance, existing click controls, the deadline, server commands and
re-entry unchanged. Check both directions around the battle, a keyboard
forecast and closing help in Chrome. Check release of controls on return.

**Local check · 20 December.** In Chrome 159 at 1280 × 720, reverse
Tab from the canvas and forward Tab from the last field control left
the page controls without reaching the covered campaign. Selecting
[the wolf by keyboard](../engineering/evidence/battle-entry-20261220/entry-after-target.jpg)
showed the same 60% chance, 3 AP and 14 stamina. Escape closed
[help](../engineering/evidence/battle-entry-20261220/entry-after-help.jpg).
The timed inspection ended in defeat. «К компании» restored the header
and roster. This was an isolated company, with no battle orders issued.

A separate 1080 × 620 Chrome scene checked W01 and B002 attacking each
other in all six adjacent directions, alternating hit and miss, facing
during approach and recovery, then a reduced-motion target switch and
remount. The changed health read 14/20 without animation. Frame counts
and captures are local in `output/vitals/contact/`. Closing the projected
gap does not establish exact weapon contact. Reach, mitigation, lethal
contact and counters still need their own integrated traces.

## Judge a strike before committing

**20 December · over `4a66e007`.** At 1280 × 720 Mora had an 84% chance
to deal 14 damage to the pack leader. The inspection pane cut through
the line showing its 14 remaining health. A player deciding whether to
spend 3 AP and 14 stamina should see those figures together.

- On hover or selection in BattleForecast, compare the targeted unit's
  current public health and armour with the attack preview's damage on
  hit. Keep the chance, cost, target and instruction in the first view.
  Distinguish zero from missing data. Never promise a kill, derive private
  stats or substitute a pinned unit for the hovered target.
- Keep the detailed inspection reachable below in the same parchment
  pane, with a legible cue. Leave movement, skills, refusal messages,
  keyboard scrolling, revision reset and camera controls intact.
- Check zero armour, different ranges, unknown readings and absent
  estimates in focused tests. Check a pinned target, inspection and the
  next order in Chrome at 1280 × 720 and 1440 × 900. Web presentation
  only. No new battle rule, save, timer, replay or command.

In the same opening with a trained spear, the tooltip quoted 95% while
the parchment showed 80%. These are separate orders against the same
wolf. Label the ordinary attack explicitly. Name the inspected fighter's
attack reach above the orders so the wolf's reach of one cannot be
mistaken for the spear's distance of two. Keep the explicit server
preview for each command. Check a legal thrust and a nearer target.

## Read the last exchange in order

**20 December · over `4a66e007`.** In both pursuits at the footbridge
the web log numbered the end of battle before the start. The public
projection already checks chronological order across and within revisions.
Render it unchanged. Keep the bounded prefix visible and continue numbering
after it. Open at the latest exchange so a captain need not scroll past 60
events to check the last strike. Allow reading earlier entries without
moving the camera or issuing orders. Keep the [existing log contract](../wiki/battlefield-test-maps.md#журнал-боя-в-кампании),
roster links and lab ordering. Verify the last casualty, a short fight,
a truncated fight and manual scrolling.

Use the same observed sex for casualty and withdrawal labels on a fighter's
card, in the log and on the outcome. Keep old readings for unknown sex.
No change to the server log, hidden facts, re-entry, RNG or combat.

### What changed for the player

Chrome, local copies of the footbridge save, 20 December. Traces 22–26.

| Decision                                                     | Observed outcome                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pin Wolf 2 in the queue, scroll down for morale, then strike | 40 health, 10 armour, 84%, damage 8–16 and 10, cost 3 AP and 12 stamina. At 1280 × 720 and 1440 × 900 the table and cue fit in the first view. Inspection scrolled separately from the map.                                                                                      |
| Train before entering the same opening                       | [The normal attack and the thrust](../engineering/evidence/footbridge-20261220/skill-final-3-technique.jpg) quoted 80% and 95% against the leader. The thrust spent 4 AP and 20 stamina. It took 13 health and 10 armour. One cell away the thrust was disabled for that target. |
| Decide whether to use the normal attack in round three       | [14 health and no armour](../engineering/evidence/footbridge-20261220/skill-final-9-aim.jpg), 84% for 14 on hit. [Events 56–58](../engineering/evidence/footbridge-20261220/thrust-hit.jpg) record the hit, 14 damage and death in that order.                                   |
| Open the log after six rounds                                | In the run without the technique the log opened at event 83. Home reached 20. With the technique the last 64 entries ran from 21 to 84. The 12-entry pursuit showed the start before the first movement and ended with withdrawal and resolution.                                |

**Earlier result, before [the new pursuit](#cut-off-the-pack-at-the-footbridge).**
On the rested branch both pursuit battles ended in round
one before the player could give an order. The first wolf moved away
from Мирон and Rell and died to two free strikes. The second fled, then
died the same way on the next attempt. This sample demonstrates a
possible repetitive chase.
No claim about frequency or player comprehension. Timed unaided play
NOT_MEASURED. The 163 focused checks include forecast, delivery order,
withdrawal, observation and command cases. Scoped lint and formatting passed.

## Reading the first strike on the Wolf Trail

The captain should be able to tell which wolf Rell struck, what the blow
cost and what the shield and spear could do instead. At 1280 × 720 the
first swing took 14 health and 10 armour from Wolf 2. The generic hit
label floated above the captain, several figures away. The name badge
placement algorithm searched the whole column above the target.

- Use the confirmed attack cue and its target. On a single new revision,
  show the health and armour losses from that target's public damage event.
  Keep miss and hit when no matching amount is public. Re-entry and skipped
  revisions restore the log without replaying old damage. Keep the existing
  lab event path. No new commands, authority, saved fields or replay changes.
- In the web sprite scene try immediately above the vitals, then alongside
  the target. Avoid silhouettes, other labels and both HUD bands. If crowded,
  leave the result in the log instead of painting it over another fighter.
  At both sizes the log pile hid the opening wolf's name. Paint the
  collision-checked name with other labels above the scenery, leaving the
  ring on the ground. Preserve the player's camera controls.
- Test target matching, older events, missing data, armour, misses, crowding
  and edges. Compare direct attacks and a guarded opening from copies of
  one equipped company before joining. Check reload, visible orders,
  retreat focus, result, proof and payment. Keep any timeouts separate.

### Return to the hunt after reconnecting

**Rejoin before reading the absence report.** On a sheepfold reload,
«Пока вас не было» obscured the timed field and the control for resuming
play. App must give the ordinary report to EncounterPanel as idle content.
Only mount it when the current account and company get a successful
`no-active` reply. Discovery, fight, reconnect, failure, retry and the
result screen take precedence. Do not fetch or acknowledge the report on
their behalf. Keep the existing report on ordinary entry including the
archive. Check a failed lookup then retry, a reconnect with a pending
report, explicit return to the hunt, and a later entry outside combat.

**Local check · 20 December.** [Before](../engineering/evidence/battle-entry-20261220/entry-reconnect.jpg),
a room reconnect returned 522 once, then recovered with the report
covering the field. After restarting with another copy of the same
opening, [resume control](../engineering/evidence/battle-entry-20261220/entry-resume-final.jpg)
appeared with no report request, dialog or acknowledgement. Outside
combat a simulated 503 on discovery showed retry. A successful retry
then fetched the outstanding report once. An already read archive
returned an empty report and showed the roster. 470 focused tests,
web build, lint and types passed. Explicit hunt return on this change
NOT_RUN. No unaided pilot.

On the first reload trial «К поручению» opened a second absence report.
Closing it left the pelt below the other jobs. Treat that explicit return
as a continuation of play. Pass the finished encounter ID through App's
session and company refresh. Only the same account and company can return
to the place tab this way. Leave the absence report cursor alone until
normal re-entry. Keep the report for a changed owner or company.

Once FirstHunt reads the matching encounter, focus its status and next
action once. Other offers and subsequent refreshes must not take focus.
With no match, keep the ordinary journal available. Use the existing
loading, failure and retry paths. Do not collect, hand in, acknowledge or
approve anything on navigation. Check a neighbouring job, manual pickup,
return to Tikhon, one payment and the next ordinary reload.

### Wolf Trail trials

20 December 2026 · Local Chrome and PostgreSQL on the patch over
`e28d063a`. Quick company 3 equipped both shield bearers and Mora, travelled
from Северный Двор to Березняк and accepted Tikhon's 80-crown hunt. Used
the QA clock for travel. Cloned the disposable database before joining.
World ticks at entry differed. All three plans and the repeat had the same
saved setup including seed, terrain, gear and pools after excluding
`battleId`. The real turn timer continued through reload.

The wolves advanced to (0,−1), (0,−2) and (0,0). Rell at (−1,−2)
could hit Wolf 2. Mora at (−1,−1) could reach more than one enemy.
The captain held (−1,0). Browser input used individual orders via
Playwright, with a script to repeat the choice of first attackable
portrait and end the turn. No player autoplay, timeout or AFK orders.
Only opponents used server AI. Reload on Rell's turn restored the three
controlled fighters. Choosing an exit before reload committed no move.

| First order and plan                      | Account orders                    | Terminal field pools for Rell / Mora / captain, health · armour · stamina · morale | Saved result                                                                                                                           |
| ----------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Attack, hold the line                     | 8 attacks, 10 end turns           | 57 · 26 · 80 · 46 / 51 · 4 · 58 · 42 / 56 · 42 · 64 · 46                           | Round 4 victory. Roster health 97 / 91 / 96. Mora and captain gained a weapon level.                                                   |
| Defend with Rell, then attack             | 1 defence, 8 attacks, 8 end turns | 60 · 40 · 66 · 50 / 26 · 0 · 58 · 26 / 56 · 42 · 64 · 46                           | Round 4 victory. Roster health 100 / 66 / 96. Mora gained a spear level and a light wound. Her coat needs repair.                      |
| Move to (−3,0) and withdraw one at a time | 3 moves, 3 retreats               | 56 · 21 · 72 · 46 / 56 · 21 · 72 · 46 / 56 · 44 · 72 · 46                          | All escaped in round 1. Three wolves alive, 800 crowns, [rematch without a pelt](../engineering/evidence/wolf-20261220/exit-back.jpg). |

Rell's [first preview](../engineering/evidence/wolf-20261220/blades-1-aim.jpg)
quoted 85%, 3 AP and 12 stamina for 8–16 health and 10 armour. Revision 7
showed [14 and 10 at the target](../engineering/evidence/wolf-20261220/repeat-1-hit.jpg).
The direct repeat matched through revision 36. Guarding spared Rell in
this run, but left another wolf alive longer. A changed order also
changes later rolls and target choices. One seed cannot establish balance.
Each [exit preview](../engineering/evidence/wolf-20261220/blades-path.jpg)
quoted 2 AP, 8 stamina and one free strike. All three struck for 4 health.

After the fixes the first wolf's name cleared the logs at
[1280 × 720](../engineering/evidence/wolf-20261220/exit-first.jpg) and
[1440 × 900](../engineering/evidence/wolf-20261220/timer-first.jpg).
Opening samples were taken about 600 ms after joining. All six figures
were visible. The [last enabled exit](../engineering/evidence/wolf-20261220/blades-focus.jpg)
ended at y = 661 on the smaller screen with its focus ring intact.
«К поручению» focused the [matching hunt](../engineering/evidence/wolf-20261220/repeat-back.jpg)
at both sizes. On the guarded run, collected the pelt and
[took payment](../engineering/evidence/wolf-20261220/guard-paid.jpg).
After restarting the API and web server the report appeared on ordinary
entry. The roster retained Mora's wound, broken coat and 880 crowns.

214 focused tests in 14 files, scoped ESLint, Prettier, types and web
build passed. The main entry remains about 8 MB minified. In a tight rank
the log can be the only damage readout. An unrestricted hunt started
after sunset still uses the default daylight view. NOT_RUN first-frame
timing instrumentation, a second battlefield and the full facing matrix.
NOT_MEASURED unaided player recognition or preference. Next repeat the
comparison at a choke point and check the same orders with another seed.

## Panic during withdrawal

After two attempts on the Wolf Trail, Mora had zero morale. Her card
said she was running, four disabled exits appeared and the feedback
recommended ending the turn. The server still offered «Бежать».

- In EncounterPanel suppress the first-order lesson while panicked.
  In EncounterCommandDesk use the current grant for «Бежать» and
  «Сдаться». Explain the attempt, possible free strikes and the
  alternative of surrender when available. Skip manual exit choices
  when the panicked fighter cannot pick a destination. Keep «Отступить»
  on an exit. A rejected or pending command keeps its normal recovery.
- No local pathfinding, automatic order or change to morale, escape or
  death. Test blocked, allowed and busy commands, then check a live
  retreat with morale at or below 20. When all the company's field
  fighters die, use «К компании» on return. The refreshed company
  decides whether play continues or the final report appears.
- A repeat showed a movement legend for internal escape paths. Omit
  manual move, attack and technique quotes from the panicked actor's
  private preview. Keep AP, stamina and exits for an immediate retreat.
  At defeat the succession notice asked for a choice with zero candidates.
  Use the owner's leadership response to distinguish no successor, a
  pending choice and a recorded choice. Keep polling and retry unchanged.

## Inspect survivors before going back

The guarded opening left Mora with no armour and 26 health. The result
only said she was standing. Her roster then showed 66 health. Before
taking another hunt, the player needs to know whom to examine.

- In the resolved hunt panel, keep the current portraits, names and
  status. Show remaining field health and armour for the player's
  survivors from the same public unit pools. Keep zero distinct from
  missing information. Do not put an ally in the player's list, infer a
  wound from a field reading or promise a repair, saved result or payment.
- Explain the difference in place. The current binding caps a fighter's
  starting health on the field. Survivors lose the same number of points
  from their roster health. A fighter at zero dies even with a reserve.
  [Combat settlement](../../packages/game-core/src/company/combat-physical.ts)
  remains authoritative. No new read or change to commands or settlement.
- Check mixed losses, withdrawal, zero armour, missing pools and the
  return control at 1280 × 720 and 1440 × 900. On return inspect the roster
  through the existing company refresh. Leave retry and succession intact.

## Light at the start of a hunt

The Wolf Trail trials exposed a daylight field after sunset. Players
should enter the fight in the light they saw when the last company
confirmed readiness. Waiting for help does not fix a time of battle.

- Use the locked world clock that authorizes the final JOIN. Save
  `DAY` or `NIGHT` as `encounters.admission_light` in the same transaction.
  A rejected order creates nothing. Repeating an accepted one cannot
  change the light. A rematch takes a fresh reading.
- Expose optional `admissionLight` to admitted players through the existing
  HTTP projection and room. Keep time, the QA offset and other companies'
  knowledge private. Leave setup, binding, replay, visibility, costs and
  turn deadlines alone. Migration 0033 accepts null for older rows and
  fixtures. Refuse a downgrade that would discard saved phases.
- In the browser use this setting for the first frame and light control.
  An older fight without a reading keeps the two-roster fallback below.
  A manual switch lasts through orders in this view. Reopening or
  reconnecting from a fresh page starts with the saved light, even after
  dawn or a restart. Sandbox lighting stays independent.
- Check daylight and night on an unrestricted hunt, both participants,
  refusal, retry, a later clock change, transport and retained saves.
  Inspect the field and the switch in Chrome on entry and after restart.

The first night draw in Chrome at 1440 × 900 contained the ground
alone. All six fighters appeared on the next draw, 38 ms later in
the instrumented run. Wait for Babylon scene readiness before starting
the render loop. Keep receiving live revisions while loading and let
the existing scene owner cancel startup when the view closes. Check the
first canvas draw on both desktop sizes, reload and a real order.
On a slower reconnect the queue appeared before the canvas. Show a
loading message until the first draw. Keep the HUD and clock live.
If Babylon readiness times out, draw the available assets and keep the
existing error path for a failed mount.

On the next run the active wolf stood below the captain. Its name
pointed at the captain after the placement search crossed the entire
rank. Allow room for the actor's vital strip above its head, up to one
badge height beyond the preferred position. If the gap is blocked,
retain the ground ring, initiative portrait and acting-unit card. Hide
the ambiguous name until the rank opens. Test both a strip and a body.

On the no-successor run the last blow removed the order dock. The
painting shrank to a rectangle surrounded by black while the camera
kept its old limits during motion. When the measured HUD changes the
painted bounds, reapply containment even if a player pan or the final
animation prevents automatic framing. Keep the zoom and centre when
they still fit. Check all four corners after shrinking the bounds and
repeat the defeat at 1280 × 720.

### Before joining a hunt

#### Two captains at the mill

On `8b056dc6` Речные вороны came from Северный Двор with no rescue
contract. The 720p conversation at Frol showed the reward rule twice and
put «Предложить помощь» below the fold. It omitted when the offer closes.
Helping gave the company verbal directions, but switching to «Путь»
immediately hid them. The other captain already knew the ruin.

- Use the same FirstHunt projection and actions. Tell the visitor that
  help closes at the first fight, both companies must confirm at the
  objective and the single reward goes to the presenter. Keep the
  issuer's story, objective and amount in view. Respect closed, refused,
  archived, pending and retry states. Do not promise another company's
  location, readiness or share of payment. On a shared hunt distinguish
  confirmation from starting alone and keep the night restriction.
- In the first local pair the second captain confirmed before the
  contract poll and received a revision refusal. Say the order failed,
  keep the refreshed choice explicit and never resubmit on a new revision
  automatically. The pickup and hand-in screens still told the victor
  to kill the dead beast. Replace the old pitch with custody, the shared
  prize rule before pickup and the next action. Check both owners.
- In the journal and on the road support the hunt participant's own
  [bearing](M1-QUESTS.md#from-frol-to-the-old-mill). Hide on leave
  or failed read. Once charted, offer the real destination even after a
  terrain stop. No extra reads, inferred point, fog or authority changes.
- On separate copies of the saved company compare an attempt alone
  and with a helper. Check both players before joining, at the objective,
  when the other captain confirms, after combat and on re-entry. Trace
  proof custody and payment if earned. Use the same battle controls in
  both trials. No balance claim from one pair of runs.

**20 December 2026 · Chrome 159, 1280 × 720, local over `8b056dc6`.**
Copied the same pre-hunt PostgreSQL save twice. Чёрные дрозды started
with Данила and Kest, protection 41 and 5, 865 crowns and both jobs.
Used ordinary Dex accounts, the QA clock for travel, dusk and rest,
and only «Автобой: одно действие» for player orders in both fights.
No clock changes during combat. The beast started at 150 health and
30 armour. The world ticks, party positions and rolls were not matched.

| Choice                        | Fight                                                                                                                                                                                                                                    | Stored outcome on return                                                                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two people alone              | 19 orders, [victory in round 5](../engineering/evidence/mill-party-20261220/alone-battle-end.jpg). Данила finished at 14/60, both pieces of armour spent. Kest retained 60/60 and 5 protection.                                          | [Severe wound, 54/100](../engineering/evidence/mill-party-20261220/alone-wounds.jpg). Took the claw first, freed Сенька, collected 90 from Frol and 80 from Kondrat. Both fighters advanced Blades from 5 to 6.                         |
| With three from Речные вороны | 29 orders, [victory in round 3](../engineering/evidence/mill-party-20261220/pair-battle-end-q.jpg). All five standing. The helper's Kest finished at 50/60, protection 4 of 40. Both original fighters kept their health and protection. | The helper's Kest returned at 90/100. The owner freed Сенька first and took him home for 80, reaching 945. The helper [presented the claw](../engineering/evidence/mill-party-20261220/pair-hand-in.jpg) for 90, reaching 890 from 800. |

Both captains saw the daytime lock. [At night](../engineering/evidence/mill-party-20261220/pair-ready.jpg)
the first confirmed and waited. The second order hit HTTP 409 before
the next poll. The updated card let the helper confirm again and both
entered one battle. Both initially had a pickup choice. After pickup
the owner saw that the helper held the claw. After server restart only
the helper had a hunt payment receipt. Neither could present again.
The [next contract and payroll](CAMPAIGN-DEPTH.md#from-the-hunt-to-payday)
were checked on the solo branch. These two examples show different
costs of victory. Balance and unaided understanding remain NOT_MEASURED.
The revised refusal and pre-pickup wording have web tests. A second
simultaneous live JOIN on that wording was NOT_RUN.

#### Night and recovery

**Before signing · 20 December, over `74ec067f`.** At 1280 × 720,
«Путь» → «Поручения и услуги» → «Волки у овчарни» → «Поговорить»
focused Ерёма's story at the top of the panel. The first button started
at y=681 with two pixels left in the panel. A captain could read the
price and miss the way to accept.

Use the existing compact spacing for hunt orders throughout FirstHunt.
Keep the story, number of wolves, time restriction, ground, trophy, price,
payment rule and complete primary action together on this desktop view.
Keep details expanded on direct entry. Preserve reading order, visible
keyboard focus, scroll access on short displays and all server gates.
Verify both wolf offers in the same house, one acceptance and reload
by day. No change to knowledge, orders, timing, eligibility or money.

Chrome on an ordinary local company showed [both actions](../engineering/evidence/sheepfold-20261220/terms-final.jpg)
at y=573–670 inside the 683 px lower edge. «Чьи волки» kept its own
80-crown terms. At 844 × 390 focusing the action scrolled it into view.
One delayed Enter did not accept the order. Reopening the offer and
using Tab twice and Enter on the identified sheepfold action succeeded.
[Reload in daylight](../engineering/evidence/sheepfold-20261220/terms-return.jpg)
kept the 65-crown order and disabled battle until sunset. No clock
advance. 79 hunt and board tests, lint, formatting and web build passed.
Unaided discovery remains NOT_MEASURED.

On `602e0b88`, Чёрные дрозды accepted the sheepfold hunt by day and
returned to the square. At 1280 × 720 the first screen ended halfway
through the role table. The night restriction and battle control were
below the fold. Waiting at the square for night is a deliberate choice
that costs time, wages and provisions.

- On an accepted hunt show where to go, the tactical warning, who
  is helping, what pays and whether the company can fight. Keep the
  issuer's story and the payment rule available to reread. Preserve the
  full conversation before acceptance and the findings at Тихая Гать.
- FirstHunt uses the existing private role, helper slot, join intent,
  confirmation expiry, location, light phase and outcome. Label a repeat
  separately. A failed or pending attempt still owns the retry button.
  Refresh and sunrise must never send a command. Keep the first action
  in view without reordering keyboard focus or auto-joining.
- On a copy of the paid save, check the square before and after sunset,
  early withdrawal, consequences, rest and the next offer after re-entry.
  Exercise owner, helper, expired intent, archived and payment branches.
  No new rules, clock, persistence or inference about unseen enemies.
- In the withdrawal run both fighters had a rest estimate but no named
  wound. Offer the existing roster shortcut whenever the server supplies
  a recovery forecast for a living person. Keep it for wounds and assigned
  rest. Hide it in the archive. Check focus and absence without observations.
- Both resting fighters joined the repeat hunt. Before a fresh JOIN warn
  that rest keeps a fighter in the party and can still put them in battle.
  Use the owner's observed, living, available field roster only. Show the
  names on the first and later hunt cards and remove them when they return
  to field duty. Never infer another company's health or change admission.
  Check expiry at dawn and retry after the previous outcome was saved.
- At 1280 × 720 the second fighter's remaining rest was below the visible
  panel after following the shortcut. Remove duplicate paragraph and grid
  spacing so a captain can read the wound and both estimates together in
  this two-person case. Keep controls accessible with longer lists.

**20 December 2026 · Chrome 159, local changes over `602e0b88`.**
On a separate PostgreSQL copy of the paid two-person save, [daylight](../engineering/evidence/retreat-20261220/retreat-day-card.jpg)
left the disabled action in view at 1280 × 720. The captain could reread
the issuer's terms. At [nightfall](../engineering/evidence/retreat-20261220/retreat-night-card.jpg)
the same action became available. A deliberate click entered the fight.
No clock changes during either hunt.

Данила and Kest each moved to the edge and withdrew in round one.
[Kest's preview](../engineering/evidence/retreat-20261220/retreat-plan-3.jpg)
showed two free strikes, 2 AP and 8 stamina for the route. He left with
56/60 battle health and 22 armour. The roster showed 96/100, both fighters
at 88/100 stamina, no conditions and rest estimates of 43 and 86 seconds.
One repair kit restored 22 → 27 armour. Both had been assigned rest.

On the repeat both went into battle. Both withdrew again. Kest came
back with 63/100, no remaining armour protection and a light wound.
The captain returned to field duty after reaching 100/100. At restart
Kest was still resting at 80/100. PostgreSQL showed two applied admissions,
no hunt payout and the original sack payment. Rest preserves the party
slot. The combat aggregate restores the assignment after battle and
physical recovery excludes bound fighters. The [updated warning](../engineering/evidence/retreat-20261220/repeat-warning-final.jpg)
named only Kest. Repeat action and warning also checked at 1440 × 900
and 844 × 390 with scrolling. See [care, pay and the next offer](CAMPAIGN-DEPTH.md#from-the-hunt-to-payday).
Helper readiness and expiry were checked in web tests. A second human,
balance and unaided comprehension were NOT_MEASURED.

### From sunset to the company archive

**After the last death.** The [two-person run](CAMPAIGN-DEPTH.md#from-the-first-purse-to-the-first-offer)
returned to a final report with no successor. Closing it showed movement
instructions, active camp orders and unclaimed offers. For a confirmed
`GAME_OVER`, GameShell should open «Отряд», keep the last map as context
and offer «Журнал» for the company's jobs. Suppress movement, visits,
camp, new work and fresh journal orders. Preserve recorded findings,
deaths, balances, debts, prior receipts and retry of already saved requests.
Read the same owner projections after re-entry. No new ending, succession
rule, time change, save conversion or deletion. Check reload, map clicks,
roster, ordinary journal and the ended hunt. Verify another active company
can still visit the same place.

**Чёрные дрозды · 20 December 2026.** After the first payment, Данила
defended at the sheepfold. Kest attacked Wolf 2 at a displayed 79%.
The cost matched the preview, 4 → 1 AP and 80 → 68 stamina. Inspection
ran into an inactivity takeover. After regaining control the captain
panicked at 3 health and attempted flight. [Round six](../engineering/evidence/first-job-20261220/duo-hunt-result.jpg)
ended with two deaths, four wolves standing and no successor. This run
cannot establish fight balance.

After reload in Chrome 159, [the roster](../engineering/evidence/first-job-20261220/duo-archive-map.jpg)
showed both deaths before the field guide. The balance was 875 and unpaid
wages were 0.8. The [journal](../engineering/evidence/first-job-20261220/duo-journal-map.jpg)
kept the paid job, the boys' story and the closed hunt. Right-click,
S and space issued no POST. The web tests also cover an in-place transition
from a visit, a reserve, actions awaiting receipts and report refresh.
[Server checks](M1-FREE-MOVEMENT.md#after-the-last-observer-is-gone)
cover what the other company could see.

20 December 2026 · Local Chrome 159, Dex and isolated PostgreSQL over
`f81e95b5`. Cloned the accepted Wolf Trail hunt before JOIN, then used
the running world clock for day, dusk and dawn. No time override during
these fights. Individual Playwright orders and instrumented canvas draws.

- A manual change to night survived the next order. Reload restored day.
  At night a switch to day lasted until restarting the API and web client
  and opening the fight again. Another fight stayed dark when reopened
  after sunrise. The next rematch started in daylight. One timeout during
  the dawn check excludes it from tactical comparisons.
- The first canvas draws contained all six figures at
  [1280 × 720 by night](../engineering/evidence/wolf-20261220/escape-frame0.jpg)
  and all five remaining figures on a
  [1440 × 900 daylight rematch](../engineering/evidence/wolf-20261220/rematch-frame0.jpg).
  The loading notice cleared. These captures exclude the HTML controls.
  The readiness fallback starts rendering after three seconds of Babylon
  readiness checks. This limit excludes initial downloads and decoding.
  NOT_RUN forced GPU timeout or missing sprite.
- The [guarded victory](../engineering/evidence/wolf-20261220/night-small.jpg)
  in round four showed Mora at 26 health, 0 armour. The roster showed
  66/100, one light wound and a 0/40 coat. At 1280 × 720 the result panel
  used 494 px with no vertical overflow. In a separate mixed withdrawal
  only Mora and the captain had readings. Rell was marked dead.
- After a withdrawal and rematch, seven end turns brought Mora to
  [zero morale](../engineering/evidence/wolf-20261220/escape-panic8.jpg).
  No action was selected on her behalf. «Бежать» remained available
  without a move forecast or selectable exit. Three attempts ended in
  [defeat in round five](../engineering/evidence/wolf-20261220/result-end.jpg).
  No player autoplay or timeout. Repeated with Home before defeat and
  resized to 1440 × 900. The ground filled both views. No successor
  prompt appeared without candidates. «К компании» led to the last
  report, then «Отряд» showed all three deaths and closed orders.

Migration smoke and all 184 PostgreSQL tests passed. Reran the 38 encounter
cases after filtering panic previews and appending the room field at the
end of the schema. Both owners saw night across the sunset boundary,
retry and app restart. Old saves retained their null phase, invalid
phases failed, and rollback refused to delete retained readings. The
254 focused tests in 19 files, lint, formatting, server type check and
web build passed. The main entry remains about 8 MB minified.
NOT_MEASURED player recognition, preference or balance. Next compare
holding the sheepfold gate with a flank under the same initial conditions,
then repeat with a second seed. Facing across the full roster remains open.

## Who can I reach from here?

20 December 2026 · [Campaign depth 3B](CAMPAIGN-DEPTH.md#3-tactical-roles-and-terrain)
over `890a0c4e`. The two wolf maps above expose a missing decision.
With 17 stamina I can step around the rock but cannot thrust. With 18
I can strike from the flank, yet another affordable step may leave me
with nobody in reach. The current two colours convey only affordability.

1. Before moving, inspect a destination on the active fighter's turn.
   Keep the two cost bands. Show how much AP or stamina the ordinary
   attack would lack, or which visible enemies would be in reach on
   arrival. Keep free-strike and fire warnings ahead of any promise.
   Suppress follow-up advice on a lethal route. No automatic order or
   choice of target. Try another hex or end the turn.
2. Select an enemy after moving. If the line is clear but the attack
   is unaffordable, show required and available resources. Otherwise keep
   the positioning explanation or the legal hit forecast. Leave selection
   and learned skills separate. No costs, rolls or receipts on inspection.
3. Core evaluates from the destination with the existing weapon rules,
   current occupants and terrain. Server supplies optional `ordinaryAttackCost`
   (actionPointCost, staminaCost) and each affordable move's
   `attackTargetIdsAfter` on the owner's private tactical grant only.
   Ignore unusable or stale readings. Use the existing revision, actor,
   activation and visibility checks, including after reconnect. The server
   rechecks every order. No change to combat, storage, replay, public
   state, diagnostic presets or ownership. Ship the protocol reader before
   the writer because older clients validate exact keys. Retain the old
   presentation when fields are absent. Reload an older client on update.
4. Compare the two sidesteps, an empty line, multiple enemies, 17 vs 18
   stamina, heavy weapon AP, reaction risk, death, panic, missing control,
   legacy and malformed grants. Compare the predicted targets with real
   legal attacks after the step on the same board. Inspect Chrome at
   desktop and landscape sizes. Keep live campaign results separate.

**Reader · LOCAL.** Protocol tests cover malformed, duplicate and legacy
data. The core tests compare both stamina thresholds on the two wolf
maps above and exercise multiple enemies, an empty lane and fatal fire.
The web adapter discards old revisions, mismatched actors and activations.
The panel separates a shortfall before a move from one after it. Old
grants still give the two affordability messages. 17 protocol, 31 core
and 129 web tests passed, with package builds for protocol and core, web
types and scoped lint. Server emission and Chrome checks follow separately.

**Writer · LOCAL over `ab8ad980`.** Update web readers first. Server
access now projects the original weapon's ordinary cost and the current
actor's possible targets per route. Foreign grants and shared board data
exclude these quotes. Panic omits ordinary cost and both order lists
are empty. The private projection and protocol check passed.

Chrome 159, 1440 × 900. On a migrated copy of an accepted sheepfold
order, used local development sign-in for company 4, opened the day-three
return report, closed it and joined at night from «Место». Both routes
exposed one free attack. [Two steps to the exit](../engineering/evidence/sheepfold-20261220/reach-long.jpg)
left 2 AP against a 3 AP price. [One step](../engineering/evidence/sheepfold-20261220/reach-short.jpg)
to (−2,−1) named wolves 1 and 2. Ordered the step. The free attack
[missed](../engineering/evidence/sheepfold-20261220/reach-moved.jpg).
The legal initiative targets matched both predictions. Mora retained
60 health, 40 armor, 76 stamina and 3 AP. During timeout testing the
company was lost, round six, revision 61. This is a timed return check,
not evidence of difficulty under continuous manual play.

An earlier QA copy used an epoch later than its exploration cursor,
which made the sight interval invalid. Set that copy aside. The fresh
copy retained its clock and required the existing migration 0034 for
road observations. No source world was modified.

### Expired turns and a return to manual orders

Observed while checking the sheepfold on the writer over `ab8ad980`.
After the human deadline expired, the actor card said «Ваш ход» and
the field showed priced routes although the player could issue no order.
The resume acknowledgement briefly offered the same button again, then
restarted encounter discovery. The hunt finished while reconnecting.

- Use the matching private grant's `selfAfk` for the whole battle display.
  Keep the company identity, current actor, public reach and other players'
  turns. Hide private orders, forecasts and clock while the company skips
  turns. Show the consequence and a single «Вернуться к управлению».
  Distinguish sending from acceptance. Preserve uncertain command retry.
- The server records the current activation epoch. The next activation
  assigned to this participant restores manual orders. Keep the existing
  connection on acknowledgement. Only a fresh grant can restore orders.
  Ignore replies to an earlier encounter or connection. A failed request
  remains retryable. If combat ends, retain its result. On reconnect
  recover the request from the saved participant. No timeout, command,
  battle rule or persistent data change.
- Check the AFK card against a manual turn and a foreign turn. Reproduce
  pending, accepted, retry and fresh control, including a late reply after
  resolution. Look for actual reachable targets in landscape Chrome.

**Landscape correction.** On the same route at 844 × 390 the target names
ended at y=411, below the parchment at y=383. Keep cost, risks and likely
targets or shortfall together above route details. Retain the desktop
controls, path and terrain. Check both choices without scrolling.

**Consecutive turns.** The saved policies on a second disposable hunt
gave the next owned fighter a 30-second HUMAN deadline while the account
was already skipping turns. In the server executor, include the current
timeout owner when choosing the next policy, before writing any changes.
Use the existing one-second AFK policy unless a saved request is due.
Leave other participants and existing deadlines alone. Keep the wait,
receipt, participant update and new deadline in the same transaction.
Check both branches with consecutive owned turns in PostgreSQL. Existing
replay data, commands and policy definitions stay unchanged.

**LOCAL checks.** On the second copy in landscape Chrome 159 the captain
[skipped](../engineering/evidence/sheepfold-20261220/reach-skipped.jpg).
Pressed «Вернуться к управлению» once. The room stayed open through
[acknowledgement](../engineering/evidence/sheepfold-20261220/reach-accepted.jpg).
[Rell had 4 AP and manual orders](../engineering/evidence/sheepfold-20261220/reach-back.jpg).
PostgreSQL at epoch 7 showed AFK cleared and no pending request. This run
preceded the deadline fix. Four isolated PostgreSQL checks then passed,
including the two consecutive policies, matching deadlines, a command
race, replay and reload. One access test and 132 web tests passed,
including rejected, retried and late requests. A stalled request times
out after ten seconds. Web and server types and scoped lint passed.

Mounted the movement panel with two targets, low AP, low stamina and
fire plus one free attack in Chrome at 740 × 360, 844 × 390 and 1440 × 900.
The cost, warnings and follow-up fit on all twelve checks. Replayed the
first eight recorded commands locally to confirm the short route in
the campaign renderer. These are display fixtures. No new orders. The
wide field still makes fighters hard to distinguish in landscape.
Full suite NOT_RUN. Logs in `output/vitals/v7-*`.

### Reading a fight on a short screen

The painted yard opens at the same scale as Home. In the 844 × 390
sheepfold run the seven foot markers cover the fighters' bodies.
At entry and on resize, use the measured space between the queue and
orders to fit the company and current threat on a short campaign screen.
Keep the active fighter and nearest attacker identifiable. Keep the
entire painted field registered to its hexes and reachable via Home.
Preserve manual inspection, motion, desktop composition, explicit
all-unit lab framing and retreat markers. No new layout, orders, data
or authority. Compare the same recorded turn in Chrome at both landscape
sizes and desktop. Inspect a portrait, return Home and resize.

**LOCAL over `be10ada1`.** Fit the standing fighters and gate labels
when the entire painting would leave less than 60 CSS pixels per hex
across. The same threshold keeps letters at the fighters' feet until
the 56 px health strips have a four-pixel gap. The overhead name can
yield its reserved row in a crowded rank. The active ring and queue stay.
The first trial reserved that row, which left almost no gain at 740.
The next trial let two strips cover the rank behind. Both were discarded.

Mounted revision 8 of the second sheepfold fight in Chrome. At 844 × 390
the top edges of markers A, B and C fell at y=195, 171 and 147. Home
restored 194, 178 and 162. Checked the seven letters at 740 × 360,
portrait focus on the active fighter and the painted field with health
strips at 1440 × 900. Seven suites passed 125 checks, including the
marker transition at 23 and 24 pixels per world unit. Scoped lint and
production build passed with the existing chunk warning. See
`output/vitals/v7-yardfitfinal.log`.

**Live correction.** On the next disposable hunt the extra first-turn
help button pushed the retreat choices beyond the order frame at
844 × 390 and below the window at 740 × 360. Keep the four destinations
on screen alongside the main actions and prices. Keep unavailable cells
disabled and distinguish selection from issuing a move. Check the first
turn with and without a learned technique and with guidance available.
Preserve the field opening and desktop controls.

**Chrome 159 · live copy.** At sunset entered from «Место», selected
the [short step](../engineering/evidence/sheepfold-20261220/reach-compact.jpg)
and read both names at 844 and 740. The highlighted queue portrait
[focused Mora](../engineering/evidence/sheepfold-20261220/fit-close.jpg).
[Home](../engineering/evidence/sheepfold-20261220/fit-home.jpg) restored
the overview. Let Mora's timer expire and requested control during the
captain's skip. [Rell returned with 29 seconds showing](../engineering/evidence/sheepfold-20261220/fit-back.jpg).
PostgreSQL recorded HUMAN 30 s, AFK 1 s and HUMAN 30 s at epochs 5–7.
The participant had no pending request and AFK was false. This checks
the new scheduling rule through the UI. No outcome or balance claim.

**Order layout after the live run.** The help and secondary controls
now share a column. Reserve the bottom row for retreat. Reused the
recorded position with mounted controls in Chrome, with and without a
technique, [tutorial available](../engineering/evidence/sheepfold-20261220/orders-start.jpg)
and [step three open](../engineering/evidence/sheepfold-20261220/orders-guide.jpg).
At 667 × 375, 740 × 360, 844 × 390, 960 × 500, 1024 × 500 and 1440 × 900,
all button centres were reachable within the panel. Selecting the first
cell invoked the selection callback. The fourth stayed disabled. All 24
combinations passed. Logs in `output/vitals/orders-{check,final}.log`.
21 focused order, guide and recovery checks passed, as did the web build
with the chunk warning. Native touch and a full manual fight NOT_RUN.
Prettier flags only the existing trace table at the start of
`CAMPAIGN-DEPTH.md`. Its spacing is outside this change.
Next compare a spear flank and withdrawal around cover in campaign 3B.

### Who can hit me if I leave?

20 December 2026 · [Campaign depth 3B](CAMPAIGN-DEPTH.md#3-tactical-roles-and-terrain)
over `c23ba2e9`. In the sheepfold the owner saw a count on both routes.
It did not identify which wolf could strike before the step. The core
already [quotes departure attacks](../wiki/mechanics/zone-of-control.md).
Compare who threatens a withdrawal, what a shield changes and whether
to hold position. A preview never sends an order or consumes a reaction.

1. Core must bound the possible health and armor loss on hit, including
   an earlier miss that leaves armor intact. Compare against execution
   and preserve the original state, RNG, replay and order of reactions.
   The displayed chance is for the current condition of the mover.
   An earlier wound or morale loss may change a later chance.
2. Extend each private tactical move with optional `reactions` in core
   order. Each contains only `attackerId`, `hitChance`, and `damage` with
   health and armor ranges. The length matches `reactionCount`. Validate
   exact fields, unique IDs, percentages and ordered ranges. Ship strict
   protocol and web readers before server emission. Preserve count-only
   grants and the public board. No new command, stored field or migration.
3. Use only a matching owner grant and visible active enemies. Show
   the count, first attacker and risk before the follow-up. Let the player
   inspect all attackers in order and see conditional loss ranges. Never
   promise survival. Fall back to the count for unknown identities.
   Refresh on a new turn or reconnect. Hide private advice while skipping.
4. Check a safe step, single and multiple attackers, fire, stale and
   foreign readings, malformed ranges and a mixed hit/miss. Inspect the
   route and retreat controls in Chrome on desktop and short screens.
   Compare the recorded sheepfold move to its logged outcome. Separate
   fixture, recorded and live evidence.

**Reader and simulation checks.** A V7 departure against two enemies
exposed a low armor ceiling. The first attacker missed (98 against 5%).
The second hit (18 against 95%) and broke all 20 armor. The old estimate
assumed damage from the first blow. The player forecast now also bounds
the second hit against intact armor. Tactical AI still reads the original
movement values, preserving its decisions. The focused run passed 46 core
checks, including spear lines and AI, 18 protocol checks and 134 web
checks. Core and protocol builds and core and web type checks passed.

**Mounted view.** Used the saved sheepfold position before command nine
with the core preview added to the private grant. Added a second attacker
and fire only as layout fixtures. In the first design the second row
pushed the next action below the fold. The revised summary shows the
attackers and chances first, with a separate breakdown for multiple
hits. At 1440 × 900, 844 × 390, 740 × 360 and 667 × 375, all 12 combinations
kept the follow-up at least 15 px above the bottom with no horizontal
overflow. See the [two-attacker fixture](../engineering/evidence/sheepfold-20261220/risk-fixture.jpg)
and `output/vitals/v7-riskui5.log`. Native touch NOT_RUN.
**Server over `b2633475`.** Send nonempty lists only through the
actor's tactical grant. Eighteen encounter and lab projection tests
passed, including a safe cell, a departure, a foreign controller and
absence of private tactics from the public projection. Server types and
scoped lint passed. No state or replay writer changed.

**Live campaign.** Chrome 159 on the disposable `reach_risk` hunt at
night. At 1440 × 900 the [exit](../engineering/evidence/sheepfold-20261220/risk-far.jpg)
and [short move](../engineering/evidence/sheepfold-20261220/risk-near.jpg)
showed the same attacker, Волк 1 at 80%, 3–5 health and 14–20 armor
on hit. At [844 × 390](../engineering/evidence/sheepfold-20261220/risk-mobile.jpg)
the cost, warning, both possible targets and four exit controls fit.
Clicked «Переместиться» once. [Mora arrived](../engineering/evidence/sheepfold-20261220/risk-move.jpg)
at (−2, −1) with 3 AP, 76 stamina, 60 health and 40 armor. The saved
revision 9 event recorded wolf 02, chance 80, roll 95, miss. This also
matched the separate earlier hunt and its offline replay. The movement
event summarizes the route first in the log. Execution resolves a free
strike before paying for the step.

**Same position, different equipment.** On pure copies of revision 8,
changed only the weapon and current armor. All eight departure chances
matched execution and the original state stayed intact. One step costs
1 AP and 4 stamina here. The sword and shield reduce incoming risk but
leave both wolves out of reach. A heavy attack needs the full turn.

| Weapon           | Wolf hit chance | Ordinary targets after one step |
| ---------------- | --------------- | ------------------------------- |
| Sword and shield | 75%             | None                            |
| Spear            | 80%             | Two                             |
| Bow              | 85%             | Four                            |
| Great weapon     | 85%             | Insufficient AP                 |

At 5 armor the same blow costs 12–20 health and 5 armor if it hits.
These are conditional estimates. The rolls missed. Equipment changes
were offline comparisons, outside the player's saved inventory. See
`output/vitals/v7-riskroles.log`. Native touch and live multi-attacker
withdrawal NOT_RUN. Next connect the names on the forecast to the
letters on the initiative strip and field. A full 3B trial remains open.

### Which wolf is it?

At `a8669107` the [short view](../engineering/evidence/sheepfold-20261220/risk-mobile.jpg)
shows D and E on the ground and in initiative. The warning calls the
attacker Волк 1 and the possible targets Волк 1 and Волк 2. Inspecting
a portrait to identify it replaces the route forecast during a timed turn.

- When overview markers are visible, place the same marker beside each
  named enemy in the departure warning, damage breakdown and possible
  targets. Preserve names for accessible reading. Close view keeps the
  existing plain names. No new controls or camera movements.
- Use the existing `battleUnitMarker` over the full current roster.
  Never derive letters from turn order, list of attackers, active subset
  or a name. Omit keys for missing units and count-only warnings.
  Keep the existing identity checks, visibility, commands and saves.
- In `BattleForecast` and the painted HUD check reversed target order,
  unknown names, both zoom states, a long route and small-screen wrapping.
  Compare the exact field and initiative labels on the saved sheepfold.
  Refresh with the view on turn change or reconnect.

**20 December · mounted Chrome 159.** Reused the overview state and
the roster marker already shared by the field and the initiative strip.
In the [saved position](../engineering/evidence/sheepfold-20261220/risk-keys.jpg)
D was the attacker, D and E were in reach. At close zoom the letters
disappeared with the field markers. Compared each visible forecast
marker to the field name and the unit ID on the initiative portrait.
Checked both routes and two additional fixtures with two attackers,
with and without fire, at four sizes from 667 × 375 to 1440 × 900.
All 16 fit the follow-up with at least 14 px to spare. No horizontal
overflow. The 128 focused checks, web types and scoped lint passed.

On the mounted command desk the first exit button selected (−3, 0).
Changing the route scrolled back to the warning. A stale grant removed
all forecast markers. Two fixture errors were corrected before this
check passed. The exit selector needed its full accessible name, and a
stale grant has no attack array. Logs in `output/vitals/v7-riskmarks.log`
and `output/vitals/v7-riskdesk3.log`. The labels follow the current
roster and do not guarantee a persistent letter if the roster order
changes. Live sign-in and native touch with this last change NOT_RUN.
Next compare holding a lane with stepping around cover in campaign 3B.

### Find a line around the fence

20 December · campaign 3B over `bb23c1e3`. In the saved sheepfold
at revision 8, Mora at (−1, −2) cannot thrust at Волк 2 on (0, −1).
The fence at (0, −2) screens the wolf. The existing message says to
change position. Finding the one affordable approach during a 30-second
turn requires checking the cells individually.

- Inspect an enemy outside ordinary reach or behind cover. After the
  player selects it, offer «Показать путь» only when a current private
  move names this specific enemy among affordable ordinary attacks.
  A hover by itself, a target already in reach, a selected skill, panic,
  skipped turns, missing control, a pending command and old or disconnected
  grants must not expose the shortcut.
- The campaign panel uses only published moves and both permissions.
  Show one example path. Prefer fewer free strikes, then lower fire damage,
  then lower AP and stamina cost, then the original order. This heuristic
  cannot promise safety. Skip certainly lethal fire. No client ray casting.
- The forecast button uses the same hex selection as a field click.
  Replace target inspection with the quoted path, risks and next targets.
  Spend nothing until «Переместиться». The player can choose another
  target, cell or order. After movement, read the new grant before any
  attack. No automatic attack, command change, storage or rule change.
  Reconnect and activation changes use existing selection and grant checks.
- Test the panel, mounted button and compact layout. Check that changing
  target or losing permission removes the shortcut and preview emits no
  command. Compare with a real campaign step and a separate spear order
  against the screened wolf after repositioning.

### What can I still do after moving?

Campaign 3B · over `bb23c1e3`. The [longer route](../engineering/evidence/sheepfold-20261220/risk-far.jpg)
leaves 2 AP. It rules out a spear attack, but ordinary defense is
still affordable. The shield button gives no price, and «Без удара»
can look like a lost turn. Help a fighter plan where to stop and hold.

- Add optional `defendCost` to the acting owner's private tactical
  quote, with the same exact AP and stamina shape as the ordinary
  attack price. Read the stored ruleset. Omit for panic or missing
  capability. Show the cost even if a resource is short. The existing
  allowed intents remain the sole authority for the button.
- Project the cost through matching private views only. On the shield
  command show the quote and explain that ordinary defense protects
  this fighter and ends the turn. Distinguish the learned shield brace.
  When a selected route leaves no ordinary attack, show whether the
  remaining AP and stamina cover defense. Never advise it after certain
  death. Injuries or panic can still prevent an order on arrival.
- Keep old grants valid without inventing costs. Ship protocol and web
  readers before enabling server output. Use the existing activation,
  invalidation and selection rules. No command, storage, replay, balance
  or price changes. Test partial, invalid, stale and foreign quotes, both
  resource boundaries, compact screens and a real hold after a move.

**Reader checks for both choices.** The protocol build and 18 tests
passed. The web run passed 145 tests, type checking and scoped lint.
The recovery test originally expected revision 4 after the refreshed
grant at 5. Corrected the expected revision and verified the explicit
move used 5. Neither target inspection nor route selection sent an order.

Mounted the actual campaign panel in Chrome 159 with the saved private
quote plus a 2 AP, 8 stamina defense price. Replaced only the connection.
At 1440 × 900, 844 × 390, 740 × 360 and 667 × 375, hovering over Волк 2
gave no path button. Selecting it exposed the obstruction and button.
The button selected the one-step path to both wolves without moving.
Selecting the exit instead showed the shortfall for attacking and enough
for defense. The shield tooltip fit each viewport. Selecting Волк 1
restored direct attack. Reconnecting removed the path button. No
commands emitted. See `output/vitals/v7-line2.log`. Server emission
and the live comparison follow separately.

**Keep the chosen enemy while comparing cells.** On the first live run
in `reach_fence`, selecting Волк 2 and moving the pointer across the
field to (80, 85) replaced the button with an unrelated movement quote.
The timer expired while looking for it. In BattleView, keep the button
at the top of the forecast for the selected enemy, named explicitly.
Hover must still show the actual cell or fighter under the pointer for
right-click orders. The existing grant and selection own the shortcut.
Check the button position across a cell and a different portrait, then
click through the move, attack and defense alternatives on isolated saves.

The portrait close-up in `reach_spear` also cropped the proposed step
behind the orders. «Показать путь» should use the existing overview
camera to reveal the approach, including the attacker on the other side
of the mover. Keep ordinary field selection and camera controls intact.
Exclude a route from suggestions and suppress follow-up advice if fire
and unavoidable damage already exhaust the fighter's health. Count only
the minimum quoted health loss from guaranteed hits. Voluntary inspection
and risky moves remain available. No client-side damage simulation.

**20 December · live check over `434dbca7`.** Chrome 159 and two migrated
PostgreSQL copies of the accepted night hunt. The first copy had a QA
epoch later than its exploration history. Restored the original epoch
on the test copies and used the QA offset for night. Both V7 states
matched through revision 8 apart from battle ID, seed 483272175.
The [pinned shortcut](../engineering/evidence/sheepfold-20261220/spear-fence.jpg)
survived pointer travel. No order before «Переместиться». Both routes
exposed Mora to Волк 1 at 80%, roll 95, miss.

| Choice                                                                             | Revision 9                         | Revision 10                                                                                                            |
| ---------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Step around the fence](../engineering/evidence/sheepfold-20261220/guard-path.jpg) | (−2, −1), 3 AP and 76 stamina left | [Spear at Волк 2](../engineering/evidence/sheepfold-20261220/spear-thrust.jpg), 59%, roll 61, missed. 62 stamina left. |
| [Move to the exit](../engineering/evidence/sheepfold-20261220/guard-exit.jpg)      | (−3, 0), 2 AP and 72 stamina left  | Defend cost 2 AP and 8 stamina. Guarding at 64 stamina, captain took over.                                             |

The second run included the new overview. Subsequent orders used
one-action autoplay. No timeouts on either comparison. The first fight
ended with three wolves dead and the leader gone, no trophy. The second
ended with two company deaths. Nobody attacked Mora during her guard.
Replayed all 56 and 52 commands respectively to the stored final states.
These trials cannot establish mitigation or comparative balance.

Mounted all four viewport sizes again. The first overview run timed
out taking a screenshot. In isolation with a longer capture timeout
the [short view](../engineering/evidence/sheepfold-20261220/line-final-route740.jpg)
and three other sizes kept the button fixed while inspecting a second
portrait and a cell. Mouse activation selected the path. Reconnection
removed the button. The lab permits guaranteed melee hits, current
campaign wolves do not. Tested fatal minimum damage, lethal fire and
near misses separately. Native touch NOT_RUN.

### Return to the unfinished battle first

After defeat in `reach_guard`, the captain and Mora were dead and Rell
could take command. Reload showed all three at full health while the
journal asked the player to wait for settlement. On a slow local Vite
run the browser requested the active encounter 96 s after navigation.
The successor prompt eventually appeared, then disappeared during a
second discovery from the journal. This is a startup observation, not a
production timing or a loss of saved data.

- If the authenticated company read reports `holdings.care.readiness.inBattle`,
  restore EncounterPanel before requesting the map or mounting the journal,
  roster or absence report. Show loading, then the current turn, pending
  decision or retry. A missing flag retains the ordinary startup path.
- The flag is a routing hint only. The existing active encounter, projection,
  leadership and command checks still own access. Keep the same scope,
  appearance, retry, lost session and return behavior. If settlement wins
  the race, offer a fresh read of the company. Never restore an old roster
  from the first response. No new endpoint, cached authority or save change.
- In App, test this branch and the next company read. Re-enter the actual
  loss before choosing Rell, check that no map opens first, settle and
  verify the surviving leader, casualties and next action after reload.

**Observed.** Before and after a local API and web restart, Chrome
restored [Rell's choice](../engineering/evidence/sheepfold-20261220/guard-first-choice.jpg)
with no world or contract request. Two local starts took 30 and 46
seconds from the sign-in screen through the prompt. Production latency
NOT_MEASURED. After naming Rell, one permanent choice and applied effects
were present in PostgreSQL. «К поручению» returned to the company.
Fresh login showed Mora and the captain dead, [Rell leading](../engineering/evidence/sheepfold-20261220/guard-training.jpg)
at 57/100 with two light wounds and a coat at 0/40. The journal offered
another fight against the three remaining wolves. No new lesson chosen.

The App test initially expected two total company reads. The ordinary
shell also refreshes after world entry. Verified the first read precedes
recovery and the second precedes the world request. The race with a
settlement is covered by the panel test. See `output/vitals/fence-*`
and `guard-*`. Passed 18 server projection tests, 127 web battle tests
and 41 recovery checks (including the rerun of the panel suite).
Scoped lint, server and web type checks and the web build passed.
Vite warned about large chunks. Full suite NOT_RUN.
Next compare ordinary defense with a learned shield brace
when the defender actually takes a hit.

### Raise the shield before leaving contact

20 December · [3B](CAMPAIGN-DEPTH.md#3-tactical-roles-and-terrain) and
[4A](CAMPAIGN-DEPTH.md#4-progression-that-changes-a-turn) over `509fc4a8`.
Rell can afford two orders at the sheepfold gate. Ordinary defense
ends his turn. Moving first lets three wolves strike before the shield
can help. A learned brace leaves him enough time to take the same path.
In a replay with only the learned rank added, each initial 74% chance
fell to 54% after bracing. Whether players recognize this option unaided
is unknown.

On a threatened route, show when «Упор щитом» can come first. Use the
same owned, connected turn and legal self target as the command desk.
Compare the sum of both prices with the private AP and stamina quote.
Keep the current danger, ordinary defense and attack forecasts distinct
from this alternative. Hide the suggestion on safe and certainly fatal
routes, during recovery, after spending the order and for other builds.
Selecting a hex sends nothing. The player can still walk immediately.
After a brace, wait for the next private quote and let the player
confirm movement separately. Never manufacture new odds on the client.

Web only, in EncounterPanel and the battle presentation and forecast.
Keep command validation, protocol, replay, costs, settlement and the
permanent choice unchanged. Check exact resources and shortages,
wrong targets, stale control, panic, reconnection, and the refreshed
forecast at desktop and landscape sizes. Compare a hit with and without
the skill. Separately try learning it and returning to battle on a copy
of the surviving company's save.

**Local result.** In a copy of the V7 gate setup, seed 483272175,
give Rell rank one and repeat twelve orders. At 60 health, 40 armor,
80 stamina and 4 AP, choose (−3, 1) for 2 AP and 8 stamina.

| Order             | Health left | Armor left | Stamina left |
| ----------------- | ----------: | ---------: | -----------: |
| Walk, then defend |          37 |          0 |           64 |
| Walk, then brace  |          37 |          0 |           60 |
| Brace, then walk  |          60 |         40 |           60 |

The misses changed subsequent rolls. For a separate comparison hold
position with seed 483272178. The same roll of 17 cost 4 health and
20 armor after waiting, 3 and 15 after defense, 2 and 12 after
bracing. Brace cost four more stamina than defense and left 2 AP.
These two turns do not establish balance.

In mounted Chrome with the server quotes, compare the [selected path](../engineering/evidence/sheepfold-20261220/brace-route1440.jpg)
with the [updated odds](../engineering/evidence/sheepfold-20261220/brace-changed1440.jpg).
The first copy clipped at 667×375. Shorter text fits there and at
740×360, 844×390 and 1440×900. Preview issued no order. A live
brace followed by a walk remains open.

### Check morale before a rematch

The copied company lost its last fighter on the next hunt. After two
deaths, Rell learned «Упор щитом», repaired his coat to 5/40, rested
until he had 100/100 health and returned to duty. Nothing in that
sequence or the invitation to fight again showed his known 0 morale.
The [opening](../engineering/evidence/sheepfold-20261220/brace-start.jpg)
gave him 1 morale and panic. He could neither brace nor attack.

Use the owner's last observed morale in the roster, development,
recovery and departure review. At 20 or below, flag a risk of panic
beside the actual hunt decision, even with a complete loadout. Explain
the lost orders and let the existing roster shortcut lead to the same
fighter and back. Keep joining optional. The observation can differ
from the next battle's value because of the leader, party size,
the admission floor and events before the first turn. Do not compute
a tactical value or authorize an order from it.

The [rest estimate](../../packages/game-core/src/company/physical-recovery.ts)
covers health, stamina and wounds only. Explain that morale needs a
rest assignment in a stationary field camp with food. A hostile site
can block camping. No promise of safety, timing, new command or change
to recovery. Use only observed living fighters in today's company.
Omit missing values on old reads, preserve zero, suppress stale hunt
warnings on refresh or failure. Check the boundary, a healthy fully
equipped fighter, a fallen comrade, recovery and return from the roster.

**Local result.** Two isolated PostgreSQL copies of the same loss.
Rell had Defense 6, Blades 4, two light wounds, 57/100 health,
88 stamina, 0 morale and a ruined coat. In Chrome each copy learned
the permanent brace, healed fully and spent one kit on 5 armor.
The original company kept its choice. QA time advanced for travel,
rest and night.

- At Северный Двор, resting without camp left morale at zero.
  Both attempts to flee spent a turn in place. Rell died in round 3.
- From the [warning at the hunt](../engineering/evidence/sheepfold-20261220/morale-contract.jpg)
  the roster opened on Rell and returned focus to the same contract.
  At Каменный Брод he rested in camp from tick 2831. After two days
  he had full health and [20 morale](../engineering/evidence/sheepfold-20261220/morale-boundary.jpg).
  At [21](../engineering/evidence/sheepfold-20261220/morale-21.jpg) the warning cleared.
  He returned to duty and [faced the same pack](../engineering/evidence/sheepfold-20261220/morale-attack.jpg).
  Single-order autoplay used brace. After waiting and taking hits he
  had 40 health, no armor and 13 morale. He panicked and died in round 3.

Both archived V7 fights matched replay exactly (16 and 19 commands,
seed 483272175). All three wolves acted before Rell. Neither opening
left a legal step. Check that deployment separately. The warning
describes risk, and crossing 20 offers no guarantee of surviving a hit.

### When flight spends a turn in place

The three wolves pinned Rell against the fence. In the first rematch
both «Бежать» commands became waits with no movement. The panel said
that wolves might strike in pursuit. During panic, an empty manual
movement list is normal and cannot explain the difference.

On an owned, panicked turn with permission to flee, add an optional
private `fleeBlocked: true` only if even the unrestricted
`findCombatEscapePlan(state, actor, false)` finds no route. Every safe
route is also reachable without the hazard exclusions. This check is
independent of how far the fighter can afford to go this turn. Never
promise movement when the flag is absent. Show the cost of the futile
attempt before the order. Preserve the existing permission to wait,
try anyway, surrender when offered or retreat immediately on an exit.
No new pathfinder, public data, policy, combat, receipt or save changes.

Land the strict protocol reader and web feedback before the server
emitter. Old clients reject unknown preview fields. Update readers
before enabling the new server and roll back the emitter first.
Test a trapped actor, a reachable exit, omitted and malformed values,
lost control and the unchanged command. Inspect the saved turn in
Chrome, including the smallest landscape size.

**Local result over `73ea6c92`.** The archived first rematch at
revision 7 produced the flag in Rell’s private grant only. The
[667×375 panel](../engineering/evidence/sheepfold-20261220/flight-667.jpg)
shows the lost turn with «Бежать» still enabled. Mounted Chrome also
passed at 740×360, 844×390 and 1440×900. No automatic order.
The server projection test distinguishes a sealed exit from standing
on it, a route through fire, missing permission and a foreign viewer.
Protocol and web regressions, server and web types, scoped lint and
format passed. The web build warned about large chunks. Full suite
and native touch NOT_RUN. Comprehension and balance NOT_MEASURED.

### Leave room to act at the sheepfold

On two saved solo rematches, three wolves with initiative 55 moved
before Rell at 40. The board edge, fence at (0,−2) and three occupied
neighbors left him at (−1,−2) with no step. Changing only the seed
from 483272175 through 483272180 gave no route in six of six starts.
When panicked he could only lose a turn. Treatment alone cannot change
the geometry.

For new attempts after the first at this yard, let the company return
from the middle of its own side. Swap the first and eighth allied
positions in the hunt profile’s existing repeat list mechanism. The
first fighter starts at (−2,0) with a line back to the edge. This
retains the other seven positions, both fences, all four enemy
positions, initiative, enemy behavior and hazards. A fighter still
risks free attacks when leaving contact. Initial hunts and other sites
keep their order. Admission already stores explicit positions in V7
setups. Never reassign existing units on resume or replay. No schema,
command, reward, morale or random stream changes.

Check all nine slots, one to three allies, a partial and full pack,
a legal withdrawal and the danger along it. A route is no promise of
survival. Use the existing profile and admission path. Try a new JOIN
from another copy of the loss, compare a first order with the old
opening and replay the recorded fights after the change.

**Rematch feedback.** On the first live withdrawal the self-targeted brace
asked for a target after taking effect. At the exit the panicked fighter
still got directions for running. Back at the village the loading card
briefly named a different hunt. Use the current actor's guard state and
private grant in the web command desk and battle view. Explain an active
guard when the self target is unavailable. At a confirmed exit show
«Отступить» while the player can issue it. Keep the existing panic guidance
away from the edge and never infer permission from position alone.
While the journal loads, show the selected contract or a neutral loading
state. On return and reload check the title, remaining pack and retry.
No new command, projection, saved field or automatic order.

**A1–A2 · Local result, 20 December 2026.** The V7 campaign AI left
an exit in all six fixture openings. With three allies the first mover
could reach the edge without a free attack. Solo moves drew reactions.
Both archived defeats still reproduced their saved states in 16 and
19 commands. The first deployment stayed at (−1,−2).

On two separate PostgreSQL copies, Rell learned the brace, repaired
his coat and rested at Каменный Брод to 21 morale. Chrome at 1440×900
used the development company login and accelerated travel, camp and
night. Combat ran in real time. On attempt 2 at (−2,0), after all
three wolves acted, the first hit forecast fell from 84% to 64% with
the brace. Moving to (−3,0) cost 1 AP and drew three attacks. Rell
panicked but could still retreat with 1 AP left. No one died.

The second run showed the active guard, prompted «Отступить» and
displayed only «Волки у овчарни» on return. After reload Rell had
80/100 health, 82 stamina, 13 morale, no wounds and 0/40 coat protection.
All three wolves remained. The company kept 800 crowns and could retry
at night or leave to recover. The ten saved commands replayed exactly
with seed 483272175 and terminal effects applied. Evidence is local in
`output/beta/b295f9f7/{rematch,confirm}/`. Other parties, devices and
unaided comprehension remain unmeasured.

## Can I still strike after a step?

On the approach to the sheepfold gate a shield bearer needs to choose
between closing one cell and taking a longer path. In the campaign
every destination uses the generic movement colour, even though the lab
already distinguishes routes that leave enough AP and stamina to strike.

- Use the existing game-core movement affordability preview in the
  server's private tactical grant. Keep only the current actor's
  information. No preview in panic, on a foreign or stale turn, or
  without control. No extra reads, commands, RNG, replay or save changes.
- Add optional boolean `attackAffordableAfter` on each move. Validate
  strictly and preserve it in the encounter adapter. Old or mixed lists
  retain generic colours. Refresh on movement and reconnect. A selection
  changes no state. The accepted order remains the authority.
- Reuse the two movement bands. Describe the selected route in the
  forecast even without colour. The price covers a normal weapon attack,
  never a guaranteed target, hit, survival or learned technique. Preserve
  warnings about free strikes and fire. Check both flag values, old grants,
  missing control, invalid input and actual orders against the preview.
- Compare two openings on copies of the accepted night hunt. Inspect
  actual occupancy and costs before choosing a route. Record casualties,
  resources and relevant limits before drawing a balance conclusion.

The hold trial left Mora as the only candidate. «К поручению» briefly
showed the village, then reopened the same result because the server
still needed a decision. Withhold continuation until the first leadership read for the
current encounter and owner. Keep it hidden during retry or an outstanding
choice with candidates. Show a waiting message while the read is pending. A rejected or lost POST must leave the decision recoverable.
Restore return on a confirmed choice, no candidates or resolution. Check
reload before the choice, selection, settlement and the saved leader.

### Two ways out of the sheepfold

20 December 2026 · Local Chrome 159, Dex and isolated PostgreSQL over
`354fc13a`. Copied the accepted «Волки у овчарни» before JOIN and
advanced the QA world clock to night on each copy. Both V6 setups
matched apart from battle ID. Seed 483272175, three fighters at 60 health
and 80 stamina, armour 40/60/40, morale 50. All four wolves moved before
Mora. The gap (0,−1) and the mud (0,0) were already occupied. Compared
standing still with a step back diagonally from (−1,−2) to (−2,−1).
Individual browser orders, no player autoplay or timeout. Attack the first
legal portrait in initiative order, flee in panic, otherwise end the turn.

- At 1440 × 900 after reload, the [long way](../engineering/evidence/sheepfold-20261220/fold_step-far.jpg)
  cost 2 AP and 8 stamina. The [short way](../engineering/evidence/sheepfold-20261220/fold_step-near.jpg)
  cost 1 and 4. Both warned of one free strike. It
  [missed](../engineering/evidence/sheepfold-20261220/fold_step-moved.jpg).
  Mora had 3 AP and 76 stamina, enough for the quoted 59% spear attack
  at 3 and 14. After nine attacks, nine waits and two flights,
  [round five](../engineering/evidence/sheepfold-20261220/fold_step-end.jpg)
  ended at revision 59. Rell and one wolf died. Mora and the captain
  escaped at 9 and 8 health without armour. The roster showed 49/100
  with light and severe wounds and 48/100 with two light wounds.
- At 1280 × 720, inspected the exit then held and attacked the same
  wolf at 59%. Eight attacks, eight waits and three flights ended in
  round four at revision 52. Four wolves survived. Only Mora escaped
  at 22 health and zero armour. Neither run earned a pelt or changed
  the 800 crowns. The captain's death required a successor.
- Reloaded before naming Mora. Dropped the POST reply after HTTP 202.
  A read confirmed the choice. Restarted API and web and signed back in.
  [Mora led at 62/100](../engineering/evidence/sheepfold-20261220/hold-restarted-leader.jpg)
  with one light wound, coat 0/40 and two dead companions. Repeated the
  hold at a later night with a delayed initial read and a forced 503.
  [Retry](../engineering/evidence/sheepfold-20261220/hold-offline.jpg) and
  [selection](../engineering/evidence/sheepfold-20261220/hold-valid.jpg)
  offered no premature return. Lost the 202 reply again. The next read
  [restored return](../engineering/evidence/sheepfold-20261220/hold-confirmed.jpg)
  to the unfinished hunt. Each database had one choice and applied effects.

**Offline diagnostic.** Starting from the same V6 setup in memory,
`chooseTacticalCombatCommand` for wolves and the orders above reproduced
both revisions, casualties and survivor pools. Ran 20 consecutive seeds
483272175–483272194 for each plan. Also tried targeting the least healthy
legal wolf, breaking ties by initiative. No changes to saves or replays.

| Opening and target  | Fighters alive out of 60 | Field wins out of 20 | All wolves killed |
| ------------------- | -----------------------: | -------------------: | ----------------: |
| Hold, first legal   |                       30 |                    7 |                 2 |
| Step, first legal   |                       36 |                    6 |                 2 |
| Hold, lowest health |                       32 |                    4 |                 1 |
| Step, lowest health |                       40 |                    8 |                 3 |

At the second seed holding won the field with a wolf alive. Stepping
lost with two survivors. A field win alone does not establish a reward.
The changed orders affect both later rolls and enemy decisions. These
are scripted kernel results. NOT_MEASURED player preference or balance.
No changes to combat rules. Ten selected PostgreSQL cases passed, including
an actual one-AP move followed by a three-AP shot. 210 focused tests
passed. Full roster facing and uncoached play remain open.

### Reading the gap and the free strike

The sheepfold contract tells the player to hold a break in the enclosure.
The two authoritative blocked cells instead show piles of briars.
After a step, focusing a wolf from the initiative row magnifies the
previous «ПРОМАХ» and clips it under that row. The player needs to see
where the gap is and who just escaped the free strike.

- Use the existing woven hurdle for anonymous sheepfold obstacles in
  `fieldObstacle`. Keep explicitly authored objects and other fields.
  Compare the two blocked cells and the gap in the campaign at night
  and with the grid on. The painted perimeter is scenery. Inspect the
  four retreat cells before considering any change to the exits.
  The first full grid at 1440 × 900 put the top rank under the shed
  and the right edge on the fence. Fit the small campaign field inside
  the open court of the original 1216 × 642 painting. Keep the four
  exits and the workshop projection. Contain the camera at every size,
  including when the dock disappears.
- In `sprite-battle-scene`, keep the confirmed result attached to the
  original target through portrait focus, pan, overview and resize.
  Use the existing screen-size and collision rules again after camera
  changes. Keep the same texture. If no placement fits, hide it until
  space returns or the next order replaces it. Check the original
  missed free strike, a follow-up attack and the next turn at both
  desktop sizes. Clear the last plaque under the result panel, which
  covered half the final health loss at 1280 × 720. Keep the event log.
- Presentation only. No new assets, extra movement restrictions, changed
  orders, visibility, admission, save format or replay semantics.

20 December 2026 · Local Chrome 159 over `70053860`. Entered the
accepted hunt on fresh copies at night using the QA clock. Compared
the [night grid](../engineering/evidence/sheepfold-20261220/court-grid.jpg)
at 1440 × 900 with the [daylight toggle](../engineering/evidence/sheepfold-20261220/court-day.jpg)
at 1280 × 720. The grid now clears the shelter and curved fence. Both
woven panels sit on the blocked cells. The four allied exit centres
lie on open ground. The wicket remains scenery beyond those cells.
The [guide](../wiki/combat-guide.md) shows the two updated quotes.

The free strike missed Mora. Her [result stayed below initiative](../engineering/evidence/sheepfold-20261220/court-retarget.jpg)
after clicking Wolf 1. Drag, resize and Home kept the label near her
strip. Her own miss appeared above Wolf 1. Ending the turn cleared it.
The [captain hit Wolf 2](../engineering/evidence/sheepfold-20261220/court-strike.jpg)
for 9 health and 10 armour, leaving 31/40 and 0. In the crowded overview
there was no free position for this label. The target card retained both
readings. A later timeout excludes that run from tactical comparisons.

Repeated the defeat with individual end turns on a separate copy after
fixing the clipped final damage label. The [last hit in the log](../engineering/evidence/sheepfold-20261220/court-log.jpg)
cost the captain 24 health. No partial plaque remained under the report
at either size. «К компании» returned to the archived company's summary.
75 focused tests across eight files, formatting, lint, web type check and
production build passed. Existing main chunk warning remains. NOT_RUN
a new workshop playthrough or every creature facing. NOT_MEASURED how
quickly a new player distinguishes the mud, the gap and the exit.

## Light on the two night hunts

The [mill investigation](M1-QUESTS.md#from-frol-to-the-old-mill) led to
a fight after sunset. Chrome showed the daytime field with the moon in
the campaign header. The renderer initialized every scene in daylight.

- Use the existing public encounter field classification for the two
  rosters that can only enter at night. The mill beast and the sheepfold
  pack have that restriction in [hunt profiles](../../packages/game-core/src/world/hunts.ts).
  Bandits at the same mill do not. Unknown or mixed opponents keep the
  existing default. Do not query another company's hunt or infer general
  admission time from a mutable world clock.
- Seed the first canvas frame and the light toggle together. Preserve
  the player's choice on later turns. A different encounter gets its
  own initial light. Reload defaults to the encounter setting. No change
  to sandbox defaults, visibility, commands, RNG, replay or saved data.
- Check the two rosters, a remaining wolf, mill raiders, mixed identities,
  manual change and the next battle. Inspect a live night field and HUD.
  General fights at either hour would need a stored admission phase.

**Local check, 20 December 2026.** In the [mill run](M1-QUESTS.md#from-frol-to-the-old-mill)
both companies joined before the first fight. Chrome showed six allies
and the beast in the [opening night scene](../engineering/evidence/mill-20261220/combined-night.jpg).
Switched to daylight and back. Single-action automatic orders on both
clients ended in [round three](../engineering/evidence/mill-20261220/combined-end.jpg).
Five allies stood and Борис retreated. No allies died. Another company's
fighters still use generic labels and can share faces. The sheepfold
check was a projection test. Manual tactical comparison was NOT_RUN.

## Painted campaign bridge — 2026-11-30

The company prepares its equipment, accepts a hunt from the ordinary board,
reaches its objective and readies its party. Current readiness can be confirmed
again after company changes. A second company may join through the existing
consent path. Both companies fight on the same side and each commands its own
admitted fighters. New attempts use the V6 encounter rules. Stored encounters
use their recorded setup and replay versions.

Win, retreat and surrender follow the recorded battle outcome. Reconnect
restores the battle or its finished public result. Invalid and foreign orders
leave it unchanged. Identical accepted orders recover their existing receipts.
Terminal settlement retains wounds, practice, survivors, lawful proof and gear
custody. The hunt’s lawful bearer can turn in the earned proof once.

The direct trial starts on the ordinary board and runs through a lawful hunt
join, one owned turn, a reconnect and terminal settlement. It checks that
the bearer can turn in proof once and the released party returns to the map.
The historical product acceptance below belongs to its original checkout.
The bridge reuses product source `1dfa0c96` and reconciled source `ea14f388`.
The combined candidate needs the contract and gear adapters from the M1 quest
port. First Hunt still uses its two authored opposing sides. Earned nicknames
need their own product adapter port.
Candidate SQL, type and browser verification are pending. Capacity is
NOT_MEASURED.

[Normalized M1](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/specs/001-warwrit-m1/spec.md) ·
[Battlefield specification](../wiki/battlefield-test-maps.md) ·
[Outcome ownership](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/docs/work-packages/m1-next/08-battle-outcomes.md)

## Pick a retreat cell from battle orders — 2026-11-30

On an owned turn in an ordinary hunt, find the company’s retreat cells in
the order dock. Select a reachable cell there or on the battlefield. The
selected exit stays highlighted and the Move order shows its quoted action
and stamina cost. Select another reachable exit to compare the cost, or
leave the destination unconfirmed. An unreachable exit remains visible.

Select Move to issue the order. If the server changes the turn or no longer
quotes the move, use the newly available choices when control returns.
After the fighter reaches an authorized exit, select Retreat to withdraw.
The two accepted orders save movement and withdrawal through the existing
campaign battle path.

The mounted campaign panel regression picked between two quoted exits,
showed their distinct costs, and left an unreachable exit disabled. A stale
or foreign quote offered no exit choices. Choosing a cell sent no order.
The explicit Move used the fresh revision and selected exit. A subsequent
public position and matching grant restored control for the same fighter,
and the explicit Retreat used that new revision. Eight focused web tests
passed. Native browser acceptance belongs to the separate ordinary pilot.

## Owned withdrawal from the Wolf Trail — 2026-11-30

On an owned turn, move a fighter to a marked retreat hex on the company side
and choose retreat. Repeat for the remaining fighters. The retreat receipt
and combat replay retain the survivor’s departure. If the company leaves
without killing the quarry, settlement releases the party without a proof
pickup or payout.

The authenticated V6 Wolf Trail PostgreSQL scenario passed. The owner and
helper joined through the contract and moved their six fighters to quoted
company-side exits at q = -3. All six survived with the stored retreated
status. Each retry returned its original receipt and canonical replay
matched. Settlement released both companies, left the contract active and
offered no proof pickup. PostgreSQL contained no proof claim. Native browser
withdrawal remains NOT_RUN for this evidence.

## Owned battle order after socket recovery — 2026-11-30

When the battle connection drops on an owned turn, wait for the public view
and private control grant to resynchronize. Then select a legal destination
and give the move order. The recovered room should return an accepted receipt,
advance the public revision and show the moved unit at its new cell. A retry
of the same request should recover its receipt, and the battle history should
still replay after the application reconnects to the database.

The authenticated room-ticket integration passed against disposable PostgreSQL.
After the actual SDK reconnect, the owned shield fighter moved from `(-2, 0)`
to `(-1, 0)` over the recovered socket. Both clients saw revision 1, the
public journal recorded the move, and the authenticated HTTP retry returned
the same receipt. The damaged revision 9 snapshot survived the later
reconnect and application reopen, with canonical replay verified. This
scenario uses the diagnostic M0 fixture. Native V6 browser outage recovery
with a subsequent owned order remains NOT_RUN.

## Company camera during enemy turns — 2026-11-30

Join an ordinary hunt and watch an enemy move at 1280 × 720. The automatic
camera keeps the standing company and the enemy’s action between the turn
queue and the lower controls, including when the enemy retains its turn.
With reduced motion, the camera fits the committed battlefield directly.

Drag or zoom to inspect another part of the field, or use Home to see
the entire battlefield. Enemy movement leaves that manual framing in place.
Reopening the encounter starts with the automatic view of the company and
the current threat. The camera does not change the saved battle.

A 1280 × 720 headless Chrome fixture used the campaign projection mapper and
ordinary battle HUD with real Babylon geometry. The three company figures and
the moving wolf fit between the HUD bands on entry, across 34 sampled animation
frames and after the wolf kept its activation. Wheel zoom and drag survived
the whole clip. Home showed the battlefield, and reduced motion fit the
committed positions. The 51 focused framing, scene, motion and campaign
presentation tests passed. Live campaign replay and owner acceptance of
this correction are NOT_RUN.

## Battle portrait placement — 2026-12-17

The paid hunt capture at 1440 × 900 shows wolves and mercenaries painting
over neighbouring turns. The painted HUD sizes buttons by viewport while
the previous controls grid still sizes their contents to 74 × 52 px.

- [x] In a hunt or Combat Lab, hover, focus and select a turn, switch to
      the forecast, then return. Art and compact effects must stay inside
      their own button. The current fighter keeps the larger gold frame.
      No effect, selection or focus change should move a face within its frame.
- [x] Give every known human one source-pixel face anchor and scale. Use
      the same portrait in the roster, recruitment, queue and inspection.
      Keep creature silhouettes whole and unknown identities anonymous.
      Compare an annotated sheet and actual queue at 1280, 1440 and 1920
      desktop widths. Check a crowded scrollable row and a small party.

The web sprite catalogue owns identity and source dimensions. PortraitArt
owns the crop, the painted queue owns slot geometry. Use existing art and
public inputs only. Missing observations keep their existing fallback.
Re-entry rebuilds the same view from the received order. Inspection issues
no order and saves nothing. No new loading, retry, combat or storage path.

### Battle facing — 2026-12-17

The enemy wolf and bear appeared back to back in the same queue. Their
source drawings face opposite ways. Use two cues for different player actions.

- [x] Read the current order, forecast or inspection card. The viewer's
      side faces right, every opposing side left. Preserve side colours and
      labels in multi-side battles. Without a known viewer side keep the
      native portrait. Recruitment and roster portraits stay unchanged.
      Reflect only the drawing about its crop centre. Check both sides of
      every identity, including an allied wolf and an opposing bear.
- [x] On the field, start facing the nearest standing opponent. Follow
      each movement segment and face the actual target through recovery.
      Hit and dodge face the attacker. Check all six neighbours, a change
      of target, perspective, re-entry and reduced motion. A centred target
      needs no horizontal turn. Keep feet, outlines, picks and camera
      bounds registered when a figure turns.
- [x] A diagonal lunge put the defender’s health strip across the bear’s
      eyes. During contact, paint the two participants’ strips behind
      opaque figures. Preserve the strip anchors, other fighters, overview
      markers and normal sorting after the attack.

The web catalogue owns native directions. Babylon uses public positions and
motion cues only. A turn changes no command, permission, save or replay.

Register each new creature's native direction with its dimensions in
[creature-art.ts](../../apps/web/src/combat-lab/creature-art.ts).
Its action sheet uses the same direction. Human action sheets face right.
Use `FRONT` for the anonymous silhouette. The preview below builds
`directions.png` from the catalogues. Check each pair visually against
the source, since a transform check cannot infer where a painted face looks.

**Local evidence.** Chrome showed 20 humans and ten creatures on both
sides. Current and forecast queues passed at 1280, 1440 and 1920 px.
The Babylon fixture in `output/playwright/facing/` exercised movement,
W01 and B002 attacking each other from six adjacent cells, switching
to B001, reduced motion and scene remount. Hover and selection passed
at DPR 1 and 2. Compare `before-vitals.jpg` with `11-B002-impact.jpg`.
An overlapping health strip can be partly hidden until recovery. The
first pick check aimed at a wolf outside the initial camera crop. Framing
all three figures made the test valid. Ranged directions were checked
in motion tests. Live hunt and network reconnect were NOT_RUN for this
patch. Keep the [campaign combat trace](../engineering/BETA-TRACES.md#combat-sequence)
open for those checks.

### Fighter consistency — 2026-12-17

Follow W03 and W06 from the turn order to a move, attack and recovery.
Their older drawings share a bright, heavily hatched face. Their standing
soles and those of W07 and W09 sat 12–15 px below the ground anchor at a
255 px body scale. Compare the default kits of all 20 humans.

- [x] Keep W03's chestnut coat and beard and W06's olive coat and cropped
      hair across the portrait, ready stance and twelve poses each. Use
      the approved graphic-novel references and check both sides at 48 px.
- [x] Measure head size and eye position in the stable drawing. Fit a
      square crop with a common eye line and space above hair or helmets.
      Keep whole creature silhouettes and the existing side transform.
- [x] Pack the two new ready stances with their actions. Review the draft
      pivot between boots and the standing scale for each pose. A raised
      prop or a crouch must not resize the actor. Check default soles
      against the field pivot within 2 px at 255 px and inspect motion.

The web catalogue and art packer own these measurements. Keep existing
skin and action IDs, public targeting, saves and replay unchanged. Reject
clipped cells before packing and correct the source or draft. Re-entry
must resolve the same identity and default stance.

**Local evidence.** The [art workflow](../../assets/art/combat/fighter-loadouts/README.md#prepare-the-next-sheet)
produced two ready frames and 24 poses. The packer verified 379 frames
from 105 sheets. In Chrome the maximum default stance offset was 0.8 px
at 255 px. The old W03, W06, W07 and W09 offsets were 14.7, 13.9, 13.0
and 12.4 px respectively. Compare `output/playwright/portrait-audit/`
with `output/playwright/fighter-polish/` for the local measurements.
The latter includes `poses.png` and the Babylon fixture. W03 moved in
six directions and exchanged attacks with W06 in all six positions.
Selection, hover, reduced motion and scene remount passed. The queue
preview covered both sides at 48 px and current and next rounds at
1280, 1440 and 1920 px. W13–W15 have softer source detail when enlarged.
Live hunt and network reconnect NOT_RUN. The next campaign check stays
in the [combat trace](../engineering/BETA-TRACES.md#combat-sequence).

### Mark and verify a portrait

Run `node scripts/art/preview-battle-icons.mjs --mark` from the repository
root with Chrome installed. Pick a fighter, click the top centre of the
head including hair or helmet, then the visible eye and chin. Inspect
the preview and copy the displayed tuple into
[fighter-portraits.ts](../../apps/web/src/combat-lab/fighter-portraits.ts).
For a new skin, register its stable drawing and an approximate head tuple
first. The source coordinates are independent of browser scale. A square
2.25 head heights across targets the eye at 34% from the top, with
6–13% clearance above the crown. Transparent margin above a
tightly packed drawing is intentional. Keep movement and foot pivots in
the [stance packer](../../scripts/art/prepare-fighter-sprites.py).

Run [the same script](../../scripts/art/preview-battle-icons.mjs) without
`--mark` to generate the annotated sheet and exercise the real queue
components in Chrome. It writes under `output/playwright/battle-icons/`.
Compare `sheet.png` for crop and head size, `directions.png` for the two
48 px portraits and `stances.png` for scale and grounding. The preview
checks each default drawing's last visible row against the pivot. Review
low props manually since the alpha test cannot distinguish them from boots.

### Reference decisions

The local study in `output/playwright/battle-icons/refs/gallery.html` links
the source galleries. It includes nine full screenshots selected from 40
previews and the Heroes V manual. Third-party images stay outside the build.

- [Heroes III HD](https://store.steampowered.com/app/297000/) shows consistent
  stack counters near the feet. [Heroes V, pp. 26–27](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/15170/manuals/manual_english.pdf#page=15)
  enlarges the acting portrait and links hover to the field. Keep the 12 px
  active-slot increment and expose the matching letter in field overview.
- [Battle Brothers](https://store.steampowered.com/app/365360/), snow battle
  (screenshot ID 3), keeps heads prominent in the lower queue. Five Warwrit
  humans previously used whole figures among busts. All 20 now use head marks.
- [Songs of Conquest](https://store.steampowered.com/app/867210/), battlefield
  (ID 1), keeps counts at the base of each slot. Anchor our public effects
  there. For four or more, show two icons and the remaining count. Hover or
  focus reveals the names. Preserve whole creature silhouettes.

### Local evidence on the patch over fe2fce93

The original six-card fixture failed on all six portraits and both badges.
With the legacy grid removed, Chrome passed six and 36 turns at 1280 × 720,
1440 × 900 and 1920 × 1080. The checks include marking, hover, keyboard
focus, selection, switching rounds and four simultaneous effects.

In a new isolated Dex campaign, Дозор reached Березняк in real time, took
«Волчья тропа» and won in round four. One defense and single-step auto
actions exercised the changing order. All 35 button samples across six
captures had square frames with a 2 px portrait inset at 1440 and 1280.
See `live-*.json`, `live-hover.jpg` and `live-action-8.jpg` beside the sheet.
The recovery test double now renders the same status slot as BattleView.
All 133 focused tests, web types, scoped lint and production build passed.
The large entry chunk warning remains. Browser coverage of recruitment,
human recognition and a fully manual hunt are NOT_RUN. The exit row touches
the lower edge at 1280 × 720. Recheck that separately in
[5.5](BETA-READINESS.md#combat-and-recovery).

## Stable company fighter appearances — 2026-11-30

A player who equips the company for another hunt should recognize each fighter
on the field and in the turn queue. Change a fighter’s weapon at the company
gear screen, start a hunt through the ordinary board and map, then compare the
same fighter’s portrait and stance. Check an owned turn, another fighter’s turn
and a reload. Try again after adding or replacing a field party member. The
portrait stays the same and the stance shows the weapon in use, including
empty hands for fists. Reopen the encounter if the battlefield fails to load.

The company founder keeps a reserved appearance. The other portraits are
assigned from each saved character ID and their known sex. Fighters may share
an appearance in a larger group and can still be identified by name. The
appearance is derived from the existing save each time the battle opens. A
fighter from an earlier build may receive a different portrait once on upgrade,
when the assignment stops following roster order.

The authenticated company-read regression passed on disposable PostgreSQL.
The integrated encounter presentation, recovery, motion, sprite and gallery
tests passed (111). The encounter test resolves actual portrait and stance
drawings for all six gear profiles. It covers recruitment into a six-fighter
party, departure before a later encounter, an owned turn, a waiting turn and
re-entry. Web and server type checks and scoped ESLint passed. Ordinary
browser play and owner acceptance are NOT_RUN.

## Owner correction — 2026-11-14

> У 1 отряда игрока максимум 6 бойцов. Сам бой может идти до 12 х 12 х 12 —
> надо разработать такой движок, что могут быть несколько сторон конфликта.

The player-party limit is six fighters. The current engine target supports
up to three conflict sides, up to twelve participants per side, thirty-six
participants in the maximum battle. A conflict side may contain several
admitted parties. Party membership, command ownership and conflict-side
membership have separate identities.

## Player outcome

A player brings up to six fighters from their party into a persistent battle
that can involve three independent conflict sides. Friendly admitted parties
may share a side. Each player retains command of their own fighters.
The battle follows S4 reactions, intentions, morale and terminal consequences.

- Normal path — prepare party → travel → lawful admission → inspect all sides →
  act with owned fighters → read battle result and saved company consequences.
- Alternatives — join an allied side, face two other sides, lose one side from
  the fight while the remaining two continue, retreat or surrender where allowed.
- Refusal/retry — an oversized party/side, unknown membership or unauthorized
  command is rejected atomically. The same accepted retry returns its saved result.
- Saved effects — actual participants, injuries, ownership, proof, terminal
  result and released company bindings survive reconnect and restart.

Simplest complete trial — create a real three-side battle through the stand's
normal editor, inspect 12+12+12 figures and party groupings, eliminate one side
and continue the other two to a lawful result. Campaign admission and persistent
company effects then receive their own ordinary-entry acceptance.

## Model and boundaries

### Party, side and controller

- Reuse the existing company/party membership owner to enforce at most six
  admitted fighters from one player party. A larger company roster retains its
  existing rules outside this battle-party boundary.
- A battle side owns a stable SideId and its battle-specific metadata, including
  retreat areas. Its capacity is twelve fighters summed across admitted parties.
- Represent sides as a collection. The first accepted capacity profile permits
  two or three sides. Membership references an existing side exactly once.
- Initial active sides require valid admitted participants. Eliminated sides
  retain their identity/history in the saved battle after losing active fighters.
- The authenticated adapter derives controllable unit IDs from actual party
  ownership. Being allied on one side gives no command authority over another
  player's fighters.
- Use existing battle-side affiliation to distinguish allied and hostile units.
  A three-way hostile fixture uses three different side IDs. World-faction names
  and player ownership are supplied by their existing owners.

### Pure engine

`game-core` remains deterministic and serializable. Reuse current initiative,
S4 execution, geometry, command preparation, RNG and terminal-outcome functions.
Replace assumptions that address only the first/second side with side-ID-based
iteration in the new ruleset path.

Validation must cover unique side/unit IDs, unit-to-side membership, bounded
side counts and sums, legal map positions and retreat areas. Party admission
must be composed with trusted existing company membership before activation.
No partial battle or receipt is written for a rejected setup.

Initiative and deadlines apply to the existing unit activation model. Targeting,
AI, reactions, threats and previews inspect every relevant hostile side.
An eliminated third side cannot prematurely resolve a battle between two
remaining sides. Apply the existing terminal policy to the remaining sides,
including winner/no-winner and round-limit outcomes.

### Storage, protocol and compatibility

Introduce the new behavior through explicit ruleset/schema compatibility at the
owning boundary. Released two-side definitions, saved battles, content editions
and replay histories retain their original behavior.

The new transport/configuration conveys all side IDs, party/control attribution,
participants and side-specific results. Do not serialize a third side into the
legacy opponent slot or drop it from a projection, save or editor export.
Old configurations remain readable through their owning versioned path.

### Stand and campaign consumers

The editor can create two or three sides, assign admitted party groups, set up
figures within side/party caps, and save/load/import/export the complete setup.
The battle view distinguishes all sides and own-party control in the HUD,
turn order, selection, target preview and result. Day/night views must remain
readable with thirty-six figures.

Campaign joins use actual presence, consent and trusted membership, then the
same multi-side combat rules. The recorded FIRST HUNT special terms, proof,
payment and REDEEMED disposition retain their own policies. Authored encounter
profiles retain their versioned composition within the new engine capacity.

## Source inspection — 2026-11-14

Checkout `codex/sprite-combat-stage1`, HEAD `7841632a`, with substantial shared
staged/unstaged work. No fresh integrated-main or runtime readback in this pass.

| Owner                                         | Observed limitation                                                                            | Required change in the new path                                             |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `packages/game-core/src/combat/types.ts`      | BattleSetup and BattleState sides are two-element tuples.                                      | Preserve side identities for all admitted conflict sides.                   |
| `packages/game-core/src/combat/engine.ts`     | validateSetup requires the configured fixed side count, startBattle copies only sides 0 and 1. | Validate the selected capacity and retain every admitted side.              |
| `packages/game-core/src/combat/engine.ts`     | activeSideIds/resolvedOutcome already collect active side IDs.                                 | Reuse and verify their behavior after one side is eliminated from three.    |
| `packages/game-core/src/combat/setup-v2.ts`   | V2 validation explicitly requires two sides.                                                   | Keep its released behavior and define the compatible multi-side setup path. |
| `packages/protocol/src/combat-lab.ts`         | Custom-unit sideId is human/opponent.                                                          | Version the new side-aware configuration and complete projection.           |
| `apps/server/src/combat-lab/custom-battle.ts` | Two counts, two side setups and a human controlled-side fixture.                               | Validate all side/party groups and retain their control attribution.        |
| `apps/web/src/combat-lab/`                    | Existing editor consumes the binary custom configuration.                                      | Create, render and preserve the new configuration through the normal entry. |

Graph discovery located the type and engine functions. The graph snippet for
validateSetup had stale line boundaries, so the owning source was read directly.
These observations identify implementation seams, not completed gameplay.

## Ordered implementation

1. Confirm the actual execution base and reserve paths. Define the player-party,
   conflict-side and controller mapping against existing trusted membership.
2. Implement a compatible pure-engine path and focused regressions for two/three
   sides, 12+12+12 capacity, rejected oversize setups, targeting and terminal state.
3. Compose protocol, server admission, serialization and projection, preserving
   ownership, exact retries and prior saved/replay versions.
4. Connect the normal stand editor and battle view. Exercise create → play →
   side elimination → result → save/reload and complete import/export.
5. Connect campaign S4 admission and physical consequences. Try ordinary joins
   with player parties of at most six and the accepted side capacities.
6. Check day/night readability at maximum composition and measure the actual
   target-device workload. Record each result at this owner and the affected
   N08/N10 owners.

The corresponding Spec Kit tasks are [T004–T010](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/specs/002-m1-completion/tasks.md).
Each selected code slice must
complete its own normal entry and direct check before its checkbox is closed.

## Direct acceptance

- [x] MULTI-1 One player party admits at most six fighters. A seventh is rejected
      without partial state, while a side may reach twelve through valid membership.
- [x] MULTI-2 Two-side and three-side new setups work, including 12+12+12.
      A thirteenth fighter on one side, a fourth side, unknown/duplicate side
      membership and overlapping positions are rejected atomically.
- [x] MULTI-3 All three sides retain IDs, positions, retreat areas and control
      attribution through setup, projection, save/reload and editor import/export.
- [x] MULTI-4 AI, attacks, reactions, intentions, initiative and previews account
      for each hostile side. One allied player's units cannot command another's.
- [x] MULTI-5 Elimination of one side leaves the other two fighting. Final
      resolution and released bindings follow actual remaining participants.
- [x] MULTI-6 Repeated identical input/seed yields the same accepted replay.
      Existing released two-side replays and stored-state checks remain valid.
- [x] MULTI-7 Real campaign joins preserve party ownership, physical presence,
      consequences, trophy custody and once-only payment through reconnect/restart.
- [x] MULTI-8 The actual desktop HUD/field/result is readable by day/night at
      thirty-six figures. Device, viewport, frame-time and memory are recorded.
      [Protected editor verification](#visible-default-motion-editor-verification--2026-11-30).

## Surrender — owner decision 2026-11-13

A surrendering enemy drops its gear and leaves the field. Dropped gear follows
[loot sale](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/docs/work-packages/M1-LOOT-SALE.md). Captives, ransom and prisoner transport remain
post-M1. An incapacitated fighter lies down and skips remaining turns under
the campaign S4 policy. Battle chronicle remains post-M1.

Owner amendment 2026-11-16: after its battle ends, a company physically present
at its own dropped gear may recover it, including while enemies remain at the
place. The existing item, ownership and condition are retained through the
ordinary transfer path. [Owning rule and implementation](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/docs/work-packages/m1-next/06-company-capabilities.md#returning-owned-equipment--owner-decision-2026-11-16).

## Current implementation — 2026-11-15

T001 complete. Live origin/main is `4a9c3af9`; the original sprite checkout
`7841632a` is 830 upstream commits behind and has retained owner WIP.
Implementation uses branch `codex/m1-completion-20261115` in
`.claude/worktrees/m1-completion-20261115`, based on origin/main with the accepted
M1 specs and owner documentation. The original checkout retains its work.
Main already includes sprite-v4 and bridge-v5 plus the authenticated persistent
Playground at `/dev/playground/combat`. New integration follows those current
entry points and preserves the accepted campaign and replay histories.
The attempted three-way source transfer stopped on removed legacy entry files
before changing application files. Latest-main application sources are the baseline.

T003 complete. The current public path is session cookie → resolveSessionAccount
→ developer allowlist/origin → owned sandbox row → executeEncounterCommand
→ trusted participant unit grant → existing receipt or replay-verified state
→ persistTransition transaction → projected view. Existing command receipts bind
account and canonical request body before returning private prior responses.
New setup/replay schema3 and bridge-v6 keep state schema1. SQL setup/state columns
are versioned JSON and already admit positive schema versions; no migration is
needed merely to store schema3. Original setup/replay dispatch remains in place.
Git, Prettier and ESLint ignore installed dependencies/generated output. All
workspace packages are private, with no package publication requested.

Ownership for the first slice is reserved below. Parent owns transport, server,
integration, docs, task markers and local resources. A Luna writer owns pure
combat schema/rules/runtime and focused regressions in its separate worktree.
The graph index covers the original HEAD only, so this new checkout uses direct
source inspection. Company provenance is being checked read-only by another Luna.
No permission to merge, deploy or provision paid resources was granted here.

## Current result

IN_PROGRESS / LOCAL. T001/T003/T004/T005/T006/T007/T008/T009/T010 complete on
`codex/m1-completion-20261115`. Setup/replay schema3 with bridge-v6 retains
runtime state schema1 and the historical setup1/2 execution paths. The new
validator preserves all sides/parties/controller references and enforces the
6/12/36 capacities, legal positions and stable history after side elimination.

Protected persistent Playground now accepts config2, stores/reloads all 36 figures,
projects three sides and exports a schema3 replay through the existing encounter
executor. Old content/config1 remain readable. SQL storage already accepts the
versioned JSON envelopes, so this slice needs no migration. Cookie session,
developer allowlist, origin and sandbox ownership guard the normal entry.

New admissions for the three existing hunts use schema3/bridge-v6 with player parties derived from
trusted company membership and NPC parties from world sources. The actual SQL
JOIN scenario admits two companies, verifies separate grants and metadata, moves
an owned bow fighter, shoots, retries the saved command through a new connection,
settles the real terminal battle and releases each company. Both clock-offset
cases pass. The hostile-retreat/retry scenario also passes with saved survivors,
rollback probe and one payout. Previously admitted battles retain their recorded rules.
Humanoid and wolf morale use their trusted source profiles. The mill beast's
existing slam intention is supplied by the trusted NPC profile. Incapacitated
living figures remain targetable and lie down while their activations are skipped.

Checks completed on the integrated sources:

- Core typecheck and 29 focused combat tests passed, including valid36, invalid
  limits/attribution, third-side retention, continued two-side combat, deterministic
  replay, legacy replay, S4 reaction/fire movement and incapacity.
- Server/protocol builds and server typecheck passed before the final metadata
  assertion was added. The assertion uses the existing controllableUnitIds DTO.
- 29 adapter/projection tests passed. The final union passed all 26 encounter
  PostgreSQL tests together with all six story PostgreSQL cases. Two terminal
  fixtures now freeze participant identities and public-opening skill seed, so
  their intended supported victory/carry scenarios have reproducible inputs.
  The two Playground replay-view failures introduced by a presentation-only
  control-list override were fixed by preserving its existing side projection;
  the subsequent nine Playground PostgreSQL tests passed.
- Ordinary browser created a sandbox, selected 36 figures, saved, validated and
  started it. All three sides appear in the field and initiative. Day/night and
  Home overview were inspected at 1200×757 CSS px, DPR 2, with no document overflow.
  Artifacts are retained in `output/playwright/m1-multiside-*`.
- The same sandbox resolved at revision513, round11, with south the winner.
  Native replay export reproduced MATCH. Replay revision330 retains all three
  sides after middle is eliminated while north and south remain active.
- Native scenario export → file import → save → reload → native export preserves
  the complete scenario, including36 figures, three sides and four parties.
  Malformed JSON shows a Russian error and preserves the whole prior draft.
- Server/web typechecks and64 focused company-surrender, projection, sprite,
  terminal-view and story-interface tests passed on the integrated sources.

T007/T010 are complete. MULTI-1–MULTI-6 use the unchanged focused and native
editor/replay evidence above. MULTI-7 now passes the two-company ordinary HUNT-03
journey under [N02](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/docs/work-packages/m1-next/02-next-contract.md#native-hunt-03-completion--2026-11-16).
Nine account orders retain each company's actor ownership, both founders survive,
terminal effects release their bindings, and the real standard pays its lawful
bearer once. The compiled restart preserves that result and a normal subsequent
purchase succeeds. Earlier defeats remain under N08. This campaign used two
founders against one retained raider; the 36-figure three-side exercise remains
separate diagnostic/editor evidence. Ordinary loot pickup/sale is complete under
T022. That integration left MULTI-8 open. The protected editor has since
met the [MULTI-8 criterion](#visible-default-motion-editor-verification--2026-11-30).
Full N10 measurement and acceptance remain open. Whole-route 60-FPS
compliance and human tactical acceptance remain NOT_MEASURED/NOT_RUN.

## MULTI-8 development editor observations — 2026-11-30

The protected development editor on `7f4a9d15` ran the seeded V6 scenario
with three sides of 12. In Chrome at 1200 × 757 CSS pixels and DPR 2 on
an M3 Pro, all 36 markers were visible and hit-testable by day and night.
The order dock stayed in view and the initiative list could scroll. After
two tab recoveries, the battle reached round 11, revision 536, with the
north side winning. The three result columns were readable in both lights,
and replay reported `MATCH`.

The browser tab ran out of memory at saved revisions 263 and 528. Both
reloads restored the saved battle. The cause remains unresolved. Sampled
JavaScript heap was 52.1 MiB at initial day, 65.5 MiB at initial night and
81.9 MiB at the terminal screen. Pre-crash samples ranged from 90 to
206 MiB. OS resident and GPU memory were NOT_MEASURED. Production
36-fighter performance was NOT_MEASURED. This baseline did not meet the
continuity criterion. See the [uninterrupted follow-up](#uninterrupted-36-fighter-editor-battle).

The local screenshots, telemetry and cleanup record are retained in
`output/m1-multi8-20261130/result.md`.

## Equip retained hostile loot — 2026-11-30

After an ordinary battle, return to locally accessible hostile gear and pick
up an item. To keep it, move it to a fighter and equip it in the company
panel. The same item should occupy the chosen slot after reload. A spare
can instead be sold at the Каменный Брод market, transferring ownership for
the quoted price. If the equip response is lost, retry the saved request.
The ordinary command checks and receipt govern the outcome.

The simplest check is to equip an owned hostile weapon from a normal battle,
reload, and check the fighter and the weapon’s slot in the company panel.

The company panel now validates the EquipItem item ID against the company
entity range for both initial storage and reload. The mounted action test
retries the exact saved body with a 199-character hostile item ID. Five
focused files passed all 16 tests. Web typecheck, scoped lint and formatting,
and the game-core, protocol and testkit builds passed.

[Earlier native evidence](https://github.com/Vovanostm/warwrit/blob/aef96bbc28ecb80afd0f882f92a5fd088f19a140/docs/work-packages/M1-LOOT-SALE.md#native-loot-equipment-and-sale-completion--2026-11-16)
records picking up the heavy raider’s weapon, transferring and equipping it
on Rell, and selling a spare coat for five crowns. A fresh native run on
this branch was NOT_RUN.

### Command feedback in the painted battle HUD

During an owned turn, issue a command and read the waiting, accepted or
rejected status in the existing forecast and inspection panel. An uncertain
reply keeps the same-command retry there. The status must stay clear of the
field and leave the command and retreat controls usable. On the 1280 × 717
native reference, the acceptance notice almost completely hid the right
wolf’s silhouette, while its health plate remained visible above the notice.

The shared view accepts a status slot in its inspection panel. The campaign
fills it only while there is feedback to show. The sandbox keeps its own
feedback. A pending retry uses the same saved command and shows its specific
status once.

Chromium mounted the actual painted battle and command controls at 1280 × 717
with Wolf Trail fixture data. In accepted and rejected states all 12 command
and retreat button centers were clear, the lowest button ended at 712.22 px,
and both movement forecast labels remained visible. The mouse selected an
exposed wolf. An uncertain reply presented a readable 24 px retry button
whose click restored waiting. Captures are in
`output/battle-feedback/{accepted,rejected,retry}.png`. The native reference
and fixture use different camera framing. No live server commands or player
data were used in this check. The browser and development server were closed.
Forty focused tests, web typecheck, lint and formatting passed.

### Uninterrupted 36-fighter editor battle

Open the protected editor and start «Три стороны по двенадцать бойцов».
Step through the three-sided V6 battle in one browser tab. Each accepted
decision updates the painted battle and advances the saved revision once.
The terminal result and replay should be reachable without reloading
or restarting Chrome. A dropped response still uses the existing saved
retry path. This check holds the scenario and combat rules fixed.

The original native run crashed after revisions 263 and 528, each in a
separate renderer lifetime. A controlled repeat disconnected Playwright
after setup and never enabled the CDP Network or Tracing domains during
Steps. At revision 250, Chrome retained 290,463 React component measures.
After revision 267, React DOM 19.2.8 threw the same out-of-memory
`DataCloneError` from `logComponentRender`. The latest sampled component
details were about 84,000 characters for BattleView and 134,000 for
SandboxCombat, while sampled JS heap did not grow monotonically.

The protected development sandbox now prunes stored React component timing
batches after roughly 4,096 candidate entries. It checks React’s private name
prefix and the component track on representative entries before clearing by
name. Marks, normal app measure names and live observer delivery remain
available. The browser API clears by name, so a custom measure deliberately
reusing an identical React-private name inside a batch can share its
retention. The observer disconnects when the battle resolves or unmounts.
Production and ordinary campaign screens do not register it.

On `41e52975`, the V6 preset finished in one installed Chrome 158 tab with
536 accepted Steps and 536 PostgreSQL receipts. North won in round 11 and
the editor reported Replay MATCH. No page exception, out-of-memory crash
or reload occurred. The run used reduced motion after revision 6 and took
192.6 seconds. Sampled fixed React component retention peaked at 4,174;
a separate live observer still saw 574,286 entries. The independent app
mark and measure survived every sample.

Using the same DOM-driven runner, the first 125 Steps took 49.0 seconds
on the baseline and 36.4 seconds on the fixed build. Tab visibility
differed. The fixed tab was visible through the revision 100 sample and
hidden at 125 and later samples. The timings therefore describe the two
runs separately. At revision 125, component history fell from 205,153 to
4,159 entries.
Sampled renderer RSS peaked at 3,462,768 KiB on the shorter baseline
and 1,814,368 KiB on the full fixed run, ending at 1,144,400 KiB.
Local telemetry and the terminal screenshot are under
`output/36-stability/` in the `painted-36-combat-stability-20261130` checkout. Owned Chrome,
API, Vite and PostgreSQL were stopped. The original crash artifacts
were preserved.

Twelve focused tests passed, including cleanup, feature detection and
preserving unrelated measures. Web typecheck, targeted lint and formatting
passed. Full CI and a production-build battle were NOT_RUN.

### Visible default-motion editor verification — 2026-11-30

An independent protected editor playthrough on `41e52975` kept default
motion through the full three-side V6 battle. One tab reached revision 536
in round 11 without a renderer crash. The field and result were readable
by day and night, and replay reported `MATCH`. The earlier 536-step memory
run used reduced motion after step six.

A separate early Autoplay sample on the same revision ran for 30.001787
seconds with Chrome visible and focused, at 1200 × 763 CSS pixels and DPR 2
on an Apple M3 Pro. All 36 fighters were visible and active at both ends.
Autoplay accepted 51 orders and the trace recorded no failed HTTP requests.
The bound root renderer produced 3,016 unique draws, with 93–112 per
complete second. Draw intervals measured 8.332 ms median, 14.922 ms p95 and
79.235 ms maximum. Sampled JavaScript heap rose from 64.1 to 71.2 MiB.
From Start to a populated Home view took 2.286 seconds. The retained trace
excluded React User Timing to keep the bounded capture complete.

This closes MULTI-8 for the protected development editor. Physical display
presents, production 36-fighter pacing and the whole M1 route remain
NOT_MEASURED. The browser and isolated stand were stopped. The repair
worktree `painted-36-combat-stability-20261130` retains the terminal and
day/night captures in `output/multi8-foreground/` and the trace and summary
in `output/multi8-foreground-final/`.

## Lasting health and stamina after a hunt

19 December 2026 · [Campaign trace 1B](CAMPAIGN-DEPTH.md#orders-and-recovery-in-play)
· [Kernel and replay](../architecture/0002-deterministic-combat-kernel.md)

A captain should be able to explain a survivor's condition from the orders
and blows in the log. At Тихая Гать Rell took five damage, yet a 100/100
fighter returned at 55/100. The first receipt spent the difference between
the physical pool and the tactical ceiling. Stamina has the same fault.

Keep combat, wound thresholds, initiative, RNG, AI and armor unchanged.
The company owns lasting health and stamina. On each new V6 campaign hunt
freeze binding schema 2 at admission. For each survivor, use the admitted
company value plus the change from the initial tactical value. A fighter
who started at 100, fought at 60 and escaped at 55 returns at 95. Starting
at 45 and escaping at 40 yields 40. Zero tactical health is always zero.
An untouched fighter keeps their full health. Stamina includes both costs
and actual tactical recovery. Neither pool can exceed the physical maximum.
The tactical ceiling still limits what can be used in a fight. Do not spend
or restore the difference on each receipt. Compare the expected preceding
values before accepting any new delta. Only the authenticated frozen binding
and replayed kernel states are evidence. No new player fields or commands.

- [x] In game-core validate the stored schema and projection on load, keep
      schema 1 settlement exactly as before, and use one conversion for
      initial, adjacent and whole-journal reads. Reject unknown combinations,
      mismatched company data or tampering without partial writes. Check
      death, an untouched fighter, damage, existing low health, stamina
      recovery, persistence and retry. The journal and company must agree.
- [x] Enable the new schema in server admission only after the reader
      supports both. Keep SQL binding family 2 and its existing shape,
      company snapshot envelope, combat V6, replay bytes and public forecasts.
      Existing battles finish with their frozen schema. Never rewrite a
      completed battle or award guessed health. Rollback must retain the
      dual reader until all schema 2 encounters finish.
- [x] Enter a hunt, act, withdraw or finish, wait for terminal settlement,
      reload the company and compare health, stamina, gear and deaths with
      the log. Verify SQL replay and retry apply the result once. If a
      connection drops, resume the same encounter. No changes to the time,
      payment or inventory authorities. Update the player guide with the
      proven case. A separate treatment decision still requires a real wound.

**Reader checkpoint.** Local changes over `6a077f45`. A deterministic
V6 fight checks each receipt against physical values including the first
hit, stamina use and recovery, a previously wounded participant and lethal
damage. Replaying a serialized journal produces the same physical state
at the first hit and at death. A changed prior health is refused. Active
bindings with schemas 1 and 2 load, schema 3 is rejected. Fixed an older
omission in the full-journal validator that treated a V6 combatant as V2.
The writer still emits schema 1 at this checkpoint. The five focused
suites passed (113 tests), along with the core build, testkit type check
and scoped ESLint. SQL and campaign activation follow separately.

**Writer and campaign check.** Local changes over reader `897f300e`.
New world admissions with setup 3 write schema 2. PostgreSQL showed
binding family 2, schema 2, setup 3 and bridge V6. The reader commit
is the rollback point. Existing saves and already admitted fights keep
their original behavior.

Chrome 159, 1440 × 900, isolated PostgreSQL and Dex, ordinary sign-in.
Каменные лисы waited for dusk without QA time controls. At «Волки у
овчарни» all three entered at 100 health and 100 stamina in the company,
60 and 80 on the field. Seven orders, four free strikes, one hit, all
three withdrew. No proof or reward. The 22-event log and the roster
agreed after terminal settlement and again after restarting the server.

| Fighter | Action and result                               | Saved health / stamina |
| ------- | ----------------------------------------------- | ---------------------- |
| Mora    | Walk two cells, wolf missed                     | 100 / 92               |
| Яромир  | Walk two cells, lost 4 health and 18 armor      | 96 / 92                |
| Rell    | Rank-one Упор щитом, walk two cells, two misses | 100 / 80               |

All nine pieces of equipment remained equipped. Rell retained his technique
and defense practice at level 7. Cash stayed at 800. Local captures in
`output/vitals/` include `training`, `shield-*`, `combat-log`,
`settled`, `restart` and `restart-brace`. No manual mid-order disconnect
in this run. Eligible wound treatment NOT_RUN. Balance NOT_MEASURED.

Core and testkit builds, 59 binding tests, server and testkit type checks
and scoped ESLint passed. Eleven isolated PostgreSQL cases passed, including
the V6 hunt profiles, two-company withdrawal with both untouched and hurt
survivors, unchanged aggregates on a second effects pass, proof races,
replay and a death with a durable leadership choice. Full suites NOT_RUN.

### Who came home from the hunt

**Observed, local 74b566a1.** On the second attempt at «Волки у овчарни»,
Соловьи used the single-action auto order repeatedly. The result said two
died and one left. Only the log and later roster explained who. The dead
still had stamina meters. «Перед выходом» showed a sword and shield for
the only survivor without mentioning his light wound or 59/100 health.

- After a resolved hunt, show each of the player's fighters by the same
  portrait and name used in initiative, with the individual outcome.
  Use only units on the known viewer side excluding other companies.
  Keep both side totals including allies, neutral spectator results,
  hunt proof, succession and the existing return button. Use the combat
  state for the result. Do not promise settlement or quote campaign
  health from tactical pools. Long names must wrap. Check mixed defeat,
  full withdrawal, allied casualties and landscape scrolling.
- After settlement and reload, keep a fallen member's name and portrait
  readable, with past skills available for inspection. Omit live meters,
  treatment and equipment advice for the dead. Use the observed sex for
  Russian status text. Before leaving, show actual missing health and
  known conditions alongside equipped items for present fighters only.
  Missing observations must not become invented injuries. Check a living
  wounded captain, the two fallen companions and a healthy member.
- Use only existing encounter and owner holdings projections in BattleOutcome,
  CompanyPanel and DepartureReview. No changes to permissions, commands,
  injury thresholds, inheritance, inventory or money. Verify a survivor
  can reach «Жалованье погибших», see a named debt and decide whether
  to settle it at Каменный Брод. A blocked payment stays blocked.

On a mixed loss, point to the survivor's wounds and fallen comrades'
pay. Use «Отступили» consistently with the individual outcome. At a remote
site explain the payment location once, preserving the disabled action.

**Correction after dropping a payment response.** With two identical
0.41-crown claims the two «Наследство» lines were indistinguishable.
Once the first transfer committed, only Rell remained in the new quote,
above an unnamed retry for Kest. Name the deceased in the payroll history
and retry notice by matching the original character ID in the owner's
company view. For pending requests the matching public quote can also
supply the name. Never infer the recipient from row position or amount.
Keep neutral text for unknown identities. Preserve the request, exact
money, quote checks and once-only confirmation. Check retry after remount
when the first recipient is absent from the new quote.

**Correction after leaving the site.** At Северный Двор the transfer
selector listed five pieces «При погибшем». In Каменный Брод none could
be picked up, yet all five were still listed under «Обоз». Ownership
alone cannot establish where an item is. The server already reads each
owned item's container. Add an optional owner-only flag for an open
PARTY_SUPPLY carried by this field party, without exposing other container
IDs or locations. For older payloads show only confirmed cargo from the
existing local transfer list when available. Do not treat unknown cargo
as an empty wagon. Keep actual transfer authority, saved item location,
food and ownership unchanged. Before travel, flag only recoverable local
items with ground or corpse sources. Direct players to «Передать вещи».
Check carried, static, loose and remote gear, absent transfer and readback
after the move. This extends the initial presentation-only scope.

**Local checks over 74b566a1, Chrome 159.** Repeated single-action auto
orders in a second attempt just before dawn. After four rounds two wolves remained.
Kest and Rell died. Борис withdrew with a light wound, 59 health and
78 stamina. No reward. [Survivor on the road](../engineering/evidence/first-company-20261219/survivor.jpg).
A nearby patrol changed between travelling and standing. At Каменный Брод,
«Перед выходом» showed the wound, health, sword and shield. Eight other
jobs had conversation entries. The old hunt still required a return to
Северный Двор.

Family payments were disabled on the road. At Каменный Брод cancelling
the confirmation left both debts. The first transfer reached the server
(HTTP 200) but the browser response was deliberately dropped. After
reload and exact retry the treasury remained at 799.59, down 0.41 for
Kest. Paying Rell's family left 799.18. After restarting API and web,
both history rows showed their names, 0.41 paid and zero debt. Борис
remained on assigned rest, up from 59 to 61. The return report showed
the second 0.41 since the intervening login. Neither kit was spent.
The [corrected cargo and accounts](../engineering/evidence/first-company-20261219/cargo-final.jpg)
show 27 rations and two kits of each kind. No remote equipment appeared.

**Evidence limits.** The [new result panel](../engineering/evidence/first-company-20261219/result-final.jpg)
was mounted separately with the observed outcomes at 1440 × 900 and
740 × 360. A 48-character name wrapped without horizontal overflow
and the return control worked after scrolling. The fight itself preceded
the display fix. Named retry and the local pickup reminder were checked
in mounted tests. No new in-game pickup or paid chapel treatment.
No inference about balance from a single automated defeat.

The initial cargo assertions targeted the recovery list, which shares
the same styling. Labeled the wagon list and checked it directly. The
eight focused suites passed 124 tests. Six isolated PostgreSQL route
and recruitment scenarios passed. One selected ground-source projection
check ran in the integration harness, with 27 unrelated cases skipped.
Logs in `output/vitals/cargo-*`. Full suite NOT_RUN. Next check a severe
wound in a surviving fighter with a company physician and a local wallet.

Web production build, protocol build, web and server type checks and
scoped lint passed. Vite still warns about an 8 MB main chunk.
