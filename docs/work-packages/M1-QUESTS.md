# M1 quests — at least 20, four with moral choices

Status: **INTEGRATING**, opened 2026-11-30 on the painted campaign.
[Draft PR 453](https://github.com/Vovanostm/warwrit/pull/453).
Rules: [m1-spec §11](../wiki/m1-spec.md#11-полный-объём-контента-m1),
[quest rules](../wiki/economy-quests/quest-rules.md),
[writing](../wiki/world/writing.md).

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

## Current state (checked 2026-11-09)

Eight contracts exist (m1-spec §9) and one approved story mission
([M1-STORY-MISSIONS](M1-STORY-MISSIONS.md)). The remaining quests start
from the draft catalogues and follow the writing rules. Repeatable contracts and missions without combat stay after M1.

### The Missing Scout in the ordinary campaign

Visit Gordey in the Каменный Брод guardhouse, accept «Пропавший разведчик» and choose «Выступить» on the current journal step. The order uses ordinary travel to Тихая Гать. Search the bank after arrival, then use the next step to travel back and hand the scout to Gordey. The visible result is the rescue at the guardhouse and the confirmed 80-crown payment. The player can take their own route on the map. If a movement order fails, the existing travel view explains the failure and the journal still names the destination. Incomplete steps cannot claim evidence or pay.

The quest uses the established custody, issuer and reward. A step can open a movement order when the location is the only visible blocker and the destination appears on the map. The journal shows the scout's account and the handover scene after their respective steps are accepted. Reload restores the saved facts, custody and payment. [Rescue facts](../wiki/world/porechye.md#пропавший-разведчик--cim1lost-scout01).

In Chrome at 1280 × 720, an ordinary starting company accepted the contract at the guardhouse and used the journal to attempt departure. The server refused the route through unknown terrain. The map kept Тихая Гать highlighted. The player critic could follow the rescue and identify the reward but needed a concrete action after the route refusal. The updated alert tells the player to right-click closer known ground and retry after stopping. A fresh starting company reproduced the refusal with the new message and the correct map marker.

An isolated test company with its local exploration set to known reached Тихая Гать, found the scout, and returned via the journal to the guardhouse. After reloading, the journal showed the named wounded scout before handover and the completed rescue after it. Cash increased from 800 to 880 crowns and custody cleared. A complete journey through fog from an unmodified starting company and owner acceptance remain NOT_RUN. Fourteen focused tests passed before the movement wording update. Ten contract and game shell tests, the web typecheck, scoped ESLint and the Russian text checker passed for the closeout. [PR #446](https://github.com/Vovanostm/warwrit/pull/446).

## Selected twenty — owner decision 2026-11-13

Studioigor decisions #11–#12. Status: list and dilemma frames approved; player
text, facts and parameters still need the normal rewrite and owner text approval
before implementation. Catalogue cards are drafts; reuse their rewards/conditions
only after checking them against current rules.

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

Next: rewrite the eleven new texts by the writing rules, name issuers from
established lore or mark proposals, then request text approval. Parameters
(rewards, price deltas, durations) are set in the implementing slice.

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
