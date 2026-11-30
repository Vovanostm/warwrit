# M1 quests — at least 20, four with moral choices

Status **PARTIAL / LOCAL**, checked 2026-11-30. All eleven approved new
quests have local domain, server and UI implementations, with migrations through
0032. T032 and T035 meet their recorded implementation, branch and asset-use
criteria. The original eight-contract normal-entry matrix is complete locally
under [N05/T031](m1-next/05-contracts.md#acceptance-evidence-reconciliation--2026-11-17).

The 2026-11-29 browser playthroughs cover both endings of
[Empty Watch](#playing-both-empty-watch-endings--2026-11-29),
[Foul Well](#playing-both-foul-well-endings--2026-11-29) and
[Blue Kerchief](#playing-both-blue-kerchief-endings--2026-11-29) in separate
worlds. The maturity and privacy of all four moral pairs also have focused
consumer evidence, including PostgreSQL cases that seed terminal states.
Whose Wolves, combined re-entry, night presentation and owner acceptance
retain their separate native criteria. Rewards remain trial balance.

Rules: [m1-spec §11](M1-QUESTS.md#selected-twenty--owner-decision-2026-11-13),
[quest rules](../wiki/economy-quests/quest-rules.md),
[writing](../wiki/world/writing.md).

## Original rescue scope — owner decision 2026-11-17

The owner moved death of Demyan, Ivashka and Senka, and reports of their death,
to [a separate task after M1](m1-next/05-contracts.md#death-of-rescued-people-and-reports-after-m1).
M1 covers their living rescue, custody, delivery and payment. The four accepted
moral choices keep their recorded consequences, including Luka's existing branch.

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

## Quest reconciliation — 2026-11-30

Integrated the three playtested quest updates from [PR 448](https://github.com/Vovanostm/warwrit/pull/448)
at `999532c1` with the M1 completion source at `1dfa0c96`. The ordinary board
presents the choices and payment terms. Delayed camp, exile, recruitment and
road observations still use stored facts and the established company scope.
Painted-atlas arrivals and loaded routes use their saved map edition.

Board gates read committed hunt evidence without locking hunt rows. They still
admit surrendered hostiles as defeated and show the living mill beast at night.
The private ford write locks the contract before the company, then rechecks
eligibility. No migrations are required by this reconciliation.

Local verification passed 75 focused tests for the quest, board, atlas and
return-report paths, 6 PostgreSQL integration cases in disposable clones,
server and web typechecks, scoped ESLint, formatting and the Russian text
checker. The browser playthroughs below came from the source candidate.
Browser replay on this combined source, owner acceptance and the full suite
are NOT_RUN. The campaign HUD and atlas integration can reuse this source.

## Current state (checked 2026-11-09)

Eight contracts exist (m1-spec §9) and one approved story mission
([M1-STORY-MISSIONS](M1-STORY-MISSIONS.md)). The eleven additional quests use the owner-approved Russian texts. Repeatable contracts and missions without combat stay after M1.

## Selected twenty — owner decision 2026-11-13

Studioigor decisions #11–#12. List and dilemma frames approved. The later
November 13 text approval is recorded below. Rewards and numerical effects in the approved texts remain trial balance
for verification during implementation.

| #   | Quest                   | Stable ID / source                                        |
| --- | ----------------------- | --------------------------------------------------------- |
| 1   | Знамя налётчиков        | `ci.m1.raider-standard.01` — N05 C01, `HUNT-03`           |
| 2   | Волчья тропа            | `ci.m1.wolf-trail.01` — N05 C02, `HUNT-02`                |
| 3   | Следы на дороге         | `ci.m1.road-tracks.01` — N05 C03, `INVEST-01`             |
| 4   | Пропавшие травы         | `ci.m1.missing-herbs.01` — N05 C04, `INVEST-02`           |
| 5   | Спасение из погреба     | `ci.m1.cellar-rescue.01` — N05 C05, `RESCUE-01`           |
| 6   | Потерянный разведчик    | `ci.m1.lost-scout.01` — N05 C06, `RESCUE-02`              |
| 7   | Работник мельницы       | `ci.m1.mill-worker.01` — N05 C07/C09, `MILL-01`–`MILL-04` |
| 8   | Зверь у мельницы        | `ci.m1.mill-beast.01` — N05 C08, `HUNT-01`                |
| 9   | Кто выдал тайник        | `sm.m1.cache-disclosure.01` — [B4](M1-STORY-MISSIONS.md)  |
| 10  | Чьи волки               | `ci.m1.whose-wolves.01`                                   |
| 11  | Обход, которого не было | `ci.m1.empty-watch-record.01`                             |
| 12  | Девочка в синем платке  | `ci.m1.stretcher-and-sword.01`                            |
| 13  | Грязный колодец         | `ci.m1.foul-well.01`                                      |
| 14  | Мешок у дороги          | `ci.m1.dragged-sack.01`                                   |
| 15  | Вожак с рваным ухом     | `ci.m1.not-one-pack.01`                                   |
| 16  | Свежие следы на дороге  | `ci.m1.tracks-over-tracks.01`                             |
| 17  | Мешок легче накладной   | `ci.m1.light-sack.01`                                     |
| 18  | Чужая расписка          | `ci.m1.two-receipts.01`                                   |
| 19  | Человек на обочине      | `ci.m1.man-by-road.01`                                    |
| 20  | Голос из-под пола       | `ci.m1.voice-under-boards.01`                             |

### Moral dilemma frames

Each choice is made once, recorded as a fact and read later by the named
consumer. No hidden outcome is shown before the player can observe it.

| Quest                                            | Choice A                                                                                                                                         | Choice B                                                                                                                                | Saved facts and later consumer                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| «Чьи волки» (Тихая Гать / Северный Двор)         | Kill the pack: Северный Двор pays the bounty; a later raid on Тихая Гать becomes a fact                                                          | Spare the pack and expose the herder's deal: no bounty; Северный Двор refuses its next offer; Тихая Гать grants a guide (shorter route) | pack alive/dead, issuer refusal, raid fact, guide — contract board, atlas, return report |
| «Обход, которого не было» (Каменный Брод)        | Hand the watchman over: full reward; the refugee camp is removed                                                                                 | Destroy the proof: no payment; the camp stays; the watchman later reveals a route or marker                                             | watchman status, camp present/absent, knowledge fact — town scene, atlas, report         |
| «Девочка в синем платке» (road to Северный Двор) | Carry the child and the wounded deserter: slower travel, extra rations; the deserter becomes a recruit candidate                                 | Carry only the child: on-time delivery, full reward; the deserter's death is recorded                                                   | persons alive/dead, recruit offer, travel time — recruitment panel, report               |
| «Грязный колодец» (Березняк / Каменный Брод)     | Tell the truth (battle at Kamenny Brod graves above the spring fouled the well): the old-faith herbalist stays; the church raises its care price | Give the priest his culprit: reward paid; the herbalist is exiled; herbs leave the trader                                               | herbalist present/exiled, care price, trader stock — care panel, trader, report          |

### «Чьи волки» guide — owner decision 2026-11-15

The owner approved a 25% travel-time reduction from Тихая Гать to Северный
Двор, granted only to the company that spared the pack and exposed Ефим. The
revised line is «Быстрее доберётесь». The guide is a saved, company-scoped
source and cannot shorten travel to other destinations. Movement profiles may
combine it with carrying burdens only through finite approved modifiers.

T035's consequence and asset-use result is recorded below. Continue the
original-contract journeys under T031 and the native M1 acceptance under T036.
Trial rewards, price changes and durations retain their owning slices.

## Asset implementation checkpoint — 2026-11-15

Six dialogue/issuer portraits are registered with prompts and adaptations in
`assets/manifest.json` and consumed by NpcPortrait in B4 and hunt cards. The
ordinary Фрол card was inspected in the browser. The other required art and
twenty-quest consequence matrix remain open under T035. Portrait appearances
are production candidates awaiting owner visual acceptance. Detailed evidence
belongs to [the story record](M1-STORY-MISSIONS.md#portrait-integration--2026-11-15).

## Texts — 2026-11-13

APPROVED by the owner on 2026-11-13 («Approve texts»), after a full logic and
reward pass. The eleven Russian texts are in
[m1-quest-texts](../wiki/economy-quests/m1-quest-texts.md); the new people
in [characters.csv](../content/world/characters.csv) keep the file's only status
value, `proposal`. Reward amounts remain draft balance for the implementing slice.
Russian only; no English translation unless the owner asks (2026-11-13). Ordering found while writing: «Грязный колодец»
after «Пропавшие травы»; «Человек на обочине» only while Агафья stays;
«Голос из-под пола» after «Знамя Харитона Обуха». The foul-well cause is the battle at Kamenny Brod graves above the spring;
the owner chose this over the church tannery on 2026-11-13 (studioigor #18).

## Implementation checkpoint — 2026-11-15

Integration follow-up — 2026-11-16. The foul-well quest, company-specific chapel
price and finite herbalist purchases are combined with the preceding quests.
Game-core/protocol builds, server/web typechecks and39 focused tests across six
files pass on the integrated candidate. Migration0030 was applied to the owned
stand. Its down migration refuses retained chapel money or herbalist stock,
with both populated cases checked in the author's disposable-clone smoke.
The author's two real transaction cases pass. Native care and purchase outcomes
remain pending their normal player journey.

The isolated integration candidate now contains «Мешок легче накладной»,
«Чужая расписка» and both «Обход, которого не было» endings together with
the delayed-consequence correction. The merged candidate passes game-core and
protocol builds, server/web typechecks and 51 focused tests across eight files.
Its real PostgreSQL light-sack suite passes all three cases, including origin
validation, both terminal payments and delayed company-private local disclosure.
Hunt guidance also passes the portrait/payment component checks and the text
checker (0 issues). The changed passages were read together for meaning and flow.
Migration 0029 is applied to the owned stand. Its destructive down execution
remained NOT_RUN at this checkpoint. The final T032 result is recorded below;
T031, T035 and player acceptance retain their own criteria.

Implemented the approved [«Обход, которого не было» text](../wiki/economy-quests/m1-quest-texts.md#обход-которого-не-было)
as `ci.m1.empty-watch-record.01`, an ordinary INVESTIGATE offer at Каменный Брод.
The offer advertises a 65-crown trial reward. Handing the sack to Евсей pays it,
records Прокоп in the book and puts him in custody. The camp remains until
2,000 campaign ticks after the choice, then its removal becomes public.
Destroying the proof completes with no payment and leaves the camp and watchman
in place. After 3,000 ticks, the acting company learns Прокоп's old-ford
disclosure only by reading the contract board at Каменный Брод; 3,000 ticks is
the provisional implementation of «через несколько дней».

Evidence stays company-private. After resolution, the shared contract board and
town visit show the camp and watchman status. The no-payment ending grants only
the acting company an approximate atlas marker at Каменный Брод; the testimony
does not establish exact ford geography or a route benefit. The return report
shows the choice and each matured consequence as separate company-scoped phases.
The board derives payout status from frozen accepted terms and explicitly says
when no reward was paid, for both the owner and other companies. Report cursor details are in
[M1-OFFLINE-REPORT](M1-OFFLINE-REPORT.md#same-tick-contract-outcome-cursor--2026-11-15).

Focused game-core, protocol, server and web consumer checks for the contract,
report cursor and phase split passed (46 tests). The focused PostgreSQL
return-report API case passed 1/1 in a disposable clone with migration 0029
applied. The PostgreSQL light-sack suite passed 3/3, including the delayed
local-read regression; its command helper supplies the request origin required
by the CSRF check. Scoped ESLint, Prettier, migration guard and
`git diff --check` passed. The full web typecheck still reports four existing
`EquipmentTrader.tsx` DTO mismatches. Normal in-game playthrough, native player
acceptance and remaining quest checks are NOT_RUN;
broader player acceptance is NOT_MEASURED. This slice is LOCAL; publication and
merge are NOT_RUN.

### T032 «Вожак с рваным ухом» and «Свежие следы на дороге» — 2026-11-15

Implemented the two approved manuscripts as `ci.m1.not-one-pack.01` and
`ci.m1.tracks-over-tracks.01`. Savva's HUNT has a separate world hunt profile,
60-crown issuer wallet and a unique physical wolf-pelt proof. The existing
server hunt flow records the actual encounter result, pickup and presentation;
ordinary wolves cannot satisfy the leader proof. Savva's offer opens at the
Bereznyak elder and returns to him for the trophy.

Gordey's 40-crown INVESTIGATE offer freezes one of the approved mowers/bandits
truths when its world instance is created. Only its matching fresh-tracks clue
enables the paid report. The no-findings report requires the old-camp clue and
is rejected once fresh tracks are found. It pays nothing. Gordey's offer opens
at the Kamenny Brod watch; the investigation visits Bereznyak and Tikhaya Gat
before returning to him. Russian names, brief, steps and findings are visible
through the existing contract UI. Both journeys have connected routes on the
canonical painted atlas.

Focused core, manifest, server and web tests passed: 51 tests across 8 files,
including truth privacy, paid/no-payout report rules, physical-proof custody,
issuer visits and atlas connectivity. Game-core and server typechecks passed;
the server check required building the workspace testkit dependency. Web
typecheck is NOT_PASS because of four existing `EquipmentTrader.tsx` DTO errors
(`publicRevision` and `interruptsLearning`); no T032 files were reported. Full
browser play, player acceptance and balance approval are NOT_RUN/NOT_MEASURED.
This T032 slice is LOCAL; commit, publication and merge are NOT_RUN.

Parent integration of this two-quest slice passes 50 focused tests across eight
files, both game-core/protocol builds and server/web typechecks. The first test
launch failed with ENOSPC before collecting tests. After freeing space by
sparsely omitting unchanged art in completed code worktrees, the same focused
run passed. The author's four DTO errors are resolved on the integration base.
The two-quest implementation is locally committed. Its native playthrough and
the remaining T032 quests kept the task open at this checkpoint. The final
T032 outcome review is recorded below.

## «Грязный колодец» implementation checkpoint — 2026-11-15

Added `ci.m1.foul-well.01` as an ordinary INVESTIGATE contract after
«Пропавшие травы». The truth ending requires the ravine and Frol's testimony,
does not pay, and records that Агафья stays; naming her pays a trial 120 crowns
without requiring the ravine. Her exile and herb removal appear after seven
campaign days; contract-board world facts show the current state. The doubled
chapel-care price applies only to the truth-ending company. Reward and price
figures remain trial balance values.

The chapel option appears for an eligible company healer treating a known wound
at Каменный Брод. It charges 5 crowns, or 10 for the truth-ending company, from
the company's local purse and credits the shared chapel ledger in the same
transaction. Березняк starts with 12 medical units at 5 crowns each; each
purchase debits the purse, adds units to party inventory and reduces shared
stock. At accusation tick + 7000, the herbalist leaves and the remaining stock
becomes unavailable. The board reports current herbalist, chapel-price and
trader-stock consequences.

### Playing both Foul Well endings — 2026-11-29

Complete «Пропавшие травы» in Березняк. Accept the new job at the chapel in
Каменный Брод, then inspect the well and speak to Агафья. The company can
name her immediately or follow the ravine lead and ask Фрол before reporting
what happened. The two replies state their payment terms. A refused report
leaves the evidence and choice in place. Reloading shows the saved result.
Check that telling the truth changes only the acting company's chapel price
and that accusing Агафья pays once while leaving her stock available until
the exile delay expires.

An ordinary-player critic read both chapel replies correctly after the full
investigation. At the earlier decision, naming Агафья could be read as a
neutral answer. The revised panel identifies the accusation and points back
to the ravine in Березняк. The boarded shed appears when the village observes
the exile. Opening its door entry shows the closure in place of the usual
service controls. Chapel price information appears at Каменный Брод.

Two browser runs at 1440 × 900 completed «Пропавшие травы», earning 40 crowns
before opening this quest. A fresh truth run with the revised panel confirmed
the locked offer, the early direction to the ravine and both labelled replies.
The truth run found four clues. Its funds stayed at
840 crowns, and the return report showed the double price. A second company
saw that Агафья stayed and received neither the private clues nor the price
change. The truth company bought one medical kit for 5 crowns. Its purse fell
to 835, stock fell from 12 to 11, and the purchased kit appeared in party
holdings. The accusation run reported after two clues and increased its purse
from 840 to 960. Both exact retries preserved the original receipts and balances.

In the accusation world, 12 kits were still on offer before the one-week
boundary. After the delay and reload, the stock was zero, the market option
was disabled, the return report recorded the exile, and the unaccepted
«Человек на обочине» offer was gone. The village scene showed the boarded
shed. The browser runs used QA time controls for travel, daylight and delay.

The first browser runs logged PostgreSQL deadlocks when a board read held
hunt locks and tried to lock the company while movement or hunt transactions
were active. Board gates now read committed hunt data. The board still locks
the company and contract when due to record a private ford observation and
checks eligibility again before writing. The PostgreSQL regression held the
hunt and company rows in an independent transaction while the authenticated
board returned its offers. The fresh browser pass logged no repeat of this
deadlock. It exposed a separate [atlas arrival through guard service](M1-FREE-MOVEMENT.md#guard-service-and-atlas-arrival--2026-11-29),
which was fixed and verified on the same stand.

Four focused PostgreSQL cases passed, including the board under locks,
the accepted roadside rescue after exile, the 5/10-crown chapel transaction
with exact retry and rollback, and finite medical stock. The actual chapel
purchase was verified through the PostgreSQL integration, not in the browser:
the playthrough company had no eligible treatment at the chapel. Sixty-two
focused unit and web tests, both typechecks, ESLint on touched modules and
formatting passed. Full suite and owner acceptance are NOT_RUN. Draft
[PR 448](https://github.com/Vovanostm/warwrit/pull/448) tracks publication.

## Verification update — 2026-11-16

Focused contract, supply-purchase and care-command UI tests passed (23/23);
server typecheck, migration guard, migration smoke up/down, and `git diff
--check` passed. Two focused PostgreSQL integration cases passed on disposable
migration-backed clones: chapel payment verified 5/10-crown debits, shared
treasury credit, company scoping, replay and rollback; herbalist purchase
verified purse debit, company-owned party inventory, finite stock, replay,
rollback, and zero stock plus rejection at accusation tick + 7000. The truth
price remains private to its company in the contract board projection.

Migration 0030 rollback now refuses to drop any nonzero chapel balance or
herbalist stock. On a disposable clone, migration smoke verified that both a
nonzero chapel balance and a nonzero stock value block rollback; after removing
the test row, the migration completed the normal down/up checks.

Normal browser playthrough, downstream acceptance and player acceptance are
NOT_RUN. Web typecheck still reports four existing `EquipmentTrader.tsx` DTO
errors. The slice is LOCAL; publication and merge are NOT_RUN.

## «Мешок у дороги» implementation — 2026-11-15

Player goal: find Ерёма’s missing flour sack and return that same cargo to him
at Северный Двор. The normal path follows flour from Каменный Брод to two boys
in the willows, then delivers the sack. At the meeting the company may return
the full sack or leave the boys one hat of flour and deliver the same sack
short. The short branch also records the boys’ private account that Ерёма slept
on the cart. Either delivery pays the trial 25 crowns; the shared world records
whether the granary received the full sack, while the sleep fact stays known
only to the company that heard it.

Observable result: after a short return, the Northern Dvor visit shows that the
granary received less flour and the participating company sees the sleep fact.
Try it from the ordinary contract board at Северный Двор: accept the offer,
follow the flour, share flour with the boys, then return the sack.

The ordinary-contract state now tracks the unique contract-owned sack through
pickup, company custody and delivery to issuer custody; it is displayed with
the company and retains its original pickup receipt. Sharing flour disables the
full-sack ending. Delivery by another company cannot settle the owner’s cargo.
The owner may withdraw while carrying the sack: the company keeps custody, the
offer stays unavailable, and only that former holder can return the sack to
the issuer. That return ends the offer without a reward. Old ordinary saves
without the cargo field still load as having no cargo.
Wrong-place or missing-evidence commands leave state unchanged and can be
retried after travelling or recording the required clue. Withdrawal before
pickup reopens the offer; withdrawal while carrying keeps the sack with that
company and exposes its unpaid return action at the issuer. The approved
late/missed-deadline outcome was still pending at this checkpoint. The later
accepted one-day deadline and its implementation are recorded below.
The accepted clocks define Campaign Day as 1,000 ticks and visual DAY/NIGHT as
600/300 seconds; they do not define an evening boundary or ordinary-contract
expiry. Owner decision on the intended deadline rule is pending.

Focused game-core, server projection and web consumer tests passed (28/28).
Game-core, protocol and testkit builds and server typecheck passed. Web
typecheck is blocked by four existing `EquipmentTrader.tsx` DTO errors
(`publicRevision` and `interruptsLearning`). Normal in-game playthrough and
player acceptance are NOT_RUN; broader player acceptance is NOT_MEASURED. This
slice is LOCAL; publication and merge are NOT_RUN.

## «Мешок у дороги» deadline decision and implementation — 2026-11-16

Owner decision: the company has one Campaign Day, exactly 1,000 ticks, from
acceptance. For acceptance at tick `A`, pickup and paid delivery are allowed
only in `[A, A + 1000)`. The exact deadline tick is expired: a late pickup or
delivery closes no reward path. This supersedes the earlier pending note. The
contract UI replaces “before evening” with one day from acceptance and shows
expiry without payment.

After expiry, a sack already in company custody stays with that same holder.
The holder can still return it to Ерёма at Северный Двор without payment; no
expiry path deletes or teleports cargo. Existing command receipts still replay
the original accepted response before evaluating current time. Code-path review
confirmed this ordering is unchanged; exact replay after expiry was not runtime
tested because PostgreSQL integration was NOT_RUN.

The deadline and acceptance tick are frozen in accepted terms. Older accepted
snapshots recover their deadline from the existing acceptance fact; no guessed
wall time or migration is used. If that fact is absent, the legacy snapshot
retains its prior terms. Core boundary tests cover pickup and delivery at the
exclusive deadline, successful delivery one tick before it, unpaid cargo return
after expiry and legacy-term reconstruction. Focused core, server projection
and web contract tests passed 30/30; game-core/protocol builds and server
typecheck pass. Web
typecheck remains blocked by the four pre-existing `EquipmentTrader.tsx` DTO
errors. PostgreSQL integration and native playthrough: NOT_RUN; player
acceptance: NOT_MEASURED. This slice is LOCAL; publication and merge are NOT_RUN.

### «Голос из-под пола» — implementation result, 2026-11-16

**Player goal:** free Василиса's husband Остап from the cellar under the old
mill and bring him alive to Тихая Гать.

**Normal path implemented:** after a company redeems «Знамя Харитона Обуха»,
Василиса's RESCUE offer appears in Тихая Гать. At the mill, the company records
the cellar and beast-track observations, defeats the existing mill-beast hunt,
releases Остап into the contract's custody, travels back with the field party,
and delivers him to Василиса. The delivery pays 120 crowns from her finite
120-crown contract purse. The ordinary RESCUE profile saves observations,
custody and delivery; the existing mill hunt supplies the beast's real terminal
state and its route transport.

**Quiet descent implemented:** at the contract's Тихая Гать offer, the company
can buy one lantern, rope and support-board kit for 15 crowns. Stock is finite:
two kits per world. The purchase debits the company wallet, transfers the kit to
party supplies, updates shared stock and records a receipt and audit event in
the ordinary command transaction. At the mill, after recording both
observations and defeating the existing beast hunt, the company can use the kit
to release Остап quietly. The item is consumed into a saved tombstone when he
enters contract custody. The original beast-first release remains available.

**Failure/retry and saved outcome:** a purchase fails without partial changes if
the party lacks funds, supply capacity or stock; the ordinary command receipt
protects accepted purchases and steps from duplicate execution. The quiet release
requires the purchase fact and an owned, unconsumed kit. The accepted contract
version is v2; accepted v1 saves retain their original terms and dangerous-route
eligibility. Migration 0031 allows rollback from untouched genesis stock and
refuses to drop stock, price, revision or cash changed by purchases. Both endings
preserve the owner contract, custody, hunt outcome and payment. The simplest try
is to present the banner proof, buy the kit at Тихая Гать, complete the existing
mill-beast hunt, choose either release step, then deliver Остап.

Focused game-core, protocol and server builds passed; server typecheck passed;
focused game-core, server and web tests passed (30/30); the isolated PostgreSQL
purchase/release/delivery integration case passed (1/1), using the integration
clone harness; static migration checks, Russian text checker (0 issues),
formatting and `git diff --check` passed.
The web typecheck reports the four existing `EquipmentTrader.tsx` DTO mismatches
recorded above. Native playthrough and player acceptance are NOT_RUN /
NOT_MEASURED. This slice is LOCAL; publication and merge are NOT_RUN.

Rollback follow-up (2026-11-16): the 0031 guard passed an empty down/up cycle
and refused rollback after a populated one-purchase stock/cash fixture, retaining
the row and applied migration record. The migration test ran on the disposable
per-file integration clone; no source database was migrated.

## T032 roadside rescue — 2026-11-16

Implemented approved `ci.m1.man-by-road.01` as a one-company RESCUE offer from
Агафья. The offer is available only while she remains in Березняке; the normal
board and authoritative command both close it after a saved accusation and
7,000 campaign ticks. A truth report or no foul-well result leaves her available.
The roadside scene has no new world site: it uses the first outward station on
the existing Bereznyak approach road, at painted-map fp `(-2548, 1127)` with a
128-fp radius on the retained atlas edition. An active company sees its target
marker on the painted map and can send the normal movement command there.

At the target, the player chooses either to take Sidor into on-foot custody or
return to Агафья for the single stretcher tracked by this contract before going
back to fetch him. The fetched source is a one-use fact in the unique world
contract; helper companies are disabled so they cannot duplicate that source.
On foot, the party must record the roadside rest and wait at least 300 campaign
ticks before continuing. On either route, Sidor remains in the party's canonical
contract custody. If Агафья is still in Березняке, delivery to her pays at most
the 25 crowns in his seeded wallet. If her exile matures while the rescue is
active, delivery to the village completes without payment and releases Sidor
from custody; the scene does not claim that anyone treats or houses him. Offers
disappear and ACCEPT is rejected after the exile, while an accepted rescue
remains finishable. Custody stores `ON_FOOT` or `STRETCHER`, which the ordinary
movement adapter uses for the route's travel burden and food; all company-scoped
custody remains in guest food loads even when a travel mode is not assigned.
Reward, rest duration and one-stretcher availability are trial values, not a
balance acceptance. The approved Russian brief and findings remain in
[the manuscript](../wiki/economy-quests/m1-quest-texts.md#человек-на-обочине).

Owner decision 2026-11-16: after exile matures, an already accepted rescue can
finish by delivering Sidor alive to Березняк without reward. No new failure
ending is inferred, and custody stays with the company until delivery.

PostgreSQL integration follow-up — 2026-11-16: the single-file isolated
integration test passed 1/1. It accepts the rescue, finds Sidor at the painted
road target, records living on-foot custody and the roadside rest, advances the
campaign until Агафья is exiled, and delivers Sidor to Березняк without payment.
After server reload, the owner still sees completion with `NO_PAYOUT`; replaying
the exact delivery command returns the original receipt, and another company
does not see the private finding text. The journey exposed a coordinate-edition
mix-up in the standing-position adapter: the retained painted-map position was
being reported in the continuous-world edition. The adapter now keeps the
position's matching region edition. The same journey found that the board chose
a payout policy from the first fact in the terminal event; the shared
`living-rescue` fact could point to its earlier non-completing step. The
projection now identifies the completing step from that company's recorded
facts and the exact outcome event, preserving the accepted profile's output
order. The owner accepted the unpaid-delivery rule on 2026-11-16. Normal
in-game play and broader M1 acceptance remain NOT_RUN.

The early game-core/protocol commit is `8841f9c1779f5e48170712aaeafdfda8862b8ac6`;
the foul-well shared dependency is `54290b29`. Game-core and protocol builds
and testkit build, server and web typechecks pass. Focused game-core, server,
foul-well and map-visit tests pass 27/27 across four files. Movement burden
integration, PostgreSQL, browser/native play and owner acceptance are NOT_RUN.
This slice is LOCAL and does not close T032 or M1 acceptance yet.

### Rescue integration checks — 2026-11-16

Integrated the quiet mill rescue and roadside rescue into the retained M1
checkout. Preserved cargo deadlines, unpaid person return after withdrawal,
delayed Prokop disclosure and the current tick as the seventh projection
argument. Sidor branches reuse the existing unavailable-step response for
mutually exclusive findings. The owner-approved exile ending delivers living
Sidor to Bereznyak without reward and retains custody until delivery.

Parent checks passed 42 focused tests across ordinary transitions, projection,
well consequences and meeting points. Mill rescue purchase/delivery and guarded
0031 rollback passed 2/2 on disposable PostgreSQL databases, both disposed.
Migration 0031 was applied to the owned local stand. Native rescue play remains
NOT_RUN and T032 remains open. LOCAL.

## «Чьи волки» checkpoint — 2026-11-16

Implemented `ci.m1.whose-wolves.01` as one finite HUNT offer with six wolves
and an 80-crown issuer wallet. The owner can record the two ordered findings at
Тихая Гать. Before any encounter, the company can return to Кондрат and expose
Ефим; that rejects the reward and binds one later Кондрат offer refusal to the
same company. The refusal now runs through the ordinary-contract ACCEPT command,
stores its exact receipt with the denied instance atomically, and hides that
offer only from the affected company. Its denied instance ID stays recorded, so
a fresh ACCEPT command cannot bypass that refusal. Killing the pack settles
`PACK_KILLED` only with the actual pelt presentation and payment transaction.
The public raid fact materializes on a read at or after 7,000 campaign ticks.
Findings and the refused offer instance remain company-private.

The owner approved the revised Efim line and a 25% travel-time reduction from
Тихая Гать to Северный Двор. A pure guide-entitlement accessor binds the effect
to the informed company, that direction and the saved exposure event. The
movement-plan consumer and finite stacking profiles are being integrated by
the movement slice; guide travel is not yet player-verified.

The HUNT screen now offers clue inspection, the issuer report choice and
branch feedback. Text check: 0 issues. The canonical finding reader now stores
only its three persisted fields; its regression checks saved-state roundtrip.
Focused game-core, HUNT and contract-board tests passed (31). Game-core,
protocol and server typechecks passed. Web typecheck still reports
the four existing `EquipmentTrader.tsx` DTO errors. A PostgreSQL endpoint case
passed 1/1 on the per-file isolated database harness, covering ordered private
findings, report replay, the later ordinary offer, receipt replay, no payout,
retry rejection, saved denial and the other company's view; the harness disposed
the database after the test. The Russian text checker reported 0 issues for the
contract board. Prettier, scoped ESLint and `git diff --check` passed; the
migration guard is NOT_RUN because no migration changed in this follow-up.
Normal playthrough and player acceptance are NOT_RUN; enjoyment is NOT_MEASURED.
This slice is LOCAL; publication and merge are NOT_RUN.

## «Девочка в синем платке» checkpoint — 2026-11-16

Implemented `ci.m1.stretcher-and-sword.01` with the approved two outcomes. Both
deliver Настя to Пелагея and record Кондрат’s 90-crown payment as her debt.
Carrying Лука uses stretcher travel; carrying Настя alone keeps normal pace.
Custody guests add food demand against company stock. Continuous movement plan
version 4 stores the finite custody modes and exact source for any route guide;
the trial scales are on-foot ×1.25, stretcher ×1.5 and guide ×0.75. They
multiply over cumulative route timing,
so old saved plans retain their original timing. The guide is applied only to
the company and Тихая Гать → Северный Двор trip that earned it.

After carrying Лука, the owning company can observe his camp offer in Северный
Двор after 3,000 campaign ticks; the offer appears only for that company and the
server rechecks the saved observation when it is hired. Taking only Настя leaves
Лука at the ford. His death appears only after that company inspects the return
road. The return report separates the choice from the later death observation and
recruit offer, with each result scoped to its company.

Game-core and protocol builds, testkit build, and server and web typechecks
passed. Focused movement-timing, guest-food-demand, return-report and contract
board tests passed (60 tests across six files). Browser playthrough, PostgreSQL integration, and
native player acceptance are NOT_RUN; enjoyment is NOT_MEASURED. This slice is
LOCAL; publication and merge are NOT_RUN.

### Playing both Blue Kerchief endings — 2026-11-29

Speak with Пелагея in Северный Двор, take her request and search the road
from Каменный Брод. Hear Лука before deciding whom to take. If carrying
both, place Настя on the stretcher as well. Return to Северный Двор and
hand over everyone taken into custody. Each ending pays 90 crowns for
returning Настя alive. An unavailable step keeps the accepted evidence
and can be retried at the correct place. Reopening the journal should
show the saved custody or completed delivery. Compare travel time and
food on the same journey, then look for Лука at the camp after three days
or inspect the return road, depending on the decision.

Chrome at 1440 × 900 covered both choices in separate disposable PostgreSQL
worlds. The contract names both travellers and shows their daily food cost and
the company’s stock before the decision. The player critic recognised the
delayed finding as Luka's death and asked for stronger stakes at the choice.
The choice now says that the wounded Luka will stay at the ford if the company
takes only Настя. A saved painted-atlas journey stays
visible after reloading in transit and opens the destination when the company
arrives. On identical endpoints the saved route lasted 508.211 seconds with
Настя alone and 1,143.474 seconds with both on stretchers. The plan adds one or
two guests to travel food accounting. This run did not cross a whole-ration
boundary on that leg.

Both endings paid 90 crowns once. When carrying both, handing over Настя kept
Лука in custody and payment followed his delivery. Exact retries returned the
same result without another payment. With Настя alone, the completed journal
omits the unused stretcher steps. The company first sees that Лука died when it
inspects the return road. The finding and return report both name him and state
what the company found. In the other ending Лука's private offer became visible
at the camp only after the three-day delay and a visit to the campfire. Hiring
charged 50 crowns, displayed 10 crowns per day and put Лука in the roster.
The other company could not see the offer.

Passed 70 focused tests, server and web typechecks, scoped ESLint, formatting
and the Russian text checker. Owner acceptance is NOT_RUN. Published in draft
[PR 448](https://github.com/Vovanostm/warwrit/pull/448).

### Legacy movement-plan compatibility — 2026-11-16

Fixed persisted plan dispatch so version 4 uses `navigationVersion` to select
its geometry: modifier-bearing legacy plans without navigation metadata retain
legacy span timing and interpolation, while `polygon-v1` plans retain exact
geometry. Server route loading now validates exact geometry against the same
metadata instead of assuming every version 4 plan is exact. Added a JSON
roundtrip regression for a modified legacy plan, including its scaled duration
and an intermediate position. The focused atlas movement test passed (7 tests);
game-core typecheck, server typecheck, scoped Prettier and `git diff --check`
passed. Browser playthrough, PostgreSQL integration and player acceptance are
NOT_RUN. This compatibility fix is LOCAL; publication and merge are NOT_RUN.

### Combined quest integration — 2026-11-16

Integrated «Чьи волки», «Девочка в синем платке» and guard service with the
ordinary rescue/cargo paths. The combined catalogue check exposed an absent
whose-wolves manifest binding. Added its definition, observation/proof/report
sources and scene for the existing killed/spared outcomes. Preserved the
current cargo/custody return policy, seventh current-tick projection argument,
terrain goals and quiet-descent stock projection. Removed one duplicate UI
blocker case and retained grammatical hunt guidance.

Game-core/protocol builds and server/web typechecks passed after updating the
guard-service test fixture for the existing care-pool argument. Focused combined
checks passed 91/92 initially, with one letter-case expectation then corrected
and the affected 17-test file passing. The subsequent catalogue/ordinary/UI
run passed 50/50, and food/return-report checks passed 41/41. Migration 0032
was applied to the owned stand. Native combined quests and full T032
acceptance remain NOT_RUN. LOCAL.

### Web build dependency — 2026-11-16

The ordinary hunt UI imports public game-core constants. Added the existing
workspace package as an explicit web dependency, so recursive production builds
wait for its declarations instead of racing their generation. Regenerated the
single pnpm lockfile with the owning package manager in offline mode. Web
typecheck passed. The independent release rehearsal owns the full build result.
LOCAL.

### Moral choice return reports — 2026-11-16

Added company-scoped return-report projections for «Чьи волки» and «Грязный
колодец». The report reads the saved terminal choice; it includes the wolf raid
only from its persisted `raidAtTick`, and reports Агафья’s exile only after the
saved accusation’s seven-day delay. Outcome identities survive cursor reloads,
so acknowledged choices and delayed phases are not repeated. The report does not
infer another company’s outcome or expose Ефим’s private findings.

Focused return-report tests passed 12/12 and web return-report tests passed
22/22; server, web and protocol typechecks passed after rebuilding game-core and
protocol. Native play and player acceptance remain NOT_RUN. The four branch
rows, current PostgreSQL evidence and remaining checks are tracked below. LOCAL.

### T035 moral-branch consequence matrix — 2026-11-16

This records branch evidence, not completion of T035, the twenty-quest matrix,
art acceptance or M1 player acceptance. “Unit/code” names the saved rule and
focused local evidence; PostgreSQL checks exercise isolated server/database
paths. None of these checks demonstrates the full normal player journey.

| Quest branch                                      | Saved consequence and later observation                                                                                                      | Unit/code evidence                                                                                                                                         | PostgreSQL evidence run                                                                                                                                                                                                                                                                                        | Still not demonstrated                                                                          |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| «Чьи волки» — kill the pack                       | Северный Двор pays; the saved raid on Тихая Гать matures at 10,000 ticks and enters the owner’s return report.                               | `whose-wolves.ts` and `return-report.ts`; focused core raid-delay and report projection tests.                                                             | `whose-wolves.integration.test.ts`: “refuses Kondrat’s next ordinary offer once, replays exactly, and keeps the refusal private”, 1/1. `return-report.integration.test.ts`: kill and Foul Well accusation, no delayed facts at 9,999, raid/exile at 10,000, stable re-read and acknowledgements, 1/1.          | Full in-game bounty presentation, raid scene/atlas observation and normal re-entry.             |
| «Чьи волки» — spare and expose the herder         | No bounty; Северный Двор refuses its next offer once; only the informed company receives the shorter guide from Тихая Гать to Северный Двор. | `whose-wolves.ts`; focused core tests for private findings, refusal binding and route-specific guide; report projection/privacy tests.                     | `whose-wolves.integration.test.ts`: “refuses Kondrat’s next ordinary offer once, replays exactly, and keeps the refusal private”, 1/1.                                                                                                                                                                         | Full dialogue choice, later board refusal, guide display and travel-time change in native play. |
| «Обход, которого не было» — hand over the sack    | Прокоп takes custody and the camp is removed after 2,000 ticks.                                                                              | `empty-watch.ts` and return-report projection; focused delayed-fact and company-scope tests.                                                               | `ordinary.light-sack.integration.test.ts`: the existing delayed-ford board case now also seeds handover and checks camp PRESENT at 1,999 ticks, REMOVED at 2,000, 1/1.                                                                                                                                         | Full camp disappearance in the normal world path and combined re-entry.                         |
| «Обход, которого не было» — destroy the proof     | Camp remains; only after 3,000 ticks and local observation does the return report reveal Прокоп’s ford fact.                                 | `empty-watch.ts` and return-report projection; focused delay, local-observation and report tests.                                                          | `ordinary.light-sack.integration.test.ts`: “reveals the delayed ford only on a local post-delay read and grants its marker privately”, 1/1; `return-report.integration.test.ts`: proof-destroyed report/cursor case, 1/1.                                                                                      | Full observed ford/route benefit in the native world path and combined re-entry.                |
| «Девочка в синем платке» — carry Luka with Nastya | Luka is rescued; after 3,000 ticks the company receives the saved recruitment offer.                                                         | `ordinary.ts`, `recruitment.ts` and `return-report.ts`; focused report test `reports the blue-kerchief choice and delayed Luka offer only to its company`. | `return-report.integration.test.ts`: seeded rescue terminal at 11,000, no offer at 13,999, then real `inspect-luka-at-camp` at 14,000 produces the saved fact and owner report, 1/1.                                                                                                                           | Full burden, ration, rescue journey and normal re-entry behavior in native play.                |
| «Девочка в синем платке» — take only Nastya       | Luka’s death is saved and reported only after inspection of the return road.                                                                 | `ordinary.ts` and `return-report.ts`; focused company-scoped death observation test.                                                                       | `return-report.integration.test.ts`: seeded only-Nastya terminal at 15,000; no death fact in its report; real `inspect-return-road` at Каменный Брод at 15,001 persists and reports the observation, 1/1.                                                                                                      | Full rescue journey, death scene and normal re-entry behavior in native play.                   |
| «Грязный колодец» — tell the truth                | Агафья stays; only the truth-telling company pays double for chapel care.                                                                    | `foul-well-state.ts` and `return-report.ts`; focused price-scope, seven-day delay and report projection tests.                                             | `executor.integration.test.ts`: “charges chapel care to the right company, credits its shared ledger, replays once and rolls back atomically”, 1/1; return-report regression covered accusation only, 1/1.                                                                                                     | Full dialogue, chapel purchase and normal re-entry behavior in native play.                     |
| «Грязный колодец» — accuse Агафью                 | Reward is paid; after 7,000 ticks Агафья is exiled and removed from herbalist stock; the report shows exile only after maturity.             | `foul-well-state.ts` and `return-report.ts`; focused stock-removal, delay and report-phase tests.                                                          | `executor.integration.test.ts`: “sells finite herbalist stock, preserves exact retries and removes the remaining stock after exile”, 1/1; return-report regression paired accusation with wolf kill, withheld exile at 9,999 and reported it at 10,000, then verified stable re-read and acknowledgement, 1/1. | Full accusation/reward in native play and the ordinary combined return/re-entry path.           |

The report regression initially failed with HTTP 500 because the cursor builder
used the Empty Watch or Stretcher source event ID for every contract outcome.
`return-report.ts` now resolves the saved source ID by contract instance and,
for Stretcher, by its terminal outcome or matching fact. A missing source ID
fails closed before the report cursor advances. The focused PostgreSQL rerun passed and disposed its isolated clone. Other
isolated runs were Whose Wolves issuer refusal/replay/privacy (1/1), Empty Watch
delayed ford/private marker and handover camp-removal boundary (1/1), and Foul
Well chapel price/company scope plus finite herbalist stock/exile (2/2). The
source database was not used by the tests.

The PostgreSQL scenarios seed the saved Empty Watch and Stretcher terminal
states; they check board/report consumers at their due ticks and execute the two
post-completion Stretcher observation commands. They do not exercise the full
search, rescue, handover, reward or travel journeys in native play. T035’s other
twenty-quest consequences, art and native acceptance remain open.

### Trophy art integration — 2026-11-16

LOCAL. The two existing proof definitions `beast-claw-trophy` and
`raider-standard-trophy` now have separate transparent 1254×1254 PNGs and
original generation prompts beside them in `assets/art/m1/trophies/`. Both
images were generated with the built-in image tool, inspected against the
selected graphic-novel references and registered in the manifest. The references
were inspected locally; their pixels were not supplied to the generation tool.
Claw shape, cloth colour and staff construction are production interpretations.
The standard has no invented emblem. Owner visual acceptance is pending.

`TrophyArt` renders known company holdings and public accepted hunt targets or
an already held proof. Unregistered items retain the existing fallback. The
claw's visible label is now «Коготь зверя». Four settlement paintings have their
existing code consumers recorded in the manifest. The art-use matrix therefore
has four backgrounds, six portraits, two trophy illustrations and three enemy
archetypes with code consumers. Count and integration do not establish visual
acceptance or the complete twenty-quest consequence journey.

Focused trophy/issuer regressions passed 7/7, web typecheck, scoped ESLint and
content validation passed on the author tree. Touched TS/CSS formatting passed.
The manifest's existing baseline formatting check fails and its established
format was retained. Native source-continuation inspection loaded both images at 64×64 CSS pixels.
The known claw appears beside «Коготь зверя» in the company inventory; the
accepted banner target appears beside «Принесите знамя налётчиков». The parent
inspected both captures in `output/playwright/m1-trophy-*-native-20261116.png`.
The final focused issuer/trophy rerun passed 7/7 and web typecheck passed. Night
inspection and owner visual acceptance remain open. T035 retains its remaining
consequence, scene and acceptance criteria.

### T032 completion and saved Savva outcome — 2026-11-16

COMPLETED / LOCAL for T032. All eleven approved manuscripts are connected to
canonical instance IDs, existing templates, ordinary server commands and Russian
player-facing consumers. Their offer dependencies, trial reward/resource/time
parameters and saved outcomes are recorded in the owning sections above. T031
continues its original-contract/scene matrix, and T035 continues paired world
consequences, art and full combined scene checks. Their unfinished criteria do
not expand T032 into another complete native twenty-quest acceptance gate.

The final narrow evidence gap was a retained terminal outcome for
`ci.m1.not-one-pack.01`. The existing real PostgreSQL wolf JOIN/terminal case now
also runs the Savva profile through actual admission and combat commands. After
terminal application, it asserts the exact saved proof item, source, encounter
and terminal revision, then reloads the saved aggregates and checks once-only effects. Both
original Wolf Trail QA clock offsets remain in this case. The original distinct
concurrent JOIN/retreat/proof/reward regression is preserved without changes.
The four selected PostgreSQL cases passed, 26 unrelated cases were skipped and
the disposable clone was disposed. This is adapter/persistence evidence from a
deterministic test scenario; the full native Savva hunt remains open under T035.

The approved original prose remains the text source. The extra accepted Sidor
exile outcome follows the owner's delivery-without-reward decision, with its
additional scene prose retaining the separately recorded draft status. No owner
visual or full M1 acceptance is inferred from this implementation completion.

### Active generation constraint correction — 2026-11-16

LOCAL. Both active style profiles still prohibited franchise copying despite
the owner's 2026-11-14 permission to copy concepts with adaptation. Their shared
constraints and four embedded example prompts now permit reference concepts,
compositions and designs with changes for Warwrit, require a recorded source
and adaptation, and prohibit unchanged transfer of finished material. The
standalone request examples already bind the authored subject and style without
that blanket prohibition. This updates future generation instructions. Exact
prompts saved with produced assets retain their historical bytes.

Both profile JSON files parse, the six changed constraint strings were checked
for consistency, and the scoped diff passes. No image was generated in this
correction. Night inspection and owner visual acceptance remain open under T035.

### Twenty quest rows and eleven original scenes — 2026-11-16

LOCAL. The selected-twenty table now names each original contract separately,
with its existing instance ID, N05 leaf and narrative scene IDs. The remaining
eleven approved quests retain their stable IDs and B4 remains the separate
ninth quest. The original eight/eleven mapping uses the current finite
[authored derivative](../content/CONTRACTS_M1_DERIVATIVE.md) and
[wiki scene edition](../wiki/m1-spec.md#одиннадцать-повествовательных-сцен).
N05 names all eleven scenes in its existing leaf matrix. This organizes current
accepted definitions; the recorded source-ZIP concordance limitation remains.

T035's eight moral-outcome rows already identify later consumers and PostgreSQL
saved-state observations. These are distinct from full native producer journeys,
which the table continues to mark unrun. No additional requirement for eight
fresh paired browser journeys is introduced here. The original-contract branch
matrix remains under T031/N05; T035 retains remaining consequence/art checks and
full M1 acceptance remains under T036.

### T035 completion — 2026-11-16

COMPLETED / LOCAL on the M1 completion integration. The eight rows in the
[moral-branch matrix](#t035-moral-branch-consequence-matrix--2026-11-16) cover
both outcomes of each approved choice, saved consequences and their named
board, travel, service, recruitment or report consumers. The recorded focused
PostgreSQL checks exercise those consumers, including company scope, maturity
boundaries and receipt replay. The table identifies seeded terminal snapshots
and the full native producer journeys still awaiting acceptance.

The selected-twenty table and the eleven-scene reconciliation above provide the
required content mapping. Asset-use evidence covers four settlement backgrounds
through place-buildings, six issuer portraits through NpcPortrait, and two proof
images through TrophyArt. The three original enemy archetypes have the following
manifest-to-renderer mapping.

| Archetype    | Manifest asset            | Existing render key / consumer |
| ------------ | ------------------------- | ------------------------------ |
| Wolf         | `art.m1.battle.unit-wolf` | `B001` in sprite-art           |
| Human raider | `art.combat.w02.sprite`   | `W02` in sprite-art            |
| Mill beast   | `art.combat.b053.sprite`  | `B053` in sprite-art           |

EncounterPanel uses BattleView and its sprite scene for the campaign consumers.
The registered assets retain their source, licence and adaptation records.
The native daytime proof images were already inspected at their actual 64-pixel
UI size. No concrete missing asset remains in T035's required counts or mapping.

This reconciliation reuses the unchanged source and recorded focused results.
New game/SQL/browser checks for this documentation-only closeout are NOT_RUN.
Night presentation and complete desktop traversal remain T028 work. Native
original-contract production remains T031 work. Human interpretation, aesthetic
judgement and aggregate M1 acceptance remain T036 work. These limits preserve
the historical unrun observations above and keep the complete M1 status open.

### Playing both Empty Watch endings — 2026-11-29

From the ordinary board in Каменный Брод, accept «Обход, которого не было»
from Евсей. He shows the guard's record at the market. The watchhouse is the
next meeting point. Follow the available leads, read Прокоп's warning after
his confession, then either give the sack to Евсей at the market or throw it
into the river from the watchhouse visit. Each action names its destination
and the two final buttons use the approved choice wording.
Once the evidence is complete, the alternatives appear together after the
clues. The board states the payment consequences beside the choices.

The paid ending puts Прокоп in custody and removes the camp after 2,000
ticks. The unpaid ending leaves both in place. After 3,000 ticks the acting
company can learn about the ford locally. Check both in separate disposable
worlds, including the delayed observation and exact payment retry. Reopening
the board should preserve the last established clue or outcome.

Chrome at 1440 × 900 exercised the ordinary company login, travel to
Каменный Брод, offer, five clues, both final commands, then reload and later
observation on two disposable PostgreSQL worlds. QA time commands advanced
travel and the consequence delays. The first pass exposed a wrong destination
label and a generic completion button that could throw the sack into the
river. The ordinary-player critic also read the two numbered endings as
successive objectives. The corrected choice shows the payment terms beside
the two actions, after the approved warning by Прокоп.

The paid branch raised the company's treasury from 800 to 865 crowns. The
issuer's reserve fell from 130 to 65. Прокоп stayed in custody and the return
report recorded the camp's removal after two days. The unpaid branch kept
the treasury at 800, Прокоп on duty and the camp present. After three days the
return report and local board showed Прокоп's disclosure. The company saw an
approximate ford marker on its atlas. A second company at Каменный Брод saw
the public camp outcome and had neither the testimony nor the marker.
Exact retries returned the same response and kept both balances unchanged.

Twenty-two focused web tests, web types, ESLint and formatting passed.
The old ford remains an approximate marker. Travel through it and owner
acceptance are NOT_RUN. This check covers the Empty Watch pair on the quest
candidate, with the other moral choices and the full M1 matrix still open.
Published as draft [PR 448](https://github.com/Vovanostm/warwrit/pull/448)
against the existing quest candidate.
