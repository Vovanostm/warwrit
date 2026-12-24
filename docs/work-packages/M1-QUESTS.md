# M1 quests — at least 20, four with moral choices

Status: **DRAFT RELEASE**, checked at `39d11331` on 2026-11-30.
Full player acceptance is open.
[Quest integration PR 453](https://github.com/Vovanostm/warwrit/pull/453) ·
[Draft release PR 455](https://github.com/Vovanostm/warwrit/pull/455).
Rules: [m1-spec §11](../wiki/m1-spec.md#11-полный-объём-контента-m1),
[quest rules](../wiki/economy-quests/quest-rules.md),
[writing](../wiki/world/writing.md).

[Campaign design proposal, 18 December](QUEST-CAMPAIGN-PLAN.md) maps the
twenty cases to player decisions, evidence, later visits and acceptance checks.
The sample watch dialogue is a draft. Existing approved terms still apply.

## Bringing the second job home

20 December, over `b6c488ed`, [beta 5.11 and 5.13](BETA-READINESS.md#campaign-depth).
Крайний дозор took Пелагея's job after returning a full sack. In Chrome
the button labelled «Выступить · Каменный Брод» could only be found by
a different accessible name. The guide picks the first completed journal
entry in catalogue order. That can keep showing the old 25-crown job
even after a new settlement. Check the [rescue](../wiki/economy-quests/m1-quest-texts.md)
from the player's side, including what happens after taking payment.

1. Use the same visible and accessible text on ordinary travel controls.
   In the journal make the cost and actual sequence of each rescue option
   clear before committing. Keep either choice voluntary. A failed order
   or a reload must leave the next step derived from the current board.
2. Prioritize a person still travelling with the company, including
   a separate unpaid handover after another company finished. Retain the
   journey to the right house, then show the next order there. Do not send
   a new order or suggest a payment for that handover.
3. Use the saved outcome tick in the ordinary board to show this company's
   latest settlement, paid or unpaid. Server projects an optional decimal
   string through protocol for the company that settled only. No other
   company's timing. Keep board order for ties and older untimed results.
   Reopen the result from «Путь» to inspect the consequences. A later
   offer is a separate choice. No new facts, command, price, save or clock.
4. Check catalogue order against two personal outcomes, a helper, a
   bystander, a late return and reload. Try the ordinary journey in Chrome.
   Keep any accelerated timings separate from observed travel.

On the first 1280 × 720 check after search, «Нести обоих» began at
572 px and «Взять только Настю» at 691 px below the panel edge.
Give the actions the same row, attach each cost to its own button for
screen readers and keep the encounter above them. Check the two costs
together on a short landscape screen with the panel scrolled to the choice.

On old split saves Luka may be due back **before** the other carrier
returns Настя. When his delivery is available without our own handover
of Настя, keep it unpaid and ahead of further pickups. Use only the
company's existing steps and custody, without revealing another carrier.

On the child-only return the roster showed 14.9 days for two while
the accepted journey included a third eater. In «Путь» and «Отряд»
quote the additional daily ration rate from the confirmed moving plan.
Keep the roster's estimate explicitly for the company alone. Clear the
extra rate on arrival or uncertain movement, and update it on reroute.
No deduction on the client and no assumption about the next journey.

### From the granary to the rescue

Chrome 159, same two companies as [first orders](BETA-READINESS.md#from-the-bag-to-the-ford).
Ordinary clock, no travel shortcuts. Builds changed during the journey.

- Крайний дозор took the 90-crown job at 875. The other company saw
  no private flour completion tick or rescue leads. After reconnection
  the watch moved out of sight, then [appeared at night](../engineering/evidence/second-job-20261220/ker-night.jpg).
  The guide opened the active job at Каменный Брод. The search revealed
  the two travellers.
- Compare [before](../engineering/evidence/second-job-20261220/ker-found.jpg)
  with [after](../engineering/evidence/second-job-20261220/ker-together.jpg).
  The choices align at 523 px and both costs fit without scrolling
  at 1280 × 720. At [844 × 390](../engineering/evidence/second-job-20261220/ker-short.jpg)
  the comparison takes 228 px once scrolled into view. Preserved a copy
  at the decision. Chose only Настя. Enter on the
  [return order](../engineering/evidence/second-job-20261220/ker-carry.jpg)
  found by its exact visible name started one journey home.
- The accepted plan included one extra person. The
  [road](../engineering/evidence/second-job-20261220/ker-rate.jpg)
  and [roster](../engineering/evidence/second-job-20261220/ker-roster.jpg)
  agreed on one extra ration per day. The two fighters still had 28
  whole rations plus opened food. The guide named Пелагея and the village.

- At the elder's house Настя went back to Пелагея. One 90,000,000 q
  receipt and one audit event, no passengers, one debt fact, zero left
  in Кондрат's wallet. After [restart](../engineering/evidence/second-job-20261220/ker-restored.jpg)
  the company had 965 crowns. «Итоги поручения» focused
  [the rescue and the lead back to the ford](../engineering/evidence/second-job-20261220/ker-result.jpg).
  Only the settling company received the two ticks (81, 149) and the
  road search. The other company saw neither tick nor the private step.

All four accepted legs forecast 508.211 seconds each. From PostgreSQL
departure to arrival the intervals were 509.115, 508.298, 508.577 and
508.246 seconds. No rejected movement orders, no stops or battle losses.
This was one round trip per job on the same road. No silent control or
independent player. Treasury after hiring went from 850 to 965. At tick
149 Kest had earned 1.49 of his daily 10, with nothing overdue.

**Food discrepancy.** At tick 125, two open rations had 250 used tick
units. The accepted plan had one guest. Arrival at tick 148 recorded
296 instead of 319, exactly one guest's 23 ticks short. Preserve this
save for compatibility and test the correction on a separate copy.

Protocol and web builds, server types, 446 tests across 48 files, lint,
changed lines and links passed. Prettier flags pre-existing tables only.
The new section matches its output. A test stub that changed identity
on each render caused a timeout and was fixed. The local proxy briefly
returned 500 during service restarts. A GET 409 during travel had no
visible effect and its endpoint was not captured. The old split scenario
uses reconstructed state. Unassisted understanding NOT_MEASURED.

## What the company saw outside the square

**20 December · over `70994ea4` · [beta 5.9](BETA-READINESS.md#life-between-settlements).**
At Тихая Гать the square listed two leaders, seven other wolves and armed
men under “Враги на месте”. A visitor needs to tell which group they saw,
where to look and whether they already have a reason to go there.

1. On arrival, use the stationary company's current surroundings. In Путь
   let the captain inspect the vicinity without moving. In Место separate
   groups by [authored hunt](../wiki/economy-quests/available.md), name
   the ground and count only observed survivors. Keep a group's visible
   leader, equipment and injuries available on inspection. Never infer
   a missing leader, story finding or quest outcome from the count.
2. Link only to a matching local offer or participating company's active
   journal card reported by FirstHunt at this objective. Focus the card.
   The issuer, orders, refusals, evidence, help and night admission stay
   there. No new attack, disclosure, reward, save format or replay change.
   Check two bank packs against the inn offer and the mill hunt on reload.
3. Use one fresh cut for Place and map contacts. Reject a failed read,
   a request aged 18 seconds, travel, a mismatched site or elapsed light
   phase. Do not equate missing data with an empty settlement. Restore on
   a fresh read. Compare the same mill yard by day and night, including
   raiders, and check the short landscape view. Keep road memory separate.
4. [Surrender](M1-CAMPAIGN-BATTLE.md#surrender--owner-decision-2026-11-13)
   removes the enemy from the field even with health remaining. Apply
   the existing hunt eligibility predicate to server sightings and local
   service safety. Exercise dead, surrendered and wounded rows in PostgreSQL.
   Preserve service restrictions from other hunts, including hidden ones,
   and leave claims, loot and the stored world untouched.
5. The first mill watch waited 9.438 seconds after sunset for the next
   poll. Bring that poll forward to the light boundary. Keep the usual
   retry interval after a failed read. A camp order beside three visible
   raiders drew only a generic rejection. Explain why the company cannot
   pitch camp while a threat is in view. Keep striking camp possible,
   claim no safety from an empty view and disclose no hidden blockers.

### A watch at the mill

Checked in Chrome 159 on two independent copies of local campaign saves.
The screenshots of the bank precede the camp change. The mill pair
shows the current build. No clock commands, hunt order or payment.

| Company and clue                                                                                                   | Choice and consequence                                                                                                                                                       | Later check                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Медный щит, [bank, 844 × 390](../engineering/evidence/grounds-20261220/bank-final.jpg)                             | Inspect three wolves with the torn ear leader, six near the footbridge and four raiders by the pier. Only the pier had a local lead.                                         | Focus the lead and [speak to Фрол](../engineering/evidence/grounds-20261220/bank-frol2.jpg). His 130-crown offer correctly describes two archers behind two men. Left unclaimed.                                                                                |
| Чёрные дрозды leaving the bank for the mill                                                                        | Continue past an armed group and a patrol. Their [last positions](../engineering/evidence/grounds-20261220/local-mill-patrol.jpg) stay separate from the mill.               | No local rows while moving. No new combat or pursuit from the sightings.                                                                                                                                                                                        |
| Речные вороны, [the same yard at night](../engineering/evidence/grounds-20261220/mill-final-night.jpg), 1280 × 720 | Inspect the beast, open the active helper card. Leave readiness unconfirmed. Lose one [surroundings response](../engineering/evidence/grounds-20261220/mill-final-fail.jpg). | Rows, camp order and sighting link absent during failure. Journal retained. Next poll restored both groups and the link. At [dawn](../engineering/evidence/grounds-20261220/mill-final-day.jpg) only the three raiders remained. Helper readiness was disabled. |

The initial sunset samples were day +594308 ms and night +9438 ms.
After rescheduling, the last night sample was +288374 ms and the first
day sample +131 ms. Those are server clock positions from one crossing,
not a latency guarantee. A camp attempt beside the raiders failed before
the change. The same saved visitor now sees the reason. Server admission
still decides if an unseen threat prevents camp.

Local checks passed for 389 focused tests, 22 isolated PostgreSQL cases,
server and web type checks, web build and changed-file lint. Vite still
warns about large chunks. The three-trip comparison, independent pilot
and pursuit rules remain open. [The next watch](M1-CAMPAIGN-BATTLE.md#two-companies-before-sunset)
covered the helper's weapons and the other company's arrival.

## From the footbridge to the alarm bell

**20 December · over `5f6f7b08`.** Trace jobs 03 and 26 through a paid
return and a later raid. In the first Chrome fight four wolves died,
including the leader, and two fled. The victory headline and a request
to check persistence left the captain to guess whether any hides were due.

1. Make the field result and the job result readable together. For a known
   company winning a hunt with escaped prey, keep the tactical win, mark
   the hunt unfinished in the headline and explain the missing trophy.
   Direct players to the order to check if pursuit is possible. Use only
   public terminal facts in encounter presentation and BattleOutcome.
   No promises of a rematch, no guesses for observers, lab matches,
   defeats or draws. Check a full win, mixed escape and ordinary results.
2. In FirstHunt reflect the last earned clue and the cost of committing
   to combat. The bones lead to Ефим. The owner can still attack or
   return with both findings until battle starts. Do not promise that
   return after battle. If survivors can be hunted again, show why and
   where. Let the helpers and returning participants follow the same route
   as the owner where authorised. Preserve unresolved orders and fees.
3. After presentation, check the single payment, early acknowledgment,
   late report, reload, second company and actual offer at Фрол's inn.
   Use [the existing maturity rule](#чьи-волки--delayed-raid-in-the-return-report)
   and the shared world offer. A rumour grants no reserved claim. Keep
   personal evidence, guide and the private report with their recipients.
   Preserve the old report cursor, V1 combat, command IDs and saved state.

4. In the paid journal show [Кондрат counting the hides](../wiki/economy-quests/m1-quest-texts.md)
   only to the bearer. Keep the public outcome distinct. The day-nine
   journal named Фрол but offered only a refresh. When the raid is known
   and HuntList still sees an open offer, provide directions from this
   journal to the bank, then a direct visit to the inn. Recheck the offer
   there. Hide this lead on acceptance, closure or a missing grant.
   The first departure after pickup was refused as stale. Tell the
   captain to check the route and reissue the order. Never resend a
   rejected move automatically.

### Pursuing the survivors

On attempt two Rell hit a fleeing wolf. On the third JOIN the server
returned HTTP 500. The live animal had 24 health and zero morale, which
battle setup rejected. With four to six survivors admission could also
reject the whole pack because this profile supplied only three slots.

- Preserve exact [survivor pools](../wiki/mechanics/retreat.md) from
  PostgreSQL. V3 setup can admit NPC current morale zero, retaining the
  positive maximum, player floor and existing panic rule. Reject negatives
  and dead units. This extends valid inputs only. No changes to V1/V2,
  existing valid replays, commands, RNG, stored schema or outcomes.
- The saved retry admitted both wolves. One died and one escaped. On
  attempts four and five the last wolf at (0,0) left before anyone could
  move. Its only adjacent fighter, Mora, was panicked. A two-person
  company has nobody beside that hex. The first fix placed the wolf at
  (0,−2) beside both leading positions. The [revised pursuit](M1-CAMPAIGN-BATTLE.md#cut-off-the-pack-at-the-footbridge)
  opens on the flank to give the captain a chance to act. Ordinary
  initiative, panic, reaction limits and misses still apply. Fill all six
  survivor positions. This changes new starts only, never a saved fight.
  Check capacity and collisions against every hunt's full roster, both edges
  and allied slots. First attempts and recorded setup positions stay fixed.
- Retry the saved command after restart. Check the original two animals,
  no resurrection, exact pools, a playable pursuit and one payment.
  Verify with setup/replay tests, real SQL and the original browser save.

### One debit and one decision

The original PRESENT returned 500 at Северный Двор. The company
repository had already advanced the issuer wallet. The route then tried
to update the same hunt row at the old revision. The transaction rolled
back, leaving the hides with the company and all 80 crowns with Кондрат.
On retry derive the kill and due tick from the locked issuer state,
validated claimant, proof source and command time in the company repository.
Write it with the debit under one revision check. The route still refuses
a settled outcome. Preserve the existing transaction for custody, money,
contract, receipt and audit. No client-supplied outcome or second write.
Check rollback, a saved retry, one paid receipt and the due raid.

### The way back through the reeds

On a copy at the same fork, the company told Кондрат about Ефим and
lost the mill offer. The journal still predicted another refusal, repeated
the outcome three times and had no way to take the promised path.

- Use the approved reply and willow markers in the owner's account.
  Distinguish a pending refusal from the named offer already refused.
  Resolve its translated title only from the owner's reported ID. Preserve
  the public ending. No second penalty, new grants or changes to travel.
- Offer the existing site order from Тихая Гать only to the informed
  captain with a known destination. The server applies the quarter saving
  in that direction only. Check both directions against the pre-decision
  return, then the day-nine report, delayed offer and remaining cash.

### Two outcomes on day nine

Local Chrome, 20 December. Белые щиты began both paths with 800 crowns,
three fighters and two findings. QA advanced travel, rest and seven days
in separate databases. Combat orders used the normal controls.

| What the captain did | Saved result                                                                                                                                                                                                                           | A week later                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Killed the pack      | Retried the failed JOIN with two exact survivors. The last wolf fell to reactions on attempt six. Retried the refused presentation after rollback. One trophy redeemed, treasury 880, issuer 80 → 0, hunt revision 8 → 9 at tick 1052. | After early acknowledgement the [bell](../engineering/evidence/footbridge-20261220/raid-restart.jpg) rang at 8052, revision 10. The report survived server restart, then cleared on acknowledgement. Another company had no private report. The captain reached [Фрол](../engineering/evidence/footbridge-20261220/raid-frol.jpg), accepted the 95-crown job and the lead disappeared. |
| Told Кондрат         | No fight or payment. The report named Ефим. Кондрат refused «Когда молчит мельница». The journal remembered that refusal after restart.                                                                                                | No raid in the report or world. The [guided return](../engineering/evidence/footbridge-20261220/mercy-guide.jpg) took 721.066 seconds against 961.421 before the decision. The outward journey still took 961.421. Treasury 800 before wages.                                                                                                                                          |

The paid company repaired two pieces, rested two fighters and took the
[bank fight](../engineering/evidence/footbridge-20261220/bell-opening.jpg).
Holding position and striking only within reach lost all three in round
six. Reload showed an archived company with orders closed. One scripted
loss cannot establish difficulty. Victory over the raiders in this
browser run NOT_RUN. Next compare a prepared advance and withdrawal.

The two-company PostgreSQL case reached the trophy on the third fight.
It checks exact escape pools, replay, no premature proof, refusal without
issuer funds, one debit, one credit, one receipt and the 7,000-tick delay.
The browser loaded the hunt board as well as the report. Report-only
evidence comes from the isolated server tests. Unaided play NOT_MEASURED.

## Two packs at the elder’s house

**20 December · over `9524bead`.** [Jobs 16 and 17](QUEST-CAMPAIGN-PLAN.md).
In Chrome both employers asked for «шкуру вожака». The two encounters
already have distinct units and proof IDs. A captain should recognise
Савва's quarry before committing an attack and know why his neighbour's
hide will not earn another bounty.

1. Keep the [spoken claim and concealed motive](../wiki/economy-quests/m1-quest-texts.md)
   separate. In FirstHunt show the torn ear in Савва's price, orders, pickup
   and presentation. Give participants a route to the bank of Тихая Гать
   using ContractTravel, including after reload. Respect the current travel
   grant and pending attempts. Тихон stays on the village green.
2. Name the exact public Krivonos leader «Вожак с рваным ухом» in observed
   hostiles and in battle, including inspection, forecasts and events. Check
   the other leaders, pack mates and unknown units. Chrome showed three
   indistinguishable queue portraits until hover. Mark each known pack
   leader in the queue and on the shield beside the field bars before
   selection. Keep the bars, crop and hit areas fixed. Keep the shared wolf
   sprite, existing stats, maps, combat rules and replay.
   At Тихая Гать the sighting filled the panel with thirteen rows. Show
   each visible pack together, distinguishing its leader from the count
   of other wolves and preserving wounds. Use only recognised public
   individuals present in this fresh observation, including partial packs.
   Keep other enemies separate, using their known battle roles in place of
   «Налётчик · оружие налётчика». Never infer unseen numbers or an employer.
   Fit the longer inspection name and four readings at 1280×720. Preserve
   scrolling to details when an attack forecast takes priority.
3. At the elder's house let the bearer compare Тихon's unredeemed hide
   with Савва's description and hear the scripted refusal without submitting
   a payment. Only the matching PRESENT can redeem each trophy. Reserve
   Савва's admission for his paid presenter on the saved journal card.
   Verify wrong proof, retries, the two amounts, another viewer and restart.
   Keep V1 orders, custody, settlement and receipts authoritative. No new
   tracking steps or time charges in this pass.
4. After both payments Чёрные дрозды found only the journal link inside
   the elder's house. Follow the [late arrival rule](../wiki/economy-quests/shared-world.md).
   HuntList can report each neighbour's settled hunt to a nonparticipant
   visiting this building. Leave other available work and journal navigation
   in place. No prices, company names, personal motives, new reward or
   remote report. Check one, both, neither, participants and other venues.

### Two returns and a visitor

Local Chrome on 20 December, traces 8–10, 21–24 and 29. One company
won both fights. The [comparison](../engineering/evidence/packs-20261220/pack-refusal.jpg)
left the first pelt available for Тихон. The purse went from 860 to 940
to 1,000 crowns. Restart preserved held proof and then
[both payments](../engineering/evidence/packs-20261220/pack-paid-restart.jpg).
A [late visitor](../engineering/evidence/packs-20261220/pack-visitor-after.jpg)
heard only that both neighbours had paid. In a separate copy after the
first payment the visitor could still volunteer for Савва. Both captains
saw their own next order. The [combat guide](../wiki/combat-guide.md#3-поле-боя-и-приказы)
shows the two leader marks and the separate packs at the bank.
The mixed observation test now puts a raider between pack members and
the second leader last on input. Each visible leader heads its own group.

218 focused web tests and 38 encounter PostgreSQL tests passed. Rechecked
145 affected web tests after ordering and the SQL rejection after adding
acceptance of Савва's contract. Lint, types, formatting and web build
passed with the existing bundle warning. QA clock for travel. The proxy
lost connection during local restarts. No shared finish in this trial,
no tracking stage added. Unaided recognition NOT_MEASURED. Next compare
the paid and unpaid outcomes of «Чьи волки» through the seventh day.

## Bringing Nastya home

**20 December · over `08e10428`.** At Каменный Брод on the painted map
Чёрные дрозды chose «Нести обоих». Only Лука went onto the first
stretcher. Withdrawing then hid the card and left no lawful command to
pick up Настя or finish the return. The original conversation pushed both
choices below the 1280×720 view. The final action incorrectly promised
to hand Лука to Кондрат.

1. Keep the [offer](../wiki/economy-quests/m1-quest-texts.md) available
   for rereading. After searching, put the encounter and both costs together.
   The same route with two stretchers takes over twice as long. The guests
   need two daily rations versus one. Server movement still prices each
   actual order. Keep the second pickup explicit and verify custody after
   reconnect. Кондрат pays 90 once at the last handover on either paid
   branch and records Пелагея's debt. No household balance is simulated.
2. Keep the [shared rescue](../wiki/economy-quests/shared-world.md)
   together. The first carrier chooses the branch. A helper cannot take the
   other traveller, repeat a pickup after handover or recover pay by rejoining
   with a dependent. After withdrawal, keep the holder's journal, directions
   and only the steps needed to finish the return without pay. Include
   Сидор's required rest. Reject other companies, stale commands, missing
   proof, early rest and wrong places. A refused command keeps custody.
3. Use the existing V1 accepted steps, company facts and withdrawal record
   in game-core ordinary command validation and server board projection.
   This repairs paths through already stored steps, including partial saves.
   No receipt rewrite, migration, new command, combat replay or client grant.
   The web board uses server blockers and its existing pending retry.
   Check cash, guest count and journal after travel and restart. Keep camp
   and road observations private until the company performs them locally.
   Compare the two returns from the same save and try the stranded save.
4. After the paid child-only return the company knows where it left Лука.
   Offer the existing march to Каменный Брод from the completed journal
   entry if charted. Show only a search until the local inspection succeeds.
   Keep the resulting finding when leaving. The camp is still local. Check
   the other company, a remote attempt, arrival and the observed result.
5. Older V1 commands could put Лука and Настя in different companies.
   Preserve those carriers. The company holding Настя settles its own
   existing terms. Only Лука’s carrier can release him in Северный Двор
   using the existing delivery. Either order must clear both passengers.
   His separate return cannot replace the outcome, add debt or pay again.
   Do not generate a new death observation for a man taken from the road.
   Keep already committed observations and receipts. Check both orders on
   reconstructed V1 rows. No live split save was identified.

### Four local returns on 20 December

Chrome at 1280 × 720, painted atlas, copies from one road search on
`08e10428`. The updated [choice](../engineering/evidence/kerchief-20261220/scarf-compare.jpg)
shows both costs together when scrolled into view. Travel estimates are
from the confirmed route. QA time advanced the journeys and camp wait.

| Choice                      | Observed in play                                                                                                                                                                                                                                                 | PostgreSQL after return                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Both                        | 19 min 03 s. Two pickups, two handovers. At three days the camp inspection offered Лука for 50 plus 10 per day. After restart he was in reserve. Added him to the [field party](../engineering/evidence/kerchief-20261220/scarf-departure.jpg) without a weapon. | 1,025 → 1,115 → 1,065 crowns. One paid receipt and audit event, empty issuer wallet, debt fact and one consumed offer.    |
| Only Настя                  | 8 min 27 s. [Return to the ford](../engineering/evidence/kerchief-20261220/scarf-ford-lead.jpg) appeared after payment. Only the local search revealed what happened to Лука.                                                                                    | 1,025 → 1,115 crowns. One paid receipt and audit event, empty issuer wallet, debt fact, separate observation and no hire. |
| Withdraw after Лука         | Restarted with the stranded save. The journal again offered the second pickup. Returned both in the elder's house.                                                                                                                                               | Company kept 1,025 and issuer kept 90. No payment or debt fact.                                                           |
| Withdraw after both pickups | The same route and handovers remained available. The [closed card](../engineering/evidence/kerchief-20261220/scarf-no-pay.jpg) showed no payment.                                                                                                                | Same unpaid result. All four copies ended with zero passengers.                                                           |

A [second company](../engineering/evidence/kerchief-20261220/scarf-other.jpg)
at the elder's house saw the job was closed and the public flour result.
It had no account of the debt, camp, hire or road finding. The two
carrier orders on old split saves and Сидор's rest after withdrawal
are domain checks only. The late visitor arrived after hiring.
Pre-hire privacy in Chrome, a fresh start and all four moral pairs
together are NOT_RUN here. Unaided comprehension and the exact food
difference are NOT_MEASURED. The food rates come from movement rules.

163 focused tests and eight PostgreSQL tests passed, along with scoped
lint and formatting, three package typechecks and builds. Web bundle
size warning remains. Next, compare both well decisions and try to
bring Сидор home after each. Check the cost of care with each company.

## From Frol to the Old Mill

**Independent source for the hunt.** A captain taking or helping with
Frol's [hunt](M1-CAMPAIGN-BATTLE.md#two-captains-at-the-mill) has the
same bearings even without the rescue. Use the mounted mill card to tell
GameShell whether the hunt is absent, in the journal, or active with
directions. Keep the rescue's own testimony independent. Show one reminder
if either source qualifies on the Porechye atlas until personal discovery.
HELP grants a permanent quest marker without road coverage. A CHART
quest marker with no visit still needs directions. Keep that marker
after withdrawal but remove the hunt reminder. Hide the reminder on
an accepted direct march to the mill or at the mill. A failed hunt read,
departure from the contract, outstanding join or pending settlement
cannot supply directions. Check each source alone, both, neither, a
stop, refresh and discovery. Never award testimony for helping a hunt.

**Local check · 20 December over `8b056dc6`.** Речные вороны had no
rescue contract. On HELP, leave and HELP again, the map kept the point
and showed one, zero and one reminders respectively. The captain who
had already visited saw none. The [first proposed stop](../engineering/evidence/mill-party-20261220/pair-choice.jpg)
was beyond the bridge on the opposite bank. The helper reached it,
reopened the journal on terrain and got a second stop on the south
bank. Sight there cleared the advice. A third order went to the mill.
The three displayed estimates were 21:28, 21:01 and 1:46. The owner's
known route took an estimated 12:43. These were estimates with different
exploration histories. The closest known station can still be a long
detour. Preserve legal crossings and the captain's option to scout by
hand. No change to pathfinding or discovery rules.

**Keep the earned bearing with the map.** On `26984fb5` Чёрные дрозды
could reread Frol's directions in the journal. In «Путь» at Тихая Гать
the map showed the bridge but the directions disappeared. Let the
captain consult the same words while plotting short moves and stopping.
Only a current participant in the active rescue who personally asked
Frol gets that reminder. Use the existing scoped board read. Keep it
through movement, clear on withdrawal or completion and hide when the
painted map knows the ruin. Keep the hunt's own issuer dialogue separate.
No route, marker, exploration grant, new request or stored preference.
Check the initial read, an outsider, a changed company, a stop, reload
and discovery. Compare Frol's account with the actual visible landmarks.

**Local Chrome check, 20 December over `26984fb5`.** After repairing
Kest, Чёрные дрозды stopped, resumed and [turned west before crossing](../engineering/evidence/bearings-20261220/bearing-turn.jpg).
The reminder stayed on screen until the mill came into view at
[Братские ямы](../engineering/evidence/bearings-20261220/bearing-gravesend.jpg).
Only then did the journal offer direct travel. The yard search gave the cart clue. Back at the inn the captain accepted the separate
90-crown hunt. PostgreSQL held the human report at 1301 and the cart
observation at 1397. The night watch was optional and unused.
After a restart without time controls the rescue still opened the
[accepted hunt](../engineering/evidence/bearings-20261220/bearing-restored-hunt.jpg).

Used the QA clock for travel on a copy of the paid company. The initial
read, a failed refresh, retry, another company, missing testimony,
completion and a different map edition have focused web checks. A failed
read hides the reminder until a fresh scoped response. Unaided navigation
NOT_MEASURED. The [place presentation check](M1-LIVING-PLACES.md#arrival-at-the-mill-and-forge)
covers the corrected mill and forge crops.

**Uncharted yard.** On the [payday copy](CAMPAIGN-DEPTH.md#from-the-hunt-to-payday)
the first lead said to be at the mill, absent from the map, while the
only travel action led elsewhere. Tell the captain Frol knows the way
if the painted map lacks the ruin and this company still has the inn
question open. Keep the actual bearings behind the conversation. Place a
step's travel or meeting button below its full label. In Тихая Гать the
last word had wrapped onto the button line with a gap of nearly 50 px.
Check before and after the conversation, known ruin and a restart.

On 20 December Чёрные дрозды followed the [inn lead](../engineering/evidence/retreat-20261220/retreat-frol.jpg)
in Chrome. The first step named Frol. Talking to him replaced the
prompt with his account and [directions after restart](../engineering/evidence/retreat-20261220/retreat-clue.jpg).
The mill remained off the map. The saved contract had the acceptance
and human report facts. A known ruin was checked in a web test.

On local 7de577dc after [finding Kondrat](M1-STORY-MISSIONS.md#finding-the-mill-job-from-the-square)
and accepting, the journal sent Соловьи to the mill twice. It treated a
night watch as a required step. After speaking to Frol, the mill was
still off the company's map and the journal gave no directions.

- In ContractBoard show the two independent leads, yard and inn, in
  either order. Mark the night watch as optional. Keep only one departure
  for the same yard. Leave the local night action and earned account
  visible. Remove an unmade watch after release. Hide release and delivery
  until the server no longer reports missing evidence for each.
- Frol can give a verbal bearing on the current painted map. Do not mark
  the ruin, reveal a path through fog, guarantee safe passage or grant
  exploration. No shortcut until normal travel knows the site.
- After either a night sighting or both of this company's clues, name
  the separate hunt and Frol's inn. Explain that only the beast's death
  matters for rescue. Other companies may intervene. Do not claim a
  living enemy from a remote location or require delivery of a claw.
  At the mill the accepted hunt must supersede the trip back to Frol.
  FirstHunt reports the company's own participation through GameShell
  while its card is mounted. Link to that journal card, leaving joining,
  withdrawal and any trophy there. Do not fetch a second hunt snapshot.
  Keep the actual release and handoff authoritative. No new persistence,
  changes to rewards, acceptance, custody or combat.
- Test both clue orders, remote and local watch, release, custody and
  a different observer. Play from the inn on a save without the mill.
- A company taking the hunt from Frol can know nothing about the rescue.
  At the inn, give a participant the same verbal directions if the mill
  is uncharted or a departure to the known ruin. A hunt participant who
  holds an unredeemed trophy away from its issuer should see the issuer's
  venue and a departure if charted. This applies to every hunt with such
  a trophy. Only the bearer gets that prompt. Keep local hand-in separate.
  Check no movement or contract action happens automatically.
- On settlement the helper saw «Отказаться от помощи» beside the paid
  receipt. End withdrawal prompts with the job. Keep the existing exit
  from an unfinished hunt after a retreat.

**Local check, 20 December 2026.** Two isolated copies of the same
campaign, Chrome and PostgreSQL, QA travel and daylight. On the first
copy Соловьи [lost alone](../engineering/evidence/mill-20261220/mill-after-loss.jpg)
and could find the repeat after reload. The inactivity timer intervened.
Do not infer balance. A second company could help the rescue and question
Frol independently. Joining the already fought hunt was closed.

On the other copy, Frol's directions worked after a rejected order into
fog. A bridge approach, a turn west and a scouting step past the graves
revealed the ruin. The [yard journal](../engineering/evidence/mill-20261220/mill-new-guidance.jpg)
led back to the inn. Соловьи offered hunt assistance in time for the
[joint night battle](M1-CAMPAIGN-BATTLE.md#light-on-the-two-night-hunts).
The rescuers [freed Сенька](../engineering/evidence/mill-20261220/senka-released.jpg)
before the helper took the claw. The rescuers brought him to Kondrat
and [received 80](../engineering/evidence/mill-20261220/mill-paid.jpg)
from a starting 800. The helper used the return button, entered the
inn and presented the claw for [90](../engineering/evidence/mill-20261220/claw-restart.jpg)
on top of 699.18. Neither received the other's reward. See the
[story and restart checks](M1-STORY-MISSIONS.md#finding-the-mill-job-from-the-square).

The night-watch-only path was checked by rendering the journal. A blocked
watch can still appear before both clues if another company killed the
beast. A failed watch condition alone cannot distinguish daylight from
death. Keep the condition explicit until the observer has firmer evidence.

## Follow a specific lead

**Time left to return the flour.**

On 20 December, Белые ястребы accepted Ерёма's second lead, reloaded
and stopped along the road. The journal repeated the original one-day
limit without saying how much of that day was left. A returning player
may no longer remember when the company took the job.

Keep the offer's existing terms. For an active participant only, expose
the accepted absolute `deadlineAtTick` as an optional decimal string on
`OrdinaryContractDto` from the server's ordinary contract view. Omit it
for spectators, missing terms, unpaid returns and finished jobs. No new
clock, save, query or change to money, expiry, custody or command rules.
In ContractBoard compare the saved cutoff with the existing campaign
clock and show approximate time left for payment, including the timed
watch letter. If the estimate has elapsed, explain that the journal
checks the deadline on its next refresh (every 15 seconds). Only a new server
read can say the contract expired. Preserve old DTOs, absent clocks,
retry state and late return. Test the tick before expiry and the boundary,
unrelated viewers, reload with cargo and both journal choices.

The first [return from the ford](../engineering/evidence/timed-job-20261220/timed-moving.jpg)
at 1280 × 720 hid the destination and travel estimate below three
completed findings. At the ford keep those findings open for the
decision. Once the carrier leaves with the sack, group the completed
steps under «Как нашли мешок». Keep the remaining step or both live
choices beside the deadline. The player can reopen the findings with
the keyboard. Preserve the refusal, expired return and final record.

**20 December · traces 7–8, over `41253f8a`.** Normal campaign time,
isolated PostgreSQL, Chrome 159. The [second offer](../engineering/evidence/timed-job-20261220/kit-lead.jpg)
opened Ерёма's terms. Acceptance at tick 35 survived reload. The
[first estimate](../engineering/evidence/timed-job-20261220/timed-ford.jpg)
at tick 82 gave 5 h 43 min. Reloaded after the trail, at the
[willows](../engineering/evidence/timed-job-20261220/timed-fork-reload.jpg)
and after [sharing](../engineering/evidence/timed-job-20261220/timed-shared.jpg).
The testimony appeared after sharing. The full-sack option disappeared.
On the [compact return](../engineering/evidence/timed-job-20261220/timed-compact.jpg)
Enter showed the findings and Space closed them. Checked the
[844 × 390 view](../engineering/evidence/timed-job-20261220/timed-compact-small.jpg)
after scrolling. The [second account](../engineering/evidence/timed-job-20261220/timed-observer.jpg)
could offer help. Its board response omitted the deadline and had no
carried sack or completed steps. The owner's response gave tick 1035,
one sack and three completed steps. [Restart in transit](../engineering/evidence/timed-job-20261220/timed-restart.jpg)
preserved the route and deadline. At revision 4 SQL showed the sharing
and testimony facts, 50 crowns with the issuer and no paid receipt.

At tick 113 [the elder's house](../engineering/evidence/timed-job-20261220/timed-issuer.jpg)
offered only the remaining flour for delivery. At 114 the company
[received 25 crowns](../engineering/evidence/timed-job-20261220/timed-paid.jpg).
Both boards reported the shortage. The [other company](../engineering/evidence/timed-job-20261220/timed-public.jpg)
did not learn that Ерёма fell asleep. Both lost the timer. After
another server restart the treasury was 875, up from 850, and the
[completed card](../engineering/evidence/timed-job-20261220/timed-next.jpg)
had no actions. SQL showed revision 5, success, a short delivery, no
current holder, 25 crowns with the issuer and one paid receipt of
25,000,000 q. Opened [Кондрат's next offer](../engineering/evidence/timed-job-20261220/timed-mill.jpg)
without accepting it.

The unrelated Сидор map check exceeded five seconds under load. It
passed alone with extra time, then all 351 focused tests passed
serially with the default timeout. Protocol and web builds, server
types, lint, formatting and writing passed. Vite chunk warning remains.
Expiry and helper access have fixture coverage. A live expiry, the
watch letter and unaided comprehension were not tested in this run.

**Compare offers from the square.** The [two-person start](CAMPAIGN-DEPTH.md#from-the-first-purse-to-the-first-offer)
showed two of five leads at 720p. Every offer repeated the same instruction.
Use one web presentation for ordinary work and hunts. Put the quoted
reward by the title, keep the speaker, meeting place, known time limits
and hunt destination, and distinguish the talk buttons for keyboard and
screen-reader users. Keep refusals, unavailable places, other companies'
claims, notices and retry controls visible. Show no price for a refused
offer. Preserve each board's filtering and order. The conversation remains
the only way to accept. Verify the fresh board and a second observer
after a claim, check an already fought hunt and a refused offer.

**Keep the current order clear.** On the return leg with the full sack,
the journal still offered «Выступить» for both directions. Use the same
confirmed moving goal as «Путь» for ordinary steps, cargo returns and
hunts. Replace only the matching destination's button with the name
and remaining travel time. Keep a deliberate change of direction possible.
Do not treat a map selection, a halted route or an approach in fog as an
accepted order. After stopping, arrival or reconnect, use the latest
movement read. Check the two-way fork, a trophy return and a different
map selection. No new timer, travel command, discovery or saved UI state.

**Full sack · 20 December 2026.** In Chrome 159, four rows and the next
heading fit at 1280 × 720. A [second observer at 1440 × 900](../engineering/evidence/first-job-20261220/duo-claimed.jpg)
saw all five, including the help option without a price. Checked a hunt
at 844 × 390. Ordinary selection and moving hunt returns also have web
regressions. On the normal campaign clock Чёрные дрозды took the job at
tick 20. Both initial travel estimates were 8 min 28 s. A patrol passed
en route. The [ford journal](../engineering/evidence/first-job-20261220/duo-ford.jpg)
put the job first at tick 45. At tick 46 the boys were found. Reload
preserved the sack. On the [return](../engineering/evidence/first-job-20261220/duo-progress.jpg)
the journal showed 5 min 24 s left to Северный Двор and still allowed
changing course.

At tick 73 «Вернуть Ерёме полный мешок» paid 25 crowns. PostgreSQL showed
`SUCCESS`, the full delivery fact, no sharing fact and the sack's company
custody cleared. The issuer retained 25,000,000 q. One paid receipt and
one matching company event accounted for the other 25,000,000 q.
[After restart](../engineering/evidence/first-job-20261220/duo-restored-job.jpg)
the company still had 875, the paid entry, no carried sack and other work.
Речные вороны kept 800 and saw «В амбар вернули целый мешок муки.» without
the boys' account. The earlier shortage below is a separate choice.

On local `ca8942ea`, Соловьи chose «Девочка в синем платке» at Северный
Двор. The elder's house showed the mill job and its acceptance button.
The requested conversation was below the fold. A shared venue can also
contain a shop or several hunts.

- Carry the visible contract instance through a deliberate visit. Focus
  and reveal its card once, with the speaker and payment conditions open
  for a new offer. Keep the same thread for an indoor step, an outdoor
  continuation and a return with evidence. Accepting, helping, reporting
  and leaving remain separate commands.
- GameShell owns navigation. ContractBoard and FirstHunt identify only
  rendered cards. Keep current site checks, filters, order, refusal and
  retry handling. Fall back to the board when the target disappears.
  Opening the building directly still shows the general services. Polls
  must leave keyboard focus and the reader's disclosures alone.
- This is temporary web navigation. Reload or reconnect uses the current
  server board. No changes to saves, access, money, deadlines or knowledge.
  Check two leads at one venue, a hunt, a missing card, a manual collapse
  across refresh, keyboard navigation and landscape. Verify the next job
  from the recovering company's save.

The first Chrome retry showed the painted map below the house. Hide
its wrapper during a visit as for the other maps. Check the map again
on exit. «Мешок у дороги» also used the general investigation instruction
to report information. Give Ерёма his [own conversation](../wiki/economy-quests/m1-quest-texts.md)
and state the actual hand-in, house, route and one campaign day from
acceptance. Keep the boys and their testimony private until discovered.
Name a full sack and the remaining flour separately on the two paid
routes. Preserve withdrawal and late return without pay. For «Чьи волки»,
omit the empty findings heading until there is something to tell.

On arrival in Каменный Брод, the sack action sat below four unrelated
leads (card top at 1647 px on a 900 px screen). Its travel button named
the destination only to a screen reader. Show the town directly on
ordinary travel buttons. On the square, keep current work and undelivered
cargo ahead of new leads and archives, retaining the server's order
within each group. Leave venue order untouched. No new travel intent
or automatic action on arrival. Check a fresh read at the ford and a
return with cargo after reload.

At the willows the journal numbered sharing flour and returning a full
sack as consecutive tasks. Show the fork only while both alternatives
are live. Sharing commits a step. Setting out for home only moves the
company. Handing the sack over remains a separate decision. Compare the
two actions and the saved entry after sharing. At the market, the
building's supply button must still reach the shop after a direct visit.
Once the sack is held, retire the search instruction. After settlement,
keep the outcome, without another search or fresh payment terms.

The server paid 25 crowns and the browser lost the response. On reload
the treasury and village knew the result, but the only retry was at
1273 px below two other leads. Pin the card with a receipt or unresolved
reply ahead of other work in the journal. Keep the saved request and
its identity intact. Verify the same body, one payment and no further
prompt after reconnect.

### Local return with the flour · 20 December 2026

- **Navigation.** Chrome 1440 × 900 on the web changes over `ca8942ea`.
  [Before](../engineering/evidence/quest-return-20261220/blue-before.jpg)
  and [after](../engineering/evidence/quest-return-20261220/rescue-after.jpg)
  choosing Пелагея. Keyboard focus and a closed disclosure survived
  a poll. [Hunt at 844 × 390](../engineering/evidence/quest-return-20261220/wolf-small.jpg)
  opened at the title with proof terms expanded. Reading the rest takes
  a scroll. In the bazaar, «Четыре мешка ржи» opened beyond the shops.
  «Купить припасы» still returned to the quote.
- **Play.** In an isolated PostgreSQL copy, Соловьи accepted «Мешок у
  дороги» with 699.18 crowns. Used the QA clock for 100 ticks per leg.
  At the ford the card moved from 1647 to 609 px down the screen.
  Followed the trail, found the boys, [shared flour](../engineering/evidence/quest-return-20261220/sack-fork.jpg)
  and reloaded. Only the short return remained. Opening the elder's house
  focused Ерёма. The server paid 25 and the browser dropped the response
  after HTTP 200. Reload kept the paid state and moved retry from 1273
  to 773 px after the fix. The replay body matched byte for byte.
- **After API restart.** [Соловьи](../engineering/evidence/quest-return-20261220/sack-restart.jpg)
  kept 724.18, the completed job, the public shortage and the boy's
  testimony. No cargo or further retry. A [second company](../engineering/evidence/quest-return-20261220/sack-other-company.jpg)
  saw the shortage and other offers. No testimony, payment or private
  journal entry.
- **Checks.** 82 focused web tests passed including mounted job, hunt
  and proof visits, missing card, retry, timing of disclosures and cargo.
  Scoped lint, formatting, types and web build passed. Existing 8 MB
  entry chunk warning. Full sack, expiry and shared help in Chrome
  NOT_RUN here. Natural timing and unaided comprehension NOT_MEASURED.
  Next follow the mill prerequisite into Кондрат's story.

## The bridge road and the watch — 2026-12-19

The solo run on `16f2e781` met 11 fog refusals in 22 attempts on the way to
Тихая Гать. At the destination the wolf card still ordered a fight after
Ефим spoke. In the city the journal disclosed the camp and sack before the
company found them. Test the following changes through normal play.

1. In the painted campaign, travel between the four home towns. Add a
   separate HOME chart of the bridge and the narrow main road to Тихая
   Гать in server cartography. Retain the original immutable grant and
   apply the supplement once to old and new companies. No new sites,
   live sight, visits, mill access or exploration. Keep movement validation,
   stop, retries and saved plans unchanged. Check the first journey and
   refused hidden destinations. Combine the old ford note with the city
   at the same map anchor so its label cannot intercept a city order.
   Reserve the measured multiline label in shared map layout, including
   the last-seen date, and test at two zoom levels.
2. Let the owner set out for Тихая Гать from the accepted wolf card.
   After both private wolf findings, the owner can fight or travel home.
   The hunt card uses existing journal travel to the known village and
   opens the elder's house there. Only the separate report commits the
   unpaid decision. Keep withdrawal distinct. Check reload, busy states,
   helpers and absence of the action after an outcome.
3. Offer the watch investigation as «Четыре мешка ржи». In v2 the ledger
   and witness are independent. Compare both accounts to confront Прокоп
   or follow the witness to the camp and find the sack first. Require
   confession and sack for either ending. Show discoveries only when
   earned. On the unpaid path the ford marker belongs to Прокоп's local
   disclosure after 3,000 ticks. The first run exposed it immediately on
   destruction. Remove that premature grant and preserve existing grants.
   Keep all v1 accepted terms, payments, private facts and delayed
   outcomes. Update only untouched offers. Test both orders, incomplete
   evidence, saved v1, and a return after reload. Keep the two flour sack
   hand-ins from appearing together in the journal.

The integration owner maintains the ordinary profiles and manifest in
game-core, the server's offer selection and chart grants, and the web map,
journal and hunt cards. The existing protocol, receipts, campaign clock
and database schema suffice. A fully charted trunk trades some exploration
for a reliable first delivery. Side roads remain subject to fog.

### Local playthrough results

Chrome at 1440 × 900, local company login, isolated PostgreSQL worlds and
QA time advances. Evidence is local in `output/road-watch/`. The UI runs
share a checkout with other campaign work. After a reload interrupted the
first return and the time display changed in the paid run, both resumed
from their saves.

- **Road and wolves.** The first order from Северный Двор reached Тихая
  Гать via the map and, on another run, from the card. The estimate was
  still 961 seconds. Inspected the bones, questioned Ефим, reloaded and
  chose the return beside the attack button. The separate report to
  Кондрат spared the wolves without pay (`02-fork.jpg`, `04-spared.jpg`).
- **Witness first.** Compared the ledger and testimony, got the confession
  before the sack, then destroyed the proof. The first run exposed the ford
  too early. After the fix a fresh run had no note on day one. On day four
  the families remained and Прокоп gave the lead in town. The three-line
  label cleared the icon at both zooms. Right-clicking the town reached it
  (`09-early.jpg`, `09-prokop.jpg`, `10-away.jpg`, `10-zoom.jpg`, `zoom.log`).
- **Ledger first.** On a separate save, found the camp, showed Прокоп the
  marked sack and handed it to Евсей. The treasury rose from 800 to 865.
  Reload and a two-day advance kept 865. The town reported Прокоп in
  custody and only fire rings left under the bridge (`14-paid-proof.jpg`,
  `17-paid-reload.jpg`, `18-paid-after.jpg`).
- **Checks.** 95 focused tests and six PostgreSQL cases passed, including
  refusal in fog, offer upgrade, retry and private disclosure. Core,
  server and web typechecks, targeted lint and code formatting passed.
  Web also passed on the base sources with only the quest and map edits.
- **Open.** Combat, helper UI, full suites and server restart NOT_RUN.
  Natural-time pacing and independent player preference NOT_MEASURED.
  Revised wording is provisional. Existing ford grants remain in place.
  Next compare a solo fight against returning to Кондрат at normal speed.

## Campaign quest index — 2026-12-18

The [quest wiki](../wiki/economy-quests/available.md) now lists 29 jobs, including
[three fights and two deliveries](#five-paid-jobs-after-the-original-twenty--2026-12-18)
and [four follow-ups](#work-after-a-victory--2026-12-18).
The original index covered 20 M1 cases
by settlement, with their venues, full rewards, unpaid paths and dependencies.
Sixteen of those had no prior quest requirement in a fresh world. The other four
open on evidence, trophy redemption, completion or a timed world event.
Acceptance, rescue access and payment are separate checks. The index follows
the current Russian titles for the standard and the mill beast.

Checked against the profiles, server gates and web strings at `4670ea70`.
A local comparison checked all IDs, titles, locations, contract types, rewards
and the 19 contract venues. A game-core probe tried each eligible order first
after sparing the pack. In both cases the refusal survived serialization and
stayed with that company and order. No gameplay changes. Fresh playthrough NOT_RUN.
Next verify the solo route after Kondrat refuses the mill rescue, and the
alternative where the next attempted order is the rescue of Nastya.

## Player outcome

M1 has at least 20 quests on the HUNT/INVESTIGATE/RESCUE templates. At least
four of them end in a moral choice, in the spirit of «save the village or the
children». The consequences are saved and visible later in the world.

- Normal path: take a quest → investigate/fight → choose → reward and
  consequence recorded.
- Alternatives: each moral choice has at least two outcomes with different
  saved consequences; a wrong accusation or failed rescue is a real outcome.
- Failure/retry: defeat keeps the quest unfinished.

Simplest try: play one moral-choice quest twice in separate local worlds and
compare the saved outcomes.

## Release inventory and branch evidence — 2026-11-30

The draft release contains all 20 approved quest IDs across 14 ordinary
contracts, five hunts and the B4 story mission `sm.m1.cache-disclosure.01`. The hunt
board carries «Ночной зверь у мельницы», «Волчья тропа», «Знамя Харитона Обуха»,
«Чьи волки» and «Вожак с рваным ухом». See the
[approved IDs](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/docs/work-packages/M1-QUESTS.md#selected-twenty--owner-decision-2026-11-13)
and [B4 definition](M1-STORY-MISSIONS.md#finite-data-model).

At `39d11331`, «Чужая расписка» (`ci.m1.two-receipts.01`) existed in
source and lacked an ordinary acceptance venue. The [meeting-point fix
and native check](#чужая-расписка--local-meetings) below record how the
release follow-up reopened that path.

- **«Чьи волки».** Kill the pack for the bounty, followed by a delayed raid on
  Тихая Гать. Spare the pack and expose the herder's deal to forgo pay, receive
  a private guide and have the issuer refuse the company's next offer.
  The [native spare ending](#чьи-волки--spare-the-pack) verified the saved
  no-bounty outcome, advertised guide, issuer refusal and company privacy.
  [PostgreSQL verified the delayed raid](#чьи-волки--delayed-raid-in-the-return-report).
  The native kill ending is `NOT_RUN`.
- **«Четыре мешка ржи».** Hand over the sack for 65 crowns, putting
  Прокоп in custody and closing the camp after a delay. Throw it into the river
  to leave both in place, forgo pay and learn about the ford privately after
  a delay. The [November 29 browser runs](https://github.com/Vovanostm/warwrit/blob/999532c14af6f8a9f8bfb8ee9f6de45698fb0a95/docs/work-packages/M1-QUESTS.md#playing-both-empty-watch-endings--2026-11-29)
  covered both endings. The [painted release pilot](#empty-watch-in-the-painted-campaign)
  repeated the unpaid ending and saw the ford as the acting company. The paid
  ending and a second-company privacy read were `NOT_RUN` on that pilot.
- **«Грязный колодец».** Report the ravine without pay. Агафья stays, and chapel
  care doubles in price for the reporting company. Accuse Агафью for payment,
  then see her exiled and her stock removed after a delay. Dressings are then
  sold only at the market of Каменный Брод, for 8 crowns instead of 5. The
  [November 29 browser runs](https://github.com/Vovanostm/warwrit/blob/999532c14af6f8a9f8bfb8ee9f6de45698fb0a95/docs/work-packages/M1-QUESTS.md#playing-both-foul-well-endings--2026-11-29)
  covered both endings. A paired replay on the painted release was `NOT_RUN`.
- **«Девочка в синем платке».** Carry both travellers on stretchers, increasing
  travel time and food needs. Лука survives and can be hired later. Carry only
  Настю and learn of Лука's death when inspecting the return road. Both endings
  pay 90 crowns for bringing Настю back alive. The
  [November 29 browser runs](https://github.com/Vovanostm/warwrit/blob/999532c14af6f8a9f8bfb8ee9f6de45698fb0a95/docs/work-packages/M1-QUESTS.md#playing-both-blue-kerchief-endings--2026-11-29)
  covered both endings. A paired replay on the painted release was `NOT_RUN`.

The [November 16 PostgreSQL evidence](https://github.com/Vovanostm/warwrit/blob/999532c14af6f8a9f8bfb8ee9f6de45698fb0a95/docs/work-packages/M1-QUESTS.md#t035-moral-branch-consequence-matrix--2026-11-16)
covers saved effects, delayed reads and company scope. Some cases start from
seeded endings. The November 29 browser runs used separate disposable worlds
and QA time controls.

## Painted campaign quest path — 2026-11-30

Start an ordinary company, travel on the painted atlas and meet a local issuer
in the place scene or open the active contract journal. Gather the evidence
or bring back the person requested. The journal shows available actions, their
meeting places and the payment terms. A failed check leaves accepted terms,
evidence and custody in place. Return to the correct venue or retry the same
command after a failed response. Reload to check the saved step or receipt.

- Empty Watch: hand over the sack and see the camp close after the delay, or
  destroy the proof and return to Каменный Брод for the private ford disclosure.
- Foul Well: complete «Пропавшие травы», then report the ravine or name Агафья.
  Compare the chapel price, herbalist stock and return report after the delay.
- Blue Kerchief: take both travellers on stretchers or carry Настя alone.
  Compare saved travel and food, then see the camp hire or inspect the road.
  Return Настя alive to collect the existing reward once.

Try Empty Watch in two disposable worlds from the ordinary board. The company
should see the chosen ending, its delayed effect and the same balance after
reopening the journal or retrying the payment. This ports the accepted quest
services and source behavior from [PR 450](https://github.com/Vovanostm/warwrit/pull/450).
The painted atlas, scout journey, equipment, training, recovery and battle
presentation on the release branch are the integration base. Full art delivery
has its own scope.

The local candidate applies migrations 0026–0032 as authored. It includes the
painted editor, the saved hunt recovery controls, and the V6 campaign bridge.
It preserves the explicit unpaid rescue action and the issuer location hint.
Material care keeps exact retries for both supported request forms. The story
displays the established speaker and dialogue while the portrait art is
handled by its own delivery.

Server and web typechecks pass. The combined unit run found five source
reconciliation issues, and all 64 cases in the five affected files passed
after correction. In the first clean PostgreSQL batch 79 of 91 cases passed.
The herbalist purchase now returns the closure result before calculating food
settlement, while exact retries still return their saved receipt first.
The story, ford locking, and migration checks use the current predecessor
evidence. The story payout settles elapsed time with explicit uncovered ration
intervals when a stationary company has run out of food.

### Empty Watch in the painted campaign

The browser pilot ran the ordinary journey on `8f58d59c` in a disposable
world migrated through 0032. The company took «Обход, которого не было»,
collected all four clues and threw the sack into the river. The journal
saved the completed quest without payment. The balance stayed at 800 crowns,
the shacks remained and Прокоп stayed on duty. The pilot used the documented
QA clock for 100 ticks during travel and 3,000 ticks before reopening the
board. After reload, Прокоп's disclosure appeared in the board and return
report, and the atlas displayed an approximate ford marker. The reopened
journal showed «Старый брод у ив» with the existing dialogue after the locale
fix. The 19 focused board tests passed. After reconciling the editor base at
`e5d97edd`, 55 focused board, HUD and editor tests and the web typecheck passed.

The browser logged six consecutive HTTP 500 responses from
`/api/world/free-movement` 22–28 seconds after departure, before any stand
restart or clock jump. The saved departure and arrival receipts put the
burst well before the route deadline. The original server exception and
response bodies were unavailable. A real Fastify read against the restored
disposable database returned HTTP 200 after arrival. With the original V3
plan restored as moving in the copy, all 87 reads at the recorded and
surrounding elapsed times returned HTTP 200. The cause of the live burst
remains unresolved.

Paid handover, a second-company read of the private clue and a full new
browser journey after the editor-base update were NOT_RUN on this branch.
Full M1 player acceptance remains open.

### The well and the roadside

On 20 December, after the herb theft, the journal named Сидор before
discovery, listed both deliveries twice and sent a company already in
Березняк back to the village. On the painted map its label covered the
village name. The player should be able to follow a lead, understand
the cost of each route and recognise what changed after reporting.

1. Accept the rescue and investigate the well. Only show earned findings
   and current leads. Do not name the man before meeting him. After the
   graves, point to Фрол, then offer both replies at the chapel. Reopen
   each outcome from copies of one save. Check the reporter's care price
   against another company's and the shop before and after seven days.
   The chapel currently claims services are unavailable during the report.
   At Каменный Брод show the company's local quote even without a patient.
   Open the existing wound panel without spending money. Refresh the quote
   on the unpaid report. Only a valid local wound, provider and payment
   can authorize treatment. A distant chapel cannot replace a missing kit.
   The observer reached town while its purse still recorded Северный Двор.
   For both quote and purchase reuse the supply shop's consumed opening
   evidence for that account, company, party and local wallet. A quote
   must not move any balance. Persist location with accepted care only.
   Keep the market open across exile. When the board reports herbs removed,
   disable the selected medical kit even if the last shop quote still has
   stock. Keep rations selectable and the exact retry of a pending purchase.
2. From the journal, order normal travel to the marked point on the matching
   map. Never substitute its parent village. Show arrival, a stopped route
   or a refused move through existing travel controls. Keep the point and
   village legible. At the point choose a 300-tick rest or a return trip
   for a stretcher. Check the early rest refusal and the return to the marker.
3. While Агафья is present, deliver to her for 25 crowns from Сидор.
   After exile, an accepted rescue can collect the stretcher in the village
   and finish outside for zero. Withdrawal must leave the carrier's unpaid
   return visible even after exile. No new offer. Verify custody, retry,
   payment and restart. Preserve the actual ending if the village later changes.
   In a fourth run a captain withdrew during rest. After the handover
   the card vanished because the carrier no longer held the contract.
   Keep that company's completed delivery in its journal and village
   memory using its own confirmed final step. Hide it from bystanders.
   At the open herbalist's door point to the bazaar for medical kits.
4. The late visitor saw an empty panel at both issuers. If all their jobs
   are closed and the board is current, say so and show one local offer
   the server says this company can take elsewhere. Use the existing
   conversation link. Do not accept on the player's behalf, infer stock,
   reveal a private resolution or recommend a job after a failed read.

The server's ordinary board projects the existing gates, company facts,
custody and venues. The web journal, place facts and painted map consume
that projection. No new commands, economy, stored rules or migration.
Movement and quest checks remain authoritative. A failed board read or
interrupted submission uses existing refresh and receipt recovery.

#### Four roadside returns on 20 December

Chrome 159 on successive local changes over `da8081eb`, 1280 × 720
and 1440 × 900. Isolated PostgreSQL copies of one [chapel decision](../engineering/evidence/well-20261220/well-choice.jpg).
Чёрные дрозды had 1,065 crowns, knew what Фрол saw and had taken the
rescue. The journal led to the [roadside](../engineering/evidence/well-20261220/well-now.jpg).
At the bend the [choice](../engineering/evidence/well-20261220/well-ways.jpg)
quoted 1 h 48 min for the stop or a round trip for a stretcher. QA time
advanced travel, rest and the seven-day wait. The board now refreshes
on terrain arrival even when both locations have no settlement ID.
The map uses the same label placement for the marker and village.

| Report and route                       | What the captain saw                                                                                                                                                                                                                                                                                                                               | Saved result                                                            |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Graves, stretcher                      | The [price changed in the open chapel](../engineering/evidence/well-20261220/well-ten.jpg) from 5 to 10. The wound panel opened without charging. Сидор [paid at the herbalist's](../engineering/evidence/well-20261220/well-paid-reload.jpg).                                                                                                     | 1,090 crowns after restart. Сидор kept 0, the chapel contract kept 240. |
| Graves, walk then withdraw during rest | Continued after rest and handed him to Агафья. Reopened the [unpaid record](../engineering/evidence/well-20261220/well-withdrawn-end.jpg) after correcting the journal filter.                                                                                                                                                                     | 1,065 crowns. Сидор kept 25.                                            |
| Accusation, walk after exile           | Received 120 and spent 5 on one medical kit. Restarted during [rest](../engineering/evidence/well-20261220/well-rest.jpg). Continued and delivered outside.                                                                                                                                                                                        | 1,180 crowns. Сидор kept 25, the chapel contract kept 120.              |
| Accusation, stretcher after exile      | Left the market open. At seven days the medical option changed from 12 to zero and the purchase button disabled. Rations remained selectable. Fetched the stretcher in the square. [Delivery](../engineering/evidence/well-20261220/well-reopened.jpg) and [stock](../engineering/evidence/well-20261220/well-exiled-market.jpg) survived restart. | 1,185 crowns. Сидор kept 25. All four runs ended with zero passengers.  |

Before the fix, the market still offered 11 kits after exile on the
walking run. The server refused the purchase without a debit. The late
visitor initially lost the chapel quote after travel and saw another
company's closed job. After the fixes it saw [5 crowns](../engineering/evidence/well-20261220/well-five.jpg),
the open herbalist and [a different lead](../engineering/evidence/well-20261220/well-late-lead.jpg).
It could open [Тихон's terms](../engineering/evidence/well-20261220/well-late-offer.jpg)
without accepting or seeing the other company's handover.

193 focused tests and 38 PostgreSQL tests passed. SQL covered early
continuation, withdrawal before exile, exact retries, payment rollback,
carried purse evidence and a 10-crown debit. Both Chrome captains were
healthy at the chapel. Actual wound treatment on these saves was NOT_RUN.
Scoped lint, formatting, types and builds passed. The large web bundle
warning remains. Unaided understanding and the real wait's effect on
player choice are NOT_MEASURED. Next, follow the late visitor's lead
through «Чужая расписка» and compare who learns of the forgery.

### Roadside and outdoor quest actions

Take «Человек на обочине» from Агафья, reach Сидор at the marked roadside
point and open the journal. Find him and choose to walk together with rest
stops, or fetch a stretcher and load him at the same roadside point. The
walk choice should be available directly in the journal at the marker. After
the rest and return to Березняк, hand him over at Агафья’s if she is present.
If she has been exiled since acceptance, complete the rescue in the village
outdoors and see the saved outcome without payment.

In «Мешок у дороги», find the boys near Каменный Брод and choose whether to
leave them some flour there from the journal. Return the appropriate sack
to Ерёма in Северный Двор. If the company is at the wrong place or has missed
a prerequisite, the action remains blocked. After returning to the correct
place or satisfying the prerequisite, reopen the journal and retry. The
existing receipts preserve the custody, cargo, completion and payment results.

The local fix uses the projected terrain target and authored outdoor venues.
The server still decides whether the company meets the location, custody and
evidence requirements. No migration is required. The four focused board,
recovery, projection and domain files passed all 59 cases. Server and web
typechecks and scoped lint and formatting checks passed. The standalone
browser journey and database suite were NOT_RUN for this commit.

## Historical checkpoint — 2026-11-09

The November 9 inventory recorded eight contracts (m1-spec §9) and one
approved [story mission](M1-STORY-MISSIONS.md). At that checkpoint the later
quests were catalogue drafts. Repeatable contracts and missions without
combat stay after M1.

### The Missing Scout in the ordinary campaign

Visit Gordey in the Каменный Брод guardhouse, accept «Пропавший разведчик» and choose «Выступить» on the current journal step. The order uses ordinary travel to Тихая Гать. Search the bank after arrival, then use the next step to travel back and hand the scout to Gordey. The visible result is the rescue at the guardhouse and the confirmed 80-crown payment. The player can take their own route on the map. If a movement order fails, the existing travel view explains the failure and the journal still names the destination. Incomplete steps cannot claim evidence or pay.

The quest uses the established custody, issuer and reward. A step can open a movement order when the location is the only visible blocker and the destination appears on the map. The journal shows the scout's account and the handover scene after their respective steps are accepted. Reload restores the saved facts, custody and payment. [Rescue facts](../wiki/world/porechye.md#пропавший-разведчик--cim1lost-scout01).

In Chrome at 1280 × 720, an ordinary starting company accepted the contract at the guardhouse and used the journal to attempt departure. The server refused the route through unknown terrain. The map kept Тихая Гать highlighted. The player critic could follow the rescue and identify the reward but needed a concrete action after the route refusal. The updated alert tells the player to right-click closer known ground and retry after stopping. A fresh starting company reproduced the refusal with the new message and the correct map marker.

An isolated test company with its local exploration set to known reached Тихая Гать, found the scout, and returned via the journal to the guardhouse. After reloading, the journal showed the named wounded scout before handover and the completed rescue after it. Cash increased from 800 to 880 crowns and custody cleared. The earlier run left startup fog unverified. See the [fresh-company journey](#the-missing-scout-from-startup-fog--2026-11-30) below. Owner acceptance remains open. Fourteen focused tests passed before the movement wording update. Ten contract and game shell tests, the web typecheck, scoped ESLint and the Russian text checker passed for the closeout. [PR #446](https://github.com/Vovanostm/warwrit/pull/446).

### The Missing Scout from startup fog — 2026-11-30

The native pilot on `477950a1` started an ordinary three-member forest
patrol with startup fog intact. The player accepted «Пропавший разведчик»
from Гордей. The direct order to Тихая Гать was refused. In the continued
run, a blocked shore click and a bridge click outside known terrain returned
HTTP 422, with `TARGET_BLOCKED` and `MAP_INFORMATION_REQUIRED` respectively.
The player scouted visible terrain from Каменный Брод across the bridge
and reached Тихая Гать. QA controls advanced elapsed travel time.

The company found the wounded Ивашка Рябой, returned to Гордей and completed
the handover. Both quest commands returned HTTP 200. The treasury rose from
800 to 880 crowns. Reload retained the paid rescue and cleared custody.
A second reload returned HTTP 200 from all 14 recorded tile reads. Forced
HTTP 409 tile expiry was NOT_RUN in the browser.

The browser recorded session and movement HTTP 500s during a service
interruption before the playtest handoff. The continued leg recorded no new
HTTP 5xx. The pilot closed Chrome and its QA tab and stopped its app
listeners and disposable PostgreSQL. Shared Dex stayed running.

## Selected twenty — owner decision 2026-11-13

Studioigor decisions #11–#12 approved the list and dilemma frames. The
catalogue cards were drafts at that decision. The rewrite and owner text
approval followed on November 13 and are recorded below.

| #     | Quest                                    | Template         | Source                                    |
| ----- | ---------------------------------------- | ---------------- | ----------------------------------------- |
| 1–8   | Eight existing contracts                 | mixed            | m1-spec §9, N05                           |
| 9     | Approved story mission                   | mission          | [M1-STORY-MISSIONS](M1-STORY-MISSIONS.md) |
| 10    | «Чьи волки» — moral                      | HUNT             | rewrite of Q035                           |
| 11    | «Обход, которого не было» — moral        | INVESTIGATE      | rewrite of Q033/Q039                      |
| 12    | «Девочка в синем платке» — moral         | RESCUE           | rewrite of Q046/Q047                      |
| 13    | «Грязный колодец» — moral                | INVESTIGATE      | rewrite of Q038                           |
| 14–20 | Q011, Q012, Q019, Q031, Q032, Q041, Q043 | HUNT/INV./RESCUE | catalogue drafts, difficulty I–III        |

Rejected on 2026-11-13: «Мельничный выкуп» (ransom of the miller's children
with Березняк grain). Shown but not chosen: «Знамя на продажу», «Обвал амбара».

### Moral dilemma frames

Each choice is made once, recorded as a fact and read later by the named
consumer. No hidden outcome is shown before the player can observe it.

| Quest                                            | Choice A                                                                                                                                     | Choice B                                                                                                                                | Saved facts and later consumer                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| «Чьи волки» (Тихая Гать / Северный Двор)         | Kill the pack: Северный Двор pays the bounty; a later raid on Тихая Гать becomes a fact                                                      | Spare the pack and expose the herder's deal: no bounty; Северный Двор refuses its next offer; Тихая Гать grants a guide (shorter route) | pack alive/dead, issuer refusal, raid fact, guide — contract board, atlas, return report |
| «Обход, которого не было» (Каменный Брод)        | Hand the watchman over: full reward; the refugee camp is removed                                                                             | Destroy the proof: no payment; the camp stays; the watchman later reveals a route or marker                                             | watchman status, camp present/absent, knowledge fact — town scene, atlas, report         |
| «Девочка в синем платке» (road to Северный Двор) | Carry the child and the wounded deserter: slower travel, extra rations; the deserter becomes a recruit candidate                             | Carry only the child: on-time delivery, full reward; the deserter's death is recorded                                                   | persons alive/dead, recruit offer, travel time — recruitment panel, report               |
| «Грязный колодец» (Березняк / Каменный Брод)     | Tell the truth (Battle of the Ford graves above the spring fouled the well): the old-faith herbalist stays; the church raises its care price | Give the priest his culprit: reward paid; the herbalist is exiled; herbs leave the trader                                               | herbalist present/exiled, care price, trader stock — care panel, trader, report          |

The design decision called for rewriting the eleven new texts, using
established issuers or marking proposals, and setting numerical parameters
during implementation.

## Texts — 2026-11-13

APPROVED by the owner on 2026-11-13 («Approve texts»), after a full logic and
reward pass. The eleven Russian texts are in
[m1-quest-texts](../wiki/economy-quests/m1-quest-texts.md); the new people
in [characters.csv](../content/world/characters.csv) keep the file's only status
value, `proposal`. Reward amounts remain draft balance for the implementing slice.
Russian only; no English translation unless the owner asks (2026-11-13). Ordering found while writing: «Грязный колодец»
after «Пропавшие травы»; «Человек на обочине» only while Агафья stays;
«Голос из-под пола» after «Знамя Харитона Обуха». The foul-well cause is the Battle of the Ford graves above the spring;
the owner chose this over the church tannery on 2026-11-13 (studioigor #18).

### Hunt journal refresh during Sidor acceptance

Accept Sidor's roadside contract while the journal refreshes First Hunt and
the other hunt offers. Both reads should return consistent offers, choices and
saved hunt consequences while the ordinary command records one acceptance.
The due Whose Wolves raid still matures on a hunt refresh. Reload the board
and repeat the same accepted command to check the saved state and receipt.

Local verification on PostgreSQL 16. The integration test holds the Mill
Beast row and observes Sidor acceptance waiting there with the campaign
clock and First Hunt locked. First Hunt returns 200 during the wait. The hunt
list waits on the clock while Wolf Trail remains available to lock. After
release, the list returns 200, shows the due Whose Wolves raid at revision 1,
and a direct refresh keeps revision 1. Reloading shows Sidor active at
revision 1 and the original command replays its accepted receipt. The old
implementation fails the lock-order test by waiting for hunt genesis before
reaching the clock. This exercises the opposing wait from the three observed
GET failures (SQLSTATE 40P01).

Both contract PostgreSQL files passed (five tests). Server typecheck and
targeted lint passed. The broader encounter SQL file passed 30 of 32 tests.
Its failures were the unchanged lifecycle-revision assertion after a First
Hunt victory and a duplicate campaign-clock fixture key in leadership recovery.
Browser replay and full CI were NOT_RUN in this worktree.

### Чужая расписка — local meetings

**Late visitor · 20 December, over `4caa3bb2`.** The company followed
the lead from Агафья's door. On acceptance the journal showed four
blocked future actions including both answers and skipped Тихон's
account of the badge. The village repeated the same abstract summary
for either recipient. The player should be able to trace the six sacks
from what Тихон says through three findings to a deliberate disclosure.

1. Use the approved exchange at the elder's house. Keep it available in
   the journal. Show the seal first, then the clerk at the city market,
   then Гордей at the watchhouse. Name each speaker. A missing finding
   must not reveal a later answer. Follow the actual route on the atlas.
2. With all three facts offer one trip back. Show two report buttons
   only at the elder's house. Both pay the reporting company 60 once.
   The tax demand remains. Identify who learned the result in that
   company's village memory after restart. A helper's separate findings
   and another company's report must not supply a conclusion.
3. Use the web journal and local text catalogue with the current
   ordinary board and its retry, venue and payment rules. No command,
   price, saved step or public fact changes. Check both choices from
   copies of one save, an early refusal and a separate observer.

#### Who heard the report

Chrome 159, local changes over `4caa3bb2`. Checked [Тихон's account](../engineering/evidence/receipt-20261220/receipt-story.jpg)
and the [first lead](../engineering/evidence/receipt-20261220/receipt-lead.jpg)
with Чёрные дрозды after exile. In the other world the late visitor took
the job, checked the seal, went to the market in Каменный Брод and asked
Гордей in the watchhouse. One return order led back to the elder.
The [choice at 1280 × 720](../engineering/evidence/receipt-20261220/receipt-choose.jpg)
kept both reports and their fee in sight when focused. Used QA travel time.

On two copies of that save, the late visitor told [only Тихон](../engineering/evidence/receipt-20261220/receipt-only-restart.jpg)
or [both men](../engineering/evidence/receipt-20261220/receipt-both-restart.jpg).
After each server restart the company kept 860 crowns, up from 800,
and the village recalled the chosen audience. PostgreSQL showed revision
5, 60 crowns left in the contract wallet, the three findings and one
matching report fact. The [other company at the elder's house](../engineering/evidence/receipt-20261220/receipt-observer.jpg)
saw two hunts and neither the receipt nor the answer.

118 focused tests passed. Early refusal and helper knowledge were checked
in code. The first run exposed a delayed focus callback crossing between
jsdom tests. Both tests now wait for the frame and assert its destination.
Scoped lint, formatting, server types and web build passed. The bundle
warning remains. Helper play in Chrome was NOT_RUN. Unaided comprehension
was NOT_MEASURED. Next compare the two wolf hunts offered at this door.

#### Earlier meeting checks

In Березняк, speak to Тихон Бортник at the elder's house and check the
receipt there. In Каменный Брод, check the collector clerk's book at the
market meeting point, then ask Гордей about the badge at the watchhouse.
Return to the elder's house with all three findings. Choose whether Тихон
alone learns the result or the report also reaches the collector. Both
choices pay the established 60 crowns and retain their own report text.
A premature report leaves the investigation open. Reopen the journal after
reporting to check the chosen ending and reward.

The [approved manuscript](../wiki/economy-quests/m1-quest-texts.md#чужая-расписка--cim1two-receipts01)
places the collector clerk in Каменный Брод. The market is the existing
meeting point for the town's clerks. The manuscript names no separate
collector's building.

The focused conversation, meeting-point and ordinary-contract tests passed
46 checks. They covered the issuer entry point, the five action venues,
the missing-evidence blocker, distinct report texts and the saved reward
outcome. Web typecheck passed. No server or data change is part of this slice.

The native run on `0498fc18` accepted through Тихон's house, used the bazaar
and watchhouse, then returned to the house with three findings. All five quest
commands returned HTTP 200. Both endings appeared. The player reported only
to Тихон, collected 60 crowns once and reloaded the paid ending with 860
crowns, 15 rations and three company members. The other ending was
`NOT_RUN` in the browser. A map click after leaving the house produced no
movement request during the 12-second observation. The same company
continued both legs through journal travel, using 300 QA travel ticks in all.

### Чьи волки — spare the pack

In the native run on `4f83158b`, the restored company accepted from Кондрат in
Северный Двор. A direct order to Тихая Гать and an initial terrain approach
returned `MAP_INFORMATION_REQUIRED`. The player scouted by clicking visible
terrain on the painted atlas, crossing the stone bridge at Каменный Брод in
stages before continuing to Тихая Гать. The pilot used the ordinary map and
the QA time controls for waits.

The company inspected the bones and fish guts and spoke to Ефим. Back in
Северный Двор, it told Кондрат what it had found and spared the pack.
No battle or bounty followed. The guide promised a 25% shorter route.
Кондрат refused the next offer, «Когда молчит мельница». Reload preserved
both findings, the ending, the guide and the refused offer. The company
still had 800 crowns and three living fighters. Rations went from 15 to 12
during the journey.

A second company saw the public ending while its journal kept its own
offers and showed no private findings, guide or refusal. The browser
recorded zero HTTP 5xx responses. The pilot closed its browser and app
servers and stopped its disposable PostgreSQL and Dex. The guide travel
time was NOT_MEASURED. The spare return-report row and native kill ending
were NOT_RUN.

### Чьи волки — delayed raid in the return report

After the company kills the pack, open and acknowledge the return report
without opening the hunt board. Once the company's lifecycle, food and
finances have settled through the due tick, the report should show the
raid on Тихая Гать exactly once. A report opened before settlement can
be acknowledged and followed by a later report. A reload presents any
already offered report unchanged. Only the company that resolved the
hunt sees the consequence. Existing reports that already recorded the
raid stay acknowledged.

The report uses the hunt's existing maturity rule at its own settled tick.
It keeps an offered report fixed through acknowledgment. A legacy cursor
that advanced past the raid without recording the raid phase presents it
at its original tick once. A new cursor baselines already settled phases.

On source `a332e514`, the PostgreSQL 16 regression reproduced the missing
raid on the old read and passed with the report-first fix and legacy cursor
recovery. Repeated reads retained the same offer, and acknowledgment
suppressed duplicates. Opening the hunt afterward saved the raid and
advanced both hunt revisions once. The settled-horizon and company
visibility tests covered future and foreign outcomes. All 39 focused
checks, typecheck, scoped lint and formatting passed. The disposable
database was stopped. A native kill-branch journey and full CI on this
source were NOT_RUN.

## Five paid jobs after the original twenty — 2026-12-18

The captain should be able to take a local fight or earn money on both
legs of the Каменный Брод ↔ Тихая Гать trip. Add independent, funded jobs
to the existing board. The prices below are trial values. The first twenty
keep their IDs, proofs, routes, outcomes and access rules. These additions
do not expand the owner's approved manuscript or change the global mix by quota.

| #   | Instance suffix | Offer and destination                                          | Result and gross crowns                                                                   |
| --- | --------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 21  | toll-post       | Гордей at the Каменный Брод watch → Березняк meadow            | Defeat a false toll post, one guard and one archer. Return its banner for 70              |
| 22  | river-camp      | Фрол at the Тихая Гать inn → local bank                        | Clear the camp of two archers, a heavy and a guard. Return the camp banner for 130        |
| 23  | sheepfold       | Ерёма at the Северный Двор elder → local yard                  | Fight four wolves at night. Return the pack leader's pelt for 65                          |
| 24  | ferry-nails     | Нил at the Каменный Брод market → Фрол at the Тихая Гать inn   | Collect one packet of repair nails and hand it over for 30                                |
| 25  | watch-letter    | Фрол at the Тихая Гать inn → Гордей at the Каменный Брод watch | Collect the sealed dispatch and deliver it within one campaign day from acceptance for 35 |

Use instance keys `ci.m1.<suffix>.01` and immutable `ct.m1.<suffix>.v1` profiles.
The hunt list, issuer visit, objective and existing admission/settlement
commands own combat. Show the risk and trophy before signing. Gate night
at JOIN. Give each field open exits, alternate approaches and distinct
positions. Persist survivors after retreat. A proof from another encounter,
including a similar banner, cannot redeem the job. Keep existing pickup,
one helper and one payment to the lawful bearer. No replay or gear changes.

Use ordinary contract cargo custody for the two small consignments, with
dedicated pickup, destination delivery and unpaid return after withdrawal
or expiry. Display the destination venue, item and deadline. Only the carrier
can deliver. No helper, tradable stock, simulated weight, opening letters or
invented inventory. Refuse wrong place and stale state without partial effects.
Show retry on failed responses and resume the same job after reconnection.
The server retains wallet, custody, combat and payment receipts across restart.
No automatic refresh or additional database schema. Never grant a second
reward on replay. Existing accepted terms stay frozen.

Core owns profiles, maps and catalogue bindings. Protocol recognizes hunt IDs.
Existing server genesis inserts missing jobs for each world. Web owns Russian
lines, issuer and destination controls. Check the three fights through their
profiles and admission paths, verify paid delivery and unpaid return with
readback, and inspect normal board presentation. Record limits separately.

### Local results for jobs 21–25

- [x] Added five independent, single-use jobs to the campaign and
      [updated the index](../wiki/economy-quests/available.md). Checked 25 distinct
      row numbers and IDs, relative targets and the profile references.
      The original cases retain their numbers. Catalogue tests now mutate the
      mill entry by ID because the sack has occupied the first position.
- [x] 173 focused tests passed across 18 files, plus scoped ESLint and
      Prettier, core and protocol builds, core, server and web type checks.
      Checks include connected terrain, unique proofs and budgets, custody on
      withdrawal or expiry, unpaid returns, issuer buildings and battle labels.
- [x] Seven isolated PostgreSQL scenarios passed across
      [board commands](../../apps/server/src/contracts/ordinary.road-tracks.integration.test.ts)
      and [combat](../../apps/server/src/encounters/postgres.integration.test.ts).
      Accepted all three hunts. Fought on each saved field, replayed and checked
      terminal proof. Daylight blocked the sheepfold. Local pickup, payment and
      duplicate presentation passed for the camp and sheepfold. The toll post
      stopped at proof creation. Both courier legs paid once across fresh app
      instances, reaching 115 crowns from 50. Travel used fixture relocation.
- [x] Inspected the five issuer cards in Chrome using the production
      components and fixture responses at 390 px panel width. Restored missing
      hunt venue bindings and added regression checks. Issuer buildings, risks,
      payment and the letter deadline are visible before signing.
- [ ] Full campaign on a retained world including the walk back from the
      toll post, cold restart and solo player balance are NOT_RUN. Next, try
      one company on the river route, including a retreat and an overdue letter.
      Record supplies, wages, losses and net pay before setting final prices.

The river camp is the difficult job. In 24 deterministic core autoplay runs
with the same six allied fighters, two trained archers and four swordsmen,
the companies won 5 times with full enemy coats and 11 with the two enemy
archers starting at 20 of 40 armour. Seven of the latter wins killed every
hostile. The original failing world still lost. The PostgreSQL victory
fixture uses a separate reproducible world. Human win rate is NOT_MEASURED.
Logs and local Chrome captures are in `output/jobs/`.

## Work after a victory — 2026-12-18

The first five paid jobs end at payout. Give a company a reason to speak to
the same employer again. Test whether a concrete errand after a fight and a
delayed fight after a moral choice make the settlements feel connected.
Names and rates are local proposals. See the [quest index](../wiki/economy-quests/available.md)
and [finite work rule](../wiki/economy-quests/quest-rules.md).

1. Present the trophy for the toll post, river camp or sheepfold. Each world's
   redemption receipt opens one separate offer at the same employer. Check the
   board and guessed acceptance before pickup, after pickup and after payment.
   Any company may take the open job. The original hunter has no reservation.
2. Collect the notice, arrowheads or bell. Deliver to the elder in Березняк,
   the watch or market in Каменный Брод for 25, 30 or 25 crowns respectively.
   Show destination and cargo in the journal. Check wrong place, refusal and
   return to the sender without pay, re-entry and one payment on retry.
3. In «Чьи волки», spare the pack or redeem the kill. Only the latter can bring
   the raid after 7,000 campaign ticks. Check the hunt list and direct request
   before and at the event, including an old save where the raid already happened.
   Фрол offers 95 crowns in the inn for a new banner. Fight three raiders day or
   night on the bank, retreat or finish them, then present the banner. Reopening
   must preserve losses and payment. Keep Ефим's private evidence private.

Game core owns the profiles, terrain and manifest. The server creates each
offer once from saved world facts under the existing transaction rules.
Protocol identifies the extra hunt. Web owns venues, guidance and Russian copy.
Reuse the existing loading, error and reconnect paths, immutable terms, custody,
wallets and command receipts. No new save fields, timers for restocking, changes
to the original choice or automatic resurrection. Check PostgreSQL and rendered
cards separately. Full campaign balance remains unmeasured.

### Local results for jobs 26–29

- [x] 29 distinct numbered rows and profile references, with Russian contract
      titles, venue links and prerequisites checked. The extra jobs open once per
      world. The count of jobs without prior quest requirements stays at 21.
- [x] 186 focused tests passed in 19 files, including custody after withdrawal,
      unpaid return, terrain connectivity, actor labels, venue choice and reward
      guidance. Core and protocol built. Core, testkit, server and web type checks,
      scoped ESLint and Prettier passed. The testkit shop fixture was missing the
      current herbalist and chapel balances. Added zero balances to that fixture.
- [x] 17 PostgreSQL checks passed. Four combat scenarios covered JOIN,
      terminal effects, replay, trophy pickup and payment. Each of the three
      precursor fights left the new jobs hidden until presentation. Forged early
      acceptance failed. The other company saw the unlocked job. Each delivery
      rejected the wrong site, drained its own budget once and replayed the same
      receipt. The letter and arrowheads could be carried together and paid
      separately. Tests moved the company between sites directly.
- [x] The other 13 scenarios included delayed reports, the spared pack,
      a rejected early raid order, the exact due tick and the existing mill rescue.
      An initial version blocked an accepted rescue without a redemption record.
      Restored its original creation and acceptance rules and reran the checks.
      A saved raid fixture without an encounter unlocked one fight through the
      hunt list. The companies accepted, joined and earned the new banner.
- [x] Inspected the four Russian offers in Chrome with fixture responses on a
      390 px panel. Checked buttons, text wrapping and prices. Shortened duplicate
      location labels and clarified which banner Фрол wants. Logs and captures
      are local in `output/jobs/`.
- [ ] NOT_RUN full browser campaign, actual restart, raid retreat and retry,
      solo travel, full CI. NOT_MEASURED human win rates and net income. Next
      play the ferry run with both consignments and normal travel, then compare
      the two wolf outcomes through day seven in separate worlds.

## What Tikhon tells the company

On the Wolf Trail board and after acceptance, Tikhon can mention the
battle, the wolves and the leader's pelt. Keep the cow and the neighbour's
dispute out of the public brief in both existing locales, following
[his account](../wiki/world/porechye.md#волчья-тропа--cim1wolf-trail01).
The hunt card explains that only the company bringing the trophy gets
paid. Check the visible offer and re-entry. No hunt or payment rule changes.

20 December 2026 · The [Wolf Trail trial](M1-CAMPAIGN-BATTLE.md#wolf-trail-trials)
checked the accepted brief and its return after battle. The mounted offer
showed the payment terms before acceptance. Both existing brief strings
passed the concealment check. Only the Russian UI was exercised in Chrome.
