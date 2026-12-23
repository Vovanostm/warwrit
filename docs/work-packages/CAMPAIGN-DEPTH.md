# Warwrit campaign depth and comparative playtest plan

19 December 2026 · Planning baseline `16f2e781` · Local · Implementation open

**Goal.** A captain who has just been paid should have a reason to take a
different road, protect a particular veteran and return tomorrow to see what
happened. Another company should be able to discover part of that outcome for
itself. Test those promises in Серое Поречье before expanding the world.

**[Local return run](#paid-company-run).** Соколы brought Ивашка home and
collected the second payment. The [withdrawal runs](#orders-and-recovery-in-play)
exposed a loss on battle entry, now [fixed for new hunts](M1-CAMPAIGN-BATTLE.md#lasting-health-and-stamina-after-a-hunt). The first crossing
experiment shows road traffic within sight. Intervention rules remain open.

## Scope and evidence

This page orders ten workstreams from the owner discussion. The
[beta checklist](BETA-READINESS.md) owns release decisions, the
[30 traces](../engineering/BETA-TRACES.md) own retest definitions and each
linked feature page owns its detailed rules and results. Update the owning
page before feature code. Keep one result there and link it here. A check
below means the specified journey was demonstrated on an identified build.

- **Existing direction.** Follow the [vision](../wiki/vision.md), [M1 scope](../wiki/m1-spec.md)
  and [owner decisions](../wiki/benchmarks.md). The world keeps running.
  Companies share events, have separate knowledge and command their own people.
  Threats belong to places. They do not gain strength when the player levels.
  Keep irreversible loss, lawful succession and voluntary help.
- **Observed on earlier revisions.** The [December walkthrough](../engineering/PLAYER_REVIEW_2026-12-16.md)
  saw initial travel estimates of 446–530 seconds and no unsolicited road
  choice on three sampled legs. Gaps in observation prevent a spawn-rate
  estimate. The [screen review](../engineering/TEXT_REVIEW_2026-12-18.md)
  found a stale destination and a locked story response below the screen.
  Reproduce both before changing them. The 49/150 and 77/150 scores belong
  to earlier builds. The later 20-area comparison was an opinion. Neither
  supplies a current player rating.
- **Available locally.** [29 jobs](../wiki/economy-quests/available.md), 21 without
  prior quest requirements and eight follow-ups. Nine are combat jobs.
  [Development](COMBAT-SKILLS.md) has 27 passive pairs affecting six attributes
  and one permanent choice among five rank-one techniques at Defense 3.
  [Terrain](BATTLE-LANDSCAPE.md) has workshop evidence. Count only encounters
  entered through the campaign when judging campaign variety.
- **Proposals.** New numbers, role kits, contact rules, social effects, scenario
  payouts and long-term paths below are experiments. The earlier 100-ability
  outline and [candidate tree](../wiki/character-abilities.md) are competing
  design ideas. Do not combine their counts. Preserve current saves and rules
  until their replacements are specified. The 60 [quest concepts](../wiki/economy-quests/catalogue.md)
  are a design source, separate from the 29 jobs.

## Work backward from a returning captain

Use the [vision](../wiki/vision.md) to choose outcomes and the
[30 acceptance traces](../engineering/BETA-TRACES.md) to test them.
A later row supplies something the earlier row needs. Read from the top
when deciding what matters. Play from the bottom when looking for the
first broken step.

| The player can…                                             | What must have happened earlier                                                                                                            | Direct check and remaining question                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Traces       |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Return tomorrow to protect someone and take a different job | A remembered fighter, a changed place and a solvent company survive restart                                                                | [Two payments](#paid-company-run) establish continuity. Ask a returning player whom they would risk and why. Voluntary return remains unmeasured.                                                                                                                                                                                                                                                                                                                                                   | 29–30        |
| Recognize a veteran and decide whether to pay for recovery  | A fight leaves an attributable wound, practice, worn kit or loss. The purse and healer are reachable.                                      | [Hunt settlement](M1-CAMPAIGN-BATTLE.md#lasting-health-and-stamina-after-a-hunt) explains actual loss. [Two deaths and family payments](M1-CAMPAIGN-BATTLE.md#who-came-home-from-the-hunt) changed the roster and treasury. A [sole captain treated a severe wound](WP-02.4.md#rest-after-a-severe-wound), paid both families and earned 30 on the next job. Test a successor without Medicine next.                                                                                                | 20–22, 28–29 |
| Choose a tactic and explain the result                      | The same portrait, equipment and learned order follow a fighter onto readable ground. Movement forecasts agree with the log.               | [First order](COMBAT-SKILLS.md#from-first-hire-to-first-order) links shield practice to withdrawal. [Three Wolf Trail plans](M1-CAMPAIGN-BATTLE.md#wolf-trail-trials) left different wounds and armour. [Night, panic and defeat](M1-CAMPAIGN-BATTLE.md#from-sunset-to-the-company-archive) trace the result to the roster. [Two sheepfold openings](M1-CAMPAIGN-BATTLE.md#two-ways-out-of-the-sheepfold) produced different losses and a new captain. Check whether a player can predict the risk. | 5–6, 22–28   |
| Return to a place that changed because of another company   | A named witness, local shortage and persistent consequence make the next offer different. Separate public outcomes from private testimony. | [The two-company rescue](M1-QUESTS.md#from-frol-to-the-old-mill) led to [different accounts](M1-STORY-MISSIONS.md#finding-the-mill-job-from-the-square) after restart. The late visitor heard about work but received no offer. Check what they choose to do next.                                                                                                                                                                                                                                  | 7–10, 18–20  |
| Choose a route or abandon it with a reason                  | An issuer names the place, stakes and evidence. Travel exposes daylight and sightings within the company's knowledge.                      | [Road crossing](M1-FREE-MOVEMENT.md#local-crossing-results) established observation. Compare avoidance and intervention. Moving trade is outside M1.                                                                                                                                                                                                                                                                                                                                                | 7–8, 11–19   |
| Know who is coming and what the first trip costs            | A named captain hires one or two companions, sees their kit and provisions, then equips them.                                              | Compare the [opening quote](COMBAT-SKILLS.md#know-the-cost-of-the-first-company) and [saved roster](WP-02.3.md#check-the-agreement-after-hiring). Verify a two-person company can find its first viable job without help.                                                                                                                                                                                                                                                                           | 3–6, 21      |
| Start or recover the right company                          | The identity provider grants access and Warwrit restores the matching owner.                                                               | [Retry](../engineering/ID01-IDENTITY.md#return-from-an-unfinished-sign-in) covers local interruption. Real invitation delivery and account recovery remain open.                                                                                                                                                                                                                                                                                                                                    | 1–2          |

**The same decision a week later.** In [two copies of the footbridge
save](M1-QUESTS.md#two-outcomes-on-day-nine), the captain could earn 80
crowns and hear the alarm or give up the money and take a faster route
home. [Where each purse was](WP-02.3.md#paying-at-the-next-stop) changed
what companions received. Traces 7–10, 18–24 and 29. Ask returning
players why the bell rang before showing them the guide.

**A veteran worth keeping.** On separate copies of the same save, check
[the attack and the log](M1-CAMPAIGN-BATTLE.md#what-changed-for-the-player),
[the nickname](WP-02.2.md#how-the-company-remembers-a-survivor),
[rest before pursuit](WP-02.4.md#count-the-wounds-before-pursuit) and
[the choice of a spear technique](COMBAT-SKILLS.md#recognise-the-survivor-before-learning-a-technique).
Traces 5–6 and 21–28. In [the revised pursuit](M1-CAMPAIGN-BATTLE.md#what-happened-on-the-bank)
the captain could close and strike. Waiting let the last wolf escape.
Check whether a new player spots that opening unaided.

**Return after defeat.** Соловьи paid both families, hired
[two replacements](COMBAT-SKILLS.md#replacing-a-fallen-companion) and
[repaired their armour](WP-02.4.md#repair-before-the-next-departure).
The captain could now [hand over his equipment](WP-02.4.md#a-first-item-for-a-recruit).
On a copy of that save, the recruits went back to the ford. The
[flour run](M1-QUESTS.md#follow-a-specific-lead) earned 25 crowns and left
a public shortage. The second company did not hear the boy's testimony.
This adds a post-defeat run to traces 5–10, 21 and 29.
The bazaar buyer does not sell replacements. Test the supply of usable
weapons before changing prices or the starting allowance.

**Next playtest.** Start with two people. Have the captain decide whether
to spend the extra 50 crowns, take the first job and explain one order
without the guide. Follow the first real wound through care, payroll and
the next offer. Record which detail about a person or place they remember
on re-entry. Keep prompted runs separate from unaided ones.

### From the first purse to the first offer

**20 December · over `abc99421`.** From the [first choice](COMBAT-SKILLS.md#know-the-cost-of-the-first-company),
Святослав equipped four pieces and Mora two. Five leads at Северный Двор.
He spoke to Пелагея and took «Девочка в синем платке». After server restart
the six equipped items, 850 crowns and [next step at the ford](../engineering/evidence/first-job-20261220/hire-journal.jpg)
remained. [Another captain](../engineering/evidence/first-job-20261220/hire-other.jpg)
saw the pair nearby and a chance to help. No second acceptance or
payment attempted. Guided Chrome check with two local Dex accounts.
The [two rescue endings](M1-QUESTS.md#four-local-returns-on-20-december)
were tested separately.

Traces 3–8, 21 and 29. At `43ecba9c` in Chrome at 1280 × 720, «Снарядить
отряд» showed supplies and development above both unarmed fighters.
«Поручения и услуги» showed the village and the heading below it. Neither
destination exposed the promised action without scrolling.

1. In the web shell, let the captain open a named field fighter from
   «Перед выходом». The general equipment action and forge should go to
   the first unarmed living field fighter, falling back to the first
   available field fighter and then the roster. Use the same private
   holdings and roster as the review. Keep refusals in sight and leave
   equip, repair, transfer and movement restrictions intact.
2. From a settlement on «Путь», open the local leads and journal even
   after a previous building visit. Keep the scene and entrances available.
   Ordinary tabs still reach their section starts. Keep landmark inspection
   separate. Check keyboard focus, a missing target and a second visit.
3. Navigation spends nothing and sends no order. Check actual items and
   payment after refresh and restart using the existing server reads and
   command retries. No new saved selection, eligibility rule, time change
   or promise of a safe fight. Compare an assisted run with the unaided
   playtest separately.

**Local run, 20 December 2026.** Chrome 159 on successive local changes
over `43ecba9c`, normal clock, isolated PostgreSQL. Two local Dex accounts
opened [different companies](COMBAT-SKILLS.md#from-first-hire-to-first-order).
Данила equipped a sword, shield, helmet and coat. The next shortcut landed
on [Kest's card](../engineering/evidence/first-job-20261220/duo-kest-kit.jpg)
for his weapon and coat. The forge opened the roster too. A separate
fixture used keyboard selection and a simulated stale equipment refusal,
then equipped the item through the server. Ordinary «Место» retained the
previous conversation. «Поручения и услуги» returned to the list.

The pair [returned the full sack](M1-QUESTS.md#follow-a-specific-lead),
kept all six equipped items and 875 crowns after restart, then
[lost the night hunt](M1-CAMPAIGN-BATTLE.md#from-sunset-to-the-company-archive).
The [other company](M1-FREE-MOVEMENT.md#after-the-last-observer-is-gone)
could still visit the elder. The run covers guided use and recovery of
saved state. Unaided comprehension and voluntary return are NOT_MEASURED.
The original defeat remains intact. A [copy of the paid save](M1-CAMPAIGN-BATTLE.md#before-joining-a-hunt)
continued through two withdrawals and the following payday.

### Finish the current choice before reading the return report

20 December 2026 · 1B and 4A over `509fc4a8`. In Chrome on a copy of
the sheepfold defeat, opening Rell's development sheet immediately
after login left «Выбрать · Упор щитом» behind a late report. The
report took focus and blocked selection. Let the player finish or
cancel their existing dialog. Then present the same report, retaining
loading, retry, explicit dismissal, acknowledgement and account scope.
Closing the fighter sheet must never acknowledge a report or spend
a choice. Keep the report hidden and out of keyboard navigation until
it opens. On navigation away, cancel pending presentation. Change
only the web ReturnReport and its styles and tests. Verify the initial
read, a late result while choosing, closing the sheet, explicit
acknowledgement and leaving before the report appears.

**Local result.** Delayed discovery in Chrome left the [choice usable](../engineering/evidence/sheepfold-20261220/morale-final1440.jpg).
Escape returned focus to the report without an acknowledgement.
In the saved run Rell learned the brace before closing the sheet.
Explicit dismissal acknowledged the report once. Focused tests
also cover leaving the account view while the report waits.

### A page refresh is not an absence

23 December 2026. Every refresh reopened «Пока вас не было», once after 0.005
day. The report now opens after 250 campaign ticks, 90 minutes, or at once when
a job had a late outcome. A shorter period is not acknowledged, so its facts
appear in the next report. The period still starts at the last closed report,
so a refresh during a long evening can show it.

### From the hunt to payday

**A name earned at the mill.** After surviving on 14/60, Данила accepted
«Живучий». The roster showed it and the departure review dropped it.
Use the same name and accepted nickname on both screens, including the
equipment button's accessible name. Keep the portrait and link keyed to
the person. Pending and declined offers never grant a name. Separate
accept and decline controls. Verify the saved name after restart, a
second fighter without one and keyboard navigation to equipment.

Trace 1B. On a disposable copy of the retreat run at tick 1184 the
return report listed 11.84 crowns unpaid and suggested the deadline was
still ahead. The roster required scrolling past gear, care and inventory
to discover that 10 crowns were already due. The report knows the unpaid
total only. Point to the roster without assuming the deadline. Give a
captain with unpaid wages a keyboard-accessible shortcut to «Жалованье».
Use the existing holdings and payroll projections. Separate all unpaid
wages, the part due including reservations and the part still requiring
allocation. Keep wallet access, history, saved retries and archive rules.
Navigation never pays. Check a reservation, unavailable funds, one targeted
payment, both purses, debt after restart and the next offer.
After paying, the shorter history made the jump scroll the document
167 px and hide the tabs at 1280 × 720. Reuse the equipment and journal
focus rule for care and wages. Scroll just the side panel on desktop
and allow normal document scrolling on short landscape screens.

**20 December 2026 · local over `602e0b88`.** After the normal-clock
restart, made a separate disposable QA copy. The [care shortcut](../engineering/evidence/retreat-20261220/retreat-rest-focus.jpg)
showed Kest's light wound, no need for bandages, 87/100 and 9 min 22 s
remaining. Advanced the QA world from 184 to 1184 using its own controls.
The report counted two rations. Stock fell from 28 to 26, with both
bandage kits and one repair kit still present. Kest reached 100/100
without a wound and returned to field duty by explicit order.

At 1191 the [payroll shortcut](../engineering/evidence/retreat-20261220/retreat-due.jpg)
showed 11.91 outstanding and 10 due. A targeted order in Северный Двор
changed the treasury from 875 to 865 and Kest's purse from 50 to 60.
One PostgreSQL `CompanyPayrollPaid` event had one CASH allocation of
10,000,000 q. No reservation. The pair accepted «Когда молчит мельница»
for 80 and followed the [inn lead](M1-QUESTS.md#from-frol-to-the-old-mill).
Another 100 QA ticks covered the trip. Restarted with time controls
disabled. At [1306](../engineering/evidence/retreat-20261220/retreat-restart-paid.jpg)
both purses matched, day two was paid and 3.06 was accruing for day three.
The map and tabs stayed visible after the shortcut. Checked 844 × 390 too.

134 focused web tests, scoped lint, format, types and production web
build passed. Bundle warning remains. No combat or save rules changed.
Unreachable wallet and reservations covered in web tests on this change.
Heavy wound treatment on this pair and rescue completion on this copy
NOT_RUN.

**Follow-up over `26984fb5` · partial evidence for traces 7, 11–12, 18, 23, 25 and 28.**
The captain used the [last kit](WP-02.4.md#repair-before-the-next-departure),
followed [Frol's directions](M1-QUESTS.md#from-frol-to-the-old-mill)
and took a second job at the inn. Reopened both jobs after server restart.
On another copy the repaired armour carried into combat and both fighters
withdrew. 99 focused web tests, scoped lint, formatting, types and web
build passed. The large bundle warning remains. No rules or saves changed
by the implementation. Next, compare fighting with seeking help on the
same pre-hunt save. Ask an unaided captain to locate the ruin and explain
which fighter gets the last kit and why. Understanding and balance remain
NOT_MEASURED.

**Mill comparison · 20 December 2026 over `8b056dc6`.** Traces 7–8,
11–12, 18, 20–23 and 28–29, partial. [Both companies reached the ruin](M1-QUESTS.md#from-frol-to-the-old-mill)
and [both versions of the hunt](M1-CAMPAIGN-BATTLE.md#two-captains-at-the-mill)
ended in victory. On the solo copy Данила dressed his own wound at
the mill. One kit remained. At Северный Двор he started a 90-minute
rest. After 250 QA ticks he returned to duty at 100/100, with two
fewer whole rations. The captain paid Kest 10. The treasury went
from 1,035 to 1,025, Kest's purse from 60 to 70. Accepted «Живучий».
After restart Enter on the [departure entry](../engineering/evidence/mill-party-20261220/veteran-road.jpg)
focused the [same veteran](../engineering/evidence/mill-party-20261220/veteran-final.jpg).
Checked 40 × 40 portraits at 1280 × 720 and 844 × 390. Healing did
not repair his helmet or coat. With the QA controls off, another
restart retained [the new search for Настя](../engineering/evidence/mill-party-20261220/veteran-jobs.jpg)
and the first instruction to search the ford road.

151 focused web tests, scoped lint, formatting, types and production
web build passed. Existing bundle warning remains. No server, save,
combat or route changes. Next, follow «Девочка в синем платке» from
the ford to the household's debt. Check what the rescuer and another
company learn, and whether a returning player can explain the cost.
Voluntary return and unaided play remain NOT_MEASURED.

**After the ford · 20 December over `08e10428`.** Traces 8, 10, 20
and 21, partial. [Four returns](M1-QUESTS.md#four-local-returns-on-20-december)
covered both paid decisions, two withdrawals, the second company's view
and a new fighter in the field party. Next compare the well endings
and their effect on care and Сидор's rescue. Keep unaided understanding
and long-term balance open.

**From the well to the next offer · 20 December over `da8081eb`.**
Traces 8, 10, 20 and 21, partial. [Four roadside returns](M1-QUESTS.md#the-well-and-the-roadside)
covered a paid stretcher, a withdrawal during rest and both routes after
exile. The choice at the chapel changed the cost of care for one company
or the village supply of medical kits for everyone. A late visitor found
[work with Тихон](../engineering/evidence/well-20261220/well-late-offer.jpg)
without seeing the rescuer's testimony. Next, follow «Чужая расписка»
from that offer through both city witnesses and the return to Тихон.
Check which facts the journal gives away and how a player distinguishes
the collector's claim from evidence.

**Two audiences · 20 December over `4caa3bb2`.** Traces 7, 8, 10 and 20,
partial. [Both reports](M1-QUESTS.md#who-heard-the-report) paid once and
survived restart. The other company still had two hunts at the elder's
house. Next, check whether a captain can distinguish Тихон's pack from
Савва's through briefing, approach, battle and trophy handover.

## Delivery order

| Milestone                | Work that must meet in one playable result                                                                    | Decision after playing                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| First return             | 1A–D, 9A. Start with the paid save for diagnosis, then run fresh.                                             | If the second departure stalls, fix that step before adding encounters.                               |
| One changed road         | 2A–D and 7A on the scout and wolf routes. Start 3A on an existing hunt independently.                         | If the sighting changes no decision, improve information, options or stakes before traffic density.   |
| Two different companies  | 3B–C, 4A–C, 5A and 6A. Use one narrow crossing and one open approach.                                         | If the same formation and order win for the same reasons, revise counters before adding more skills.  |
| A world worth revisiting | 5B, 6B, 7B–C and 8A. Return with a second company after a public consequence.                                 | If later arrivals have no worthwhile work, prioritize a funded alternative over another unique story. |
| Comparative review       | Apply 9 throughout. Run 10A when the scoped beta checklist permits it, 10B after fixes and measured capacity. | Expand only the systems associated with better decisions and voluntary return.                        |
| Longer campaign          | Use 10C to select work from 4D, 5C–D, 6C, 7D and 8B–C. Prototype one variation at a time.                     | Stop a branch when it adds complexity without changing the next decision.                             |

These milestones guide product work. An explicitly scoped beta can test a
smaller slice. Long campaigns, moving trade, ten AI behaviors and eight new
battle objectives are **outside the first pilot requirement**. No release,
invitation or deployment is authorized by this plan.

### First five changes to ship locally

| Order | Smallest reviewable change                                                                  | Direct check and fallback                                                                                                                      |
| ----- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Reproduce 1A–B. Fix the earliest missing recovery step, if confirmed.                       | Compare the return report with the authoritative wallet and care view after re-entry. If already clear, proceed to the crossing.               |
| 2     | Reproduce 1C. Correct selection and destination labels before adding route advice.          | Stop and redirect midway. A late reply for the abandoned leg must not overwrite the accepted destination.                                      |
| 3     | Offer the furthest reachable known point on the visible road if fog blocks the scout order. | Confirm and cancel separately. If no approach is known, explain the refusal without revealing a hidden route. Finish the rescue and repeat 1D. |
| 4     | Add or reuse a read-only patrol sighting on that same road.                                 | Two observers, one crossing and a restart. No contact or movement cancellation from a sighting alone.                                          |
| 5     | Bind an approved hostile contact to an existing battle entry.                               | Race two joins, disconnect during admission and resume. If interception rules remain open, run the voluntary hunt in 3A independently.         |

Split a row when its producer and consumer need separate releases. Verify a
compatible reader first. Where a feature already works, retain the evidence
and skip the change. Estimate later batches from these actual delivery times.

## 1. Two paid jobs with one company

[Beta 2.1–2.4 and 5.1–5.4](BETA-READINESS.md) · [Run record](../engineering/WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026)
· Traces 1–12, 20–23, 29–30 · Campaign integration owner

- [x] **1A. Recover the paid company.** On an isolated copy, locate Соколы
      by world and owner. Its earlier checkpoint was three survivors,
      840 crowns after payment and no eligible wound. Record the actual
      revision, time, purses, arrears, open rations, health, kit and next
      action before continuing. If unavailable, create a fresh company via
      ordinary sign-in, equip, provision, take «Волчья тропа» in Березняк,
      win, collect and present the pelt. Keep a defeat as separate evidence.
      Never manufacture the old balance or an injury.
- [ ] **1B. Make the next expense legible.** From the result show who can
      travel, who needs care, what rest costs and where the paying wallet
      is accessible. Check an ineligible treatment, a real eligible patient
      with a capable provider on a separate route if needed, an inaccessible
      wallet and actual wage settlement when due. Distinguish battle and
      lasting health. Reopen after rest. Reconcile cash, supplies and debts
      without counting a reservation as payment.
- [ ] **1C. Bring the scout home.** At Каменный Брод accept «Пропавший
      разведчик». Separate the journal objective, selected map point and
      accepted destination. If fog blocks a direct order, offer the last
      reachable known approach for confirmation. Show why a bank is blocked.
      Stop, divert, resume, find Ивашка and restart while carrying him.
      Deliver to Гордей. Retry the same handover after a lost response,
      restart and verify one release, one payment and a viable next job.
      Show a stale or competing claim beside the action with a route back.
- [ ] **1D. Repeat from zero on one build.** Test valid, expired and cancelled
      entry when the chosen invitation provider is available. Keep local Dex
      evidence separate. Preview real kits, missing hands, food and cost before
      departure. Teach one legal order in play. Skip and resume that hint.
      Prevent an illegal travelling equip attempt and clear its warning on
      stopping. Open the correct issuer from the second lead, distinguish a
      locked story from a failed request and retest after the actual prerequisite.
      Observe the first 120 minutes at normal speed. Record the stopping point
      even if the second payment comes later. Continue until paid or blocked.

**Exit.** One uninterrupted company history across both payments and deliberate
restarts. Every debit and recipient reconciles. A new player can explain the
next step without hints. Keep timed-out battles, accelerated runs and separate
wound cases identifiable. No second-company result fills a gap in that history.

## 2. A road where the player changes plans

After 1C · [Travel](M1-WORLD-TRAVEL.md), [movement](M1-FREE-MOVEMENT.md),
[fog](../wiki/world/fog-of-war.md), [contact proposal](../wiki/bestiary/encounters.md)
· Traces 11–15 and 17–19, trace 16 deferred · World owner

- [ ] **2A. Establish the quiet route.** Record the real Каменный Брод →
      Тихая Гать trip, day, party, terrain, objectives and longest interval
      without a useful decision. Separate no traffic, concealment and missed
      updates. Record a deliberate stop and an expired route request.
- [ ] **2B. Sight before contact.** Reuse the world clock and movement rules
      for one patrol and one hostile band with durable identity, origin,
      destination, route progress and reason to stop. Derive position from
      accepted segments and elapsed ticks. Compare two observers inside and
      outside sight. A lost contact becomes a dated last sighting only where
      knowledge permits. No hidden live positions in HTTP, realtime or map
      assets. Close a tab, restart and verify the same groups continue.
- [ ] **2C. Give the captain a choice.** At a visible approach compare
      continuing, taking a detour and deliberately approaching. Show known
      direction, time and risks without forecasting unseen enemies. Before
      enabling forced contact, settle interception distance, pursuit, escape,
      offline camp exposure, grace on reconnect and simultaneous arrivals.
      Test two paths crossing between updates, opposite riverbanks and a
      legal bridge interception. One admitted encounter stops each participant
      once. A helper needs consent. A survivor resumes from the actual site.
- [ ] **2D. Vary causes.** Compare a patrol, bandits, animal signs and
      the existing night threat at the mill. Record the clue, alternative,
      cost and evidence on return. A decorative animal cannot trigger loot.
      Later consider distressed travellers, rivals and refugees only with a
      world source, legal actions and an observable end state.

**Exit.** Compare quiet, avoidance and intervention journeys under matched
conditions. Identify two different choices outside settlements and one saved
consequence. If waiting dominates, show the measured gaps before adjusting
speed or frequency. Traders remain stationary in M1. A moving caravan needs
a later origin, funded manifest, custody, loss and arrival contract.

## 3. Tactical roles and terrain

3A can start after 1A. 3B feeds 4 and 5. [Campaign battle](M1-CAMPAIGN-BATTLE.md),
[field guide](BATTLE-FIELD-GUIDE.md), [maps](BATTLE-LANDSCAPE.md)
· Traces 23–29 · Combat owner

- [ ] **3A. Reproduce the decision.** Use an open hunt and a choke point.
      Freeze the legal starting setup in a test fixture. Compare two manual
      plans and a retreat. Record first contact, AP, stamina, hit forecast,
      damage, armor loss, morale, casualty, practice and proof. Include actual
      campaign entry, not just editor replay.
- [ ] **3B. Prototype four roles with current gear.** Shield holder protects
      a lane and gives up damage. Second-rank spear needs a clear line.
      Archer chooses movement or aim. Heavy striker commits a turn to armor.
      Compare whole and damaged armor, blocked and open lines, fatigue and
      weapon changes. For each role show one situation where another is better.
      [Weapon comparison, handoff and recovery](M1-CAMPAIGN-BATTLE.md#compare-weapons-before-an-order)
      covers the roster decision. [Step and strike](M1-CAMPAIGN-BATTLE.md#who-can-i-reach-from-here)
      compares the spear's legal targets after moving with the forecast.
      [Short screens](M1-CAMPAIGN-BATTLE.md#reading-a-fight-on-a-short-screen)
      cover the same turn in landscape. [Two V7 openings](M1-CAMPAIGN-BATTLE.md#what-can-i-still-do-after-moving)
      compare stepping around cover and defending at the exit with
      the same spear fighter. [Bracing before a step](M1-CAMPAIGN-BATTLE.md#raise-the-shield-before-leaving-contact)
      compares the shield order with ordinary defense on a hit and a withdrawal.
      Role trials remain open.
- [ ] **3C. Earn eight roles.** Test a mobile flanker, formation guard,
      morale support and a creature hunter against those four. Specify a
      distinct legal order, opportunity cost, counter and recognizable enemy
      response before adding gear. Evaluate two genuinely different loadouts
      per supported weapon family. A reskin or a larger number earns no role.

**Exit.** For each claimed role, retain the turn where it helped and the
counterexample where a different order helped more. A change in the winning
side alone cannot explain a tactical improvement.

**Map check.** Start with a plausible reason to fight at that site. Put the
road on a graded path, high ground on the bank or shoulder, cover by a credible
structure and mud at a wet approach. Trace one direct route and one flank.
Check rendered height against movement and line of sight, legal deployments
and exits. Reject a map where the intended choice exists only in the art.

## 4. Progression that changes a turn

After 3B · [Skills](COMBAT-SKILLS.md), [reference analysis](../wiki/skill-tree-references.md),
[progression](../wiki/character-progression.md) · Traces 5, 22–25, 28 · Progression owner

- [ ] **4A. Measure access.** Record practice, levels, lessons, costs, fights
      and elapsed time to first useful choice for a new recruit and a veteran.
      Test all five learned orders from selection through a live turn and
      settlement. Alongside the PostgreSQL aimed shot, [two saved rematches](M1-CAMPAIGN-BATTLE.md#check-morale-before-a-rematch)
      show a learned brace denied by panic and then used before a loss.
      Time to a recruit’s first useful choice remains unmeasured.
- [ ] **4B. Compare two prototypes on isolated saves.** Control uses the current
      single Defense 3 choice. Candidate ties weapon techniques to practiced
      disciplines and offers a separate support or guard choice. Try a spear
      user with reach and morale support, and a shield user with brace and
      armor pressure. Preserve the four-AP constraint. Two known orders need
      not both fit a turn. Compare with two single-specialty fighters. Reject
      a universally superior combination or a mandatory leadership detour.
- [ ] **4C. Carry an accepted build through change.** Before spending, show
      requirements, weapon, range, action costs, mutually exclusive choices,
      retraining terms and the effect in the next fight. Reuse queue profiles
      and battle glyphs. Test a non-leader, incompatible gear, re-equipping,
      a stale choice, interrupted training and a lost reply. Grandfather earned
      choices. Specify compensation for any conflict before migrating saves.
- [ ] **4D. Expand only proven differences.** Review the proposed 24 weapon,
      12 defense, 8 movement, 12 tactics, 10 survival, 8 command, 16 profession
      and 10 combination ideas in small batches. Keep a candidate only if it
      changes a recorded turn, route or preparation decision. Merge duplicates.

**Exit.** A player can name the action they gained, what they gave up
and when to use the alternative. Compare identical starts across the two
fields. If the second order simply replaces a weaker one, revise its cost
or target before touching live progression.

**Critical dependency.** A second order changes the one-slot catalogue,
rank validation, contributing IDs, private target previews, UI selection,
AI and practice evidence. Version those changes together before a campaign
trial. Replay a frozen earlier fight unchanged. Verify two orders cannot create
duplicate practice for one guard window. Keep rank growth and respec separate.

## 5. Opponents and objectives

After 3A for AI, 3B and 4B for combinations · [Battle](M1-CAMPAIGN-BATTLE.md),
[bestiary](../wiki/bestiary/index.md), [jobs](M1-QUESTS.md)
· Traces 15, 17–20, 23–29 · Encounter owner

- [ ] **5A. Give existing enemies recognizable priorities.** Compare wolves
      isolating a straggler against a tight line, raiders pressing an exposed
      target against a defended one, archers preserving sight against a flank,
      and the mill beast committing to a visible threat against a timely dodge.
      Log the chosen legal action and counter. Test blocked paths, no target,
      panic and ties. AI must use its allowed observations. Retry the same
      setup and commands with the same seed. Compare a different seed separately.
- [ ] **5B. Prototype one alternative victory rule.** Hold a crossing until
      relief. Specify the commissioned side, exact marked cells, turn boundary,
      contested occupancy, who must survive and what counts as timely relief.
      Prefer a visible countdown and a state-derived result. Test an early
      enemy rout, a single breach on the final turn, retreat, simultaneous
      deaths and reconnect before the check. Killing the last enemy cannot
      substitute for a failed objective. Resolve ties and proof before coding.
- [ ] **5C. Expand by counterplay.** Six more candidate behaviors are a bear
      breaking a line, disciplined guards rotating, marsh predators displacing,
      scavengers seeking casualties, fearless attackers ignoring panic and
      skirmishers baiting pursuit. Validate against lore and the actual roster
      before commissioning art. Each needs a readable tell, a viable response
      and a test where its preferred tactic fails.
- [ ] **5D. Expand by objective.** After holding ground, test extraction,
      breakthrough, live capture, withdrawal with cargo, targeted elimination
      with escape, timed disruption and choosing between two rescues. Capture
      requires custody and surrender rules. Moving escort remains deferred.
      For every objective define issuer, proof, wrong success, withdrawal,
      reward recipient, aftermath and return after restart.

**Exit.** A player can explain why they changed formation and why they won or
lost. Verify objective state in the result, journal and saved world, including
an unsuccessful attempt. Track ten behavior and eight objective candidates
separately from accepted campaign content.

## 6. Veterans worth remembering

After 1B and 3A · [Company](WP-02.3.md), [succession](../architecture/0004-company-identity-succession-boundary.md),
[chronicle proposal](../wiki/mechanics/chronicle.md) · Traces 3, 21–22, 28–30 · Company owner

- [ ] **6A. Remember facts first.** From a fighter's profile show confirmed
      service, battle, injury, earned nickname decision and outcome where a
      durable source exists. Follow one fighter from recruitment to practice,
      recovery and a second deployment. For a death, show the known cause,
      disposition of gear and lawful successor or terminal outcome. Omit
      unknowns. One event cannot appear twice after retry.
- [ ] **6B. Test one relationship.** An evidenced rescue could create a
      personal request on a later trip. Specify what counts as rescue, who
      witnessed it, when the request expires and how declining affects both
      people. Test death, dismissal, absence and succession between events.
      Keep control with the captain. No forced refusal or morale penalty
      without an agreed rule. Compare with a party lacking that history.
- [ ] **6C. Extend selectively.** Origin, fear, ambition, visible scars,
      retirement and memorials each need a source and a later decision.
      Start with the one that best explains a player's real roster change.

**Exit.** On return, ask whom the player would protect and why before opening
the roster. Record whether they recall a specific event and whether it
affected a decision. A name remembered because of a prompt is assisted.

## 7. Money, investigations and a shared consequence

7A can start after 1C. Compare 7B before and after 2B. [Quest roster](M1-QUESTS.md),
[story](M1-STORY-MISSIONS.md), [supplies](M1-SUPPLIES.md),
[shared-world proposal](../wiki/economy-quests/shared-world.md)
· Traces 7–10, 13, 18–21, 29–30 · Contracts and economy owner

- [ ] **7A. Play the wolf fork in separate worlds.** Use «Чьи волки»,
      distinct from the opening «Волчья тропа». Keep a second observer in
      each world. Spare the pack after the clues and report. Check zero pay,
      personal refusal, timed guide route to Северный Двор and no raid.
      In the other world redeem the skins for 80. Check just before and at
      7,000 ticks after redemption, then restart. Verify a single public raid
      and № 26 «После набата» at Фрол. A new banner, not the original skins,
      earns 95. Try a wrong banner, competing claim, withdrawal and lost reply.
      Keep private testimony, refusal and route knowledge with their owners.
- [ ] **7B. Test profit on the ferry road.** Carry № 24 outbound, then
      № 25 and eligible № 28 together after № 22 is paid. Compare the direct
      return with taking a fight before accepting the timed letter. Record
      real elapsed time, provisions, wages, losses and net crowns. Test late
      delivery, wrong recipient and one accepted return while the other is
      outstanding. Reconcile each contract and payer independently.
- [ ] **7C. Extend coverage.** Keep traces for the original twenty, four
      paired dilemmas and 11 story scenes. Add a row in the owning quest
      record for each of № 21–29. Test 21–23 at their sites, 24–25 on both
      legs, 26 at its due tick and 27–29 before and after the matching
      redemption. For every job record offer, acceptance, lawful refusal,
      evidence, payer, next action, restart and late arrival. Check a healer
      lost to exile with a rescue already accepted. Preserve its unpaid route.
- [ ] **7D. One recurring need.** First measure whether a late company can
      still earn food after early contracts close. If it cannot, prototype
      one actual settlement shortage with funded replenishment. Reserve a
      unique lot and budget, carry it or lose it, deliver once and observe
      stock on another client. Test two claimants and depleted funds. Only
      then consider price changes, unavailable repairs and hiring pressure.
      Avoid an infinite paid loop from returning the same goods.

**Exit.** A player can explain a profitable route and the cost of a moral
choice. A later company sees the public result and has meaningful work.
Measure time spent waiting separately from earned income. Use accelerated
ticks for boundary tests only, label real-time follow-ups separately.

## 8. Reasons to stay through a crisis

After 6A and 7A–C. Run 7D if income dries up. · [Ambitions](../wiki/mechanics/ambitions.md),
[crisis direction](../wiki/mechanics/crisis-season.md), [places](M1-LIVING-PLACES.md)
· Traces 10, 19, 21, 29–30 plus the new long-run observations below · Campaign owner

- [ ] **8A. Follow a returning company.** Use campaign days 30, 60 and 100
      as observation points, not unlock timers. At 30 record a chosen goal,
      changed roster and viable income. At 60 record a sacrifice, competing
      employer and a consequence from another company. At 100 record a
      continuing goal, succession or terminal story and what a newcomer can
      still do. Retain companies that fail early in the denominator.
- [ ] **8B. Prototype two paths.** Compare paid service and independent
      hunting with existing work. Define a public achievement, personal cost,
      alternative, failure and next objective for each. Test a leader change.
      Consider a guild, fort, merchant career, outlaw band or regional mystery
      only after ownership, upkeep, competition and abandonment have answers.
- [ ] **8C. Prove one shared change of control.** The first crisis direction
      is war between duchies. Specify one threatened settlement, resolution
      authority, deadline, treatment of active jobs and recovery. Replay two
      company contributions, an absent party and a new arrival. Verify one
      world outcome, lawful ownership and a redacted public history. The
      captain commands a company. Army adjudication and later monster waves
      need separate rules. No automatic season reset.

**Exit.** Show an ambition that survives a setback, a changed settlement
that affects two companies differently and a viable late start. A simulated
100-day world demonstrates state transitions only. Record actual return
behavior separately.

## 9. Presentation and usability across every stage

Begin with 1A · [Screen findings](../engineering/TEXT_REVIEW_2026-12-18.md),
[visual checks](../engineering/VISUAL_CRITIQUE.md), [art policy](../engineering/ART_LORE_POLICY.md)
· Traces 1–9, 11–12, 23–30 · Web and art owner

- [ ] **9A. Protect the current action.** At sign-in, roster, issuer, route,
      battle, result and recovery show the current actor, actual destination
      or target, cost, availability and next legal action. Place pending,
      refusal and retry at the initiating control. Check focus after return.
      Use the canonical Russian names and the same profiles throughout.
- [ ] **9B. Make the turn readable.** Check opening, enemy camera, own turn
      and exit with six actors. Compare normal attack and technique forecasts
      against the resulting event. Capture six directions, target switch,
      contact, miss, armor, wound, death and reduced motion. A reconnect
      cannot replay damage as a new event. Test zoom and short screens.
- [ ] **9C. Verify the affected journey.** Use Chrome on the target Mac at
      1280×720, 1440×900 and scaled landscape 844×390. Retain relevant
      day/night captures. Check the existing graphic-novel references,
      silhouette, light, readable ground, portraits and icon scale. Check
      frame intervals during movement and a 36-figure stress case separately
      against beta 7.1. Fix any clipped order before accepting the path.

**Exit.** A player can identify the acting fighter, intended target, cost,
outcome and next legal action without scrolling for the response. Confirm
no clipped control, stale warning or disagreement with the saved outcome
on the affected route. Keep unobserved device and accessibility cases open.

## 10. Comparison and beta decision

[Beta 6–8](BETA-READINESS.md) · [Acceptance traces](../engineering/BETA-TRACES.md)
· [Reference observations](../engineering/PLAYER_REVIEW_2026-12-16.md#reference-footage)
· Integration owner and playtest observer

- [ ] **10A. Observe a small pilot.** After the release checks and owner
      decision, propose 3–5 players including a co-op pair. Include an
      unfamiliar player and a Battle Brothers veteran. Verify invitation,
      consent, save policy and recovery before observation. No coaching
      until the player stops. Record the first request for help.
- [ ] **10B. Compare like tasks.** After fixes, use the planned 10–20 player
      test only within demonstrated capacity and approved scope. Alternate
      which game comes first. Record experience, version, mods, difficulty,
      gear, session length and whether a task was reached. Give equal active
      time to hire and equip, choose a paid route, resolve a costly fight
      and decide how to spend the proceeds. Also report total elapsed time,
      including travel. Use ordinary copies and independent characters.
      Evaluate Warwrit's shared world separately with two companies.
- [ ] **10C. Decide what to improve.** Ask which company they would continue,
      what they would do next and what changed their plan. Record preference,
      ties, reasons, observed actions and next-day voluntary returns. Separate
      scheduled sessions from voluntary play. Report counts over all starters
      and paired finishers, including dropouts and unclear answers. Never
      convert unplayed comparisons to zero or infer retention from a pilot.

| Claim to test                          | Evidence to keep                                                                                | If it fails                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| The first two hours are understandable | Sign-in, first useful order, first pay, second departure, second pay, help and time per starter | Fix the earliest repeated stop and retest with a fresh player |
| The road matters                       | Longest idle stretch, detour and its cost on three matched trips                                | Rework information and stakes before adding encounters        |
| Tactics reward adaptation              | Equipment or formation change and the opponent cue that caused it, compared on two fields       | Revise the dominant order or unreadable counter               |
| A fighter matters                      | Unprompted event recall and a costly roster decision on return                                  | Connect a verified event to a later decision                  |
| The world remembers                    | Two observers describe a shared effect while private evidence stays private                     | Trace the missing or leaked fact to its producer              |
| Players prefer to continue             | Paired preference and reasons by experience, plus separate observed returns                     | Publish mixed results and prioritize the reason for stopping  |

**Decision rule proposed for comparison.** Look for a majority of paired
participants choosing Warwrit for another session, counting ties in the
denominator, with concrete examples of better tactical or campaign decisions.
Check the result separately for veterans and newcomers. A split verdict or
a reversal after counting dropouts as undecided calls for another trial.
A small sample supports an iteration decision only. No global superiority
claim follows. Data loss, double payment, leaked knowledge, failed restore
or a blocked critical order stops the affected pilot regardless of preference.

## Implementation handoff

The integration owner sequences changes against one recorded revision.
Assign one writer per shared path. These are starting points to verify on
the implementation head, not separate services.

| Work | Rule and persistence entry points                                                                                                                                                                    | Player surface and first test                                                                                                                                                                                 |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1, 9 | [Company repository](../../apps/server/src/company/repository.ts), [care](../../apps/server/src/company/recovery-forecast.ts), [payroll](../../apps/server/src/company/payroll-access.ts)            | [Return report](../../apps/web/src/game/ReturnReport.tsx), [recovery](../../apps/web/src/game/CompanyRecoveryPanel.tsx), [scout SQL](../../apps/server/src/contracts/ordinary.lost-scout.integration.test.ts) |
| 2    | [Movement](../../packages/game-core/src/world/continuous-movement.ts), [server view](../../apps/server/src/world/surroundings.ts)                                                                    | [Map orders](../../apps/web/src/game/FreeMovementPanel.tsx), [movement SQL](../../apps/server/src/world/continuous-movement.integration.test.ts)                                                              |
| 3, 5 | [AI](../../packages/game-core/src/combat/tactical-ai.ts), [hunt fields](../../packages/game-core/src/world/hunt-terrain.ts), [settlement](../../apps/server/src/encounters/terminal-evidence.ts)     | [Battle panel](../../apps/web/src/EncounterPanel.tsx), [hunt SQL](../../apps/server/src/encounters/postgres.integration.test.ts)                                                                              |
| 4    | [Catalogue](../../packages/game-core/src/company/definitions.ts), [binding](../../packages/game-core/src/company/combat-projection.ts), [private grants](../../apps/server/src/encounters/access.ts) | [Sheet](../../apps/web/src/game/DevelopmentSheet.tsx), [orders](../../apps/web/src/encounter/EncounterCommandDesk.tsx), [binding test](../../packages/testkit/src/company-combat-projection.spec.test.ts)     |
| 6–8  | [Company practice](../../packages/game-core/src/company/combat-practice.ts), [contracts](../../packages/game-core/src/contracts/ordinary.ts), [hunts](../../packages/game-core/src/world/hunts.ts)   | [Company](../../apps/web/src/game/CompanyPanel.tsx), [board](../../apps/web/src/game/ContractBoard.tsx), [story](../../apps/web/src/game/StoryPanel.tsx)                                                      |

**Each change.** Confirm current authority, failure and owner. Use existing
commands where possible. Pass clock and randomness explicitly to pure core
rules. Protocol owns DTOs. The server authenticates and checks ownership,
revision, location, time, inventory and budget. Atomically persist effects
and receipts in PostgreSQL. Realtime and HTTP project only permitted facts.
Show pending without granting success. On uncertainty recover the exact
attempt. On stale revision refresh before a new decision. Test the nearest
invalid action, duplicate, competing actor and interrupted return as relevant.

**Compatibility.** Keep V1 and every stored battle on its recorded rules.
Version changed command, combat, RNG and stored semantics. For new persisted
state use additive ordered migrations, upgrade a retained copy, exercise old
reads and rehearse rollback without discarding new facts. Deploy compatible
readers before any future writer rollout. If rollback cannot read a new fact,
stop new writes and use a tested compatible build. Document cross-cutting
changes in an ADR. Keep architecture and cleanup work tied to measured issues
in [beta stages 3–4](BETA-READINESS.md).

**First implementation batch.** Recheck branch, HEAD, status and
[local launch instructions](../engineering/LOCAL_DEVELOPMENT.md). Run 1A–C
through ordinary controls with a normal clock. Record the first failed action
with a redacted screenshot and the saved facts before and after. Patch only
its owning rule or view, run [focused checks](../engineering/LOCAL_DEVELOPMENT.md#focused-checks)
and replay from that checkpoint through the next consumer. Then run 1D.
Keep evidence in `output/` and link the run from beta 2.3. Record build,
scenario, observer, time mode, player action, expectation, actual result,
receipt or refusal, restart result and remaining gap. Distinguish source,
SQL, browser and unaided player evidence.

**Planning checkpoint.** Local plan written against `16f2e781`. No new game
code, balance, schema, player run or release decision. Runtime checks NOT_RUN.
Comparative preference and natural-time return were NOT_MEASURED at the planning checkpoint.

### First departure follow-up · 19 December

1B–D implementation contract. On the paid copy, an absent party has 220 crowns
due and a company wallet in Северный Двор. Show where a payroll order can be
issued and why rest may be required without a wound. Use the confirmed stop
and published source location. Keep uncertain payment retries available.
Show the accepted destination separately from map inspection. Keep a locked
story response next to its toggle and distinguish retryable failures.

For a **known named site** with no known route on the painted map, the
movement server may return a single road point with the existing fog refusal.
Use only stations reachable through charted or explored cells. Apply the
[20 December detour check](M1-FREE-MOVEMENT.md#turn-before-the-bridge)
when ranking stops that improve on current distance.
Do not reveal hidden routes, hidden sites, obstacles or timings. No suggestion
for unrecognized targets, an active movement order or no useful progress.
The refusal rolls back. The travel panel offers a marked stop and cancellation.
Only confirmation creates a fresh terrain order, subject to all normal checks.
Dismiss on changed scope, route epoch, public revision or a new command.
Verify a known marker without a road, hidden marker, cancel, confirmation,
rejection, stale state and retry. A fully charted crossing goes directly.
Unchanged V2 success, older clients and stored routes remain compatible.

On the mill helper's map the nearest reachable stop was across the river.
State that only the marked stop is reachable and the route onward is
unknown. Keep the two choices visually separate from each other and
the journal. Check cancellation, the proposed detour and Frol's bearing.

**After a loss (1B, 3A).** A closed company still showed a food estimate for
zero people and directions to go shopping or settle claims. Keep its saved
money, supplies, names and pending receipts visible. Suppress advice to
start a new order. Check the return report and roster after re-entry.

**Night hunts (1D, 3A).** On the sheepfold and mill offers the day button
sent a known-invalid JOIN. Use the existing light estimate to show when the
hunt opens and gate fresh joins during daylight. Leave unknown-time readers
and receipt recovery compatible. Never auto-join at dusk. The server still
checks the clock. Verify a daylight refusal, dusk transition and a player
order during the hunt.

**First order (1D).** Offer a three-step guide only during an owned, connected
turn. Select the active portrait, inspect a rival and give one order available
in the current grant. Hide and resume locally per account and company. A
rejection, timeout or unrelated update cannot award completion. Dismissal is
optional. A pending command, reconnect or return to control takes precedence.

**Before departure (1D).** While stopped at a known place on the painted
map, show current food runway including open portions, equipped hands and
missing equipment for present, available party members. Keep reserve and
fallen people out. Offer the roster and, at a supplier, the local quote.
Use confirmed company holdings only. Show actual cost at the shop before
purchase. No speculative route price, new order, extra modal or forced kit.
When moving, yield the space to travel. Test empty and incomplete hands,
equipped gear, reserves, missing data and a real stop.

**Contract conflicts (1C).** If another company takes the job or finishes a
step first, keep the refusal at the affected card. Offer the journal from
the venue. A missing card still needs a visible fallback. Read the current
board before offering a fresh decision. Discard slower earlier reads. Never
promise a successful refresh on a failed read or auto-resubmit the action.
Keep an uncertain handover recoverable even when the board read fails.
Test a stale revision, competing claim, reordered reads and a lost reply.

### Read-only road sightings · 2B

Local experiment on the painted campaign map. The outbound scout journey is
the quiet control. On the way back a captain can notice a watch patrol on the
bridge road and armed scouts on the southern approach. Existing stop, redirect
and continue controls remain the only orders. Sighting alone cannot change a
route, authorize combat, expose a hunt, pay a reward or grant map knowledge.

- Two fixed round trips use distinct versioned identities and the persisted
  campaign clock. Use normal path costs and exact movement plans, pause to
  check the bridge or watch the road, then return to the start. Read position
  from elapsed simulation time, including time away. These groups have no
  mutable inventory, casualties or combat admission. A changed schedule needs
  a new version. Any future interception needs durable mutable group state.
- The server checks each actual point against the same current sight mask as
  the observer's painted map. A purchased road and explored land grant no
  contact. Expose only a local identifier, recognizable kind, observed point
  and moving/stopped state. No destination, home, future path or hostile intent.
  A stale read clears live contacts. The [20 December follow-up](M1-FREE-MOVEMENT.md#where-we-last-saw-the-watch)
  saves a dated company sighting for five minutes and tests restart.
- The travel panel names the observed group and state. Reuse the map's
  existing patrol and band symbols. Keep them distinct from accepted orders,
  ignore pointer hits and remove them when sight is lost. No lab session,
  worker, new client clock, schema migration or change to stored V1 routes.
- Verify unseen versus visible observers, identical position after restart
  at the same time, progress without a client, dwell, return, loss of sight,
  omitted fields on old responses and a real journey. Measure useful choices
  separately from a marker appearing. Balance and forced contact stay open.

### Paid company run

19 December 2026 · `codex/beta-readiness-plan` · local working tree on
`3ba18577` then `67eae292` with the charted bridge. Isolated retained
PostgreSQL copy, local Dex, Chrome 1440 × 900. Natural time, no clock edits.
The [first payout](../engineering/WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026)
preceded this run. Changes landed during play. This was an operator check.

| Trace                | Action and result                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1A · return          | Соколы at Березняк, day 12 tick 30. First departure expected public revision 42. The absence report covered 10.994 days, 33 rations used and 219.88 crowns accrued. Current unpaid 220.60, of which 220 due. Treasury 840. Лада 0, Mora and Rell 50 each. Four whole rations plus open portions covered about 2.3 days for three. Two medical and two repair kits.                                                                                                    |
| 1B · triage          | Mora 60/100, spear and gambeson. Лада 48/100, sword, shield, helmet and gambeson. Rell 52/100, sword, shield and gambeson. No eligible wound. At Северный Двор the initial rest estimates were 14m24s, 18m43s and 17m17s respectively. No additional rations forecast.                                                                                                                                                                                                |
| 1B · pay             | Remote allocation was disabled. At Северный Двор the company distributed 220. After reload each companion had 160, the treasury 620 and arrears zero. Day 13 accrual remained outstanding. The final history groups each recipient's deadlines newest first.                                                                                                                                                                                                          |
| 1C · destination     | Stopped on the way to Каменный Брод, redirected towards Северный Двор and then back to the ford. The travel panel followed the accepted goal. At the guardhouse accepted «Пропавший разведчик». «Выступить» went directly to Тихая Гать on the charted road. The partial route was exercised separately with a known mill marker in SQL and UI tests.                                                                                                                 |
| 1C · custody         | Searched the bank and found Ивашка Рябой wounded. Restarted the application server, signed back in and saw him still with the party. Returned to Каменный Брод. «Встретиться · Караульня →» opened Гордей. Before delivery, contract revision 2, one person in custody, issuer 160, treasury 620.                                                                                                                                                                     |
| 1C · uncertain reply | Dropped the first successful delivery response after the server committed. «Повторить» sent an identical body. Parsed responses were equal. After a second server restart the journal showed paid, revision 3, zero custody, issuer 80, one delivery reward receipt and one 80-crown transfer. Treasury 700, purses 0/160/160. «Свежие следы на дороге» was available for 40. The offer was left open.                                                                |
| 1D · screens         | Северный Двор returned the missing mill prerequisite. The alternate dawn lock and failed request were tested separately. Guide reload and resume used a 1366 × 768 battle fixture. The separate campaign hunt below covered a live order.                                                                                                                                                                                                                             |
| 2A–B · road          | Both directions had a 547.78 s planned duration on day 12. Outbound ticks 86–111 included a development reconnect and a reload. No continuous quiet interval measured. On the return build the party observed a moving and stopped armed group and the patrol, then lost contact without a forced stop. Separate PostgreSQL observers saw a patrol at the ford and no group at Березняк. This does not measure changed decisions or prove persistent contact history. |

**Rest and next departure (1B, 1D).** Back at Северный Двор, the granary
quoted 4 crowns per ration, 40 for ten. No purchase. Assigned Mora to rest
at day 12 tick 176. At 70 health the remaining forecast was 10m48s. Reopened
at 92 and checked again at 99. At tick 216 she reached 100/100, matching
40 ticks of 21.6 s. Returned her to the field and reloaded. At tick 217
the roster still showed 100/100 in service, 4 whole rations, about 2.1 days
of food, 4.34 accrued and zero overdue. Revision 140, treasury 700, purses
0/160/160 and the same single scout payment. The new departure view also
identified her as resting while assigned.

**Separate night hunt (1D, 3A).** On the same isolated stand, quick entry
for local company 2 showed three unarmed fighters. After equipping their
own gear, the review showed two swords with shields and one spear. Accepted
«Волки у овчарни» at the elder's house. Daytime JOIN returned 409. With the
fix, the button stayed disabled until the light changed, then enabled in
place. The operator chose to join. No automatic order.

In round one, selected Rell in initiative, hid and resumed the guide, then
inspected Wolf 1 at one hex. The [live forecast](../engineering/evidence/campaign-20261219/first-order.jpg)
showed 65% and a 3 AP, 12 stamina attack. Submitted it via the attack button.
AP fell from 4 to 1 and stamina from 80 to 68. The guide closed. The wolf
still had 40 health and 10 armor. The close camera cropped the acting
fighter, and the guide left only the top of the forecast visible without
scrolling. The [later run](#orders-and-recovery-in-play) checks both fixes.

**Loss, not a balance sample.** While inspecting results the operator missed
the turn deadline. Inactivity handling took over. A request to return did
not produce another observed manual command. The company lost all three in
round six. The journal closed with 800 crowns unchanged and no trophy.
After re-entry the roster retained all three deaths, equipment, 27 rations
and two family claims of 0.21 each. No shopping or travel-to-pay prompt
remained. This is separate from Соколы. Repeat an uninterrupted attack,
defense and retreat before judging the encounter.

**Evidence.** [Departure](../engineering/evidence/campaign-20261219/departure.jpg)
and [crossing](../engineering/evidence/campaign-20261219/crossing.jpg) are
campaign screenshots. Local captures and logs are in `output/depth/`.
PostgreSQL runs used disposable databases separate from both player saves.
The conflict, stale board, missing material, alternate story availability
and isolated treatment scenarios do not represent additional player runs.

**Verification and handoff.** 241 focused checks across 28 files passed,
including interrupted commands, guide visibility, dusk transitions, contract
competition, payroll, travel, sight and recovery. PostgreSQL passed 20 cases
in world routes and scout delivery plus eight selected care and recovery
cases in the company executor. Core and protocol builds, server and web type
checks, scoped lint, formatting and the web production build passed. Vite
still warns about the 8 MB main chunk. No schema or persisted order changes.

1B remains open for natural treatment. 1C has an end-to-end handover, with
fog and competing claim evidence from tests only. Retest both in Chrome.
1D needs fresh provider entry through both jobs on one build. 2B does not
yet record historical sightings or admit combat. Next test an eligible
patient, then play the sheepfold again without a missed turn. Verify the
close camera and forecast together. Full suites, external invitation and
deployment NOT_RUN. Player preference, road choice frequency and capacity
NOT_MEASURED. No beta decision.

## First attack in view

**1D and 3A · presentation contract.** In the [sheepfold run](#paid-company-run)
at `53927e3f`, the captain lost sight of the swordsman while inspecting the
wolf. Reading the damage and stamina cost required scrolling past the guide.
The captain should be able to check both fighters, the forecast and the
order before spending a point.

1. Click an initiative portrait during play. The sprite scene fits the
   inspected unit and current active fighter between the measured HUD bands,
   including their visible figures and marker space. Use only units in
   the current presentation. With no actor, fit the inspected unit alone.
   Reuse the same bounds on resize. Keep the existing projection, manual
   pan and zoom, Home overview, hover behavior and activation handoff.
   A portrait click never orders an attack.
2. Open, hide and resume first-turn coaching. During an ordinary connected
   turn, the target name, hit chance, health and armor damage when supplied,
   AP and stamina cost must remain readable together without scrolling.
   Leave the inspection details accessible. Keep commands, help, retreat
   cells and connection warnings reachable. Retry and inactivity controls
   take precedence over coaching. Preserve company-scoped guide progress
   on reload. Only dismissal or a confirmed visible final step completes it.
3. Check both changes together in Chrome at 1440 × 900 and 1366 × 768,
   then inspect a smaller landscape using the existing desktop layout.
   Check a diagonal attack, a distant selection, hover, resize, Home and
   the first submitted order. Keep fixture and live outcomes separate.

`apps/web/src/combat-lab` owns framing and HUD layout. `EncounterPanel` and
`encounter/FirstOrderGuide` own tutorial visibility. Reuse the existing view,
order validation and server replies. No hidden target lookup, new commands,
balance, storage format, game clock, replay or restart semantics change.

**Turn deadline.** The previous operator missed a 30-second activation.
The client computed the remaining time but hid its only label in fullscreen.
Show remaining whole seconds beside «Ваш ход» on the acting card for a
connected, current, personally controlled activation with a server deadline.
Mark the last five seconds, clamp at zero, and remove the countdown on
handoff, disconnect, AFK or resolution. A new deadline replaces the old
one. The server alone ends the turn. The local clock gives an estimate
and must never submit a command. Isolate the tick from the scene. Check
zero, renewal, loss of control and absence in lab play without a deadline.

**Desktop and landscape check.** Chrome 159, local changes over `4ebf475d`.
A presentation fixture placed a swordsman one diagonal hex above a wolf
and two more wolves at opposite edges. Checked a first portrait click,
a distant target, pan, wheel, Home, resize, help, hiding the guide,
reload, resuming and dismissal. The acting card counts down independently.
At 1440 × 900, 1366 × 768, 1024 × 576 and 844 × 390, the attack footer
ended at y = 827, 699, 523 and 337, inside panels ending at 893, 761,
569 and 383 respectively. The three order steps leave the forecast usable.
The narrowest view still has small text and icons. Physical phones NOT_RUN.

Scrolling through inspection and selecting a different portrait used to
leave the next forecast 116 px above the visible area. The new selection
returned to scroll offset zero in Chrome. The targeting ring, damage and
cost use the same projected attack. The suggested order has a gold border
and no automatic execution. Inactive coaching now sits beside help so the
normal range legend remains available. The [earlier frame](../engineering/evidence/campaign-20261219/first-order.jpg)
documents the defect. Local fixture captures are under `output/depth/final-*`.

**Follow-up · unaffordable defense.** In the riverbank run below, after a
3 AP attack, «Защищаться» remained enabled at 1 AP. The test kept trying
the available button until timeout. The combat engine requires the full
defense price and rejected it. Never offer an unaffordable defense as a
legal order or a tutorial suggestion. The authenticated server projection
in `encounters/access.ts` should remove that intent using the active
ruleset, remaining AP and actor stamina. Keep the existing private grant
shape, always allow waiting, preserve condition restrictions and publish
no extra fields. Do not infer the cause of an absent action from the count
of allowed intents. Test the exact boundary, a partial turn after attack,
low stamina and an actual transition to a different fighter. Verify the
server still decides every submitted command. No changes to rules or saves.

**Follow-up · the price of leaving.** A two-cell withdrawal at the sheepfold
showed 2 AP and 8 stamina. The captain also took three free attacks. The
private campaign preview contains only a reaction count. Show that count
next to the path cost before the player commits. Do not invent attackers,
odds or damage. Preserve the detailed lab rows when supplied. Zero or absent
counts must not raise a false warning. Test both representations and check
the next withdrawal through normal controls.

**Follow-up · choose the order target.** On the second withdrawal, the
forecast showed a selected exit while «Приказы» still named a wolf. The
panel also auto-selected the first available destination, allowing a move
to a different cell after inspecting a blocked one. In campaign combat,
the order heading, suggested button, price and submitted target must agree
with the explicit selection. Selecting an enemy clears the movement order.
Selecting a cell clears the attack order. Invalid selections never fall
back to another target or path. On actor handoff clear the previous choice.
Keep direct right-click orders and inspection independent of actor ownership.
Check both directions, an inaccessible cell, no automatic submission and
the exact payload after selecting an exit. Hover remains a temporary preview.

**Follow-up · withdrawal result.** Three controlled retreats ended with
«В вашем отряде не осталось бойцов в строю». After a lost campaign hunt
where everyone on the known company side retreated, keep the defeat and
actual counts. Explain the withdrawal and point to «Отряд» for health,
wounds and rest. No inferred healing, settlement, reward or automatic retry.
Preserve neutral, mixed, joint and lab outcomes. Check the return button
and a short landscape result before accepting the text.

### Orders and recovery in play

19 December 2026 · local work over `4ebf475d` · Chrome 159, 1440 × 900.
Operator runs in isolated worlds. All orders used the campaign UI with
normal server deadlines. The second world used development sign-in and
QA time advances between battles for travel, dusk, rest and payroll.
These runs measure neither natural pacing nor comparative win rates.

- **Initial riverbank failure.** In real time, equipped three fighters,
  accepted «Чьи волки», reached Тихая Гать, inspected the bones and
  questioned Ефим. The captain's 84% attack showed 8–16 health and 10
  armor damage. The hit cost the wolf 16 and 10. The operator repeatedly
  tried the enabled defense at 1 AP. Inactivity handling took over and
  all three died in round six. The private server grant now filters
  defense by current ruleset price. The exact price works, one less AP
  or stamina fails, and waiting remains legal.
- **Sheepfold, company 1.** With the fix, entered «Волки у овчарни»,
  found Rell, hid and resumed coaching and inspected the wolf. The 65%
  attack missed. AP went 4 → 1, stamina 80 → 68. Defense was disabled.
  End Turn passed to Mora, who defended at 4 AP. The captain walked
  two cells and withdrew. Mora and Rell followed next round. Nine orders,
  three survivors, four wolves still standing, no trophy. Practice went
  to Rell for blades and Mora for defense. After reload they had 53 and
  46 health respectively, the captain 49. All retained their equipment.
- **Return to the sheepfold.** Rested all three to 100 and returned them
  to duty. Rell started the next battle with 6 armor, Mora 0 and the
  captain 9. Rest had not repaired their gear. Before committing each
  move the new warning showed 1, 1 and 2 free strikes. The event log
  confirmed all four. Mora could still withdraw in panic. All escaped in
  round one with 43, 21 and 29 health respectively. Four light wounds
  appeared, two on Mora. No bandage was needed. Rest estimates ranged
  from 20m31s to 28m26s. After 80 QA ticks and re-entry all wounds were
  gone, health was 100, both medical kits and 27 whole rations remained.
  Returned all three to duty.
- **Riverbank, company 2.** On the final selection logic, switched from
  [Wolf 3](../engineering/evidence/campaign-20261219/first-order-fixed.jpg)
  to [exit (−3, 0)](../engineering/evidence/campaign-20261219/withdrawal.jpg)
  and back. The gold border, title, enabled order and forecast changed
  together. The 83% attack was only previewed. Rell chose the 2 AP,
  8 stamina descent from +1 to 0. One free strike cost 5 health and 20
  armor. Three moves and three withdrawals ended the fight. No deaths,
  no practice, no trophy. The company saw 55, 56 and 57 health and a
  specific rest restriction naming the purse in Северный Двор.
- **Day 2.** Company 1 used three more rations, leaving 24. Paid 20 at
  home. After reload the treasury was 780, both companions had 60 each,
  zero reserved and zero overdue. Another 0.14 had accrued for day 3.
  Company 2 still had 800 in Северный Двор and 15.24 overdue. All three
  payment controls were disabled at Тихая Гать.
- **Final result copy, fixture only.** A complete withdrawal now explains
  how to check wounds and rest. The campaign return button was below the
  visible panel at 844 × 390 (343 px of content in 278 px). The shorter
  layout fit all 299 px at both 844 × 390 and 740 × 360. Checked the
  button callback and 1366 × 768. Mixed casualties retain the loss counts.

**Earlier defect · lasting health (1B).** Rell had 100/100 before the
riverbank battle, took five damage and returned with 55/100. The original
admission spent the difference between the two health scales. The
[versioned fix and fresh run](M1-CAMPAIGN-BATTLE.md#lasting-health-and-stamina-after-a-hunt)
retain tactical ceilings and carry actual changes back to the company.
No retroactive credit. Treatment with an eligible patient remains open.

**Checks.** 166 focused tests across 16 files, scoped ESLint and formatting,
server and web type checks, and the production web build. The main bundle
still triggers Vite's size warning. Local traces are in `output/depth/`
under `river-*`, `fold-*`, `withdraw-*`, `orders-*`, `day2-*` and
`result-fixed-*`. The QA worlds were stopped with volumes retained.
Eligible treatment with a provider, a fresh two-job restart run on this
build, physical phones and full suites NOT_RUN. Relative balance and player
preference NOT_MEASURED. 1B, 1D and 3A remain open.
