# WLC-08 — Real M1 journey and consolidation acceptance

Owner assignment, 2026-11-08, P0; dependencies WLC-02–07. Writer/coordinator:
`codex/wlc-08-integration`, `.claude/worktrees/wlc-08`. Implementation, integration,
isolated QA, documentation, GitHub PR and Airtable synchronization authorized.
Merge, deployment, auto-merge and paid provisioning are not authorized.

## Painted release candidate — 2026-11-30

The candidate brings the ordinary quest route, illustrated dialogue and proof,
company progression and the painted battle editor into one launch target.
Use branch `codex/painted-release-candidate-20261130` from [draft PR #455](https://github.com/Vovanostm/warwrit/pull/455).
Prepare an isolated checkout of the branch, use the painted-atlas environment,
and start from the ordinary sign-in. The editor remains available from its
Playground entry. [Isolated ordinary-game launch](LOCAL_DEVELOPMENT.md#isolated-ordinary-game-worktree--176)

### Additional company controls

- Guard duty. Visit the guardhouse in Kamenny Brod and open Company to inspect
  Gordey's offer. Accept the available group, amend it deliberately when eligible
  members change, or end the agreement. Food, lodging and wage coverage follow
  time actually served. An unsafe site, outdated terms or unavailable funding
  leaves the company free to refresh and try again after resolving the cause.
- Deceased wages. Bring a company with an observed death and unpaid earned
  wages to Kamenny Brod. Read the debt in Company and confirm payment to the
  fighter's kin from the company purse. An inaccessible purse or insufficient
  funds leaves the claim unpaid. The confirmed payment removes the debt and
  deducts the exact amount from the purse.
- Sword specialization. When an active member reaches the observed Sword 25
  milestone, open Company and choose either accuracy or initiative. The choice
  persists and the existing retraining service governs subsequent changes.

For a lost reply, retry the original scoped request. Reopening Company reads the
saved agreement, remaining debt and specialization. The quickest observable
check uses a company in Kamenny Brod: open the guardhouse, open Company, and read
the current guard duty offer. The existing decisions govern guard duty, sword
specialization, and payment to kin. [N06 company capabilities](https://github.com/Vovanostm/warwrit/blob/1dfa0c96abbdc2547c49d7396f94c0788474d415/docs/work-packages/m1-next/06-company-capabilities.md) · [N04 deceased payroll](https://github.com/Vovanostm/warwrit/blob/1dfa0c96abbdc2547c49d7396f94c0788474d415/docs/work-packages/m1-next/04-deceased-payroll.md)

The company-service source recorded at `8d13944e` passed server and web
typechecks and 45 focused component, adapter, protocol and core tests.
PostgreSQL reproduced guard
entry, exact replay, elapsed coverage, amendment, exit, overdue-debt refusal
and founder observation. The deceased-wage suite proved local death
observation, remote and wrong-company privacy, rollback on insufficient
funds, actual purse debit and exact replay. The first settlement run exposed
a refusal at elapsed time with depleted rations. The passing rerun records
the actual uncovered food interval inside the payment savepoint. Both
service suites used migrated disposable databases that were dropped. Native
company service and specialization checks on this assembled tip are NOT_RUN.

#### Hiring Аграфена in Березняк — 2026-11-30

At the green in Березняк, talk to Аграфена, pay her 50-crown signing
fee and use a separate action in Company to bring her into the field
party. Her authored W13 appearance carries through her portrait and six
equipment stances. The PostgreSQL checks on `9c23f617` and their rerun after
`899ae6d8` verified one hire, one charge, exact retry, separate joining and
private company readback. Both PostgreSQL cases and 21 focused web tests
passed, along with typechecks. Native verification of this slice is pending.
[Recruitment and checks](../work-packages/WP-02.2.md#hire-agrafena-in-bereznyak)

#### Guard service status on the road — 2026-11-30

Open Company while stopped away from Kamenny Brod. The guard status shows
where to go and reads back any existing agreement. At Gordey's safe meeting
place, reopen Company to see the current quote.

The authenticated PostgreSQL test on `c95730b0` reproduced the original
HTTP 503 on stationary terrain. The corrected remote read returned HTTP
200 with `local: false` and no quote. The saved company root matched before
and after the request. The same test continued to Kamenny Brod by ordinary
continuous movement. The guard read settled the due arrival and returned
a local quote. Wrong-company rejection, agreement readback, exact retry
and overdue-wage refusal passed. The continuous-movement SQL suite,
server typecheck, scoped lint and formatting also passed.

In the native `c95730b0` run, the restored company walked to revealed terrain
near Staraya Melnitsa. Company opened with the normal guard availability text
and no visible service error. A stationary repeat captured HTTP 200 from
the guard-service endpoint. An intermittent cartography alert appeared
during the original trip, and the company still arrived.
[Guard service status and checks](../work-packages/WP-02.3.md#guard-service-status-away-from-kamenny-brod)

#### Paying overdue wages before joining the guard — 2026-11-30

At Gordey's meeting place, Company names the members with overdue wages
and directs the player to Payroll. Pay the overdue wages, then refresh the
offer to join the guard. The blocker includes wages already reserved and
still awaiting payment. An existing agreement still shows its current group
and can be ended.

Authenticated PostgreSQL on `d390325d` reproduced the old guard read's
failure to name the wage blocker and checked an unpaid partial reservation.
A direct entry attempt failed with the saved state intact. The ordinary
Payroll `PayClaims` command paid the overdue wages, and a refreshed quote
created a saved agreement. Active agreement and exact replay checks passed.
The source verification passed 39 focused checks, typecheck, scoped lint
and formatting, and stopped its disposable database.

On the earlier native `c95730b0` run, Gordey's panel showed the same
generic refusal on both attempts, and no agreement appeared. Payroll had
reserved 80 crowns that were still awaiting issue. The trace did not
retain a structured command rejection, so the second refusal's cause
remains unverified.

The native follow-up at Kamenny Brod on `d390325d` captured HTTP 200 from
the guard-service endpoint. The Company panel named Mora and Rell, directed
the player to Payroll and withheld the acceptance control. Payroll showed
80 crowns awaiting issue and zero under overdue wages. The guard warning
called the unpaid wages overdue, which conflicted with the Payroll label
for those reserved wages. The follow-up `5b8d4ef6` tells the player
whose wages are waiting and explains that issuing reserved money requires
access to the fighters' wallets. The mounted panel regression checked the
new wording and that an eligible quote restores acceptance. Native
verification of the revised wording and native payment and agreement entry
were NOT_RUN. The browser, app processes and disposable PostgreSQL were stopped.
[Overdue wage evidence](../work-packages/WP-02.3.md#overdue-wages-before-entering-guard-service)

### Integrated source and checks

The clean checkout of `9642534d` passed frozen offline installation, the
game-core, protocol, server and web production builds, the testkit build,
and server and web typechecks. Content validation accepted 138 assets.
All 84 focused checks in 11 files passed. Vite emitted the known chunk-size
warning. The main web bundle measured 7,840.99 kB minified and 1,795.79 kB
gzip. Native replay, performance, database integration and the full suite
were NOT_RUN in this check. The local worktree retains the logs in
`.claude/worktrees/painted-release-check-9642534d/output/release-check-9642534d/`.

The receipt quest restored its ordinary meeting points and paid 60 crowns
once in the native run. The atlas now refreshes surroundings after a tile
revision expires. The two mounted files passed 22 checks on the assembled
source `7fb8f3b2`; the dedicated tile tests exercised deliberate HTTP 409
responses. The earlier intermittent native cartography warning has no
confirmed HTTP cause. Native verification of the tile recovery was NOT_RUN
for this batch.
[Quest journey](../work-packages/M1-QUESTS.md#чужая-расписка--local-meetings) ·
[Atlas tile checks](../work-packages/M1-FREE-MOVEMENT.md#refresh-the-atlas-during-travel--2026-11-30)

The assembled guard and loot changes passed 13 focused web tests on
`0de10e46`, covering the guard panel, persisted roster commands and company
action retry.

The joint room, client, hunt, HUD and motion check passed 94 tests on
`accdd93a`.

Executable `03b929c3` includes the published quest journal fix `c56c911b`,
W09/W10 sprite delivery `babd817f`, the earlier exact narrative art, the
painted editor, and the existing private-control correction. The sprite
source check covers 347 packed action frames from 101 sheets. The W09/W10
gallery phase check at 100 ms showed separate poses, including W10's
raised-sword preparation and guard. Earlier
Empty Watch travel completed despite six unexplained HTTP 500 responses.
The saved plan's 87 traced replay reads all returned HTTP 200.
[Empty Watch and movement record](../work-packages/M1-QUESTS.md#empty-watch-in-the-painted-campaign)

The game-core, protocol, server and web production builds passed on the
`03b929c3` executable. Content validation accepted 138 registered assets.
Vite warned about a 7.84 MB minified main JavaScript chunk (1.79 MB gzip).

The follow-up sprite source `6202ee05` contains 355 frames from 104 sheets.
Four new sword-and-shield poses complete the W01 kit. Four new ready poses
give W05 all six equipment profiles with the same face. The existing stance
motion covers W05 actions awaiting dedicated drawings. A protected gallery
fixture exercised the ordinary gallery controls. The remaining action
inventory calls for 374 dedicated drawings across 40 incomplete kits.

The follow-up integration `ecfbf982` derives a fighter's appearance from
saved identity. The founder keeps a reserved appearance, and a pre-existing
fighter may receive a new portrait once when upgrading from roster-based
assignment. Tests checked portrait and equipped stance across recruitment
into a six-person party, departure, turn changes and encounter re-entry.
The gallery downloads missing first stances in the format the existing
sprite packer accepts through `--plan-poses`. The `ecfbf982` export listed
eight first stances. W13 needed bow, raider, great-weapon and fists. W15
needed sword-and-shield, spear, great-weapon and fists. The integrated check passed
111 Vitest tests, nine packer tests and web typecheck. Server typecheck and
the authenticated owner read passed on the equivalent company source. The
game-core, protocol, server and web production builds passed at `ecfbf982`,
and content validation accepted 138 registered assets. The web build
reported a 7,836.88 kB minified main chunk (1,794.49 kB gzip) and Vite's
500 kB size warning.
[Fighter appearance checks](../work-packages/M1-CAMPAIGN-BATTLE.md#stable-company-fighter-appearances--2026-11-30) · [Artist download](../wiki/battlefield-test-maps.md#первые-стойки-для-нового-оружия)

The team used that export to finish the eight W13 and W15 stances in
`f61bde23`. The protected gallery confirmed 54 illustrated ready stances
across nine fighters with six equipment profiles each. Its missing-ready
list is empty. The packer verified 363 frames from 106 sheets, all eight new
WebPs appeared in the production build, and 92 focused client tests passed.
The separate queue for dedicated actions lists 465 possible drawings in 48
incomplete kits. The eight newly illustrated equipment combinations
account for the 91 additional entries. Existing stance motion covers these
actions. [Ready stances and checks](../wiki/battlefield-test-maps.md#стойки-для-всех-комплектов-сменного-оружия)

The W13 bow kit in `0b528674` adds 12 action drawings. In the Combat Lab
animation gallery, choose the mercenary in green and equip a bow. The
1280 × 720 gallery check used seeded access and the default mill map and
loaded all 12 phase textures through eight controls. The production web
bundle includes them. The packer verified 375 frames from 110 sheets,
nine packer tests and 104 focused client tests passed, and the export
removed just W13 with a bow. The remaining dedicated-action queue contains
47 incomplete kits and 453 drawing opportunities. The art worktree retains
`output/fighter-loadouts/w13-bow/W13-bow-gallery-contact.png`. The browser
and Vite were stopped after the check.
[W13 bow actions](../wiki/battlefield-test-maps.md#движения-наёмницы-w13-с-луком)

The W01 spear animation in `6ee8cdb8` adds dedicated windup and recovery
around the existing thrust. Chrome at 1280 × 720 displayed all three
mesh textures in the Combat Lab gallery with a seeded access response.
The packer verified 377 frames from 111 sheets, and all 85 focused web
tests passed. The current queue has 451 optional drawings across 47 kits.
Native campaign verification was NOT_RUN for this art slice.
[W01 spear animation](../wiki/battlefield-test-maps.md#обычный-укол-копейщика-w01)

### Battle map atlas

The static atlas overview showed 12 distinguishable locations. Ground levels
and exit arrows were readable in the Tikhaya Gat and granary captures. The
Tikhaya Gat sample also showed the ferryman's walkway exit by name. The
ordinary hunts still use their authored battlefields.
[Atlas and sample exports](../../assets/art/combat/mill-generator/README.md)

#### Atlas route check — 2026-11-30

The in-memory check on `0ab5f268` ran the actual battlefield generator
and `planRetreatRoutes`, reserving the normal six starting cells per side.
All 240 catalogue layouts across 12 sites had distinct elevations. The
planner found all 2,880 deployment routes. An independent breadth-first
search from each of 960 individual gate cells reached every walkable
cell with obstacles and fire excluded.

A separate sample generated 108 fields using seeds 0, 731 and 4,294,967,295
for all 12 sites and three relief settings. Across both samples, 4,176
deployment routes and 1,392 gate-cell searches passed. The longest
deployment path was 10 hexes. The preview counts hexes and leaves fighter
occupancy and movement costs such as mud and climbs to the battle rules.

The earlier browser check on field 121 showed six routes per side, then
five for the edited side after its fighter was surrounded. Seed 731
covered native gate editing and saved draft readback below. These are
separate from the in-memory checks.
[Browser route preview](UNIFIED_MAP_EDITOR.md#routes-to-retreat-gates)

#### Editing generated retreat gates — 2026-11-30

The atlas archive contains 240 unique generated layouts. In the two-side
editor, apply a generated map to the draft, rename either retreat gate,
and paint its exit cells along the edge. Each gate requires at least one
legal exit cell. The multiside editor continues to use the existing V2
draft, import and validation path.

The Chrome check at 1280 × 720 used Tikhaya Gat seed 731 on `54a4b84d`.
It raised cell `(1, 1)` from height 0 to 2, renamed the left gate
«Тропа у мостков», added exit cell `(0, 0)` and removed `(0, 5)`. Both
gate names appeared on the field. The saved draft validated and reopened,
the exported JSON matched the saved scenario, and the first battle step
was accepted after launch. Web typecheck and 24 focused tests passed on
the same source. [Map authoring and checks](../wiki/battlefield-test-maps.md#выходы-с-поля-боя)

### Local performance

The focused daytime settlement sample ran from the `03b929c3` production
build in Chrome on an Apple M3 Pro with ANGLE Metal, at 1512 × 801 CSS pixels
and DPR 2. In the full 30-second trace, the root renderer reported 3,602
unique `DrawFrame` sequence IDs and 119–121 renderer frames per second across
all 30 complete one-second bins.

The separate ordinary encounter-entry capture used the `ecfbf982` production
bundle at 1200 × 757 CSS pixels and DPR 2. The page stayed visible, focused
and in the foreground. Its bound root renderer recorded 3,581 distinct
`DrawFrame` events over 30 seconds, with 111–120 per complete one-second bin.
The traced encounter and art requests returned HTTP 200. One company request
was canceled. The release worktree retains the trace and summary in
`output/m1-final-performance/painted-appearance-20261130-native/`.

- World atlas. An earlier trace contained 2,320 unique sequence IDs across 30 bins.
  The first ten bins showed 6–7 each. Later counts reached 23 and 113–120
  while the map was being panned. During the low-count interval, the
  `requestAnimationFrame` probe and `BeginFrame` still ran at about 120 per
  second. The capture lacks a timed input start and root-renderer binding.
  A separate 1200 × 757 CSS-pixel capture at DPR 2 bound the root renderer
  and layer for a complete window. During its 13.01-second pan it recorded 61
  trusted pointer moves, approximately 4.7 per second. Draw counts were
  approximately 9–12 per second during that pan and 5–7 at idle. A second
  bound capture recorded 475 trusted moves over 14.01 seconds, approximately
  33.9 per second. Its complete active bins recorded 36–41 draws each, with
  5–8 at idle. The atlas updates its SVG view box on matching pointer moves
  after a 4px drag threshold. These counts describe the sampled input
  workloads. Displayed atlas FPS remains NOT_MEASURED. The bound captures
  are in `output/m1-final-performance/painted-appearance-20261130-pan/`.
- Night settlement. The capture contains zero `DrawFrame` events. Renderer
  FPS is NOT_MEASURED.
- Protected development editor, three sides with twelve fighters each. The
  existing V6 preset validated and started, and Home showed all 36 fighters.
  Chrome 158 on the M3 Pro with ANGLE Metal ran at 1200 × 757 CSS pixels and DPR 2.
  The scene moved during the pan, with 59.4 trusted pointer moves per second
  over 14.007 seconds. The same-trace root renderer and layer binding found
  3,601 distinct draws, with 120 in every complete one-second bin across
  the 30-second window. An earlier editor trace lacked its start marker and
  yielded only callback cadence. The valid renderer sample is retained in
  `output/m1-final-performance/painted-appearance-20261130-editor/`.
- The protected V6 diagnostics on `7f4a9d15` showed all 12 + 12 + 12 markers
  and let the player hit-test them by day and night. The tab ran out of
  memory at revisions 263 and 528. Reload restored the battle both times.
  After recovery, the terminal became readable in both lights at revision
  536, round 11, and replay returned `MATCH`. Browser continuity failed.
  Production large-battle performance remains NOT_MEASURED.
  [MULTI-8 editor observations](../work-packages/M1-CAMPAIGN-BATTLE.md#multi-8-development-editor-observations--2026-11-30)
- The development-only follow-up on `41e52975` finished 536 steps in one
  protected Chrome editor tab with 536 saved receipts, no out-of-memory
  failure, and replay `MATCH`. At revision 125, retained React component
  timings fell from 205,153 to 4,159. The fixed run's sampled peak was 4,174.
  Independent marks and measures survived and a live observer still received
  the timing entries. The run used reduced motion after revision 6.
  Different foreground conditions preclude a throughput comparison.
  [Uninterrupted editor run](../work-packages/M1-CAMPAIGN-BATTLE.md#uninterrupted-36-fighter-editor-battle)
- A separate default-motion editor run on `41e52975` reached round 11,
  revision 536, in one tab and showed a readable day and night terminal and
  replay `MATCH`. The separate visible 30.001787-second Autoplay sample
  retained 36 active fighters at both ends and accepted 51 orders at
  1200 × 763 CSS pixels, DPR 2. Its root recorded 3,016 unique draws
  (93–112 per complete second). Median, p95 and maximum draw intervals were
  8.332, 14.922 and 79.235 ms. Sampled JS heap went from 64.1 to 71.2 MiB,
  and Start to populated Home took 2.286 seconds. The sample had no failed
  HTTP requests. MULTI-8 is complete for the development editor.
  [Default-motion evidence and limits](../work-packages/M1-CAMPAIGN-BATTLE.md#visible-default-motion-editor-verification--2026-11-30)

The `39d11331` re-entry sample used the production-rendered client and an
ordinary authenticated session against the locally compiled API. On the
same M3 Pro, Chrome used 1200 × 757 CSS pixels at DPR 2. After the return
summary had been closed, the idle map recorded 171 root-bound draws in
30 seconds, with 1–9 per second and no trusted input. Displayed FPS cannot
be inferred from those draws.

A separate reload reached the browser load event at 293 ms. Map controls,
the company and Каменный Брод appeared in the DOM at 1.79 seconds. The
automatic «Пока вас не было» summary covered those controls until it was
closed. These timings measure document load and DOM appearance. The capture
recorded zero failed requests, HTTP 4xx or 5xx responses, or console errors.
The settled archive offered no live result screen for sampling. The local
capture and method are in
`output/m1-final-performance/painted-release-candidate-20261130/README.md`.

Production 36-unit combat, sustained ordinary combat, the result screen and
interactive re-entry FPS remain NOT_MEASURED. The whole-route 60 FPS requirement
remains open. The release worktree retains the earlier trace summaries in
`output/m1-final-performance/painted-release-20261130-new-world/`. The owned
measurement listeners and containers were stopped after the run.

### Roadside quest — 2026-11-30

Take «Человек на обочине» from Агафья, travel to the roadside marker, and
open the journal. Choose to walk with Сидор. The rest control becomes
available after the required time elapses. Return to Березняк and hand
him over at Агафья’s.

The native run on `dd0eb9d8` used a real company and the ordinary walk and
handover controls. The isolated QA clock advanced 300 ticks for travel and
300 for rest. Before the second advance the rest control was disabled. Six
quest command POSTs and three movement command POSTs returned HTTP 200.
After handover, the treasury rose from 800 to 825 crowns, with 15 whole
rations and all three members. The completed, paid result and the 825-crown
treasury survived a normal browser reload and reopening the quest. Sidor
left the company's custody. The pilot stopped its browser, app processes and
transient database and identity containers.

The baseline run's API log contains three PostgreSQL deadlocks during hunt
reads (`40P01`). The 59 focused board, recovery, projection and domain tests
cover the separate after-exile unpaid handover and roadside flour controls.
Native trials for those two choices and API restart for the paid run are
NOT_RUN.
[Roadside actions and checks](../work-packages/M1-QUESTS.md#roadside-and-outdoor-quest-actions)

Hunt refresh source `64d72330` lets established hunts read their validated
genesis without row locks and takes the campaign clock before any due raid
write. The forced PostgreSQL regression reproduced the old lock ordering
and passed with the fix. All five targeted contract cases passed. The wider
encounter SQL run passed 30 of 32 cases. Both failures reproduced on the
unchanged baseline.

A separate native replay on `64d72330` used the same travel and rest
advances and the same paid handover. Six quest and three movement POSTs
returned HTTP 200, and browser reload recovered 825 crowns, the paid result,
empty escort custody, 15 rations and three company members. Across 376 API
completions the log recorded zero HTTP 500s or `40P01` deadlocks. Two guard
service GETs returned HTTP 503 while the company stood by the roadside near
Березняк after the QA rest and before returning. The hunt-lock worktree
retains the summaries and screenshots in
`output/playwright/roadside-native/`. The owned browser, app and container
processes were stopped.
[Hunt journal lock order](../work-packages/M1-QUESTS.md#hunt-journal-refresh-during-sidor-acceptance)

### The Missing Scout from startup fog — 2026-11-30

The native pilot on `477950a1` used an ordinary fresh forest patrol with
three members. It scouted visible terrain from Каменный Брод to Тихая Гать,
found Ивашка and returned him to Гордей. Reload kept the paid rescue,
cleared custody and 880 crowns after the 80-crown payment. A second reload
returned HTTP 200 for all 14 recorded tile requests. The pilot used QA
controls for elapsed travel time. The browser recorded session and movement
HTTP 500s before the handoff and no new HTTP 5xx on the continued leg.
Forced stale-tile recovery was NOT_RUN in the browser.
[Scout journey and evidence](../work-packages/M1-QUESTS.md#the-missing-scout-from-startup-fog--2026-11-30)

### Beta hunt · 17 December 2026

Local Playwright in Chrome 159, 1440 × 900. Ordinary Dex, real time and
isolated PostgreSQL, with no player-state edits. See the [build and storage
record](../work-packages/BETA-READINESS.md#storage-and-first-launch).
Files below are local under `output/beta/7d3c102d/hunt/`.

- **Стражи Ивы**, clean `7d3c102d`. Hiring Rell and Mora left 800 crowns.
  Ten rations cost 40. An equipment rejection left the captain unarmed
  and the warning carried into the battle. The driver also accepted
  «Чужая расписка» by clicking the first identically labelled control before
  selecting «Волчья тропа». Defense was accepted at revision 7. At 49 the
  company had lost two people, Mora had fled and no proof existed. Selected
  Mora as leader. Reload and a server restart retained her at 32/100 health
  with spear and coat, both deaths, 760 crowns and 37 whole rations.
  See `order`, `result`, `succession`, `heir` and `heir-restart`.
- **Белая Ива**, separate world. Reproduced the enabled travel-time action
  and 409 `UNSUPPORTED_ACTION`. After the fix all nine equipment buttons
  were disabled en route and all nine changes succeeded after arrival.
  See `b-rejected`, `b-blocked` and `b-ready`. The driver timed out waiting
  for Defense during the opening turns. SQL showed 15 timeout orders and
  zero player orders, defeat at revision 57 and zero proof. Exclude this
  run from manual combat and balance judgments.
- **Соколы**, executable `5cb8031a` (tree `2e29e5f6`). The earlier folder name
  identifies the assembly. From ordinary login, Лада hired Rell and Mora,
  equipped all nine items at Северный Двор, bought ten rations (800 → 760)
  and travelled to Березняк. The initial estimate was 445 seconds. Accepted
  «Волчья тропа» for 80, joined on the square and submitted Mora's Defense
  at revision 7. Single-action autoplay followed. SQL recorded 22 account
  orders including Defense. At revision 40, round four, all three returned
  alive and three wolves were dead. The public log showed 53 events.
  See `c-ready`, `c-terms`, `c-hunt.mp4` (21 seconds), `c-result` and `c-log`.
- One proof was on the ground, then held, then redeemed at Тихон's house.
  The treasury went 760 → 840 and the issuer 160 → 80. The card showed a
  completed job. After reload, sent the same authenticated PRESENT body twice
  as a transport check. Both retries returned 200. The first raw JSON string
  comparison differed (the stored JSONB response uses a different field order).
  The two replay responses matched on all five fields, including command,
  receipt and public revision 4. SQL still linked exactly one redemption to
  one matching receipt. After a server restart the existing session restored
  840 crowns and a paid card without another handover action. See `c-pelt`,
  `c-paid-card`, `c-retry-fields.json`, `paid-sql.txt` and `retry-sql.txt`.
- A direct order toward unexplored Тихая Гать was refused. The map retained
  Березняк and suggested scouting a nearer known section (`c-unexplored`).
  No treatable wound was available on the paid save. Continue with task 2.3.
  These are scripted observations. New-player comprehension, the second
  payment and the full facing matrix remain unverified. During travel,
  expired tile requests returned 409 and subsequent tiles rendered. During
  restarts the dev proxy briefly returned 500 before the API listened.

### Second departure and care

**20 December · retrospective, local.** The same Соколы save continued
from [the wolf payment](#beta-hunt--17-december-2026) through
[the scout's return](../work-packages/CAMPAIGN-DEPTH.md#paid-company-run).
Ordinary time. From 840 crowns the captain distributed 220, then received
80 for Ивашка. Both personal purses held 160. After two restarts and
a repeated handover the treasury held 700 and custody was empty.
The team rested but had no wound requiring treatment.

In the separate [care runs](../work-packages/WP-02.4.md#rest-after-a-severe-wound),
Mora received treatment and Борис treated himself after the mill defeat.
Each used one kit. Борис kept 724.18 crowns at treatment, paid 16.01
to the families and earned 30 on the next delivery. Restart retained
738.17, one kit and no wound. QA time advanced travel and healing in
that run. These checks cover stage 2.3 across revisions. An unaided
pilot on a single final build remains outstanding.

### Native hunt outcomes

- On `4f83158b`, the company accepted «Чьи волки» and scouted toward
  Тихая Гать with ordinary atlas clicks after direct travel hit fog. It
  found both clues, spared the pack and reloaded with 800 crowns and three
  fighters. Кондрат refused the next offer, and the private guide promised
  a 25% shorter route. A second company saw the public ending alone. The
  guide's travel time was NOT_MEASURED and the native kill ending was NOT_RUN.
  [Spare ending and privacy check](../work-packages/M1-QUESTS.md#чьи-волки--spare-the-pack)
- On `accdd93a`, the controlled count rose from zero to three against three
  opponents. The browser stopped observing before Rell's reply. A later read
  confirmed an accepted `defend` receipt at revision 7, a public
  `unit.defended` and the saved defeat at revision 61.
- A separate run of `03b929c3` (checkout `4ddad291`) showed all three company fighters
  and three opponents 1.28 seconds into the battle. Mora's manual Defense
  order was accepted at revision 7, followed by 26 ordinary single-action
  orders. The company won in round four at revision 40. All three company
  fighters survived and all three hostiles fell. At 1280×720 the lower
  controls fit at y=677–697.
- The winning company took the leader's pelt and presented it to Tikhon.
  The payout confirmation showed 80 crowns and the treasury rose from 800
  to 880. The hunt was complete and the handover control was gone. Tikhon's
  restored 48px portrait was visible beside his name in the payout capture.
- Rell completed the three-day sword course in Kamenny Brod. On the isolated
  QA clock the course advanced from tick 320 to 3320. The treasury dropped
  from 880 to 865 crowns and Blades rose from 4 to 8. A normal page reload
  after server restart kept the existing authenticated session and showed
  865 crowns and Rell's
  completed three-day course, 15 crowns paid and Blades 8. The hunt read as
  settled with terminal effects applied, reward received, no repeat available
  and no remaining pickup targets. Six movement reads after restart returned
  HTTP 200. The browser recorded zero console errors during that readback.

The campaign pilot worktree retains `06-retry-victory-round4.png`,
`07-hunt-reward-880-crowns.png` and `08-guardhouse-rell-blades-8.png` in
`output/playable-campaign-final-20261130/`. A first-time reviewer could tell
what to do next from the reward and course captures.

The follow-up `ecfbf982` pilot exposed a camera defect at 1280 × 720. The
camera framed a moving wolf and kept that framing through the enemy's turn.
Most company fighters were cropped above the top edge. The encounter-entry
frame trace above records renderer cadence for its own window.

Correction source `7a62efc4` passed 51 focused tests and its web production
build. An authored 1280 × 720 fixture used the six-unit Wolf Trail layout
and the campaign HUD. The three company figures measured 142–159 px high
and stayed visible with the moving wolf after it advanced and retained its
activation. The capture is
`output/campaign-camera/1280-wolf-trail-opening-after-move-fixture.png` in
the camera worktree. Native verification of the corrected enemy-turn view
remains open.
[Camera behavior and checks](../work-packages/M1-CAMPAIGN-BATTLE.md#company-camera-during-enemy-turns--2026-11-30)

### Post-win provisions and recovery — 2026-11-30

After the hunt and course, open the Kamenny Brod market to buy provisions,
then use Company to assign a wounded fighter to recovery. Reopen Company
after enough time has elapsed to check the fighter's health and assignment.

The restored winning company in the post-win run on `dd0eb9d8` bought five
rations at four crowns each. The treasury went from 865 to 845 crowns,
whole rations from 15 to 20, and market stock from 300 to 295. Дозор had a
light wound and 29/100 HP when assigned to recovery. The permitted QA
control added 100 ticks. He then had 100/100 HP and no known wound, and he
remained assigned to recovery. A page reload confirmed those results,
three members, 20 whole rations and 845 crowns.

The release worktree retains the market and recovery captures and
`recovery-check.md` under `output/post-win/`. The one-company pilot stopped
its browser, app processes and disposable database. API restart after this
recovery is NOT_RUN.

To reproduce locally, restore a disposable copy of
`retry-win-state-4ddad291-private.dump` from the ignored
`.claude/worktrees/playable-campaign-integration-20261130/output/playable-campaign-final-20261130/`
pilot output and sign in through the original loopback Dex issuer with the
matching documented fixture.

#### Equipping kept battlefield gear — 2026-11-30

After an ordinary battle, pick up locally accessible hostile gear and
transfer it to a fighter. Equip it from Company and check the slot after
reload. A lost equip reply can be retried from the saved request. A spare
item can be sold at the Kamenny Brod market.

The fix in `3410f9e8` accepts canonical hostile item IDs in initial equip
storage and reload. The mounted test persisted and decoded an equip
request for a 199-character ID, then replayed the exact body. All 16
focused tests across five files passed. The earlier native HUNT-03 journey
on `aef96bbc` picked up a raider's weapon, equipped it on Rell and sold a
spare coat for five crowns. A fresh native loot run on this release head
is NOT_RUN.
[Equip and sale evidence](../work-packages/M1-CAMPAIGN-BATTLE.md#equip-retained-hostile-loot--2026-11-30)

### Transport recovery and retreat

The authenticated PostgreSQL and Colyseus SDK case in `720871d8`
exercised the M0 diagnostic transport. After a 4010 disconnect it restored
the socket and accepted an owned move from `(-2, 0)` to `(-1, 0)` at revision 1
in both rooms. The exact authenticated HTTP retry returned the original receipt.
The later replay and reopen still read revision 9.
[Reconnect test and evidence](../work-packages/M1-CAMPAIGN-BATTLE.md#owned-battle-order-after-socket-recovery--2026-11-30)

An ordinary V6 Wolf Trail PostgreSQL case verified that hostiles escaped,
survivor pools were saved, proof stayed unavailable and the hunt could be
retried. The mounted owner retreat control and legacy survivor replay have
separate coverage.

The authenticated V6 PostgreSQL case in `c700222b` joined two companies through
the ordinary Wolf Trail command path. All six player-owned fighters used
quoted moves to their side's exit cells and withdrew alive. Each command
replayed its original receipt. Canonical replay matched the saved state.
The hostiles won, both companies left the encounter, and the hunt remained
active with zero pickup targets, zero proof and no payout. The selected
PostgreSQL scenario passed and its isolated database was removed.
[Owned withdrawal and settlement](../work-packages/M1-CAMPAIGN-BATTLE.md#owned-withdrawal-from-the-wolf-trail--2026-11-30)

In the separate native camera-build attempt, the authenticated owner used
the ordinary Join control and received HTTP 200. The saved result returned
the company to the world at 800 crowns with Mora, Rell and Дозор dead and
new orders closed. The driver trace stops short of verifying a native
owner withdrawal after Join.

#### Selecting a retreat cell — 2026-11-30

On an owned turn, select a reachable retreat cell from Battle Orders or the
field to see its quoted action and stamina costs. Choose Move to spend
those resources. Select Retreat after the fighter reaches an authorized
exit. The dock keeps unreachable exits visible and restores orders for
the same fighter when the current public revision and private grant match.

Eight focused web tests and the web production build passed on `c0baa6c6`.
In a separate native browser run at 1280 × 717 on that source, the player
joined Wolf Trail once through the ordinary place board and received
HTTP 200. The order dock let the player change the selected exit from
`(-3, 0)` to `(-3, 1)`. The server accepted three Move and Retreat pairs
at revisions 7–12. The battle resolved at revision 12 with all three
company fighters withdrawn alive at 56 HP each. The retreat pilot worktree
retains `result.json`, `first-confirmed-action.png` and `terminal.png` in
`output/native-retreat/live/`.
[Retreat controls and checks](../work-packages/M1-CAMPAIGN-BATTLE.md#pick-a-retreat-cell-from-battle-orders--2026-11-30)

On the preceding `365310cc` draft head, the advisory PR scope check passed.
Clean-checkout verification stopped in the repo-wide formatter on
unchanged historical documentation.

Full M1 owner acceptance remains open. Production capacity and enjoyment are
NOT_MEASURED. [M1 acceptance history](https://github.com/Vovanostm/warwrit/blob/1dfa0c96abbdc2547c49d7396f94c0788474d415/docs/engineering/roadmap/m1-acceptance.md)

## Campaign integration candidate — 2026-11-30

The player signs in through the ordinary game, starts or reopens a company,
chooses equipment and provisions, then takes a local contract. In Березняк,
prepare for «Волчья тропа», enter from the map and fight with the campaign
battle controls. After victory, take the trophy, return to the issuer and collect
the reward. Inspect the saved skills, spend available training time, and treat
or rest wounded fighters before the next departure. In Каменный Брод,
«Пропавший разведчик» offers another route through the campaign. The Old Mill
approach exercises map knowledge and the new battle art.

A route across unexplored terrain calls for scouting along visible landmarks.
If a company is still preparing, the player can renew readiness. A defeat or
retreat keeps the actual consequences and leaves any unearned payout
unavailable. If a reply is lost, retry its existing command. Reconnect to a
live fight or reopen a resolved hunt after reload, then verify the troop,
treatment, trophy and payment state after a server restart.

The observable outcome is one ordinary company that can progress from contract
selection through real combat to a saved reward and another departure. The
atlas editor and fighter gallery have their own diagnostic entry points. Any
accelerated campaign time applies only to an isolated QA world.

### Integrated source and verification

The private branch `codex/playable-campaign-integration-20261130` starts at the
verified main commit `0890cb63`. It integrates [onboarding and equipment
readback][campaign-pr437], [skills and leadership][campaign-pr438],
[distinct allied fighters][campaign-pr439], [the painted HUD][campaign-pr440],
[battle motion][campaign-pr441], [guard training][campaign-pr442],
[hunt payout][campaign-pr443], [the battlefield atlas][campaign-pr444],
[fighter art][campaign-pr445], [the missing scout][campaign-pr446],
[renewable hunt readiness][campaign-pr447] and [wound care][campaign-pr449].
The newer illustrated loadouts supply the distinct armed and unarmed allied
figures. Both allied turn labels and the payout guidance use the same
campaign presentation. Atlas scaling applies to the full sprite bounds while
the motion camera follows active fighters.

[The separate moral quest branch][campaign-pr448] at `999532c1` includes native
playthroughs of both endings for Empty Watch, Foul Well and Blue Kerchief.
Its divergent foundation adds alternate combat and economy work, a Return
Report subsystem and migrations 0026–0032. This candidate retains the main
schema through 0025 and defers that dependency stack. Source-branch evidence
belongs to that branch.

Status: PUBLISHED in [draft PR #452](https://github.com/Vovanostm/warwrit/pull/452).
On the combined executable commit `b47b7b2b`, the pinned
dependency install, game-core/protocol/testkit builds and web/server type
checks passed. A single focused Vitest run passed 231 tests across 20 files,
covering hunt readiness and payout, course and care, scout, battle presentation
and motion, atlas generation and editor behavior, and public DTO validation.
Formatting and ESLint passed for the resolved code paths, as did the candidate
diff whitespace check. The full suites and production release checks are
NOT_RUN. Campaign performance is NOT_MEASURED. Full M1 acceptance remains open.

### Battle recovery and the saved loss

At 1280 × 720, an ordinary local company reached Березняк, took «Волчья тропа»
and entered the encounter. The isolated web process initially sent WebSocket
traffic to the wrong realtime listener. After that configuration was corrected,
the saved encounter had resolved. Normal re-entry showed all three fighters
dead, 27 rations and a treasury of 800 crowns. The 80-crown trophy reward was
unpaid. The journal still offered a rematch, which the server refused with 409.

The existing battle connection status and retry now appear above the map
after discovery, and a loaded battle takes over the screen. In the hunt
journal, the company summary now controls whether the player can start a new
hunt action. The journal remains readable and an already-saved command can
still be retried with the same request. On the same saved company, normal
reload showed «участие завершено» with the closing message. Signing in again
and using «Обновить контракт» kept the closed status and the journal showed
only its refresh action. The loss remained in the retained save.

On the recovery commit `ed0e8a81`, the follow-up web type check, scoped lint
and whitespace check passed. The
affected Vitest rerun passed 31 tests across five files, including recovery
placement, same-panel retry, the terminal journal and exact-command retry.
A live browser retry during an active encounter and the victory-to-payment
journey are still pending.

### Control of an admitted company

After «Вступить в бой», the ordinary company sees its own fighters counted
under its control. On an owned turn the player can issue an ordinary order
from the painted dock, including at 1280 × 720. If the public battle and the
private control grant reach the browser in either order, the controls become
available when both refer to the same revision. Other companies' fighters
remain inspectable. Reload and reconnect rediscover the saved encounter and
its valid grant. A finished battle shows its result in place of orders.

Check this through an ordinary authenticated company with a legal field
party. Confirm the owned count, submit a real order and observe its receipt.
The saved first and second losses remain in their respective test worlds.

With the corrected realtime proxy, a second company accepted «Волчья тропа»
and reached the painted battlefield. Both public projection and room-ticket
requests returned 200. The initial readout showed 0 controlled units. A
round-one frame then showed Дозор's two-point movement quote, which requires a
matching private grant. The secondary command row was clipped at 1280 × 720.
The browser sent zero player orders. Round eight ended with three company
deaths and all three wolves still active. This run demonstrated admission and
at least one matching grant. This run did not demonstrate an order or payout.

The candidate reuses the paired room projection and buffered private grant
from `434a8e86`. Commands still require the same encounter revision. The
painted dock reserves more height for the secondary orders, and succession
polling stops after the server declines or completes the choice. At a different
company's hunt, the journal explains when the first admission has closed
helper participation and leaves the player free to choose another contract.

Both application type checks and 96 focused tests in nine files passed. The
tests cover in-flight revisions, future-grant buffering, session and encounter
refusals, privacy of shared state, resolved succession and the outsider hunt
card. Scoped formatting, lint and whitespace checks passed. For the later
control and dock checks see [native hunt outcomes](#native-hunt-outcomes).

[campaign-pr437]: https://github.com/Vovanostm/warwrit/pull/437
[campaign-pr438]: https://github.com/Vovanostm/warwrit/pull/438
[campaign-pr439]: https://github.com/Vovanostm/warwrit/pull/439
[campaign-pr440]: https://github.com/Vovanostm/warwrit/pull/440
[campaign-pr441]: https://github.com/Vovanostm/warwrit/pull/441
[campaign-pr442]: https://github.com/Vovanostm/warwrit/pull/442
[campaign-pr443]: https://github.com/Vovanostm/warwrit/pull/443
[campaign-pr444]: https://github.com/Vovanostm/warwrit/pull/444
[campaign-pr445]: https://github.com/Vovanostm/warwrit/pull/445
[campaign-pr446]: https://github.com/Vovanostm/warwrit/pull/446
[campaign-pr447]: https://github.com/Vovanostm/warwrit/pull/447
[campaign-pr448]: https://github.com/Vovanostm/warwrit/pull/448
[campaign-pr449]: https://github.com/Vovanostm/warwrit/pull/449

## First contract discovery and opening choice — 2026-11-28

A player new to Warwrit signs in, compares the three available companions and chooses one or two. The opening shows their roles and equipment so the player can weigh the choice against the signing cost and food supply. On the world map, a player already at a settlement can open it directly from the travel panel and find local offers. They can also take the road, inspect the company or close the settlement. Away from a settlement the travel panel continues to show movement and arrival information.

In the elder’s house, the player can read what happened before accepting the mill contract. Accepting saves the existing contract and unlocks its existing objectives. Reloading keeps the chosen company and contract. A failed request retains the ordinary retry path. The direct check starts with Dex and a new company, then follows the settlement button to the elder and finds the accepted contract after reloading.

The baseline browser pass used two fresh companies on an isolated PostgreSQL and Dex stand. The independent first-time player selected companions by name alone and initially saw travel instructions with no prompt to visit the town. At the elder's house the player could offer help after the first company took the contract, with no explanation for the missing acceptance action. The appeal and its revision use the established mill-worker facts from [Porechye](../wiki/world/porechye.md#когда-молчит-мельница--cim1mill-worker01).

The revised browser pass at 1440 × 900 signed in to a fresh company, displayed all three equipment lists, chose Mora and Kest, checked the 800-crown opening balance, and reached the elder via the travel panel. The second company saw who could still help and why it could not take the same contract. Another check bought ten rations for 40 crowns at the granary. The settled balance of 760 crowns and 37 full rations both survived reload. The market now withholds the quote until the price is available. The displayed duration accounts for food already opened today.

Web and server type checks, 15 focused tests, and the text checker passed. The full quest, campaign performance, and release acceptance are NOT_RUN. The baseline tester's purchase check encountered a development server restart. The completed purchase and reload were verified separately on a stable server.

## N01 reconciliation — 2026-11-09

[N01](../work-packages/m1-next/01-integration.md) records the separate local
`codex/n01-integration` candidate, integration commit e8784c1c, based on current
main3c55cf35 and PR430d22336a4. The only conflict was additive changelog text;
executable code is unchanged from PR430. PR428 is merged; PR429/430 remain open,
and their source branches plus all retained failed WLC08 worlds are untouched.
November 8 navigation/advisory amendments are retained; the previous roadmap is
preserved in [dated history](ROADMAP_HISTORY_N01.md).

Fresh normal OIDC/new-company/contract/equipment/supply/restart/re-entry PASS at
measured1440×1000: Дозор N01, three living people,760crowns,37rations, Rell's
sword/shield, accepted mill contract.18canonical groups match across restart.
Production builds/debug refusals,40integration-mode checks,51focused unit checks,
migration smoke and isolated owned-save restore25→22→25/readback PASS.
Owner continuation on November9 authorizes finishing N01 and merge, permitting
a new player save. The migrated isolated N01 save now also passes ordinary OIDC
entry, an equipment command and restart/readback; all INT-1–6 pass under that
accepted fallback. Historical-player-save proof remains NOT_RUN. Publication and
merge readback: PR430 MERGED at00:18:43 Moscow on November9 as9a1bcc42, expected
heada5a4ef2c. GitHub also marked PR429 merged. N01 is DONE/MERGED under the
approved fallback; full M1 remains unaccepted. Detailed commands,
actual probe failures, remaining limits and reproduction are recorded once in N01.
All previous WLC08 evidence below remains historical and unmodified.

### Successive equipment orders

In the ordinary company roster, equip a sword and then take its shield. After the first receipt, the roster waits for the updated company snapshot before enabling the next equipment or camp order. The player can then take the shield or choose other gear from the updated list. If the snapshot cannot be loaded, the roster keeps the last known equipment and shows its existing refresh action. Commands and retries retain their existing receipt rules. The new loadout persists after reload.

Check by delaying only the company read after the sword command. The shield button should wait for that read, then its command should use the new revision and survive reload.

Chrome at 1280 × 720 reproduced stale equipment requests during preparation for the Wolf Trail. On the fixed build, holding the ordinary company GET after the accepted sword order kept the shield control disabled. Releasing the GET enabled the shield order with the sword receipt's revision 2. The shield receipt advanced to revision 3. Reload retained the sword and shield. The UI waits for the read belonging to the current refresh and world snapshot. Fifteen focused web tests, web typecheck, scoped ESLint and formatting passed. Owner acceptance and a full equipment and camp replay are NOT_RUN.

### Renewing hunt readiness

At the hunt site, one company confirms it is ready while the other prepares. If the waiting company's saved state changes, its contract shows that its readiness needs confirmation and offers «Подтвердить готовность». If the partner tries to enter first, the refusal points to the other commander. Each company can refresh and confirm through the contract card. Admission still checks the current companies, their location, loadout and fresh consent. A refused activation retains the existing consent and starts no battle.

Check with two ordinary accounts. Register one company's readiness, change that company through an ordinary command, and try to start with the other company. Verify the explanation and confirmation action, then confirm again and check that both parties enter the same fight.

On the combined campaign build in Chrome at 1440 × 900, two local companies accepted and offered help through the ordinary contract. The QA clock accelerated their travel only. The helper's stored consent used revision 25 while its saved company had reached revision 29. Before the fix the owner received a generic refusal and the helper's card hid JOIN. After the fix the owner saw who needed to confirm, the helper used «Подтвердить готовность», and the owner's next JOIN opened the same encounter for both accounts. The subsequent battle passed through AFK turns and ended in defeat. Victory, payout and skill progression on this combination remain NOT_RUN.

Four targeted PostgreSQL tests passed, covering revised consent, current consent at separate campaign ticks, departure from the objective, and the incomplete loadout refusal. The revised-consent test confirms no partial state change on refusal and successful admission after a fresh consent. Twenty-three focused protocol and web tests, both app typechecks, scoped ESLint, formatting and the Russian wording checker passed.

## Scope and player result

Prove the ordinary persistent company loop on the integrated candidate, without
editing account/company/world/time/combat state. Start with local Dex OIDC and a
new company, equip, buy provisions, accept authentic contracts, physically travel,
enter actual PvE through normal admission and use the ordinary HUD. Preserve the
real outcome and casualties; obtain physical proof, return/present, receive one
lawful reward, treat/rest/pay, take another contract, restart and sign in again.
Refusal must explain its prerequisite; lost replies/exact retry and reconnect must
retain server-owned results once. A defeat is a real outcome, not a passing proof/
payment journey. Missing wounds cannot be fabricated to claim treatment coverage.
The full accepted M1 scope still includes the roadmap's company/content/co-op criteria.

### Equipment before the Wolf Trail fight

The player outfits the company, takes «Волчья тропа» at Bereznyak and selects «Вступить в бой» from the square. The roster shows which hand item belongs with an equipped or carried weapon. If a field fighter holds only part of a fighting loadout, the join response tells the player to open «Отряд» and finish equipping the fighter. A fighter with both hands empty can still fight unarmed under the existing tactical rules. After completing the kit, the player tries the same contract again and sees the agreed battle. Reload must restore the confirmed encounter.

Derive the refusal from the same hand-slot rules the combat projection uses, for the requester’s own field party after the contract validates participation. Keep the failure atomic and preserve the accepted contract and equipment. Use the existing item catalogue for the roster hints. Check the normal path in Chrome with only swords equipped, then with their shields, and cover the refusal and successful retry at the authenticated command boundary.

On main, an ordinary local company with two equipped swords and both shields stowed reached Bereznyak, accepted «Волчья тропа» and received a generic `NOT_AVAILABLE` at JOIN. The battle projection correctly refused the incomplete kits. The campaign now returns `INCOMPLETE_LOADOUT` for the joining company's own field fighters and explains how to finish the kit. The player critic could find the shield actions in the roster and asked which fighters needed them. The revised message directs the player to check every fighter holding a sword.

In Chrome at 1280 × 720, a fresh local company saw the revised message, equipped both shields and opened the battle from the same contract. The admitted party used two sword-and-shield profiles and one unarmed profile. Reload opened the same encounter, and cash remained 800 crowns at admission. PostgreSQL verified that refusal preserved the company and contract rows and that re-equipping through the ordinary command allowed one admission. Both existing wolf battle and terminal runs passed, including the case with a QA time offset. All 81 focused tests, server and web types, scoped ESLint, formatting and the Russian wording checker passed. Browser verification stopped after confirmed battle entry and reload. The browser result and reward on this change and owner acceptance are NOT_RUN.

Also check Combat Lab setup/activation/manual/autoplay/replay/cleanup and World/
Battle Map drafts/validation/export/invalid-publication refusal. Developer scenarios
are isolated in `playground`; their combat does not establish campaign acceptance.
Retain versioned replay, saves, archived provenance and dated owner decisions.

## From a won hunt to payment

After a hunt victory, the result offers «К поручению». The player opens the local place tab, checks that the result is saved, takes the named trophy and presents it to the issuer. The contract names the amount due and confirms that amount after the player's company receives it. A helper who did not hold the trophy sees that the issuer already paid. A missing destination leaves the proof on the field with a clear explanation. Retried commands continue to use their saved request. The existing pickup, custody and payout rules determine the saved outcome.

The direct check is «Волчья тропа»: win, open the contract from the result, take the pack leader's pelt, show it to the elder and compare the company treasury before and after payment and after reload.

2026-11-28, Chrome 1440 × 900, isolated PostgreSQL. A test company equipped its fighters, traveled to Bereznyak, accepted the contract and won through campaign controls. The QA clock advanced travel only. The victory button opened the place tab and offered «Забрать шкуру вожака» with one valid destination. The company showed the pelt to the elder. The card confirmed the payout and the treasury went from 800 to 880 crowns. An exact repeat returned the original receipt. Reload retained 880 crowns and the completed contract.

The critic identified the missing handoff on the original result screen and confirmed the new action and payment in the final captures. A follow-up on a separate retained victory confirmed that payment scrolls the receipt into view and moves focus to it. The 66 focused tests, targeted PostgreSQL test for one payout and recipient visibility, web and server typechecks, scoped lint and formatting passed. A full run for the other hunt profiles and owner acceptance are NOT_RUN.
Remove stale operational guidance, preserving local UI acceptance for damaged journeys.

## Owner amendment — accelerated QA campaign time, 2026-11-08

Owner explicitly requested «Ускорь время и добавь возможность ускорения времени
для playground» and authorized player-two's ordinary login/company/physical PvE.
This supersedes the natural-payroll wait for this isolated acceptance stand only.
Accelerated observations must be labelled; they do not prove real six-hour waiting.

Add a development-only campaign-time panel to Playground. An operator must opt in
with `PLAYGROUND_CAMPAIGN_WORLD` equal to this stand's configured world. Default
Playground remains sandbox-only; production/unknown environments refuse this mode.
Use an exclusively owned disposable database, never a retained player stand.
The panel explicitly names the affected QA world, current campaign tick and fixed
forward steps1/10/100/1000. This exceptional QA control affects that world, unlike
ordinary sandbox commands. No arbitrary world input, reverse time, money/item/
health edits, wall-clock/auth/session/deadline changes or autonomous speed loop.

Existing `readWorldClock` remains the clock owner. Under its world-row lock, advance
simulation offset `qa_offset_ms` by the duration of the chosen campaign step and
atomically retain an account-scoped exact request/receipt in migration0024.
Migration0025 owns the offset; ordinary worlds retain zero. Millisecond movement,
campaign ticks and world light share that adjusted clock; authentication/session
expiry and combat deadlines retain real time. Exact retry returns its receipt; a conflicting
ID refuses. Reject advances while a canonical encounter is active to preserve
combat admission/effect timing. Ordinary movement, food, wages and rest then assess
elapsed campaign ticks through their existing server/domain paths; no second
settlement engine. Time remains advanced after restart or disabling the tool.
Rollback refuses to discard an existing adjustment journal; it cannot rewind time.

The UI persists the request before sending and offers exact retry after reload or
lost response; storage failure prevents a new command. Existing OIDC/allowlist/
origin/loopback/production guards own access. Verify real SQL atomicity/concurrent
retry/conflict, disabled/wrong-world/production/foreign session and active battle
refusals, restart readback and no direct finance/item mutation by the clock command.
Then use the panel in the ordinary journey and record actual lazy settlement.

## Candidate and dependency boundary

Base `fdbb0dc2764803a28098ad3f85985a02c8122ece` (main at initial live readback).
WLC-02 PR420, WLC-03 PR421, WLC-04 PR424 and WLC-05 PR426 are merged there.
WLC-06 PR428 head `d2d82bc3340f6546aa04f2a447c778ce0d617d58` and WLC-07 PR429
head `b58c87ce3f489484a9fd8cdf1eecf2efd8c6203b` are OPEN/NOT_MERGED. They are
explicitly included in this integration branch, without changing either writer's
branch. Their earlier results do not prove this new combination. Local integration
commits `f2cf972e` and `da3e8174` preserve both histories; only additive documentation
conflicts required resolution. Final checked executable SHA is recorded below.

Version pointers (read directly from this candidate):

- `assets/manifest.json`, schema1, active runtime revisions and archive source links;
  current world raster `atlas-v6`, saved namespace `world.porechye.atlas-v1` retained.
- Campaign/Combat Lab `m1-domain-bridge-v5`; historical M0/sprite replay versions retained.
- Playground schema2, `playground-v2:m1-domain-bridge-v5`.
- Map artifact schema1, `map-v1:atlas-v6:sprite-prototype-v4`; published content
  applies to new worlds only and is never assigned to existing saves by the editor.
- Ordered migrations0001–0025; no released migration changed.
- Pinned Node24.20.0 / pnpm11.25.0, frozen existing lockfile; Babylon is the renderer.

## Owned resources and reproducibility

Dedicated Compose project `warwrit-wlc08-20261108`, PostgreSQL54808, Dex55808,
API33808, realtime33809, web53808. Generated ignored `.env` and Dex config follow
[the isolated ordinary setup](LOCAL_DEVELOPMENT.md#isolated-ordinary-game-worktree--176)
with these matching ports. `pnpm install --frozen-lockfile`, `pnpm db:up`,
`pnpm db:migrate:up`, `pnpm dev` launch the ordinary game. The original dirty
checkout, other stands and saved companies are untouched. Graph index refers to
the original old checkout, so discovery here uses owning source and `rg` fallback.
Raw logs are ignored under `output/wlc08/`; durable summarized evidence lives here.

## Integration result — 2026-11-08

**Representative ordinary company loop PASS, with explicitly accelerated QA time.**
Executable candidate `0c0aae839c884403a2389562808485604acc80bc`;
tree `98c5ae3cac07fcc5bbc01019a00a0d1a9862cbec`. Later delivery changes are
documentation/screenshots only. Publication SHA and final-head check results are
recorded in the integration PR. Status PUBLISHED / REVIEW / NOT_MERGED;
full M1 remains NOT_ACCEPTED. No old CI result is reused as new integration proof.

### Ordinary journey (all actions through the game UI)

Final empty database `wlc08_final`, migrated0001–0025; ordinary `pnpm dev`.
Dex player-one owns `1ff758bf-31f7-4fb3-b714-e1b09c71fc50`, «Итоговый дозор WLC08»;
player-two owns `e58e721d-1987-49d9-8799-fa39ff69515e`, «Итоговая помощь WLC08».
Neither account, company, route, combat result nor inventory was repaired in SQL.

| Requested steps                             | Actual result                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–3 OIDC, creation, initial people/property | Both ordinary OIDC accounts created companies with a leader and two selected companions. Main cash800,27rations after opening upkeep. Main chose Rell/Kest; helper Rell/Mora.                                                                                                                                                      |
| 4–5 Equipment/provisions                    | All9equipment actions accepted for each company; main bought10rations for40crowns:760/37. One prematurely repeated helper click left a shield unequipped; the real JOIN refused. The missing shield was equipped normally and consent renewed, with no code/state bypass.                                                          |
| 6–8 Contract/travel/arrival                 | Main accepted HUNT-02 at Bereznyak, then physically travelled Bereznyak→Kamenny Brod→Bereznyak before JOIN. Both had initially travelled from Severny Dvor. Fixed QA steps closed the saved routes through the ordinary movement worker.                                                                                           |
| 9–11 Actual PvE/HUD/outcome                 | Helper HELP/JOIN, then owner JOIN activated both rosters. Encounter `0e8d9b21-03b3-4b1c-b21f-7a65de5cf3c1`, bridge-v5, resolved revision52/round4,52commands/52receipts. Manual attack accepted after API restart; subsequent actions used ordinary HUD's single-action chooser. Victory:5allies standing, Kest dead,3wolves dead. |
| 12 Consequences                             | Terminal effects committed once; Kest's death and minor-wound/death history persisted. His raider weapon and coat stayed in the company's supply. Two survivors retained reduced health/stamina and damaged armour.                                                                                                                |
| 13–16 Proof/issuer/presentation/one payout  | Picked the actual unique pelt into the supply container, returned to the elder's interaction and PRESENTed it. Cash760→840; helper stayed800. PRESENT response was dropped after commit; reload/exact retry confirmed the same command without a second80crowns or pelt. One redeemed world proof remains.                         |
| 17 Rest                                     | Returned to the actual Severny Dvor site, assigned both survivors to RECOVERY, advanced+1000ticks, refreshed: both100/100health/stamina; food37→35. Returned both to FIELD. Medical treatment NOT_RUN: Kest was the only physician and died; the survivors had no treatable condition.                                             |
| 18 Payroll                                  | Allocated Rell's due10crowns at the local company wallet: treasury840→830, Rell50→60, claim paid10/pending0. No allocation to deceased Kest was attempted; that separate estate/death-payroll path remains unverified.                                                                                                             |
| 19 Next contract                            | Same company accepted «Когда молчит мельница» from the Severny Dvor elder. Its four ordinary objectives remain in the journal. This is a started next contract, not its completion.                                                                                                                                                |
| 20–21 Restart/login/persistence             | Restarted the API and repeated normal OIDC login. Same company,830crowns, Rell60,35rations, two living members, Kest dead, retained equipment/pelt and both contract results remained.                                                                                                                                             |

The native browser reported568×853; the attempted viewport override did not change
that measured size. These captures prove the observed controls, not desktop-wide
visual acceptance or mobile approval. No critical control prevented this completed
path. Broad presentation/device/enjoyment acceptance remains separate.

### Resilience and conservation

| Scenario                  | Evidence/result                                                                                                                                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Travel disconnect/restart | Both accepted physical routes recovered after stand restart; ordinary reload showed movement continuing. Accelerated arrival and subsequent departure worked on the same simulation clock.                                                                                     |
| Lost response/exact ID    | Time and PRESENT replies were actually dropped by a transport-only relay after HTTP200; reload retained the saved requests. Exact retries produced one effect/receipt. PRESENT command `178cd4c8-13c3-4e62-8d39-d2aea50a27b3`, receipt `a07b3214-dd5a-4b5c-9150-9df8bd5e25fe`. |
| API restart in battle     | Restarted only the owned API at active revision6; the same encounter recovered and accepted a manual attack. No encounter/receipt was re-created.                                                                                                                              |
| Complete settled recovery | An initial11-group comparison passed. Expanded capture then included proof, ordinary contracts/receipts and QA clock/journal: **all17groups exactly equal across another API restart**, before elapsed-time observations. Normal OIDC re-entry separately checked the UI.      |
| Invalid action            | Incomplete sword/shield loadout and remote-wallet recovery were refused without a partial command effect. Physical entry at the visible Severny Dvor marker was required; clicking empty space within a marker's overall bounds had legitimately targeted nearby terrain.      |
| No double reward/items    | One redeemed pelt, one80crown transfer, helper balance unchanged; exact PRESENT retry adds neither. Retained gear,35rations and unique item IDs checked in canonical snapshots. Full17groups also stayed exactly equal across the final Combat Lab/Map Editor scenarios.       |

### Playground and production

Repeated on `0c0aae83`: Combat Lab create→choose «Ранения и смерть»→save→Validate
→Start→manual Defend→Autoplay→victory→replay MATCH→Delete PASS. Encounter
`79c54b8a-a436-4436-8cd4-7a1219e270d0`, revision2,2commands/receipts,12events;
deleted sandbox `c1322f44-0315-417a-b455-d65a96daef9e`. An initial replay click
paused Autoplay before a new action; the subsequent observed terminal run is the
evidence cited here. Sandbox outcomes never entered the campaign.

World draft `2cd80d25-390d-4a60-9a4c-fa765bec1ece`: removed required Bereznyak,
saved/validated→DANGLING_SITE and disabled export; restored the content ID,
saved/validated/exported. Battle draft `950b853f-a801-4a3e-9583-306e152f708b`:
painted cell0,0height1, saved/validated, rendered Babylon preview and exported.
Invalid publication, ownership/origin/session/production refusals and immutable
publication are covered by the real integration boundary tests; no content was
published or assigned to an existing world in this journey.

Production web build with the normal development `.env` contains no executable
Playground/CampaignTime/MapEditor entry chunks. Fresh production-preview navigation
to `/dev/playground/combat` showed «Инструмент недоступен». Production server
distribution excludes Playground/campaign-time routes and editor routes; shared
content/fixture helpers remain legitimate consumers. Production configuration/API
guards PASS in focused and full tests. No retired renderer/asset dependency was
introduced; content validation resolves all130active assets.

### Technical checks at the executable SHA

| Check                                                       | Result                                                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Frozen dependency install                                   | PASS, unchanged pinned lockfile                                                                        |
| Format/lint, architecture, dead code/dependencies, patterns | PASS                                                                                                   |
| Content validation                                          | PASS,130assets                                                                                         |
| Production build and all package typechecks                 | PASS; existing chunk-size advisory retained                                                            |
| Unit mode                                                   | PASS1150 /117SKIP,170passed files                                                                      |
| PostgreSQL integration mode                                 | PASS108 /17files, per-file migrated clean databases, one worker                                        |
| Migration up/down                                           | PASS complete smoke through0025, retained legacy checks and used-clock rollback refusal                |
| Determinism/stress                                          | PASS10000battles,20deterministic reruns,100replays,1302384commands                                     |
| Focused clock regressions                                   | PASS32 movement/world/time tests and2real wolf JOIN/move/bow/retry/terminal variants (zero/+2160000ms) |
| CI / deployment / owner acceptance                          | NOT_RUN / NOT_RUN / NOT_ACCEPTED                                                                       |

Raw local logs/captures: ignored `output/wlc08/`, including final-0c0a-checks.json,
complete-before/after-restart.json and after-final-playground.json. The final-head
publication check log is reported in the PR. Earlier3364fcb4 full SQL run timed out
on the wolf terminal test under contention; the unchanged test passed alone. The
final0c0aae83 run with one worker passed all108. Earlier lint failure came solely
from temporary diagnostic scripts in output; moving those tools under the ignored
worktree-tools directory restored lint without changing the rule.

### Screenshots

[Victory](evidence/wlc08/final-victory.jpg),
[one payment](evidence/wlc08/final-payment.jpg),
[rest/payroll](evidence/wlc08/final-rest-payroll.jpg),
[next contract](evidence/wlc08/final-next-contract.jpg),
[re-entry](evidence/wlc08/final-relogin.jpg),
[Lab replay](evidence/wlc08/final-lab-replay.jpg),
[production refusal](evidence/wlc08/final-production-denied.jpg).

## Publication and canonical synchronization

Published [PR430](https://github.com/Vovanostm/warwrit/pull/430), open/non-draft,
NOT_MERGED. GitHub readback confirms the dependency heads and mergeability.
PR428/429 received links to these actual integrated results; PR430's matrix also
links all four merged dependency PRs. Final delivery SHA/check readback lives in
that PR; no merge, deployment or auto-merge was requested or executed.

Canonical Airtable Work Packages contained no WLC records at the fresh search.
Created WLC-02–08 under the existing M1 milestone, with source PR/evidence links:
02–05 **Done** (their merged scope only),06–08 **Review**. [WLC-08 record](https://airtable.com/apph3bj1NyVrfJeLM/tbl9QMeAY4gJKUlHy/recaaz0pdrXUCjWuZ)
links its six dependencies and the existing delivery/execution artifacts.
Readback confirms all seven statuses. Appended dated operational corrections to
artifact Purpose fields `recqHVaV1d5ZLbGeM` and `recZhUoTiwT7kIc8s`; readback
matches. Historical Purpose/Notes and owner decisions were preserved. Earlier
renderer/global-gate/standalone-entry instructions are explicitly superseded;
full M1 remains incomplete. Empirical event NOT_WRITTEN: previously reported
storage quota is still exhausted; no repeated write or paid provisioning.

## Initial checkpoint — SUPERSEDED by the integration result above

Historical status: LOCAL / IN_PROGRESS, NOT_MERGED, M1 NOT_ACCEPTED. No historical green CI
is used as fresh evidence. Checks below are local observations unless named otherwise.

- Frozen dependency install PASS; normal launch/readiness PASS.
- Clean database migration up0001–0023 PASS. Existing migration smoke reproduced
  a real stale-catalogue failure: expected list stopped at0019. Updated expected
  migration order and rolled back0023→0020 before all existing older data-preservation
  tests. The same empty database then passed full smoke/up/down, including preserved
  legacy encounters and all previous rollback refusals. Playground schema removal
  additionally preserves public encounters. No migration or saved-data change. A second stale list in the world-clock
  round-trip integration test also stopped at0019; its retained rollback/order/clock
  assertions now include0020–0023. Direct single-migration guard probes are valid
  and retained. A first integration-mode command included unit files without SQL
  allocations; those setup errors are invalid harness evidence. The corrected
  invocation selects `.integration.test.ts` files.
- Ordinary Dex player-one sign-in, new company «Приёмка WLC08», leader «Дозор»,
  Rell/Mora, all9equipment commands, provisions purchase and authentic local mill
  contract PASS. Opening cash800, rations27 after upkeep; purchase40 gives cash760,
  rations37 and settlement stock290. Travel to Kamenny Brod accepted normally.
- Fresh battle/proof/payment/care/payroll/next-contract/restart, all resilience,
  integrated Playground checks, static checks, production artifacts and full
  final acceptance remain pending / NOT_RUN until their observed results are added.
- Payroll originally required natural day2/tick0. The owner then explicitly
  authorized accelerated QA time; the amendment above supersedes that wait.
  Real six-hour waiting remains NOT_RUN, never claimed by an accelerated check.

### Integration defects and corrections

The standard web build with the ordinary local `.env` (`NODE_ENV=development`)
produced executable Playground chunks. This is a reproduced production-isolation
defect despite prior candidate artifact claims. The web build command now pins
`NODE_ENV=production` for Vite, preserving normal development behavior and using
Vite's existing dead-code elimination. Fresh artifact results follow below.
Removed six unused exports left by retired editor paths (two become private;
obsolete map-draft helper/type, unused drawing pace constants and type re-export
are removed), plus stale Fallow paths. The sole repository formatting failure
was corrected without changing that test's behavior.

The first ordinary unit command accidentally inherited the gameplay stand's
DATABASE_URL. It was stopped and is INVALID evidence; a later SQL read retained
the same ordinary company/revision and no encounters. SQL checks use the existing
integration runner with independently migrated per-file databases. No world reset
or manual repair of the ordinary company was used.

## Documentation and visual gate

Current README/docs map/roadmap now point to the ordinary game, selected Babylon,
protected Combat Lab and unified editor. ADR0003's old renderer competition is
explicitly SUPERSEDED by ADR0006; its historical rationale remains readable.
WLC-05's foundation description is marked historical rather than an active editor
instruction. AGENTS and relevant skills follow optional independent review and
advisory CI. No global visual BLOCKED prerequisite was found in executable scripts/
CI; existing BLOCKED_ENV reports describe scoped missing resources, not art gates.
Concrete critical UI defects still prevent acceptance of their affected journeys.

## Remaining M1 scope and delivery limits

This section records the November 8 integration snapshot. The
[painted release candidate](#painted-release-candidate--2026-11-30) records the
current assembly, checks and acceptance limits.

The representative first loop and consolidation checks above are proven. WLC-06/07
remain unmerged dependencies, and this integration needs owner review/merge; no
programme rollout or full-M1 completion is declared by this report.
Existing broader M1 requirements (eight authentic contracts and branches, physical
owner/helper, company service/learning/remaining inventory, privacy, backup/restore,
device/performance and owner comprehension) retain their owning roadmap issues.
Medical treatment, deceased-member payroll/estate resolution, the complete second
contract, backup restore and the complete eight-contract/branch matrix remain
NOT_RUN here. Generic loadout/remote-wallet refusals and raw trophy IDs could give
clearer guidance; no broad UX approval is inferred. Desktop-wide layout, performance,
FPS/capacity/heap/enjoyment NOT_MEASURED; no deployment or owner acceptance inferred.

## Retained failed runs

Database `warwrit`: ordinary owner/helper journey, supply response-loss/exact retry,
travel, active encounter `040d4db5-c0b6-4c81-bc9e-8c442fa8c20a` restart PASS.
The agent then missed «Вернуться к управлению»; all six allies died. Final
revision145 and terminal effects persisted, no proof/reward minted, main cash756.
This is a failed player run, retained without reset. See
[defeat](evidence/wlc08/first-run-defeat.jpg); raw first-run-final.json stays local.
Database `wlc08_success` retains the prototype clock/terminal failure described
below. Neither failed world supplies success evidence for the final company.

### QA time implementation checkpoint

Migration0024 applied to this owned stand; no released migration changed. Three
real SQL tests PASS: concurrent/exact/restart receipt, conflicting body, foreign
session/origin/disabled/production/invalid steps, active encounter refusal, journal
rollback refusal and an actual receipt-write constraint failure rolling back the
clock before a successful identical retry. Server/web types, scoped lint and18
config/HUD tests PASS. Initial test-only fixture omitted required activation clock
columns and failed; corrected fixture passes. This was not a production defect.

Native +100 committed at127→227 with command6d5857b1-5f7f-4f20-8b1f-a2048aa5620f;
the real reply was dropped. Server restart/reload/exact retry PASS with one receipt.
Player-two was created through authorized ordinary OIDC and all9equipment commands;
its physical route to Bereznyak was accepted. No helper/position/finance fabrication.

### Corrected simulation-clock semantics

The first QA implementation advanced campaign ticks while movement milliseconds
remained real. The prototype world reproduced temporary TRUSTED_TIME_UNAVAILABLE
while a route accepted after that adjustment had a future arrival tick. Preserve
this failed attempt: it does not establish successful accelerated travel.
Migration0025 converts only the opt-in journal's advances to milliseconds while
preserving current tick; no saved company/route is rewritten. Both ordinary
prototype companies subsequently arrived and remain retained. New acceleration
uses the simulation offset consistently, including routes started after a jump.
32 focused real PostgreSQL checks PASS (campaign-time, continuous movement,
world routes), including arrival after an offset, stable repeated settlement and
next departure on that same clock. Final native journey and final-SHA checks pending.

The retained `wlc08_success` prototype then won an ordinary two-company wolf
encounter (round11, three enemies dead, four allies standing/one dead/one fled).
Terminal settlement correctly refused RECEIPT_TIME_EVIDENCE_MISSING: the encounter
adapter had independently calculated receipt ticks without the QA offset. No proof,
reward or saved casualty acceptance is claimed for that run. The shared `worldClockAt`
now owns both world reads and combat receipt timestamps. The real wolf JOIN/move/
bow/retry/terminal regression is exercised at zero and +2160000ms offsets; the
offset case failed before the correction. Never rewrite the prototype's receipts.
Final native acceptance restarts from empty `wlc08_final`; both earlier worlds remain.
