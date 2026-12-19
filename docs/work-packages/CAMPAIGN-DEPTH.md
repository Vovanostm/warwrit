# Warwrit campaign depth and comparative playtest plan

19 December 2026 · Planning baseline `16f2e781` · Local · Implementation open

**Goal.** A captain who has just been paid should have a reason to take a
different road, protect a particular veteran and return tomorrow to see what
happened. Another company should be able to discover part of that outcome for
itself. Test those promises in Серое Поречье before expanding the world.

**Start with [1A](#1-two-paid-jobs-with-one-company).** The shortest useful
result is a player who can leave Березняк after the hunt, recover, find Ивашка,
get him home and choose the next job without coaching. The first design
experiment after that is one contested crossing, seen by two companies.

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

- [ ] **1A. Recover the paid company.** On an isolated copy, locate Соколы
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
      settlement. The existing PostgreSQL aimed shot covers only one such path.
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
Comparative preference and natural-time return NOT_MEASURED. Next action is 1A.
