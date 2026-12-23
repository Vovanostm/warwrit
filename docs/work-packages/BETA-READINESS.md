# Warwrit closed beta readiness

**2026-12-20 · Local campaign assembled · Stage 5 in progress · Invitations on hold**

The [public test plan](PUBLIC-TEST.md) owns the current order of work and the
decisions before invitations. The [release plan](../engineering/NEXT_SESSION_HANDOFF.md)
keeps the longer path to a complete private release.
This checklist owns beta results.

Can a new player lead the same company through two contracts,
explain what changed and want to come back
tomorrow without a developer talking them through it?

Plan for a small, invitation-only desktop test of persistent M1. This is a
proposed test format. The owner chooses the cohort, hosting, support window
and save policy before invitations. Publication, merges, deployment, paid
resources and contact with testers require separate authority.

**Next deliverable.** See the [public test plan](PUBLIC-TEST.md#4-work-before-invitations).
Offline recovery is [built](M1-SUPPLIES.md#recovery-after-hunger--23-december-2026)
and awaits approval. Keep the [two-payment run](#candidate-f1e951fd--20-december-2026) and
[verified sheepfold rematch](M1-CAMPAIGN-BATTLE.md#leave-room-to-act-at-the-sheepfold)
separate. In the pilot compare the
[guided first job](#from-the-bag-to-the-ford) with an uncoached first order.
The company in the guided run completed [the rescue](M1-QUESTS.md#from-the-granary-to-the-rescue).
[Passenger food](M1-SUPPLIES.md#feeding-rescued-travellers) was verified
on a copy with both travellers. Repeat the
bridge crossing without coaching and compare both companies' observations.
[Local access recovery](../engineering/ID01-IDENTITY.md) has evidence.
Provider recovery and the invitation path still require an owner decision.
[First battle transfers](#reuse-the-drawing-under-the-pointer) now include the campaign.
The [second departure](../engineering/WLC_08_ACCEPTANCE.md#second-departure-and-care)
and separate treatment checks are recorded.
Preserve the two loss worlds and keep natural time separate from historical QA runs.
The [campaign depth plan](CAMPAIGN-DEPTH.md#1-two-paid-jobs-with-one-company)
separates the first pilot from longer experiments.

[30 acceptance traces](../engineering/BETA-TRACES.md) connect each review
finding to its retest, evidence and numbered work here. Caravan escorts
remain deferred under the current M1 scope.
This page owns progress. The [player review](../engineering/PLAYER_REVIEW_2026-12-16.md#acceptance-scorecard)
owns the original scores and full-credit tests.

## What we have

| Local evidence                                                                     | What it establishes                                                                                                                                                                                 | What remains open                                                                                             |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [WLC-08](../engineering/WLC_08_ACCEPTANCE.md) and [N01](m1-next/01-integration.md) | Earlier ordinary co-op, one payout, rest, payroll, next acceptance and restart. A separate new save survived restore and migrations through 0025. Some time checks used QA acceleration.            | The combined route and upgrade on the beta build, including natural elapsed time.                             |
| Local main `7fe4f808` over `0890cb63`                                              | [December cleanup](../engineering/LEGACY_INVENTORY.md#local-project-cleanup--2026-12-01) already removed historical exports and captures. The architecture checker passes on this base.             | Preserve cleanup through integration. This checkout lacks the assembled campaign.                             |
| Local #455 tip `ecd85e7b`, branch `codex/painted-release-candidate-20261130`       | Contains 20 quest IDs, V6 campaign battles and migrations 0026–0032. Its WLC-08 records earlier ordinary victory, 80-crown turn-in, training, restart, recovery and withdrawal across several runs. | Architecture check fails. No single final-build playthrough or full device result follows from these records. |
| Separate #450 tip `ea14f388`                                                       | Records the original contract matrix including the living mill rescue, and both outcomes of three moral quests.                                                                                     | Confirm which behavior and evidence carry over to the painted campaign.                                       |

Read branch-specific evidence locally with
`git show ecd85e7b:docs/engineering/WLC_08_ACCEPTANCE.md`,
`git show ecd85e7b:docs/work-packages/M1-CAMPAIGN-BATTLE.md` and
`git show ea14f388:docs/work-packages/m1-next/05-contracts.md`.
These are dated snapshots. Use the [selected twenty](M1-QUESTS.md#selected-twenty--owner-decision-2026-11-13)
and the [M1 specification](../wiki/m1-spec.md) for scope. Keep the original
eight inside the twenty. The missing original source archive remains a
limitation. Preserve approved local decisions and record any unresolved rule.

## How to run the plan

One integration owner maintains the candidate. A feature owner fixes one
observable failure per change and records the revision, action, saved result
and remaining gap in the linked task. Check a box here only after its result
is demonstrated. Reuse unchanged evidence and repeat affected paths after
fixes. Keep failures, skipped checks (`NOT_RUN`) and absent measurements
(`NOT_MEASURED`) distinct. CI is advisory.

| Stage                                                                   | Start when                                           | Responsible role               | Evidence to hand over                                                   |
| ----------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------- |
| [1. Assemble](#1-assemble-one-candidate)                                | Now                                                  | Integration owner              | Selected revision, content and migration differences, repeatable launch |
| [2. Play](#2-prove-a-reason-to-return)                                  | Stage 1 build launches                               | Campaign owner                 | One continuous company history and one independent adverse outcome      |
| [3. Architecture](#3-finish-the-architecture-around-that-route)         | Affected stage 2 actions are recorded                | Package owners                 | Dependency check and matching behavior before and after each change     |
| [4. Cleanup](#4-remove-waste-safely)                                    | Relevant callers and baseline are known              | Build and asset owners         | Removal list, recovery revision and measured effect                     |
| [5. Player experience](#5-finish-content-and-polish-the-player-journey) | First failed action in 2, or a reproducible baseline | Feature owners                 | Fixed journeys, contact and quest results, before and after captures    |
| [6. Failure recovery](#6-protect-progress-under-failure)                | Corresponding flow works, repeat after integration   | Persistence and session owners | Two-client results, exact retries, upgrade and restore rehearsal        |
| [7. Rehearsal](#7-rehearse-the-beta-build)                              | One production build from 1–6                        | Operator                       | Device, capacity and incident record for that build                     |
| [8. Pilot](#8-decide-and-run-the-closed-test)                           | Rehearsal results ready for owner review             | Owner and observer             | Decision, then authorized first session and next-day observations       |

### Definition of done for one task

1. Reproduce the problem or record the missing behavior. Identify the owning
   rule, affected consumer and smallest player-visible improvement. Resolve
   new product rules in the owning specification before implementing them.
2. Verify the intended result, the most relevant refusal or interruption,
   and what persists on return. For structural work replay the affected action
   against the baseline. Use isolated SQL for persistent changes.
3. Add the [trace record](../engineering/BETA-TRACES.md#record-a-run) to the
   owning task. Link the revision, checks and remaining gaps. Close a box only
   for demonstrated scope. Carry any narrower result forward explicitly.
4. On failure, preserve the original save and failed trace, fix the first
   broken step and repeat from that checkpoint through its next consumer.
   Reopen affected passes if code, content, schema or runtime changes the result.

**Priority.** Protect saves, private information, ownership and money first.
Next unblock entry, the first two payments and recovery. Tackle road decisions,
combat clarity and campaign variety before optional polish. Work on an
independent task can continue while another needs a product decision.
Run the complete stage 2 journey again on the final candidate before stage 7.

**Decision points.** Local login and equipment work can start while the owner
chooses the invitation provider and recovery channel. Keep the provider test
open until that choice is exercised. Sightings and map readability can proceed
while contact and offline rules are settled. Before invitations, record the
included tasks, deferred rows and reasons, measured capacity and save policy.
Keep the wider M1 obligations visible if the pilot tests a smaller scope.

## 1. Assemble one candidate

### Local comparison checkpoint · 16 December

Two Sol 6.2 readers checked the following at planning revision `2e5e57aa`.
Reuse the findings while the references match. Compare each side from its
own base with `git diff --name-status --no-renames`.

| Delta                | Observed                                          | Integration decision                                                                                                                     |
| -------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `0890cb63..ecd85e7b` | 1,005 candidate paths, 754 added and 251 modified | Compare the assembled campaign, including its ancestors.                                                                                 |
| `0890cb63..7fe4f808` | 99 cleanup paths, 91 deleted and 8 modified       | Keep the deletions. Reconcile `CHANGELOG.md` and `docs/wiki/battlefield-test-maps.md`, the two overlapping paths.                        |
| `7fe4f808..2e5e57aa` | Nine planning paths, three added and six modified | Preserve the beta docs, instructions and local guidance. Only the changelog overlaps the candidate here. Recheck later edits separately. |

Using `HEAD..ecd85e7b` as a replacement patch would restore the 91 deletions
and drop the three new beta documents at that checkpoint.

The three #452-only commits in `git log --name-status ecd85e7b..4b4028c1`
(`d0e3b856`, `e95e7a99`, `4b4028c1`) touch only WLC-08. The candidate's
**Native hunt outcomes** already records Defense, defeat, the separate victory,
payout and training. When reconciling that section, retain Rell's accepted
`defend` and public `unit.defended` against three opponents. Keep the winning
executable `03b929c3` distinct from checkout `4ddad291`. Scope older pending
claims to their runs. The restart reused an authenticated session. A live
retry during active combat remains open.

### Local assembly · 17 December

The live base of #451 was #452. Their local tips split at `da8b67ad`.
The candidate includes #451 (`e5d97edd`), #453 (`c56c911b`), #454 (`c919e286`)
and the later #452 code change `81726318`. Its three remaining #452 differences
are evidence only. Reconciled [both hunt runs](../engineering/WLC_08_ACCEPTANCE.md#native-hunt-outcomes).

Applied the candidate delta from `0890cb63` to `0120f40b` locally. Kept both
changelog histories, the pinned battlefield links and all 91 deletions.
Application, package, script and lockfile contents match `ecd85e7b` at assembly.
The installed catalogue validated all 138 entries. The separate #450 branch
has identical migration files. Keep the candidate's V6 projection and log.
The original smoke check stopped at 0025. Assert the exact new ledger in both directions.
When the server enables campaign storage, a missing report outcome, kit balance
or hunt quest column must make `/health/ready` return 503. Otherwise players
can enter a world unable to load reports, trade or resume a quest. Extend the
existing zero-row probes in `apps/server/src/db/database.ts`. On isolated SQL,
simulate incomplete storage and verify liveness, refusal and recovery without
changing a save, writing a migration or revealing database details.

### What carries over

The Sol quest comparison found the same 14 ordinary, five hunt and one story
IDs at `ea14f388` and `ecd85e7b`. Keep the latter implementations. The table
records source decisions, not 20 new playthroughs. IDs omit `ci.m1.` and `.01`
except for the story. Use the [selected twenty](M1-QUESTS.md#selected-twenty--owner-decision-2026-11-13)
for the approved order.

| Quest                     | What to keep and verify on return                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| raider-standard           | Redeem the source-bound standard for 100. Redemption unlocks the cellar offer.                                                                   |
| wolf-trail                | Renew readiness, recover the leader's pelt and pay 80 once.                                                                                      |
| road-tracks               | Require the bank observation for the 40-crown report.                                                                                            |
| missing-herbs             | Keep the daylight inspection, 40 and the well prerequisite.                                                                                      |
| cellar-rescue             | Preserve living Демьян, surrender eligibility, custody and delivery for 80.                                                                      |
| lost-scout                | Deliver Ивашка to Гордей for 80 after reload.                                                                                                    |
| mill-worker               | Preserve both clues, living Сенька, cleared custody and the 80-crown story prerequisite.                                                         |
| mill-beast                | Require lawful night entry and unique claw redemption for 90.                                                                                    |
| sm.m1.cache-disclosure.01 | Restore [E01 funding and E02 history](M1-STORY-MISSIONS.md#d1--proven-payment). Keep the later E03 and public visitor dialogue.                  |
| whose-wolves              | Present for 80 and a raid after 7,000 ticks, or spare for a private guide and refusal. Keep report-first delivery.                               |
| empty-watch-record        | Hand over for 65 and camp removal or destroy evidence for no pay and a later private ford marker.                                                |
| stretcher-and-sword       | Keep both 90-crown rescues, extra carrying cost and the distinct Лука recruitment or observed death.                                             |
| foul-well                 | Preserve the truthful unpaid care surcharge versus 120 and later public exile.                                                                   |
| dragged-sack              | Keep both outdoor flour choices, retained cargo and the 25-crown return.                                                                         |
| not-one-pack              | Require the second pack's own pelt for 60.                                                                                                       |
| tracks-over-tracks        | Keep both frozen variants and truthful empty report versus 40.                                                                                   |
| light-sack                | Preserve both clue paths to the 25-crown report.                                                                                                 |
| two-receipts              | Keep the restored elder, market and watchhouse visits. Both disclosures pay 60.                                                                  |
| man-by-road               | Keep both carrying choices, 25 on delivery or unpaid outdoor handover after exile.                                                               |
| voice-under-boards        | Keep the 120-crown rescue. V2 quiet release consumes the owned kit after raider clearance. Dangerous and retained V1 routes need the beast dead. |

Preserve the November evidence at `ea14f388` in
`docs/work-packages/m1-next/05-contracts.md` (C07–C09, living mill delivery
revision 5 and unchanged retry) and `docs/work-packages/M1-QUESTS.md` (both
outcomes of Empty Watch, Blue Kerchief and Foul Well). Stage 5 owns missing
entry guidance and native endings. No duplicate quest implementation was ported.

The asset specialist resolved 149 literal paths and matched 377 fighter frames
to 111 source sheets. No active consumer needs a retired path. Keep the sources.
The catalogue omits generated frames and some active painted art. Five legacy
roster entries (W01/02/04/05/08) still cite the replaced consumer. Reconcile
these before stage 4 removals. The production web build passed with a large
entry chunk warning (7,955 kB minified, 1,821 kB gzip).

### Storage and first launch

Keep all seven migration pairs. 0026 retains legacy story timestamps, 0027
adds acknowledgement cursors, 0028 tracks settlement equipment and 0029
adds report outcomes. 0030 seeds herbalist stock, 0031 tracks kit stock
and cash, 0032 stores wolf quest progress. A rollback of 0027 loses cursors.
Even seeded 0030 stock can block downgrade. Use a pre-upgrade backup or
forward repair. Stage 6 still needs the populated 0025 rehearsal.

Keep schema 1 fixture replays, schema 2 for bridges V1–V5 and schema 3 for
V6 with battle state 1. Retain the candidate's envelope check, private grants
and atomic settlement. The old base cannot read schema 3 battles or movement
plan 4. A code-only rollback after new writes is unsafe.

From clean `7d3c102d` (tree `5e6dac6d`), run `pnpm local:play` with local
Docker, Node 24.20.0 and pnpm 11.25.0. Use the normal Dex link and the
[local account](../engineering/LOCAL_DEVELOPMENT.md). Stop the dev processes
and repeat the command in the same checkout. In Chrome 159 at 1440 × 900,
world `world.porechye.atlas-v1` reopened after restart with all 32 migrations.
Company schema 1, commands 2, rules `s02-domain-provisional-0.2`, catalogue
`s02-lifecycle-catalogue-1`, encounter schema 3. Playground was off.
Separate Compose projects isolated losses from subsequent attempts.

The updated smoke passed on disposable SQL. Seven missing-column cases
now fail readiness while liveness stays up. Connection recovery, mill rollback,
story and wolf SQL passed (17 tests total). A PostgreSQL checkpoint delayed
clone disposal beyond 10 seconds. Reran with an extended hook timeout. Two
quest suites needed the testkit build before execution. Server typecheck,
focused lint, 92 asset/database tests and 18 roster/shell tests passed.

### Checklist

- [x] **1.1 Reconcile the branches.** Recheck ancestry and changes against local
      main. Use #455 as the starting point for comparison. Its stack is
      #452 → #451 → #453 → #455, with #454 integrated. Review #451's changed
      base. The three commits unique to #452 at this snapshot touch only
      WLC-08. Compare their Defense and payout records with evidence already
      in #455 and preserve missing details once. Avoid replaying integrated PRs.
- [x] **1.2 Protect both histories.** Compare #450 by quest ID, consequence and
      consumer before porting gaps. Preserve the December removals. Reconcile
      shared edits in the changelog and battlefield wiki. Check that the
      combined asset catalogue resolves and no retired export is required.
- [x] **1.3 Launch from scratch.** Follow the candidate's [local setup](../engineering/LOCAL_DEVELOPMENT.md)
      using pinned Node and pnpm, isolated PostgreSQL, Dex and ports.
      `pnpm local:play` belongs to the candidate. Record the selected commit,
      schema, world, content and replay versions. Sign in normally, create a
      company, restart and reopen it. Keep a second isolated world for losses.

**Definition of done** — Another developer can reproduce the launch and resume
their own company without editing a database or enabling Playground. The
comparison accounts for every quest ID, migration 0026–0032, release asset
and replay change, including the decision to keep, replace or defer each gap.

## 2. Prove a reason to return

[Player review · 16 December](../engineering/PLAYER_REVIEW_2026-12-16.md)
records two local builds, four companies and 30 proposed acceptance checks.
Both hunts paid. The candidate also retained a rescue and a spared pack.
The [17 December runs](../engineering/WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026)
proved a loss and succession, then a separate first payment with exact
request retries and restart. The 2.1 checks span three companies. The
incomplete kit was on Стражи Ивы, the travel refusal on Белая Ива and the
paid route and fog refusal on Соколы. The [second payment](CAMPAIGN-DEPTH.md#paid-company-run) followed on 19 December.
Unaided human comprehension remains open.

- [x] **2.1 First departure.** From ordinary login, name a company, identify
      companions, equip them, buy provisions and find «Волчья тропа» in
      Березняк. Try an incomplete loadout and an unexplored destination.
      The player can tell how to prepare, scout and resume.
- [x] **2.2 First settlement.** Travel, renew readiness if needed, join, give an
      owned order and finish the hunt. Pick up the proof, visit the issuer and
      compare purse, inventory and journal before and after payment. Reload and
      retry the original request. One proof changes hands and the agreed amount
      is paid once.
- [x] **2.3 Second departure.** Treat a genuinely eligible wound with a capable
      provider, check the cost and supplies, rest and settle due wages.
      If treatment is unavailable, verify the explanation and use another
      naturally eligible company for that check. Complete «Пропавший разведчик»
      from Каменный Брод through return and handover. Restart mid-quest and
      after payment. Compare people, custody, location, balance and next action.
      [19 December run](CAMPAIGN-DEPTH.md#paid-company-run) covers both restarts,
      payroll, rest to full health and a dropped handover reply. The party had no treatable wound.
      [Two separate patients](WP-02.4.md#rest-after-a-severe-wound)
      had severe wounds and spent a kit. The solo return used QA time.
- [x] **2.4 A bad outcome.** Withdraw through a legal exit or lose a fight in a
      separate world. Preserve casualties and equipment, deny unearned proof,
      then verify the lawful retry, succession or terminal state. Keep the
      failed world. Record normal time separately from authorized QA advances.

**Definition of done** — [Journey evidence](../engineering/WLC_08_ACCEPTANCE.md) shows one
continuous company through both settlements and re-entry, plus an honest loss
or withdrawal. Match each payment to its source and account for every debit.
Record a natural-time route separately. QA advances can prove state changes
but leave elapsed-time acceptance open.

## 3. Finish the architecture around that route

Keep the [modular monolith](../architecture/0001-modular-monolith.md),
[technology baseline](../architecture/0003-m0-m1-technology-baseline.md) and
[Babylon renderer](../architecture/0006-m1-renderer-babylon.md). The server
authenticates and loads trusted facts. Pure game-core prepares the decision.
PostgreSQL commits all effects and the receipt atomically. Protocol exposes
authorized views to web and Colyseus after commit. Keep replay versions intact.

### Battle and save compatibility

On `f56699b9` the checker still identifies three test files and eight
cycle paths. The previous hunt and server cleanup is [recorded below](#4-remove-waste-safely).
The diagnostics alone establish no crash. Retain the same fighter, pose,
hex distances, legal techniques and stored learning records on re-entry.

1. Put the existing motion cue union with the protocol skill and event
   types. Keep all public exports and wire values. Separate web renderer
   types and catalogue data from their runtime consumers where needed to
   break the return imports. Preserve URLs, anchor points, direction,
   weapon and fallback selection. Check both campaign and lab rendering.
2. Keep geometry and frame checks in web. Use the root test runner for
   comparisons requiring both game-core and web, with real exports on
   both sides. Testkit owns the aggregate fixture and can exercise the
   public reader, which also runs the private finance shape check.
   Preserve empty and populated legacy arrays. No new runtime dependency,
   migration, replay format, command or change to the checker.
3. Run the package checker, types and focused geometry, motion, gallery,
   compatibility, campaign and lab tests. Compare a resumed screen with
   the original. Record gaps separately from the dependency result.

- [x] **3.1 Hunt identifiers.** Remove web → game-core imports from `App.tsx`,
      `FirstHunt.tsx` and `first-hunt-attempt.ts`. Use existing public contract
      IDs from the response or a protocol identifier where a stable default is
      necessary. Keep eligibility and payment on the server. Check first hunt,
      «Чьи волки», account switching and lost-reply recovery with old request keys.
- [x] **3.2 Tests.** Keep client checks on public DTOs. Move cross-package checks
      from `generate-battlefield`, `first-hunt-attempt`, `fighter-frame-coverage`
      and core's `economy-state.compatibility` tests to an allowed consumer
      where necessary. Preserve fixture compatibility and the original assertions.
- [x] **3.3 Server dependencies.** Separate shared hunt state types from gear
      validation. Remove the guard service's dependency on company routes for
      its options. Keep route registration outside command execution. Verify
      ordinary hunt settlement, guard admission and deceased wage retry against
      PostgreSQL with one debit and no effect on refusal.
- [x] **3.4 Battle presentation.** Give shared motion and event DTOs a single
      protocol owner. Separate shared unit, skin and sprite types from the
      loadout, art and presentation consumers. Verify campaign and Lab rendering,
      old replay playback and reconnect with the correct fighter appearance.

**Definition of done** — Run `pnpm check:architecture`, the affected package typechecks and
focused tests. Resolve these dependency violations without weakening the
checker. Compare the affected actions with stage 2. Keep the current process
and package boundaries unless a measured problem warrants a new ADR.

**Local result · 20 December, over `f56699b9`.** Unchanged checker passed
730 files in five workspaces. Moved the motion union beside the existing
protocol event and skill definitions. The renderer keeps its original
unit type. Skin data and sprite measurements have separate owners.
Root tests compare the gallery against core and protocol skills and the
editor's distance against core for every tile pair. Testkit reads empty
and populated legacy finance arrays through the public aggregate reader.

- 534 focused unit tests and 52 cases in four integration files passed,
  including hunt settlement, authenticated reconnect, guard service,
  deceased wages, Playground isolation and replay. Typechecks for all
  five packages, scoped lint, formatting and production web build passed.
  No dead-code findings. Fallow warned about a workspace without a manifest
  and skipped parent-relative clean scripts. Main chunk 8,050.12 kB,
  1,866.85 kB gzip. Cold load time NOT_MEASURED.
- Chrome 159 showed [the mill](../engineering/evidence/first-job-20261220/arch-replay.jpg)
  after one AI order. Replay matched before and after reload, one receipt.
  V1 replay was checked in tests only. In the campaign, Серые волки kept
  nine equipped items through restart. At the sheepfold [reconnecting](../engineering/evidence/first-job-20261220/arch-live.jpg)
  restored Rell's turn, all three portraits and four wolves. QA advanced
  ten ticks toward dusk. Missed the order deadline during inspection.
  The company lost all three in round six. No manual victory or balance
  inference. The archive retained the deaths. See the [earlier paid hunt](../engineering/WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026).

## 4. Remove waste safely

- [x] **4.1 Map variants.** Trace `GameShell.tsx` selection through painted,
      continuous, legacy travel and WebGL fallback paths. Try a current world,
      an older in-flight route and unavailable WebGL. Keep every reachable
      compatibility path. Remove an alternative only after its last supported
      consumer is gone.
- [x] **4.2 Production payload.** Inspect what ships on first login. The candidate
      records a roughly 7.84 MB minified main chunk, 1.79 MB gzip. Measure cold
      load to usable map, transferred bytes and first battle entry. Defer costly
      optional assets only where the trace shows a benefit. Compare the same
      route and device, including first use after deferral.
- [x] **4.3 Code and assets.** Investigate findings from `pnpm check:dead-code`. Check dynamic
      paths, packers, manifests, editors, licenses, tests, saved versions and
      replay consumers. Delete confirmed orphans in reversible groups. Run
      `pnpm validate:content`, build and open affected scenes. Preserve selected
      art references, migrations, recovery refs, owner saves and evidence.
- [x] **4.4 Workflow.** Keep one ordinary launch instruction, protected tool
      instructions and one owning page per feature. Replace contradictory active
      directions with links. Leave dated evidence in place. Record what was
      removed, why, and any measured change in shipped size or startup time.

**Definition of done** — No unexplained missing assets, broken saves or lost tool entry points.
Stop when remaining candidates have consumers or no demonstrated benefit.

### First map and rendering cost · 20 December 2026

At `a167a12f`, the production login entry includes 2,535 Babylon sources
out of 3,210 in the source map. The painted world uses SVG. Both WebGL
map alternatives and settlement depth enter through GameShell. The
encounter panel checks for an active fight on company entry, even on a
quiet road. Deferring that check risks losing a timed turn.

Web renderer and combat scene owners should import only the Babylon
modules in use, including runtime registrations for picking and textures.
Keep synchronous scene ownership, camera, shaders, fallbacks and recovery.
Keep the existing encounter check. No dependency, protocol, save or asset
change. Compare the same production preview and Chrome viewport with
cache disabled. Check signed-out sign-in availability, close the return
report, select Тихая Гать on the painted map, inspect first settlement
depth and a playable fight. Check failure without WebGL. Separate transfer
from build sizes and map selection from first paint. Revert any saving
that leaves missing visuals, broken input or delayed recovery.

The sheepfold opening also transferred 6,070,877 bytes for three ember
PNGs with no burning hex. Bind a texture when the first matching tile
uses it, retaining the coordinate-based variant, reuse and night tint.
Apply the same rule to generic rubble underneath named obstacles. Check
empty, repeated and mixed variants in the terrain renderer. Keep all
originals and the same scene lifetime. The painted shader skips the
procedural paving branch. Bind the existing dirt texture to its unused
sampler and retain paving for procedural ground. Check an actual field with and
without flames separately from campaign balance.

**Local observations.** On Chrome 159 at 1280 × 720, Vite production
preview, cache disabled, same machine and local server origin. JavaScript
bytes sum completed script resource transfers. Times are three successful
cold navigations per route. Login ended at visible «Войти». Company
entry included closing «Пока вас не было», a visible party and an actual
click on [Тихая Гать](../engineering/evidence/first-map-20261220/bench-lean-map.jpg)
with selected state. Two separate routes exclude time typing credentials.

| Observation                                   |              Before |     Modular imports |
| --------------------------------------------- | ------------------: | ------------------: |
| Sign-in JS, bytes                             |           1,868,126 |             623,605 |
| Sign-in, ms                                   |       273, 174, 165 |         116, 70, 81 |
| Company and map JS, bytes                     |           1,991,107 |             748,025 |
| Selection, ms                                 | 1,958, 1,210, 1,315 | 1,782, 1,196, 1,113 |
| Battle click to visible board, ms, one sample |               1,457 |               1,488 |

Discarded a wrong-origin preview (report POST 403) and a run in which
no report appeared. Company measurements straddle equipping nine items
and dusk. The second world was copied locally before joining. Treat
timings as observations only. The sample does not establish a battle
speedup. Both openings showed four wolves, a 60% [forecast](../engineering/evidence/first-map-20261220/bench-lean-hover.jpg)
and a right-click attack. The second inspection ran past the deadline,
then ended in round-six defeat. Leadership GET 404 cleared the choice
after all three died. No balance conclusion. No automated campaign run.

The modular build transferred 35,369,616 resource bytes during battle
entry. The baseline browser buffer filled at 250 resources, so its
corresponding total is NOT_MEASURED. After the additional terrain change,
an isolated production render of the [quiet field](../engineering/evidence/first-map-20261220/render-quiet.jpg)
requested none of the three ember PNGs, paving or generic rubble. These
five requests accounted for 11,491,995 bytes on the earlier field. The
[fire variant](../engineering/evidence/first-map-20261220/render-fire.jpg)
loaded and drew all three ember images. Campaign measurements follow below. Main chunk 2,288.63 kB, 623.28 kB gzip, 279 Babylon
sources. Vite still warns. 373 focused tests, including the camera with
explicit ground material, lint, formatting, architecture and build passed.
Repeated the four terrain cases after the paving change.

#### Reuse the drawing under the pointer

On `a63d70d5`, a production render of three fighters and two wolves
requested 38 drawings twice. With Chrome caching enabled the second
requests revalidated. With caching disabled they transferred the bodies
again. The scene already keeps each image to draw an outline and read
the alpha mask used for selecting a fighter.

Pass that same image to Babylon when creating the scene's texture.
Keep the original asset URL, mipmaps, transparency and per-scene ownership.
Ordinary ground art still loads by URL. Failure to load a standing figure
must stop entry and allow retry. Missing action drawings still fall back
to the standing figure. Do not retain images across scenes, wait to fetch
attack poses until a timed order, or change the turn clock or saved state.

Compare first render and actual campaign entry with the same cache setting
and equipment. Check requests, the planted feet, outlines, target selection,
motion and a second mount. Report transfer independently of wall time.

**Isolated Chrome check.** A production fixture placed a swordsman, a
spearman, an archer and two wolves on the sheepfold field at 1280 × 720.
The four opening JPEGs matched byte for byte. Across fresh contexts the
asset request count fell from 89 to 51. With cache disabled those requests
transferred 28,400,153 then 16,715,151 bytes. With normal caching they
transferred 16,726,539 then 16,715,151 bytes. Most of the second requests
in the latter case were inexpensive revalidations.

Blocking the wolf drawing stopped the first render. Reloading with the
wolf restored and the sword strike drawing blocked still allowed selecting
the wolf, a lunge, recoil and recovery. No campaign commands in this fixture.

**Campaign check.** Chrome 159, production preview, 1280 × 720, one
local shortcut company with nine equipped items, four disposable copies
of the same accepted contract. Natural dusk. Count completed resource
transfers from «Вступить в бой» to the visible board. The 29 action
drawings are the same in each sample. No quiet field requested embers,
generic rubble or paving.

| Build and cache         | Action requests | Action bytes | Total bytes | Board, ms |
| ----------------------- | --------------: | -----------: | ----------: | --------: |
| `a63d70d5`, disabled    |              58 |   15,509,096 |  27,905,186 |     1,369 |
| Shared images, disabled |              29 |    7,754,548 |  12,475,568 |     1,386 |
| `a63d70d5`, normal      |              58 |    7,763,248 |  12,485,475 |     1,107 |
| Shared images, normal   |              29 |    7,754,548 |  12,617,568 |     1,348 |

Only attribute the action drawing delta to the upload change. The first
sample straddled dusk and included settlement and portrait requests that
other samples did not. Background refreshes varied. Normal-cache total
bytes increased in this sample. No demonstrated speedup. Measurements
precede the separate change to [report timing](M1-CAMPAIGN-BATTLE.md#return-to-the-hunt-after-reconnecting).
The final production build still warns at 2,289.67 kB main JS, 623.55 kB
gzip. No new art or save, replay, activation or combat rule change.

#### Map compatibility

The server returns observer-specific painted cartography in the painted
world and a continuous region elsewhere. GameShell keeps V1 parties,
legacy routes and unfinished route executions on WorldMapCanvas.
Chrome rendered village depth and the painted campaign. In an isolated
old road view at 40% progress the party and route remained visible.
Mouse selection in WebGL and keyboard selection in the SVG fallback
both chose Березняк. This was a renderer fixture, not a restored save.
The continuous hill fixture rendered with working destination labels,
but disabling WebGL left only a reload alert. Keep all three renderers.

#### Choose a destination without a right click

On `e9e2f08f`, Enter or a click on Тихая Гать only selected it.
The next step required a secondary pointer button. In a continuous
world without WebGL the player could not even select the destination.

1. In GameShell, select a site in either current map. Show an explicit
   departure or retarget action in «Путь». Selection spends nothing and
   leaves the active route intact. Confirm with Enter or a click. Keep
   right-click orders and the separate stop, scouting and resume actions.
   Name shortcuts only on the map that actually handles them. Space
   stops on the painted SVG itself, S stops on the continuous map too.
   The legacy route view selects sites and has no immediate right-click order.
2. ContinuousMapCanvas on mount failure offers the intersection of
   named public sites and region anchors. Allow selection only, plus
   retrying the renderer without an order. No invented terrain, map
   coordinates, observer data or change to legacy travel.
3. Use the existing objectiveTravel command with the current edition
   and SITE target. Disable while loading, stale, awaiting location
   refresh or resolving a saved command. Never duplicate the current,
   accepted, halted or approach target. Archived companies cannot move.
   The server owns travel, costs and arrival. Retry the original request
   after a lost reply. Reload restores confirmed movement and drops an
   unconfirmed selection.

Check keyboard and pointer on the painted map, fallback selection and
retry with WebGL unavailable, retarget versus accepted destination,
unknown reply and re-entry. No new transport, time or save semantics.

**Local check.** Two local test companies on fresh PostgreSQL, Chrome
159, 1280 × 720, natural time. Selecting Тихая Гать sent zero orders.
Enter on «Выступить» sent one. Clicking Березняк left the first route
intact through reload. «Сменить цель» sent a second order. After server
restart with WebGL disabled, the [painted map](../engineering/evidence/first-map-20261220/dest-production.jpg)
still showed the accepted route and a different selection. Reload
cleared the selection. Final production preview transferred 623,850
bytes of login JS and 748,290 through company entry. Main chunk
2,289.74 kB, 623.55 kB gzip. Size warning remains.

On the older continuous world, [choosing Березняк](../engineering/evidence/first-map-20261220/dest-fallback.jpg)
and retrying the disabled canvas sent zero orders. Enter sent one.
Reload preserved the [in-flight trip](../engineering/evidence/first-map-20261220/dest-continuous.jpg)
in a WebGL-capable tab and in the list. Arrival opened access to
[Березняк's contracts](../engineering/evidence/first-map-20261220/dest-fallback-visit.jpg).
Continuous world tested in development. Legacy edge travel used the
separate fixture above. No new V1 save migration check. The list
supports named sites only. Combat without WebGL was NOT_RUN.

56 map and movement cases passed, including lost-response recovery,
blocked duplicate orders and retry after mount failure. A party fixture
initially omitted required fields and failed typecheck. Fixed by copying
the existing party. Build, architecture, writing, lint and format passed.
See the [player guide](../wiki/combat-guide.md).

### Source cleanup · 17 December 2026

Start at `5ccdbae3`. Preserve the same player actions, refusal and retry
behavior, public views, saved state and replay. Narrow unused module exports
only after checking the whole tree and manual callers. Reuse identical record
guards within the server and protocol. Keep distinct key and ID policies.
No asset removals, migrations, transport changes or new dependencies.

For training, keep ownership and locality checks in the routes. Share the
common settlement of attendance, money and evidence in `company/courses.ts`
and the observation receipt write for course and retraining. Preserve each
command's task selection, source and effect IDs, tick, receipt key and
transaction. A refusal must leave no partial charge. Check start, elapsed
time, stop, interruption, completion and retry against isolated PostgreSQL,
then verify the affected packages, battle modules and unused export report.

The browser only needs the public IDs of the raider and wolf hunts. Name
the existing wire values in the protocol catalogue and reuse them for
offers, action checks, and pending attempt keys. Verify stored requests and
the default first hunt keep their original IDs. Keep game rules on the server.

**Local result.** The cleanup covers 40 TypeScript files, including tests,
with a net reduction of 221 lines.

| Area               | Change                                                                                                                                                                          | Evidence                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Module boundaries  | Removed two uncalled functions and a redundant payload type. Made 22 file-local values private. Registered the two documented art commands as manual entry points.              | Fallow initially found 24 unused value exports. The final scan reports no unused files, values or types.                                                     |
| Request validation | Replaced 13 duplicate record predicates with existing server and protocol guards. Six routes share company scope parsing. Kept missing, malformed and repeated header handling. | Company, guard, wages, course, retraining and travel integration checks.                                                                                     |
| Training           | Reused the provider wallet calculation, funding lookup, attendance evidence and settlement. Both observation paths write receipts through one transaction helper.               | The stop retry returns the original response. Accepted time and total charge stay at 1,000 ticks and 5,000,000 Q.                                            |
| Hunts              | Kept hostile state types independent of gear validation. Removed runtime web imports of game-core.                                                                              | Both protocol IDs matched the game-core values. First-hunt attempt and payment tests passed.                                                                 |
| SQL fixtures       | Scoped rollback injection to its test, seeded retained raiders explicitly, retried the winning claim and targeted the actual clock migrations.                                  | Six failures reproduced on the original revision. The loot race depended on the winner. Leadership recovery passed in isolation after timing out under load. |

During the broad PostgreSQL run 164 of 172 scenarios passed initially.
All eight failures passed on a focused rerun with the original timeouts.
After the final server changes all 30 cases in eight affected SQL suites
passed. The entire integration suite was not repeated. Database lifecycle
tests now compare the exact migration names against the SQL files. Their
old count of 14 had fallen behind the 32 migrations on disk. All 255 server
tests outside the integration suite passed with lifecycle checks enabled.
The web and protocol run passed 681 tests. Builds, types and scoped lint
passed. No new browser journey or startup measurement. Logs are local
under `output/refactor/`.

The remaining eight cycles and three test imports from that check are
[resolved locally](#battle-and-save-compatibility).

### Match the release to its sources

The build at `6a903dd0` emitted 593 distinct PNG and WebP files.
The catalogue still labelled six older fighter drawings as current.
Keep the original files for provenance and authoring. Correct the
standing drawings under their existing profile IDs, link the actual
portrait and creature consumers and keep the packed frames under their
existing sheet and geometry records. Check every packed frame and
catalogued combat raster against emitted bytes. Keep HUD icons, which
Vite may inline. No game rules, save IDs or shipped art change.

Point a new developer to one ordinary local launch. Preserve manual
configuration for existing worktrees and the protected map and combat
tools. Check the actual launcher, routes, defaults and stop behavior.
Keep older acceptance records dated.

**Local result · 20 December.** Fallow reported no unresolved findings.
It still warns about the retained renderer-spike directory and five
references to the shared clean script. The build contained no identical
raster pairs. All 427 [packed frames](../../assets/art/combat/fighter-loadouts/README.md)
match sheet keys, geometry keys and emitted bytes. The 90 combat rasters
in the corrected [catalogue](../../assets/manifest.json) match emitted
files too. These sets overlap. W02, W04, W05 and W08 now refer to their
ink roster drawings, W03 and W06 to the ready poses used on the field
and in the queue. The original drawings remain with their provenance.
No binary was removed. The icon URLs remain in CombatIcon.

Checking creature-art.ts first exposed a false positive where the old
validator treated several lines surrounding a frame template as one
path. The new check reads single-line quoted paths. A mixed template
fixture passed, then adding an uncatalogued literal failed as expected.
Content validation passed with 197 assets and zero content JSON documents.
This count does not measure story completeness.

The [ordinary launch](../engineering/LOCAL_DEVELOPMENT.md#start-a-fresh-local-game-and-playground)
is now `pnpm local:play`. Removed contradictory fresh-checkout advice
and the obsolete preview worktree from active instructions. Kept manual
setup, the dated playtest and separate protected routes. The launcher
uses Compose down without deleting volumes. The parsed environment
template is identical, including the painted world. Checked script syntax,
route selection, lint, formatting and links. Fresh bootstrap NOT_RUN in
the configured checkout. No runtime or payload change from this step.

## 5. Finish content and polish the player journey

### First session and navigation

**Armour in the bag · 20 December.** The departure list reports worn
armour, but two equipped swords and shields can still leave both coats in
bags with no warning. On the painted map at a settlement, show «В сумке»
with the names of serviceable helmets and body armour carried by that
fighter for empty slots. Omit broken items, duplicates, spares for filled
slots, other people's property and wagon stock. Keep worn condition,
repair, resting and injury notices. Use the same observed field roster.
The first Chrome check listed only armour beside «без оружия» even
when the fighter carried a sword. Include the carried main hand and
its matching shield while unarmed. Keep the existing missing-shield
notice when a weapon is already drawn.

«Снарядить отряд» should first find an unarmed fighter, then a weapon
missing its required off-hand item, then someone carrying usable armour
for an empty slot. Otherwise show the first fighter. Explicit portraits
and the smith's damaged item take precedence. Only open and focus the
card. Do not spend money, change gear, redirect travel or block departure.
Let the server's next holdings read remove the warning after equipping.
Check the second fighter, a spare, a broken item, a refused change and
reload. CompanyPanel retains the existing command and recovery behavior.

**Read the equipment card.** At 1280 × 720 and 844 × 390 «взять» was
20 pixels high. «надеть» stretched across a separate line below the
armour value. The buttons had identical names for every fighter. Align
the actions beside the items, keep repair and condition together, allow
wrapping and name the item and fighter for assistive technology. Keep
actions in visual tab order. Check direct navigation, both viewports,
a loose coat and an equipped set. Preserve travel and repair restrictions.

At hiring the player sees the advantage of a spear or a sword and shield.
Carry that line onto the active roster only for the actual equipped set.
Show the observed positive medicine level beside the healing skill. A
captain can know medicine too. Never infer a healer from a name or
weapon. The care panel still decides who is offered for a given wound.
Use the opening text and owner observations only. Check incomplete kits,
changing weapons, unknown skills and unavailable people.

**A roadside halt is not a camp.** Correction to 17 December. On the
way to Каменный Брод, stopping between places enabled «надеть».
Two attempts left the coat in the bag. The second returned 409
`CONTACT_OR_ACCESS_REQUIRED`. The executor checks the wearer's location
(`AT`), while repair requires a local party wagon. Keep the existing
movement lock for everyone. While halted off site or awaiting a position,
disable equipment for the field party and disable repair. Preserve an
identified reserve's separate location. The notice above the roster
scrolled away before the second coat came into view. Explain the next
step on the affected card. Check moving, halt, reload, resume, arrival
and a successful change. Keep unresolved commands recoverable and
preserve server access checks. No change to movement, receipts or saves.

**Equipment refusal · 17 December.** In the assembled game a 409 during
equipment changes remained in the header through a paid-work offer and an
accepted battle order. A second company could click «взять» while moving
and received `UNSUPPORTED_ACTION`. Disable only equipment changes while the
existing travel projection says moving. Explain how to resume on stopping.
Route a confirmed `EquipItem` refusal to the roster, clear it on success or
account change and preserve join feedback. Keep unresolved commands in global
recovery with their original request. The server still decides eligibility.
Verify travel → stop, rejection → fresh action and lost reply → exact retry.

#### A coat on the road

20 December over `fead723a`, traces 2–7. Guided Chrome 159, built web,
isolated PostgreSQL and ordinary local Dex. Wrong password, retry,
logout and a different account led to separate companies.

- Медный щит hired two companions. 800 crowns, about ten days of food.
  The shortcut found an unarmed fighter, then a missing shield ahead of
  a loose coat. A simulated stale reply left [Rell's coat in the bag](../engineering/evidence/first-kit-20261220/kit-after-reload.jpg)
  after reload. Enter opened Rell. After a successful change and a
  [server restart](../engineering/evidence/first-kit-20261220/kit-restart.jpg)
  all three coats protected their wearers. A separate malformed reply
  went through saved-command retry.
- Белые ястребы hired Mora. [850 crowns, 15 days](../engineering/evidence/first-kit-20261220/kit-new.jpg).
  Tab and Enter equipped her spear. The next Tab reached her coat.
  At 844 × 390 both names and the equipment buttons fit after scrolling.
  The six controls were 32 px high with item and fighter in their names.
  The captain's defence hint appeared only after taking the shield.
- Left one coat in the bag on purpose, accepted Ерёма's job and reloaded.
  After the two actual roadside refusals, repeated the
  [halt](../engineering/evidence/first-kit-20261220/kit-terrain-note.jpg)
  on the corrected build. Reload and resume kept the button disabled.
  A development server restart briefly interrupted reads. The browser
  recovered the trip and showed [arrival at the ford](../engineering/evidence/first-kit-20261220/kit-at-ford.jpg).
  The shortcut opened Данила. The restriction cleared, the server accepted
  the order and the [coat showed 40/40](../engineering/evidence/first-kit-20261220/kit-ford-saved.jpg).
  Treasury still 850. No travel or equipment command from opening a card.

302 focused tests, web build, lint and formatting passed. Chunk warning
remains. Unaided learning and a skipped start in the pilot NOT_MEASURED.

### First orders on the road

20 December, traces 4–7. In Chrome a new captain and Kest opened the right
bags, but the game gave no short route from that first order to an actual
paying job. Test whether a voluntary guide on «Путь» helps players do this
themselves. Unassisted results need a pilot.

- Offer «Первые шаги» beside the route heading. Ignore it, hide it, resume
  or reload. Store only the preference for this account and company in
  this browser. Blocked storage must leave play available. Hide on game over.
- At a stop, point to a usable item in an available field fighter's bag.
  Open the existing roster card. Explain «взять» and «надеть» there, then
  lead back to «Путь». Recompute from holdings after confirmation. No
  invented item, mandatory loadout or roadside exception. Leave the job
  link available even with unarmed fighters. Failed reads and uncertain
  commands lead to the existing recovery control.
- ContractBoard supplies the current ordinary journal entry to GameShell.
  Use the company's own outstanding cargo, rescue or active work before
  a local offer. Open a known offer at its issuer, or focus the accepted
  card. Teach travel from that card, action on arrival and how to verify
  payment. Keep alternatives open. Show a completed result separately
  from a possible next job. Never count another company's pay as ours.
  No new knowledge, quest, timer, command, reward or combat rule.
- Check two accounts, saved visibility, keyboard focus, a failed read,
  departure and return. Check narrow landscape, active and completed work,
  unpaid outcomes and an empty journal. Only existing controls send orders.
  No changes to the battle lesson or identity provider.

The first Chrome build sent a two-person company to the mill rescue
while Ерёма was still looking for his flour. Prefer a simple delivery,
then an investigation, then other work. This changes only the suggested
conversation. On the road, the title alone did not say what to do on
arrival. Show the single available objective from the journal, including
the known place when relevant. With multiple options, direct the player
to compare them. Do not select a branch or advertise a locked step.
Keep stop, scout and recovery controls ahead of the guide.

On a diversion, compare the single known site objective with the
confirmed destination in GameShell. The ford test showed
[arrival advice on the wrong leg](../engineering/evidence/second-job-20261220/food-diverted.jpg).
Keep the handover visible and point to the map for a different destination.
Only promise arrival at a matching site. A map selection is not an order.
Keep uncertain orders, scouting and terrain targets neutral. Recheck
after a change of destination, reload and arrival. No stored preference
or travel command changes.

On the second departure from the ford, selecting Каменный Брод kept
the arrival hint for Северный Двор. Confirming «Сменить цель»
[changed the hint](../engineering/evidence/second-job-20261220/food-rerouted.jpg).
Reload with 13 seconds left preserved it. At the ford it reverted to
the journal directions. This correction was checked with the guide open.

#### From the bag to the ford

Chrome 159, built web over `4bd92cb6`, local Dex, fresh migrated
PostgreSQL, ordinary clock. Two operator-controlled accounts started
in Северный Двор. These are guided checks. Pilot results NOT_MEASURED.

- Крайний дозор took Kest for 50 crowns. Keyboard focus moved from
  his card to the return link, then to the weapon. Enter equipped it.
  The guide next pointed to Степан, then his shield and finally a coat.
  «Скрыть» survived reload. «Продолжить подсказки» reopened the guide.
- Медные кольца hired two companions. At 844 × 390 the captain took a
  sword and shield without opening the guide. It then suggested
  [Rell's sword](../engineering/evidence/first-steps-20261220/order-rell.jpg).
  Returning focused the visible toggle. An interrupted journal request
  [removed the suggestion for work](../engineering/evidence/first-steps-20261220/order-retry.jpg).
  «Открыть журнал» led to «Обновить поручения» and the offer returned.
- Both saw Ерёма's job. The first company opened
  [his terms](../engineering/evidence/first-steps-20261220/order-terms.jpg)
  before accepting. The second company's next read offered the mill
  rescue instead. Opening the journal focused «Мешок у дороги».
  On the 8 min 28 s outward journey, reload restored the
  [flour trail and patrol](../engineering/evidence/first-steps-20261220/order-objective.jpg).
  Kest's [coat stayed in his bag](../engineering/evidence/first-steps-20261220/order-at-road.jpg).
  The disabled button referenced the reason.
- At Каменный Брод, Крайний дозор (1280 × 720) followed the link back
  to Kest. His [coat showed 40/40](../engineering/evidence/first-steps-20261220/order-worn.jpg)
  after confirmation and the equipment prompt cleared. Following the
  flour to the willows left [both choices](../engineering/evidence/first-steps-20261220/order-choice.jpg)
  open. With the full sack the journey home took another 8 min 28 s.
  «Встретиться · Дом старейшины» led to «Вернуть Ерёме полный мешок».
  Treasury rose from 850 to 875 crowns. Of four flour receipts, one
  paid 25,000,000 q. Ерёма retained 25,000,000 q.
- [After restart](../engineering/evidence/first-steps-20261220/order-restart.jpg)
  the API and web preview showed the equipped party and the same balance.
  The guide opened [Пелагея's 90-crown offer](../engineering/evidence/first-steps-20261220/order-pelageya.jpg)
  without accepting. The square reported the full sack.
- Медные кольца accepted «Когда молчит мельница». Dropping the successful
  response after the server applied the order left [a retry](../engineering/evidence/first-steps-20261220/order-retry-accept.jpg)
  via «Открыть журнал» after reload. Two identical ACCEPT bodies produced
  one receipt and no payment. After restart the company kept its own
  mill entry and received none of the flour money.

The local preview briefly returned 500 during service restarts. Reload
recovered. One GET returned 409 on the road with no visible interruption.
Its endpoint was not captured. Protocol and web builds, server typecheck,
395 tests across 46 files and scoped lint passed. Vite still warns about
chunk size. Live combat NOT_RUN here. See also the
[shield checks](M1-CAMPAIGN-BATTLE.md#when-a-shield-gets-in-the-way).

### Candidate f1e951fd · 20 December 2026

Evidence in `output/beta/f1e951fd/`. Keep the fresh ordinary world separate
from the [accelerated rematch](M1-CAMPAIGN-BATTLE.md#leave-room-to-act-at-the-sheepfold)
and disposable integration databases.

- **B1 · Traces 1–2.** Chrome 159, 1440×900, development build with
  local Dex. During startup the proxy returned 500 before the API listened.
  «Повторить проверку» recovered. The provider form was in English. A bad
  fixture password was rejected. Back and fresh sign-in worked. In a separate
  browser profile the second account saw company creation. Logout and
  owner sign-in restored «Вольные копья», 788 crowns and the trip in progress.
  Switching back showed creation again. Isolated PostgreSQL checks included
  cancellation and expired sessions. External invitation, recovery and
  production sign-in remain open.
- **B2 · Traces 3–6.** Compose project `warwrit-beta-f1e951fd-ordinary`,
  Playground disabled. One hire quoted 850 crowns, 10 daily wages and
  15 days of food. Two quoted 800, 20 and 10 days. Лавр hired Mora and Kest,
  equipped eight items and bought three rations. Stock fell from 300 to
  297, the purse from 800 to 788 and food rose to 11 days.
- **B2 · Traces 19–21, 24–25 and 29.** Normal time throughout. Chrome
  issued individual orders through the controls, without autoplay. Departed
  at 21:18:10 UTC and reached Березняк at 21:25:36. Accepted «Волчья тропа»
  at 21:26:06. The first attack went through at 21:26:28. Six rounds took
  nine attacks, six defenses, eight waits and one flight. Three wolves died,
  Лавр and Kest held and Mora escaped. Picking up the pelt left 788 crowns.
  Presentation at 21:27:58 raised that to 868 after reload. SQL showed one
  proof and one redemption. See `ordinary/aim-0`, `strike-0`, `wolf-outcome`,
  `wolf-proof` and `wolf-paid` for the text and frames.
- **B2 · Recovery and crossing.** Both standing fighters had 97/100 HP.
  Mora had 50/100 HP, morale 18 and two light wounds. No bandage was
  indicated. Accepted «Живучая», spent one kit to restore her coat from
  0 to 5/40 and assigned rest. On the road from 21:28:53 until arrival
  was observed at 21:44:51 there was no required input. Samples every
  36 seconds first showed the option to observe a patrol at 21:40:15.
  The quiet interval needs human pacing review. Two superseded atlas
  requests returned 409, subsequent tiles loaded. At Каменный Брод Mora
  had 95/100 HP, 1:48 left and the same panic risk. Carried food covered
  10.9 days. Accrued wages were 1.56, none due. See `ordinary/ford-recovery`.
- **B2 · Traces 7–8, 10–11 and 15.** Accepted «Пропавший разведчик»
  from Гордей in the guardhouse at 21:45:32. The journal's direct order
  at 21:45:42 reached Тихая Гать by 21:54:59. Both a patrol and an armed
  party appeared en route. The bank showed three wolves, six more by
  the footbridge and four raiders at the pier. Searching at 21:55:20
  found Ивашка. Restarted API, realtime and web with PostgreSQL left
  running. Reload restored the wounded scout, his account and the return
  action. Revision 2, one passenger, two accepted commands, 868 crowns
  and the issuer's 160 all matched. See `ordinary/bank-restored` and
  `scout-{found,restored}.log`. Mora had healed to 100/100, with morale
  still 18. The scout is outside the [two charged rescue profiles](M1-SUPPLIES.md#planning-food-at-the-next-stop).
- **B2 · Second payment.** Departed at 21:56:17, arrived by 22:05:30,
  met Гордей and handed over Ивашка at 22:06:04. Elapsed from acceptance
  was 20:32, within the 20–30 minute aim. The approach from Березняк
  adds another 15:58. The first departure to second payment took 47:54.
  Restarted the same services. The paid journal, location, roster and
  948 crowns returned. SQL retained revision 3, no passenger, one paid
  delivery and 80 crowns left with the issuer. The first proof was still
  redeemed once. Treasury reconciled to 900 − 100 signing − 12 food
  - 80 + 80 = 948, up 148 since hiring. Personal purses were 0/50/50.
    At tick 139, wages of 2.78 were accruing for day two. None were due.
    The bazaar offered «Гвозди для парома» for 30. See `ordinary/paid-journal`,
    `paid-roster`, `scout-paid-restart.log` and `next-offer`. Preserve this
    world and the separate local backup. No human pilot or natural payday.
- **C2 · Partial.** Compared the hunt opening at 1280×720 and the aimed
  attack at 1440×900 with the night withdrawal. The preview named Wolf 2,
  showed 84% and charged 3 of 4 AP. The next order explained the missing
  AP. The sheepfold showed the reaction warning, brace effect and retreat
  result. Six directions at contact, motion settings and the complete
  viewport matrix still need verification.
- **C1 · Traces 9–10.** Fourteen isolated PostgreSQL cases passed across
  the mill gates, night observation, cellar rescue, spared wolves and story
  routes. These include private testimony, a false accusation, rollback
  and concurrent completion. Complete Сенька through dawn, a late observer,
  all 11 scenes, both descents and the paid wolf branch through the delayed
  raid and job 26 still need direct evidence. See `c1/`.
- **C1 · Combat and freight.** The new admission fixture still expected
  V6. Both the saved browser admission and the producer use V7. Corrected
  that assertion and reran all ten affected PostgreSQL cases. They passed
  through JOIN and proof, including both bow orders, light changes and
  the three courier unlocks. The latter reject early acceptance and wrong
  delivery sites, then return the same paid receipt on retry. «Чьи волки»
  schedules the raid at +7,000 ticks. The raid itself used a separate
  pre-aged fixture. Five other cases passed for competing connections and
  JOINs, notification failure, release and receipt replay. See
  `c1/encounters.log` and `c1/encounters-v7.log`. Legacy rules unchanged.
- **D1 · Upgrade and recovery.** An isolated copy of the November 0025
  volume preserved all 37 business tables and sequences through 0034.
  A second restore matched all 44 current tables and sequences. Local
  restore took 0.15 s and migration 0.47 s. See `d1/result.md`. The save
  had no encounters. V6 archive verification and operational repair remain
  open. On a separate UI restore, the owner returned to Дозор N01 with
  760 crowns, but [elapsed food](M1-SUPPLIES.md#returning-after-the-last-ration--20-december-2026)
  blocked progress. This fails the playable upgrade criterion.
- **D2 · Partial.** Five isolated PostgreSQL cases passed in
  `d2/claims-custody.log`. Two companies raced to take one item. One
  succeeded, the other received `NOT_AVAILABLE`. The item and receipt
  stayed unique. A separate roadside rescue kept custody private and
  repeated delivery after reload without another payment. On a copy of
  the two-payment save with the supply feedback change, accepted the
  ferry job and collected the package. Dropped a successful one-ration
  purchase response after commit. Retried from the shop. Both SQL reads
  showed 944 crowns, 299 merchant rations, 4 crowns with the merchant and
  two supply receipts including the original opening purchase. See
  `ordinary/fork-*`. Live co-op, interrupted and foreign orders on the
  same V7 hunt remain open.
- **Separate functional checks.** Seventeen PostgreSQL cases passed for
  identity, movement and the scout. Recreating the application preserved
  a single delivery, independently of the two live restarts above.

### First session checklist

- [ ] **5.1 Access.** Follow the [identity contract](../engineering/ID01-IDENTITY.md).
      Provide the approved invitation or provisioning path, recovery and a
      return from cancellation. Test a new identity, wrong credentials, retry,
      logout and another account. Separate local Dex limitations from the
      chosen provider. Verify no local shortcuts appear on the release build.
- [ ] **5.2 First useful order.** Carry the role and kit advice into the roster.
      Let the player see missing gear and the impact of hiring before leaving.
      Teach one order through play, allow skipping and resuming, and explain
      when equipping is legal. A rejected action must leave gear unchanged.
      [Helper equipment](M1-CAMPAIGN-BATTLE.md#two-companies-before-sunset)
      was checked through reload and restart at the mill.
      [First orders](#from-the-bag-to-the-ford) covered voluntary guidance,
      disabled gear on the road and equipping on arrival. Unaided pilot open.
- [ ] **5.3 Job and journal.** [Open the selected job at its issuer](M1-QUESTS.md#follow-a-specific-lead). Distinguish
      alternatives from sequential steps on «Мешок у дороги». Explain the
      [mill prerequisite and dawn](M1-STORY-MISSIONS.md#finding-the-mill-job-from-the-square) before opening the story. Show both known
      paths after Ефим speaks, including the conversation at Кондрат's house.
      Reload each transition and check the next action remains possible.
      The shared-flour branch survived reloads and restarts. One payment,
      the visible shortage and private testimony were checked with two accounts.
- [ ] **5.4 Bridge crossing.** Repeat Каменный Брод → Тихая Гать with fresh
      [fog](../wiki/world/fog-of-war.md). Distinguish blocked ground, unknown
      route and a reachable scouting step. Show the selected destination and
      where the current order ends. Stop, divert and reconnect. Verify a second
      company learns nothing from the first company's discoveries. Count
      rejected orders and requests for help on an uncoached repeat.
      [Two-company crossing](M1-FREE-MOVEMENT.md#from-the-ford-at-night)
      and [mill scouting](M1-FREE-MOVEMENT.md#turn-before-the-bridge)
      passed a guided local run. The unaided repeat remains open.

### Combat and recovery

- [ ] **5.5 One manual battle.** In «Волчья тропа», identify who acts, the
      target, costs, preview and exit. Finish without autoplay. Compare two tactics on
      equivalent starts. Check ownership after reconnect and the first camera
      frame on both viewports. Keep the active fighter and target clear of UI.
      [Turn portraits](M1-CAMPAIGN-BATTLE.md#battle-portrait-placement--2026-12-17)
      passed a scripted hunt. [Wolf Trail trials](M1-CAMPAIGN-BATTLE.md#wolf-trail-trials)
      compared two openings and withdrawal with individual browser orders,
      reload and the 1280 × 720 exit row. Both opening samples passed.
      [First draws and rematches](M1-CAMPAIGN-BATTLE.md#from-sunset-to-the-company-archive)
      passed on both viewports. [At the sheepfold](M1-CAMPAIGN-BATTLE.md#two-ways-out-of-the-sheepfold)
      the short path left enough for a spear strike. A delayed succession
      check and a lost reply recovered. Check unaided control in the pilot.
- [ ] **5.6 Facing and results.** Apply the [combat trace](../engineering/BETA-TRACES.md#combat-sequence)
      to the integrated renderer. Preserve the final report until dismissed.
      Show who fell, remaining kit and proof eligibility. Remove the stale
      access warning after a legal finish. [Return to the hunt](M1-CAMPAIGN-BATTLE.md#return-to-the-hunt-after-reconnecting)
      now leaves the summary for ordinary entry. [Survivor readings](M1-CAMPAIGN-BATTLE.md#inspect-survivors-before-going-back)
      explain the field and roster difference. Panic, defeat and the final
      company report were exercised. Finish the full facing comparison.

### Life between settlements

Use the [M1 scope](../wiki/m1-spec.md), [map proposal](../wiki/world/map.md)
and [contact proposal](../wiki/bestiary/encounters.md). M1 calls for moving
patrols, bandits and monsters. Traders stay in place. Caravan escorts are outside M1.
The convoy idea in the review is a future option. Neither a lab demonstration
nor a decorative animal closes a campaign task.

- [ ] **5.7 One observed road.** Start on the scout route with two independent
      companies. Measure a quiet trip first. Show an actual patrol and a band
      moving between known points. Keep identity and position across tab
      closure and restart. Test sighting, loss of sight and last-known status
      from different positions. Check the authorized payload as well as pixels.
      [Two views of the bridge](M1-FREE-MOVEMENT.md#two-views-of-the-bridge)
      verified both shifts, private memories, loss, expiry and restart.
      The uninterrupted control took 548 seconds and included traffic.
      A separate quiet-first comparison remains open.
- [ ] **5.8 One meaningful contact.** Specify detection, pursuit, escape, offline
      behavior and admission in the map contract. Resolve unsettled product
      rules before enabling them. Let one company avoid and another approach
      the same kind of threat on matched runs. Test a river barrier, crossing
      paths and competing joins. One lawful encounter stops movement, resolves
      once and returns survivors to the actual site. Preserve voluntary help.
- [ ] **5.9 Distinct encounters.** Compare a patrol, bandits, animal signs and
      a night threat. For each approved behavior record the clue, legal
      choice, consequence and later observation. Use the existing mill beast
      to test day versus night. Keep new hunting rewards, encounter frequency
      and invented event chains provisional. [The bank and mill watch](M1-QUESTS.md#a-watch-at-the-mill)
      checked two packs, a local lead, both light changes and a lost read.
      Measure waiting and decisions on
      three trips before proposing a change in travel speed or content count.

### Campaign depth

- [ ] **5.10 Content.** In [M1 quests](M1-QUESTS.md), preserve the original 14 ordinary contracts,
      five hunts and [one story mission](M1-STORY-MISSIONS.md). Track the
      [nine additions](CAMPAIGN-DEPTH.md#7-money-investigations-and-a-shared-consequence)
      separately for the [29-job build](../wiki/economy-quests/available.md). For each record
      entry venue, prerequisites, completion, payment or refusal, saved outcome
      and next action. Use the [campaign plan](QUEST-CAMPAIGN-PLAN.md) to
      stage the investigation and test what each company can know.
      Check the 11 narrative scenes, including false accusation
      and a late observer. A registered ID alone leaves the row open.
- [ ] **5.11 Choices.** Compare both endings in separate worlds for «Чьи волки»,
      «Четыре мешка ржи», «Грязный колодец» and «Девочка в синем платке».
      Start with the unverified native wolves bounty and delayed raid. Compare
      the spared route's actual guide time. Check delayed camp, healer, travel
      and recruitment effects after reload and from a second company's view.
      [Four rescue returns](M1-QUESTS.md#four-local-returns-on-20-december)
      used QA time. The [child-only return](M1-QUESTS.md#from-the-granary-to-the-rescue)
      now has ordinary clock and private journal evidence.
- [ ] **5.12 Company.** Exercise hiring and field assignment, earned loot, transfer
      and sale, reserved wages versus overdue debt, guard entry and exit, kin
      payment and [succession](../architecture/0004-company-identity-succession-boundary.md).
      Check course interruption and completion, specialization, retraining and
      earned nickname consent or refusal. Confirm each consequence after return.
- [ ] **5.13 Clarity.** At 1280×720 and 1440×900 on the target Mac, follow sign-in → atlas →
      place → battle → result → journal by day and night. Check camera during
      enemy turns, return to control, visible exits, pending and refused actions,
      issuer names, wallet access and recovery instructions. Test reduced motion
      and scaled landscape. Capture affected views before and after a fix.
      [Zoom on the painted map](M1-FREE-MOVEMENT.md#zoom-without-a-camera-glide)
      and the rescue choice were checked on the local build.
      [Screen and copy review, 18 December](../engineering/TEXT_REVIEW_2026-12-18.md)
      documents the two-company walkthrough and open findings. Retest story
      entry, travel and watch evidence before closing this step.
- [ ] **5.14 Balance.** Record elapsed time, losses, food, pay and net crowns over
      both contracts. Ask what choice felt meaningful and where the player
      stalled. Separate confusing feedback from rule or price changes. Keep
      speculative art expansion and new systems outside this pass.

**Definition of done** — The owner or an agreed new player can explain the
goal, an order, a consequence and their next decision without coaching.
Account for the original twenty jobs, each addition included in the build
and both branches of each dilemma. Preserve the
manual battle, sighting and contact evidence. Record any narrower authorized
pilot scope separately and leave incomplete M1 tasks open.

## 6. Protect progress under failure

- [ ] **6.1 Two companies.** Accept explicit helper terms at the encounter, submit
      an owned V7 order on a new admission, disconnect and give another legal order after
      control returns. Compare both views. Reject foreign commands, stale grants
      and duplicate claims. Check hidden locations, personal records and private
      outcomes through UI, HTTP and realtime projections.
- [ ] **6.2 Lost response and races.** In isolated PostgreSQL, interrupt before and
      after commit, repeat the exact request and race competing proof claims.
      Expect zero partial writes and one lawful effect. Recheck the recorded
      lifecycle-revision failure and duplicate clock fixture separately.
      Trace session and movement 500s and stale atlas tiles during scout travel.
      Distinguish reproduced faults from earlier observations.
- [ ] **6.3 Durability.** Upgrade a disposable 0025 save through the selected
      ledger, then restore a fresh candidate backup into a second empty database.
      Compare with the frozen source before time advances. Sign in, issue a real
      command and restart. Verify old replays and offline time. Record restore
      duration and the last recoverable action. Rehearse a compatible rollback
      or forward repair where a downgrade would destroy data.
- [ ] **6.4 Production isolation.** Build with production settings. Confirm ordinary
      login and logout, revoked access, denied debug routes and absent QA clocks.
      Check liveness, readiness during dependency failure, recovery and sanitized
      logs. Keep development accounts and local Dex fixtures off the external service.

**Definition of done** — No unexplained state divergence, unauthorized access or duplicate
reward. The operator can follow the recorded restore procedure on a copy.

## 7. Rehearse the beta build

- [ ] **7.1 Device.** Follow the November 16 budget in
      `git show ea14f388:docs/work-packages/m1-next/10-desktop-performance.md`.
      Measure minimum 60 FPS on MacBook and Chrome during active atlas movement,
      settlements and battles up to 36 figures. Include night, sustained input,
      result and re-entry. Log build, viewport, DPR, frame intervals, loading,
      memory and scene teardown. Keep editor traces separate from production
      gameplay. Idle draw counts cannot establish displayed FPS.
- [ ] **7.2 Capacity.** Rehearse the proposed concurrent cohort on equivalent
      2-core/4 GB resources with load generated elsewhere. Include login bursts,
      travel, shared combat, reconnect and restart. Record command latency,
      errors, memory and DB waits. Limit invitations to demonstrated capacity.
      Capacity and acceptable recovery times remain open until measured and
      agreed. Avoid a public-scale load campaign.
- [ ] **7.3 Operations.** Name the build owner, on-call operator and feedback
      contact. Record version, configuration, backup location, restore steps,
      incident escalation and a tested way to pause admission. Agree who has
      access to reports, how long to keep them and what happens to beta saves.

**Definition of done** — The owner can review measured limits, rollback options, unresolved
risks and the exact invitation scope. Deployment remains a separate decision.

## 8. Decide and run the closed test

Recommended pilot after approval: three to five invited players within measured
capacity, including a co-op pair. Run one observed first session and one return
session on another day. Expand only after reviewing both.

- [ ] **8.1 Go or hold.** Review stages 1–7 on the chosen build. Hold for data loss,
      unauthorized disclosure, duplicate value, failed restore, a repeatable
      progression blocker, missing critical controls or unmet device requirements.
      Assign every lesser defect an owner and retest scenario. Record the owner's
      decision and any explicit scope change. No automatic launch.
- [ ] **8.2 Brief.** Provide access, supported device, save policy, known issues and
      a private feedback channel. Give a goal without a walkthrough. Ask for
      consent before recording. Collect build, scene, action, expected and actual
      result, time and optional redacted screenshot. Exclude credentials and saves.
- [ ] **8.3 Observe.** Count players reaching each stage from sign-in to first pay,
      second contract and return. Record the denominator, time to first meaningful
      choice, requests for help, voluntary return and why players stopped. Report
      individual failures alongside counts. A small pilot cannot predict retention.
- [ ] **8.4 Respond.** On integrity or privacy failure, pause admission, protect
      affected saves and investigate on a copy. Fix the cause and replay the
      failed path before resuming with owner approval. For usability problems,
      prioritize repeated stops and retest with a fresh player. Decide whether
      to repeat, expand or hold, with reasons and the next named fix.

**Definition of done** — Record the pilot result with the build, participants counted,
observed stops, return sessions, unresolved defects and the next decision.

## Planning check

Local branch `codex/beta-readiness-plan` from `7fe4f808`. The source checker
`node scripts/check-architecture.mjs` passed on the base and failed on the
exported candidate sources at `ecd85e7b` as detailed in stage 3. The first
partial export lacked referenced assets. Including those assets and map scripts
removed the spurious missing-file diagnostics. Gameplay, SQL, builds and CI
for this planning change were NOT_RUN. New performance and capacity results
are NOT_MEASURED. No game code, assets, player data or remote records changed.
