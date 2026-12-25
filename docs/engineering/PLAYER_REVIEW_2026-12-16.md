# Warwrit player review · 16 December 2026

**Hold invitations.** The checkout scored **49/150** and the unmerged
campaign **77/150** on the [30 proposed checks](#acceptance-scorecard).
The best sequence was rescuing a scout and discovering why villagers feed
wolves on the same trip. The weakest was spending minutes watching a timer,
then guessing which tiny patch of river bank would unlock the route.
Build the first beta session around one such journey with two possible
purposes and a consequence worth returning for.

| Area                            | Checkout A | Candidate B | Maximum |
| ------------------------------- | ---------: | ----------: | ------: |
| Entry and preparation · 1–6     |         10 |          14 |      30 |
| Jobs and navigation · 7–12      |         12 |          18 |      30 |
| Life on the road · 13–19        |          6 |           8 |      35 |
| Money and growth · 20–22        |          7 |          12 |      15 |
| Battle · 23–28                  |         10 |          19 |      30 |
| Consequences and return · 29–30 |          4 |           6 |      10 |

B received more follow-up play. The totals combine quality and coverage.
They compare demonstrated readiness, with no causal claim about the difference.

## What the player sees

**Two builds, four companies.** A is the checked-out game at `bbe34af5` (schema 0025).
B is an isolated export of the unmerged painted campaign at `ecd85e7b` (0032).
They ran on separate PostgreSQL 17 and Dex instances, with real HTTP, realtime
connections and Chrome 159 in headless mode at 1440 × 900. Each opened on the
painted atlas. The same test names on both builds identify separate companies.
No player database, external signup or live service was involved.

This is a hands-on expert walkthrough driven through visible controls, with
automated repetition of some actions. It measures friction, choices and
observable consequences. Enjoyment, retention, cold-player success rates,
production identity and device performance are NOT_MEASURED. A content count
is a source inventory. It cannot establish how often anything appears.

### From the door to the first decision

1. **Getting in.** Both starts show «Войти» alongside four local shortcuts and
   Developer Combat Lab. The real sign-in goes to an English Dex form with email
   and password. A wrong password on B produced an English error, then the
   documented local identity worked. There was no visible registration or
   recovery path. Separate the tester invitation from provider login and give
   someone without credentials a clear route back. Production UI was NOT_RUN.
2. **Choosing companions.** Rell and Mora, a captain and a company name opened
   «Серый Сокол» with 800 crowns and 30 rations. A shows gender and names.
   B explains sword and shield, spear and healing before selection, forecasts
   ten days of food and warns that carried kit must be equipped. This is the
   first meaningful improvement. The next screen drops that advice. Neither
   run presented a guided first order or asked me to demonstrate readiness.
3. **Leaving.** On A I had to infer that «Место» leads to jobs. B offers
   «Поручения и услуги». In Северный Двор I found one local lead on A and
   four on B. In B, clicking the flour errand opened a board starting with
   the mill. The errands share identical accept labels. Reward and deadline
   are easy to scan, the actual obligations require opening disclosures.
4. **Getting stuck.** On B, «История у Кондрата» offers a conversation on a
   fresh save. Opening it, retrying and returning after reload all led to
   «Сейчас разговор недоступен». GET `/api/story` returned 404. The route
   expects a completed mill rescue and retained handover receipt
   (`apps/server/src/story/repository.ts`, readStoryDeliveryEvidence, B).
   Surface the prerequisite without naming a hidden outcome. Retrying the
   same request cannot satisfy it.
5. **Preparing.** In both builds «Отряд» still offers «взять» while travelling.
   Clicking returned 409, `UNSUPPORTED_ACTION` and a generic suggestion to
   check the party and retry. The warning persisted on the map. Show where
   an order can be made before accepting the click. At rest in B the same
   controls worked. For three people, two swords, two shields, a spear, three
   coats and a helmet required nine individual decisions even when taking
   every supplied item. Preserve manual choices and preview a complete kit.
6. **A price I could understand.** In B the granary quoted 4 crowns per ration.
   Buying ten changed available stock 300 → 290, whole rations 27 → 37,
   runway about 10 → 13.3 days and treasury 800 → 760. Reload retained 760.
   Three rations had already been opened. A 25-crown errand buys six whole
   rations with one crown left, two days for three people at this price.
   An 80-crown hunt buys twenty before wages and recovery. Let the player
   compare that purchasing power and likely travel time before committing.
7. **Knowing the world is shared.** On B another company saw that the flour
   job belonged to someone else and could offer help. That small change made
   another party more tangible than a generic population counter would.
   A direct order into fog toward Тихая Гать was refused with a useful
   explanation. A known leg worked, Space stopped the party and a new order
   resumed it. Logging out of the errand company and signing in again restored
   the route, countdown, active job and a return report with wage accrual.
   The report foregrounded 0.003 days. A player needs elapsed minutes and
   what to do next, with precise accounting available on demand.

## What counts as a living world

The source inventory in [ordinary contracts](../../packages/game-core/src/contracts/ordinary.ts)
and [hunts](../../packages/game-core/src/world/hunts.ts) gives A five ordinary
profiles and three hunts. The same paths at B give fourteen and five, plus one
separate story in `apps/server/src/story/routes.ts`. These are **8 vs 20 authored
opportunities**, not 20 encounters on a single route. A's [server](../../apps/server/src/app.ts)
does not register the story. A [surroundings read](../../apps/server/src/world/surroundings.ts)
supports local threats. The [four ambient animals](../../apps/web/src/renderer/map-wildlife.ts)
are hare, butterfly, bird and frog. They cannot be selected. Settlement
[activity figures](../../apps/web/src/game/PlaceActivity.tsx) are scenery.
The separate world laboratory has patrol, bandit, wildlife and creature groups.
Those fixtures earn no ordinary campaign credit.

### Road sample

Three simultaneous ordinary outbound legs started from Северный Двор. A's
right-click west showed 530 seconds. B's second company saw 446 west, and
«Выступить» on the flour errand showed 508 east. These are first displayed
estimates from different starts and selection conditions, not a speed benchmark.
The map revealed «Вязов · разрушен» and remembered previously seen settlements.
No unsolicited choice, passing caravan, roaming predator, monster or chasing
enemy surfaced during those observations. Sampling used screen checks and
15-second text snapshots with gaps during navigation and sign-in. A brief
appearance could be missed. Do not extrapolate a spawn rate from this sample.

### Three ways to earn money and one reason to turn it down

| Run                                | What happened                                                                                                                                                                                                                                                                         | What to keep or change                                                                                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A · «Серый Сокол»                  | A terrain click near Березняк stopped outside the village. A second order reached it. Equipped all nine items, accepted «Волчья тропа», won in round 5. Rell died. Collected the proof and turned it in. Treasury 800 → 880. After reload Rell was still dead and the money remained. | The casualty gives the victory weight. Make the village hit area and final destination explicit. Keep a readable record of how Rell died.                                                                                                                      |
| B · «Серый Сокол» · ordinary login | «Мешок у дороги» led to Каменный Брод. Following spilled flour uncovered two boys at the willows. Leaving them some flour elicited a detail about the sleeping driver. A server restart retained the bag and clue. Returning it paid 800 → 825.                                       | Good small act with a human response. Two steps both read «Вернуть мешок Ерёме». The player cannot tell if one is optional, a duplicate or a different outcome. Name the available action once. The alternative ending was NOT_RUN.                            |
| B · local company 2                | «Волчья тропа» in Березняк showed three wolves on site. Three allies survived round 4. Taking the pelt alone left 800. Presenting it to Тихон brought 880, removed the handover and persisted across a server restart. Accepted «Когда молчит мельница» after recovery and payroll.   | The distinction between victory, possession and payment works. The forced return report obscured the next control after battle. Put the trophy action first. The mill rescue remains open.                                                                     |
| B · local company 3                | After buying food and training, «Пропавший разведчик» sent me to Тихая Гать. I found wounded Ивашка, saw him travelling with the party, returned to the guardhouse and handed him to Гордей. Treasury 745 → 825, still 825 after reload.                                              | The physical handover is more convincing than an abstract completion counter. The quest button aimed beyond known ground. Crossing the river was the hardest part of the session.                                                                              |
| B · same company 3                 | During the rescue trip I examined bones, questioned Ефим and learned why the wolves protected the village. I told Кондрат at home. No 80-crown reward. The saved outcome still showed 825 after reload, a future refusal and a promised 25% shorter route.                            | This is the best reason to revisit a place. Yet the journal kept pushing combat after uncovering the alternative and even at the issuer. Offer both known objectives together and link to his house. The next refusal and actual time saving are NOT_MEASURED. |

**The bridge problem.** On B the first direct order and subsequent attempts
during the scout search produced 14 movement refusals (HTTP 422, including
deliberate probes). Clicking near the river alternated between a fog warning
and «Сюда нельзя пройти». Zooming in and moving to the narrow approach just
south of Каменный Брод revealed the bridge. The same journal action then
worked, showing 409 seconds outward and 548 on the return to town. Prior
local notes helped identify the crossing. This is assisted navigation.
Show the furthest reachable point on the visible road, distinguish a blocked
bank from unknown terrain on hover, and let «Выступить» propose a scouting
leg. Preserve fog and let the player confirm. Test with a first-time player
who has never seen the map. Count rejected orders and whether they can name
the reason and recover.

**Time and money.** Startup, first outbound legs and both wolf battles ran
in real time. After B's first wolf payout I restarted its app with the approved
isolated [QA clock](DEVELOPER_PLAYGROUND.md) for subsequent travel, recovery,
training and wages. This also moved the other companies in B's test world.
It did not choose dialogue, issue battle commands or grant currency.
The flour return, scout and spared-pack outcomes demonstrate state transitions,
not real-world pacing. Two 508-second legs imply about 17 minutes of travel
for the flour job at those estimates, before reading or scouting.

- Company 2 showed the captain at 60/60 in battle and 60/100 afterwards.
  Rell and Mora showed 57/100 and 40/100 after victory. Explain the two scales
  so a full battle bar does not look like lasting damage. No bandage-eligible
  wound appeared. Rest required the wallet at Северный Двор. Back there,
  assign each fighter, advance 100 QA ticks, refresh and return all three
  to duty at 100/100. After another 1,000 ticks, pay 19.92 overdue. Both
  companions went from 50 to 59.96, treasury 880 → 860.08, arrears zero.
  Newly accruing debt remained visible. A separate remote payroll attempt
  on company 3 returned 409. Do not promise immediate payment when away.
- At Каменный Брод the guardhouse offered company 3 a three-day Blades
  course at five crowns per day. At 1.001 days it showed 5.005 paid, level
  5 → 6. At completion, level 8, 15 paid, 760 → 745. This is character
  progression. It does not teach a newcomer how to play. Show the real
  duration, expected benefit and a rounded headline price with exact details.

## Combat under observation

Both hunts used real campaign actors and three enemies. A used a manual Mora
attack, B a defense order, followed by repeated clicks on «Автобой: одно
действие» for the remainder. These are different companies and decisions.
One run apiece cannot establish balance or suggest a higher win rate.

- **A.** Mora spent three action points and a wolf fell from 40 health and
  10 armor to 35 and zero. The sampled frames show a stationary spear pose.
  The log stayed at «События боя (0)» through victory. The turn strip partly
  covered another fighter. The result briefly recorded one death. Back on the
  contract the player could take the trophy while the battle panel reported
  «Доступ к бою не подтверждён». Replace that stale error with the settled
  result. Tie the visible log to the same committed actions as the health bars.
- **B.** The wide view showed all three portraits per side. I saw movement,
  a rightward thrust by Mora and a leftward swing by the captain, a reacting
  wolf, and «ПОПАДАНИЕ» and «ПРОМАХ» labels. The log counter reached 52.
  The captain's idle orientation changed as the attack began. In the sampled
  contact frame the blade reaches the wolf's hindquarters while the wolf
  still looks left. The blue ring stays at the starting cell during the
  lunge. Keep the origin marker visually distinct from the impact point and
  anchor feedback clear of foreground fighters. This verifies two directions,
  with no claim about every hex, target or defensive reaction.

The difference is consistent with the [A encounter projection](../../packages/protocol/src/encounter.ts),
[adapter](../../apps/web/src/encounter/battle-presentation.ts) and
[scene](../../apps/web/src/combat-lab/sprite-battle-scene.ts). A supplies
static sprites without the candidate's motion cues and event log. Compare
the same files at `ecd85e7b` before integrating. Exercise both directions
through the ordinary client again, including reconnect during attack.

## Reference footage

A delegated reviewer inspected frames from the official Steam players.
Times are approximate within the named clips. Store ordering can change.

| Reference and sampled time                                                                                                       | What is visible                                                                                             | Warwrit design check                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Battle Brothers](https://store.steampowered.com/app/365360/Battle_Brothers/) · 1:23 lead clip, 00:12 and 00:24                  | A road and named settlement, then an individual portrait, equipment slots, stash, roster and resource bars. | Keep Warwrit's painted map. Give the party a quick view of carried versus worn gear and the resource cost of leaving town. Can a player spot the unready fighter without scrolling through payroll?    |
| [Battle Brothers](https://store.steampowered.com/app/365360/Battle_Brothers/) · same clip, around 01:05                          | Distinct formations and unit markers on a broad tactical field with turn information at the edges.          | A readable silhouette and unobscured target matter even with little motion. Check the first camera frame, then whether a viewer can identify attacker, target and damage with text hidden.             |
| [Wartales](https://store.steampowered.com/app/1527950/Wartales/) · Knights of Fardensa expansion footage, 00:10, 00:18 and 00:27 | A moving group on farmland, roads and landmarks, persistent resource and calendar information.              | Warwrit's small disc and long countdown lose the sense of a travelling company. Show heading, destination and party condition at road scale. Reveal tracks or travellers only within actual knowledge. |

The clips show presentation. They give no reliable benchmark for event rates,
economy, difficulty, animation accuracy or retention. The proposed tests below
come from Warwrit's own problems.

## Acceptance scorecard

Each column rates the **demonstrated player experience** out of five per row.
0 means no usable route found in scope, 1 a trace or blocked entry, 2 partial
or confusing, 3 workable with friction, 4 clear and repeatable in the sample,
5 the entire proposed check demonstrated. Missing evidence cannot earn full
credit. Scores are expert judgments, not test pass rates. The last column
proposes checks for a future build and playtest, not new approved game rules.
Compare like journeys and keep each build's evidence separate.

| #   | Player question                      |   A |   B | Evidence behind the score                                                                                         | To earn 5/5                                                                                                                                    |
| --- | ------------------------------------ | --: | --: | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | How do I get an account?             |   1 |   1 | Local login assumes a provisioned account.                                                                        | A fresh invite explains eligibility, activation, expired link and recovery. Finish without developer help.                                     |
| 2   | Can I sign in and correct a mistake? |   3 |   3 | Both signed in. English provider, B recovered from a bad password.                                                | In one language, demonstrate invalid input, retry, cancellation, re-entry and logout on the intended provider.                                 |
| 3   | Who should I recruit?                |   2 |   4 | A gives names. B shows roles, kit and remaining funds.                                                            | Before confirming, a new player predicts each hire's trade-off and the effect of taking one versus two.                                        |
| 4   | What should I do first?              |   1 |   2 | No observed guided first order. B adds a service shortcut and kit advice.                                         | A skippable first job teaches equip, travel, action and payment. Repeat unaided after skipping or resuming.                                    |
| 5   | Is everyone ready?                   |   2 |   3 | Empty hands at start. B explains pairing and fists.                                                               | One screen flags each gap, previews a complete kit, lets me change it and retains the result after reload.                                     |
| 6   | Can I recover from a refused order?  |   1 |   1 | Both offer an invalid travel-time equip order and generic retry.                                                  | State the restriction by the control, show the next legal step and clear obsolete warnings on recovery.                                        |
| 7   | Where do I find work?                |   2 |   3 | One opening lead vs four. B opens a shared list.                                                                  | From each rumour land on the correct named job, with issuer, risk, travel estimate, deadline and reward together.                              |
| 8   | Can I follow a job in progress?      |   2 |   3 | Place journal. B retains objective on re-entry but repeats the bag return label.                                  | Track one objective on the map with progress, distinct alternatives, arrival action and remaining time.                                        |
| 9   | Does the campaign react to my past?  |   0 |   1 | No story route on A. B repeatedly offered a locked conversation.                                                  | Complete the prerequisite, observe two different consequences on separate saves, and revisit them after restart.                               |
| 10  | Are side jobs really different?      |   2 |   4 | 5 vs 14 ordinary profiles. B demonstrated a delivery, a rescue and a spared pack.                                 | Demonstrate a rescue, investigation and moral decision with different actions, costs, failure paths and later effects.                         |
| 11  | Can I plan a route?                  |   3 |   3 | Roads, fog and remembered sites. B explained an unexplored leg.                                                   | Preview duration and observable risks, choose a reachable waypoint in fog and identify arrival without guessing.                               |
| 12  | Can I change plans on the road?      |   3 |   4 | Movement on both. B stopped with Space, retargeted and resumed after login.                                       | Stop, divert, disconnect and resume with the same destination, clear selection and no duplicated cost on both map scales.                      |
| 13  | Is travelling worth my attention?    |   1 |   1 | Several minutes of countdown with little beyond revealing terrain.                                                | On three comparable trips, record time to a meaningful choice, compare a safe and a risky route, and verify quiet travel remains useful.       |
| 14  | Do events emerge between towns?      |   0 |   0 | No unsolicited decision surfaced on the sampled legs.                                                             | Reproduce two distinct optional situations tied to local conditions. Ignore one, intervene in another, then observe the consequences.          |
| 15  | Can I read danger before contact?    |   2 |   2 | Both listed three wolves at the site. No moving interception observed.                                            | Show sighting, estimated strength and direction, then test pursuit, losing sight and avoiding contact without revealing hidden positions.      |
| 16  | Do caravans have a purpose?          |   0 |   0 | No passing trader or escort opportunity observed.                                                                 | Follow an actual convoy between settlements, trade or escort, and see an arrival or loss change local supply.                                  |
| 17  | Do animals affect my plans?          |   1 |   1 | Four decorative species in source. No actionable wildlife sighting on the road.                                   | Identify tracks, decide to stalk or detour and observe a change in food, time or exposure.                                                     |
| 18  | Are frightening creatures distinct?  |   1 |   1 | Mill-beast hunt exists in source. No roaming monster encountered.                                                 | Recognize warning signs before contact, prepare differently from a wolf fight and see a persistent local consequence.                          |
| 19  | Do other companies matter?           |   1 |   3 | Local presence list on A. B exposed job ownership, help and another party's completion.                           | Two players meet, assist or decline, then see the correct public result and only their own private clues.                                      |
| 20  | Can I earn and collect pay?          |   4 |   4 | Both hunts paid 80. B also paid 25 for delivery and 80 for rescue.                                                | Quote payer, proof, split and net change. Verify a duplicate submission, reload and insufficient issuer funds without a second payout.         |
| 21  | Can I budget food and wages?         |   2 |   4 | A showed reserves and wage debt. B purchase and payroll reconciled.                                               | Show available funds versus remote wallets and forecast the next due date. Demonstrate shortage, arrears and recovery.                         |
| 22  | Can I develop a fighter?             |   1 |   4 | A showed equipment. B completed paid training, 5 → 8.                                                             | Show usable benefit before paying, stop midway, resume and demonstrate the improved skill in a subsequent encounter.                           |
| 23  | Is the transition into combat clear? |   3 |   3 | Both launched from the square via the issuer. Multiple steps, little tactical coaching.                           | Preview opponents, readiness, costs and stakes. Teach the first legal order and confirm who controls each fighter.                             |
| 24  | Can I read the battlefield?          |   2 |   3 | A's initiative strip cut into a fighter. B fit a wider formation, but names and lower controls compete for space. | At 1280 × 720 and 1440 × 900 identify all six positions, next actor, reachable cells and threat without overlap or camera hunting.             |
| 25  | Do my tactical decisions matter?     |   3 |   3 | Manual attack on A, defense on B, move costs, target previews and single-action automation.                       | Demonstrate two viable manual plans on matched starts, including positioning, protection, retreat and a meaningful terrain trade-off.          |
| 26  | Do strikes visibly connect?          |   1 |   4 | A changed values in place. B showed wind-up, contact, recovery and hit or miss text.                              | Capture hit, miss, block, lethal hit and counter in sequence. Pose, victim response and result must agree, including at replay speed.          |
| 27  | Does the attacker face the target?   |   1 |   3 | A has a fixed pose. B shows a rightward spear thrust and a leftward sword strike.                                 | For each of six hex directions test both sides, a target switch and a moving target. Inspect facing at contact and after recovery.             |
| 28  | Can I explain the damage?            |   0 |   3 | A ended on zero events. B showed 52 and transient labels.                                                         | Attribute each strike, miss, armor loss, injury and death to an actor and target. Reconcile the visible log after reconnect.                   |
| 29  | Can I live with the consequences?    |   2 |   3 | A retained Rell's death. B recovered three survivors at home. Return messaging interfered.                        | Show a durable casualty and loot summary, direct actions for treatment or rest, and a legal path after withdrawal or defeat.                   |
| 30  | Would I know why to come back?       |   2 |   3 | A retained pay and loss. B restored a trip, settlement and choices. Next objective competes with bookkeeping.     | After a real overnight break players can recount a consequence and independently start the next job. Track voluntary return and stated reason. |

## Recommended order of work

1. **Keep the playable loop together.** Integrate the candidate's public
   combat cues, quest state and return receipts alongside the December cleanup.
   Replay on one build from an invited account through two jobs with one
   company. Confirm payment, death, disconnect, withdrawal and restart.
   Stop on a broken save or unauthorized reward regardless of score.
2. **Remove first-session dead ends.** Explain invitation and login, teach
   equipment at the first job, expose the mill prerequisite, prevent impossible
   orders and restore the active objective after combat. Replay the bridge
   case with fog intact. A first-time player should reach the scout without
   coordinates, developer advice or repeated rejected clicks.
3. **Make one road worth repeating.** Prototype one convoy with a known
   destination, one threat with a visible trail and one optional intervention.
   Let the player pass, divert or help. At the destination make the outcome
   observable through stock, a witness or the next offer. Repeat with the
   player absent. Compare time spent waiting, decisions recalled and route
   changes against today's road. Do this before expanding encounter counts.
4. **Finish combat readability and recovery.** Run the six-direction contact
   matrix in the ordinary campaign. Keep every fighter visible, reconcile
   damage with the log, retain the result until dismissed and provide a legal
   route to rest or treatment. Then check whether players can explain a loss.
5. **Observe real players.** Once authorized, have first-time invitees try
   uncoached. Record time to first useful action, help requests, time to first
   payment, rejected moves, reasons for a detour, remembered choices and actual
   return next day. Preserve individual failures. Revise these proposed scores
   with that evidence before choosing a beta threshold.

## Evidence and limits

Local captures are under `output/review/` in the test checkout. Open
`index.html` for screenshots and the two silent Chrome excerpts. The excerpts
use approximately 30 sampled frames per second for review. They do not measure
display FPS. Reproduce A using [local development](LOCAL_DEVELOPMENT.md) with
an isolated database and ports. For B export `ecd85e7b` separately and run
`pnpm local:play`. Use the first fixture identity for the errand, local
slot 2 for the hunt and slot 3 for training, rescue and the spared pack.
The server restart used the same isolated database and the QA clock only on
that test world. Both stacks were stopped after testing.

NOT_RUN here: external registration and recovery, the full twenty-job matrix,
the story after the mill rescue, a second moral ending on a matched save,
a whole fight without single-action automation, an ordinary full-party loss
or withdrawal, wound treatment, full co-op, mobile, CI and a continuous
two-contract run on an integrated release build. No score grants publication
approval. See [beta readiness](../work-packages/BETA-READINESS.md).
