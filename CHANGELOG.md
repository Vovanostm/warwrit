# Changelog

Notable changes to the repository's tooling, gates and delivered behavior. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); the
project has no released versions yet, so entries stay under _Unreleased_. New
entries include their date, originating branch and actual delivery status; record
the merge date when merged. Earlier history is in the Git log and merged pull
requests.

## Unreleased

- 2026-12-25, `codex/beta-readiness-plan` — PUBLISHED in PR 456. Two faults that the long playtest found. A
  company that took the lair at the old mill may now walk there: the list of jobs that open this
  road did not know it. Ruined better armour sells for one crown. It had no buyer and filled the
  wagon for good.
  Paths: `packages/game-core/src/world/route.ts`, `apps/server/src/contracts/repository.ts`,
  `packages/game-core/src/company/equipment-sale.ts`.
  Checks: 23 unit files and 10 database files near the change PASS, one of them a walk to the mill
  and back that was refused before the order was taken. Types, lint and architecture PASS. Not
  tried in the browser.
  Limits: the way to the mill is marked but not charted, as for the first hunt. A road already
  begun to such a lair is not understood by an older build. There is no migration.

- 2026-12-25, `codex/beta-readiness-plan` — PUBLISHED in PR 456. A rich convoy looks for protection every second
  day. It pays five times as much as a parcel, and three people wait for it on the way. The card
  says so and advises four fighters. They strike once, in the open, whatever way the company takes.
  The game now finds a battle on the road by the company's own record, not by the bands that walk.
  Paths: `packages/game-core/src/world/{ambushes,band-hunts,lairs}.ts`,
  `packages/game-core/src/contracts/repeat-orders.ts`,
  `apps/server/src/world/{ambush,band-battle,band-routes,road-company}.ts`,
  `apps/web/src/game/ContractBoard.tsx`, `apps/web/src/i18n/orders.ru.ts`,
  [section 12](docs/work-packages/SANDBOX-DEPTH.md#results-of-12c-25-december).
  Checks: 40 unit files near the change, 740 tests PASS. Types, lint, architecture, patterns and
  migrations PASS. Played once in the browser with weakened foes, from the board to the pay.
  Run 51688713235 on GitHub failed three database tests: two still expected a board without the
  convoy, and the scene of the ambush broke on a day that has none. Only the tests changed. The
  board file then passed on PostgreSQL, 9 of 9, and the road file 24 of 26. The other two passed
  on GitHub in 7 and 10 seconds, but took over 20 on a busy Mac.
  Limits: advice comes from automated battles, not from people. An older build does not know the
  new order, so this only rolls forward. There is no migration.

- 2026-12-25, `codex/beta-readiness-plan` — PUBLISHED in PR 456. The board now asks for protection of people
  on the road. Two merchants look for a company every day, and a settlement that is robbed or
  besieged sends refugees and wounded away. Bands see such a group from farther off and chase it
  longer. In the battle the people hide behind the fighters by themselves and never strike. Pay
  goes by those who arrive, and renown only when all do. When nobody is left, the order ends and
  is remembered. Rules and numbers are in
  [section 12](docs/work-packages/SANDBOX-DEPTH.md#12-escorts).
  An older build cannot read a battle with these people and would pay in full after losses, so
  this only rolls forward. There is no migration.
  Paths: `packages/game-core/src/combat/shelter.ts`, `packages/game-core/src/world/escorted.ts`,
  `packages/game-core/src/contracts/{ordinary,repeat-orders,standing,situations}.ts`,
  `apps/server/src/contracts/{escorts,cargo,repeat-orders,ordinary}.ts`,
  `apps/server/src/world/{band-battle,band-worker}.ts`,
  `apps/server/src/encounters/hunt-battle.ts`,
  `apps/web/src/game/EscortedPeople.tsx`, `apps/web/src/i18n/orders.ru.ts`,
  `apps/web/src/combat-lab/BattleOutcome.tsx`.
  Checks: 99 unit files near the change (1,297 tests), six database files (58 tests), types,
  lint, architecture, patterns and migrations PASS. Two orders played in Chrome to the end of a
  battle, one of them to the payment. The dead-code check ran out of time on a busy Mac.
  Limits: the wounded in the browser and landscape mobile are NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. The coverage merge in CI accepts a later
  checkout again. It refused files that looked newer than the measured run, because every job
  checks the sources out anew (run 51673454357). A step now dates the sources by their commit.
  The long journey of the map editor may take 180 s on a slow runner.
  Paths: `.github/workflows/ci.yml` and the test of the map editor.
  Checks: workflow fixtures PASS locally; the workflow on GitHub is NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. The report on return no longer
  tells again of fights that the player has closed. It sorted events by their number as text, so
  the bookmark went back whenever a number gained a digit. The long playtest found it.
  Paths: `apps/server/src/company/return-report.ts` and its database test.
  Checks: the test on PostgreSQL PASS, and it fails with the old order. A company whose bookmark
  is already behind sees the old fights once more and then never again.

- 2026-12-24, `claude/faster-tests-7f0962` — PUBLISHED in PR 456. The quality audit can read its coverage again.
  V8 miscounts code after a conditional await, and the coverage mapper then subtracts one count
  from the other: the missing else of `apps/server/src/company/recruitment.ts:349` got a count
  below zero, and the audit stopped on it (run 51654750967). The merge now sets such counts to 0
  and says how many. When the audit writes no result, the next step says so in one line.
  Paths: `scripts/world-map/runtime-coverage-merge.{mjs,test.ts}`,
  `scripts/print-quality-audit.mjs`, `scripts/tests/agent-workflow-fixtures.sh`.
  Checks: reproduced with `recruitment.integration.test.ts` alone (count -245); merge tests,
  workflow fixtures, lint and format PASS. Upstream issue: AriPerkkio/ast-v8-to-istanbul 207.

- 2026-12-24, `claude/faster-tests-7f0962` — PUBLISHED in PR 456. Tests are faster on a Mac and in CI, and
  they prove the same. The server compiled the world map anew for every test file; now all files
  share one compiled map. `pnpm test:changed` runs only the tests near a change and rebuilds
  stale packages first. CI runs its checks as parallel jobs, and the cheap ones come first.
  No test file, game rule or production code changed.
  Paths: `vitest.config.ts`, `scripts/{shared-navigation,navigation-fields-setup}.ts`,
  `scripts/{test-changed,merge-coverage,verify}.mjs`, `scripts/test-db.sh`,
  `.github/workflows/ci.yml`, `.github/actions/workspace/action.yml`,
  [focused checks](docs/engineering/LOCAL_DEVELOPMENT.md#focused-checks).
  Checks, one worker on a busy Mac: 49 database files 495 s before and 282 s after, same cases;
  all 50 database files, 275 cases, and 284 unit files, 2,677 cases, PASS; import of the unit
  suite 441 s before and 185 s after; workflow fixtures and the static checks PASS. The first
  run of ten hunt cases ran out of time while other programs loaded the machine, and passed alone.
  Limits: the new workflow has not run on GitHub, so its times are estimates.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. Four new foes, each with one habit
  and an answer to it. Boars strike harder the longer they run and throw a fighter back. Grave
  beasts look for the wounded and eat the fallen, and a fighter who was eaten is dead. A bear
  rears up and strikes one turn later. The walking bones rise only at night, and arrows and
  spears hardly hurt them. The order, the panel of commands in battle and the field guide tell
  the habit. Beasts leave hides and bones, and a master at Каменный Брод sews them onto body
  armour. The screens before a road and a battle now name tired fighters too. Rules, numbers
  and win rates of automated play are in
  [section 11](docs/work-packages/SANDBOX-DEPTH.md#11-new-foes).
  An older build cannot read a battle with these beasts or a company with a lined coat, so this
  only rolls forward.
  Paths: `packages/game-core/src/combat/habits.ts`,
  `packages/game-core/src/world/{beasts,bandits,lairs}.ts`,
  `packages/game-core/src/company/{linings,armor-lining}.ts`,
  `apps/server/src/company/armor-lining.ts`, `apps/server/src/contracts/`,
  `apps/web/src/encounter/beasts.ts`, `apps/web/src/game/{ArmorLining,GameShell}.tsx`,
  `scripts/{migration-smoke.ts,check-migrations.mjs}`.
  Checks: unit tests of the core and the client, types, lint, and orders, battles, spoils and a
  lining played in the browser against a real server and database PASS. An independent review
  found three faults in the habits, all fixed with a test: an opened bear was hardly easier to
  hit, a boar at rest struck with its old run, and the order for the bear told the wrong answer.
  All 50 files of database tests PASS on GitHub at `6f94fbc6`. 243 random battles without the
  new foes run the same on the old and the new engine. The browser journey over the painted map
  waited for a line that the travel panel had reworded, and now reads the new one.
  Not checked: people playing it, a phone in landscape. The new trophies have no pictures yet.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. A company finishes its way
  without its player. After a fight on the road it takes the spoils that fit and walks on to its
  settlement or to the nearest one. A company left standing in the open can now be attacked, and
  the travel panel warns of it. The report on return tells of each such fight. That report opens
  again at all: since short reports were hidden on 23 December, the first page refresh of a
  company had blocked every later one. Rules are in
  [step 6C](docs/work-packages/SANDBOX-DEPTH.md#the-way-without-a-player-step-6c). Migration
  `0044` adds one empty column, and an older build ignores it.
  Paths: `apps/server/src/world/{onward,road-events,road-company,band-worker}.ts`,
  `apps/server/src/contracts/hostile-loot-store.ts`, `apps/server/src/company/return-report.ts`,
  `packages/protocol/src/return-report.ts`, `apps/web/src/game/{ReturnReport,GameShell}.tsx`.
  Checks: database tests of bands, spoils, orders, lairs and the report, client tests, types,
  the warning, an unattended fight, the walk and the report through Chrome PASS. The foes in
  Chrome were weakened. Two kinds of tests no longer depend on the speed of the machine: the
  map screen, and the bands whose foes were weakened after the fight had begun. The remote
  check may now take 75 minutes: on `a35bd7fe` it was stopped at 35 with every finished test
  green.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. Road battle tests name an heir
  when the captain falls. Battle dice differ in every run, and the remote check on `c164a947`
  failed once because the test expected a result that waits for the player's choice. The game
  itself does not change.
  Paths: `apps/server/src/contracts/hunt.fixture.ts`,
  `apps/server/src/world/bands.integration.test.ts`.
  Checks: database tests of bands and heavy orders, types, lint PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. The war is visible and
  remembered, its last two steps. The map shows both camps beside a besieged settlement and the
  regiment that holds a taken one, and a company meets patrols of both sides on the road. A
  fourth goal stands beside the usual three while the war goes on. After it each settlement
  tells who won, and the book of a company that took part keeps its share for good. Rules are
  in [step 10](docs/work-packages/SANDBOX-DEPTH.md#10-war-of-the-duchies). No migration. An
  older build ignores the new goal, and a page opened before the update has to be reloaded.
  Paths: `packages/game-core/src/world/regiments.ts`, `packages/game-core/src/contracts/`,
  `apps/server/src/world/road-sightings.ts`, `apps/server/src/contracts/war.ts`,
  `apps/web/src/game/{regiments.ts,WarMemory.tsx,PaintedMapCanvas.tsx}`.
  Checks: war, goal and map rules, patrols, the goal and the book in a real database, client
  tests, types, camps, a garrison, the goal, the news and the book through Chrome PASS. A whole
  war played by several companies NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. The duchies
  hire for fights, the second step of the war. During a siege each side pays a known company to beat soldiers of the
  other, and a won fight moves the scales as far as two parcels. The side that lost a
  settlement pays to beat its garrison, and the regiment then leaves at once. One master in
  one siege counts for parcels, fights and help alike. Rules and measured odds are in
  [step 10](docs/work-packages/SANDBOX-DEPTH.md#10-war-of-the-duchies). The trophy of every
  armed band is now called «Вражеское знамя» in the baggage. No migration. New order IDs, so
  this only rolls forward.
  Paths: `packages/game-core/src/world/heavy-orders.ts`, `apps/server/src/contracts/`,
  `apps/web/src/FirstHunt.tsx`, `apps/web/src/i18n/contracts.ru.ts`.
  Checks: war and heavy order rules, database tests, client tests, types, a siege fight, its
  pay and a freed settlement through Chrome PASS. Battles there were won with weakened foes.
  Balance in play NOT_MEASURED.

- 2026-12-24, `codex/beta-readiness-plan` — PUBLISHED in PR 456. The war of
  the duchies, first step. From campaign day 16 people hear that regiments are coming. From day 20 Житное and Полесское
  besiege Северный Двор, Тихая Гать and Каменный Брод in turn, four days each. Both sides
  pay for parcels, and the side with more of them takes the settlement until the truce. A
  company serves one side in one siege. Prices and hiring follow. The owner chose the war and
  its calendar on 24 December. Rules and next steps are in
  [step 10](docs/work-packages/SANDBOX-DEPTH.md#10-war-of-the-duchies). No migration. A world
  past day 35 has no war. New order IDs, so this only rolls forward.
  Paths: `packages/game-core/src/contracts/war.ts`, `apps/server/src/contracts/war.ts`,
  `apps/web/src/game/SettlementNews.tsx`, `apps/web/src/i18n/orders.ru.ts`.
  Checks: war rules, siege database test, client tests, types, one parcel through Chrome PASS.
  Several companies on both sides at once NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A parcel attracts armed people, and a
  closed tab no longer hides a walking company. In the fourth replay carriers earned five
  times as much as fighters without one fight. The owner chose this rule on 24 December;
  numbers and limits are in
  [step 6D](docs/work-packages/SANDBOX-DEPTH.md#parcels-and-closed-tabs-step-6d). The minute
  of peace after a return comes at most once in five minutes. No migration.
  Paths: `packages/game-core/src/world/bands.ts`, `apps/server/src/world/`,
  `apps/server/src/contracts/cargo.ts`, `apps/web/src/game/`.
  Checks: band rules, band database tests, client tests, types PASS. Income of carriers with
  the new rule NOT_MEASURED until the next replay.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A victory lifts spirits: everybody who
  still stands on a held field gets 10 morale, up to 50. Fighters waited in camp for morale
  most of the fourth replay. The owner chose this rule on 24 December. Battles open during
  the update settle by the new rule.
  Paths: `packages/game-core/src/company/{combat-morale,combat-aggregate}.ts`,
  `apps/web/src/combat-lab/BattleOutcome.tsx`.
  Checks: company rules and settlement tests PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The bazaar at Каменный Брод keeps 240
  repair kits instead of 120 and gets 120 a day instead of ten. In the fourth replay two
  fighting companies bought all 280 of 17 days and began 16 of 55 fights with two or more
  broken coats. Existing worlds take the new numbers at once. No migration.
  Results of that replay are in
  [public test](docs/work-packages/PUBLIC-TEST.md#6-accelerated-playthroughs).
  Paths: `packages/game-core/src/company/supplies.ts`.
  Checks: supply rules and shop database tests PASS. Play with the new numbers NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. After a captain's death the heir leads
  as many people as the heir's own Leadership allows. The company page kept asking the
  dead captain, showed no limit and never offered a fourth place.
  Paths: `apps/server/src/company/routes.ts`.
  Checks: company database tests PASS; the new one fails without the fix.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Companies with a long history answer
  faster. Picking up a trophy took 7 to 12 seconds in the fourth replay, because every new
  entry was compared with every old one. A command also read and checked the whole company
  four or five times; parts already checked are now taken as they are. On a 15-day save
  one command takes 155 ms instead of 230 and reading an unchanged company takes none.
  Paths: `packages/game-core/src/company/{aggregate-state,input}.ts`,
  `apps/server/src/company/repository.ts`.
  Checks: core, testkit and all database tests PASS. Trophy pickup in a large save
  NOT_MEASURED.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Unit tests may take 20 seconds each
  instead of 5. CI twice failed on one slow test that takes 2 seconds on a Mac.
  Paths: `vitest.config.ts`. Checks: unit tests PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The card of a band on the road names
  fighters without a weapon or whole armour. It promised «Хватит двоих бойцов» to three
  unarmed people, who then lost.
  Paths: `apps/web/src/game/RoadBandPanel.tsx`, `apps/web/src/game/GameShell.tsx`.
  Checks: shell and road tests, types, lint, text check, Chrome PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Walking no longer downloads the whole
  map again. Every step of exploration fetched all 17 visible tiles, 2.4 MB. Now the client
  fetches a tile only when its known cells changed: one tile, 0.3 MB, in the same walk.
  Paths: `scripts/world-map/cartography-view.ts`.
  Checks: map tests, types, lint, a two-minute walk in Chrome PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The client loads its pictures as WebP
  copies, 31 MB instead of 186. In Chrome the map needs 3 MB, a settlement 1.5 to 3 and a
  battle 5, so a first session takes about 10 MB instead of 40. The PNG files stay as
  sources. The command is in
  [art policy](docs/engineering/ART_LORE_POLICY.md).
  Paths: `assets/art/**/*.webp`, `apps/web/src/renderer/art.ts`,
  `apps/web/src/combat-lab/`, `apps/web/src/game/`.
  Checks: transparency equal and colour at least 34 dB PSNR in all pictures, client tests,
  types, production build PASS. Map, four settlements and a battle opened in Chrome. The
  inn and other browsers NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A company's save grows about half as
  fast. A save keeps only the latest look a company takes at itself, and a digest instead
  of the full copy of evidence for meals, observed people and combat practice. Copies of three saves
  of the fourth replay after seven game days shrank from 2.2, 2.4 and 4.2 MB to 0.8, 1.0
  and 1.9 MB, and reading them takes half the time. Earlier saves load unchanged and
  shrink with the next look; full receipts stay in their table. No migration.
  Paths: `packages/game-core/src/company/{digest,physical-state,practice-credit}.ts`,
  `apps/server/src/company/observation.ts`.
  Checks: core and testkit tests, all database tests PASS. Older builds replaying a new
  receipt NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Fighters learn defence in ordinary
  fights. In the third replay two of 25 veterans gained one level of it. Now an enemy blow
  that misses the fighter teaches as much as one taken on guard; a landed blow off guard
  still teaches nothing. Battles open during the update settle by the new rule.
  Rules in [skill tree](docs/wiki/skill-tree.md#what-the-player-gets).
  Paths: `packages/game-core/src/company/combat-practice.ts`, `docs/wiki/combat-guide.md`.
  Checks: company rules tests and battle database tests PASS. Growth over many fights
  NOT_MEASURED until the next replay.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. An independent text review corrected
  the words of raids, relief orders and goals: wolves no longer loot storerooms, terms say
  how long help is wanted, goals name what counts, and two nicknames changed to
  «Именная сталь» and «Гроза главарей».
  Paths: `apps/web/src/i18n/orders.ru.ts`, `apps/web/src/game/SettlementNews.tsx`,
  `apps/web/src/game/goals.tsx`, `apps/web/src/game/GameShell.tsx`.
  Checks: client tests, types, lint, text check PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The game says when armour no longer
  protects. The third replay won 23 of 35 fights at exactly the advised number of fighters
  instead of 80%. Broken coats explain it: 16 of 19 with at most one, 7 of 16 with more.
  Before a departure and on the battle card the captain now reads who has no whole armour
  and that the advice counts on it. News of other settlements take one line each. Replay
  results and what follows are in
  [public test](docs/work-packages/PUBLIC-TEST.md#6-accelerated-playthroughs).
  Paths: `apps/web/src/game/GameShell.tsx`, `apps/web/src/game/SettlementNews.tsx`.
  Checks: shell and news tests, types, lint, text check, 21,600 simulated battles PASS.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A company chooses its own goal.
  Owner decision of the same day. The company book offers three goals, an easy, a harder
  and a hard one, for 5, 10 and 20 renown. The server counts won fights, paid jobs and the
  state of the company from saved results, writes a reached goal once and offers new ones.
  A reached goal is a sign on the banner, in words, and the last one gives a nickname that
  other captains read next to the name. Migration `0043_company_goals`. Rules in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#9-goals-of-the-company).
  Paths: `packages/game-core/src/contracts/goals.ts`, `apps/server/src/company/goals.ts`,
  `packages/protocol/src/goals.ts`, `apps/web/src/game/goals.tsx`.
  Checks: all database tests (43 files), migration smoke, all core tests, client and
  protocol tests, types, text check PASS. The browser NOT_RUN yet; no drawn banner.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Settlements have good and bad days.
  Every fourth day a fair, a cattle plague or recruiters come to one of the four for three
  days and move the prices of bread, goods or hiring. A neighbour pays half as much again
  for a delivery that helps, also after a raid, and the misfortune ends for every company
  once it arrives. The news name who pays. No migration; older builds cannot read the new
  order IDs. Rules in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#7-raids-and-situations-of-settlements).
  Paths: `packages/game-core/src/contracts/situations.ts`,
  `packages/game-core/src/contracts/repeat-orders.ts`,
  `apps/server/src/contracts/repeat-orders.ts`, `apps/web/src/i18n/orders.ru.ts`,
  `apps/web/src/game/SettlementNews.tsx`.
  Checks: all contract and company database tests, core, client and protocol tests, types,
  lint, text check PASS. The browser NOT_RUN yet.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Fights pay twice as much. Owner
  decision of the same day: in the replay a won fight cost 138 crowns and a lair paid 54.
  Every lair and heavy order that opens from now on pays double and has an ID that ends
  with `.2`; older ones keep their pay, and nobody asks twice for the same people. The
  market opens each day with 150 crowns for loot instead of 60. Older builds cannot read
  the new IDs. Rules in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#8-pay-for-fights).
  Paths: `packages/game-core/src/world/lairs.ts`, `packages/game-core/src/world/heavy-orders.ts`,
  `packages/game-core/src/company/gear-shop.ts`, `packages/protocol/src/contracts.ts`.
  Checks: lair, heavy order, helper, loot and market database tests, core and protocol
  tests, types, lint PASS. A replay with the new pay and the browser NOT_RUN yet.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A lair that nobody clears raids.
  Owner decision of the same day. After two whole days at its peak the band robs the
  settlement that pays for it: all goods there cost a quarter more for two days, the lair
  is empty and another weak one opens. One raid a day succeeds and belongs to its own day,
  because the browser check showed a player who comes once a day three or four robbed
  settlements out of four. On the eve of a raid bread is dearer and nobody
  signs on. The card counts the days, and every settlement hears the news of the others.
  Boards no longer fill up with lairs that nobody can beat. Migration
  `0042_settlement_raids`. Rules and measured shares in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#7-raids-and-situations-of-settlements).
  Paths: `apps/server/src/contracts/lairs.ts`, `apps/server/src/contracts/situations.ts`,
  `packages/game-core/src/contracts/situations.ts`, `apps/web/src/game/SettlementNews.tsx`.
  Checks: lair, shop, hiring and migration database tests, core and client tests, types,
  lint PASS. The migration smoke script and the browser NOT_RUN yet.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The remote check can pass again.
  `pnpm test:unit` also ran the database tests whenever `DATABASE_URL` was set, as it is
  on the runner, against a database without tables. It leaves them to
  `pnpm test:migrations` now, and a failed check names its tests in the remote log. The
  migration smoke expected the refusal of `0040` one step too early since `0041`.
  Paths: `package.json`, `scripts/verify.mjs`, `scripts/migration-smoke.ts`.
  Checks: unit tests with `DATABASE_URL` set, full migration smoke PASS. The browser
  steps of the remote check NOT_RUN locally.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A company can part with a fighter.
  The accelerated playtest found that a bad hire kept one of the three places until
  death. «Расстаться» on the card of a fighter asks once, pays the earned wages, returns
  the company gear to the wagon and frees the place. A short purse leaves a debt under
  the person's name, payable where they stayed. No stored format changes. Rules in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#parting-with-a-fighter-step-4b).
  Paths: `apps/server/src/company/dismissal.ts`, `apps/server/src/company/executor.ts`,
  `apps/server/src/company/routes.ts`, `apps/web/src/game/PartingAction.tsx`.
  Checks: all 242 database tests, unit tests, types, lint PASS. In headless Chrome a fighter was dismissed, the company walked on and
  hired somebody else into the free place. A badly wounded
  fighter could leave too, and the card fits landscape mobile. Dismissal of a learner in
  the browser and human play NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Grown lairs make the roads
  dangerous. A lair that reaches its second step sends its people to one of four
  roads or woods, and a wolf pack walks only at night. At most three bands walk at
  once. The panel and the map name who they are and how many fighters are enough. A
  beaten band leads to its lair and to the one who pays for clearing it, and the road
  is free as soon as the lair falls. The guard now teaches the sword to people who
  never held one: the lesson used to offer them a place and then refuse. Migration
  `0040_lair_bands`, its rollback refuses during such a battle. A tab opened before the
  update shows no bands until it is reloaded. Rules, win rates and sight distances in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#bands-of-the-lairs-step-6b).
  Paths: `packages/game-core/src/world/band-roster.ts`, `apps/server/src/world/`,
  `apps/web/src/game/RoadBandPanel.tsx`, `packages/game-core/src/company/skill-progress.ts`.
  Checks: all 239 database tests and 2,466 unit tests of this branch, migration
  smoke, types, lint PASS. In headless Chrome four of the five bands were met, with
  scripted places, time and weakened foes. Human play NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A company can always heal and eat.
  The accelerated playtest found that a wound could not be treated without a healer of
  the company's own, even at the chapel, and that food and dressings of the shared
  world were never replaced. The chapel now treats anybody for its usual price, every
  settlement gets new food each campaign day, and dressings are sold in Каменный Брод
  too, so the exile of the herbalist no longer ends them for everyone. Migration
  `0041_daily_supplies`. Rules in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#care-and-supplies-for-a-shared-world-step-2b).
  Paths: `packages/game-core/src/company/supplies.ts`, `apps/server/src/company/care.ts`,
  `apps/server/src/company/supplies.ts`, `apps/web/src/game/CompanyCarePanel.tsx`.
  Checks: 34 database tests of company orders, shop tests, types, lint PASS. Dressings
  on the shelf of Каменный Брод seen in headless Chrome. A company whose only
  healer was hurt paid the chapel there. Human play NOT_RUN. The daily amounts are not
  measured yet.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Orders survive wages paid in
  between. «Забрать всё» used to stop on the road, and a lesson started right after a
  payment was refused, because both sent an older state of the company. Spoils that
  stay on the battlefield now say so in a town instead of offering an empty choice.
  Paths: `apps/web/src/game/HostileLootPanel.tsx`, `apps/web/src/game/CoursePanel.tsx`.
  Checks: their 12 unit tests, types, lint PASS. Both were played in headless Chrome.
  Human play NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A fighter is armed with one order.
  A thing goes from the wagon straight onto a fighter, and what it replaces returns to
  the wagon. The shop offers a bought thing to a fighter beside its price, and one
  button carries all spoils to the wagon. An open building no longer closes for a
  moment after every order: this wiped the shop's own answer. Hungry companies may
  start a hunt they already reached. The trader now buys spoils with long IDs. They used
  to end in HTTP 500, which the accelerated playtest found. New companies get people with different Russian
  names. The header shows the time left until the next campaign day instead of ticks.
  Rules in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#3-gear-tiers-and-named-items).
  Paths: `packages/game-core/src/company/physical-items.ts`,
  `apps/server/src/company/item-transfer.ts`, `apps/server/src/encounters/admission.ts`,
  `apps/web/src/game/`. Checks: 47 database tests of equipment, companies and helpers,
  1,048 web tests, types, lint PASS. Arming, buying and wearing played in headless
  Chrome. Human play NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Ten defects of the shop, orders and
  lairs that a review found are fixed. Buying and selling back never earns money,
  serious work pays whole crowns, and only its signer sees that it was taken. Loot
  waits only for those who fought. The owner of a hunt may start without a helper who
  is not there. Hungry guests can leave any place. A trophy of a place that this build
  does not know no longer breaks the board. Nobody can camp at the mass graves by day,
  and the button says why. Migration `0039_market_trades` adds an index. Paths:
  `apps/server/src/company/market-trades.ts`, `apps/server/src/contracts/`,
  `apps/web/src/FirstHunt.tsx`. Checks: 2,395 unit tests on this branch and 234
  database tests in the author's worktree, types, lint PASS. Database tests of the
  whole branch NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The wilds have a reason to go
  there. Five old places of the painted atlas, from the guarded bridge to the empty
  tollhouse, become harder and richer lairs, two or three at a time. Whoever pays
  shows the road, so the order puts it on the company's map and one click leads
  there. A place has its own panel with what is seen and the start of the fight. The
  captain of the tollhouse always carries a named item. A build before this one
  cannot show the hunt board while a trophy of such a place is unpaid. Rules and
  simulated win rates in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#lairs-in-the-wilds).
  Paths: `packages/game-core/src/world/lairs.ts`, `apps/server/src/contracts/`,
  `apps/web/src/game/GameShell.tsx`. Checks: 178 database tests of jobs, the world,
  companies and battles, 2,357 unit tests, types, lint PASS; one flaky old test of
  lessons is under investigation. In headless Chrome the bridge was played with a
  takeover, loot, payment and a restart. Human play NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. The southern road is dangerous.
  Two axemen walk it instead of the painted scouts. They notice a company, chase it
  and attack; a company can turn back, outrun them, or attack first. The battle takes
  place in open country, loot and the gear of the fallen are taken on the spot, and a
  truce follows. The AI plays for a player who left or stays silent, and whoever
  returns is left in peace for 60 seconds. Rescued people may now walk on hungry with
  the company. Migration `0038_world_bands`, its rollback refuses while a road battle
  is unsettled. Rules in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#6-bands-that-roam-and-attack).
  Paths: `packages/game-core/src/world/bands.ts`, `apps/server/src/world/`,
  `apps/web/src/game/RoadBandPanel.tsx`. Checks: 227 database tests, 2,388 unit
  tests, types, lint PASS after an independent review and its fixes. The author
  played sighting, attack, defeat, victory, pickup and a restart in the browser
  before those fixes; the fixed panels NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Money buys gear, and a known name
  opens serious work. Нил at Каменный Брод sells weapons and armour of tiers 1 and 2
  from a shelf shared by all, and his purse for buying loot fills to 60 crowns once
  a campaign day. From 25 points of renown Гордей and Фрол give a personal order
  against veterans, deserters or a captain: only the signer and one helper may finish
  it, within four campaign days. A less known company sees the card and what it lacks.
  Deadlines on the board now name their real hours. No migration. Rules and simulated
  win rates in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#5-renown-and-settlement-memory).
  Paths: `packages/game-core/src/company/gear-shop.ts`,
  `apps/server/src/company/market-trades.ts`, `apps/server/src/contracts/`,
  `apps/web/src/game/GearShop.tsx`. Checks: 202 database tests of jobs, companies,
  battles and the world, 2,306 unit tests, types, lint PASS. A look in the browser
  NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Work never runs out for a company
  that cannot fight. Each of the four settlements asks for one delivery a campaign
  day, 20 to 35 crowns by the length of the road, twelve roads in turn. Paid work
  makes a company known: from 8 points daily deliveries pay 5% more, up to 20% at 120. Each settlement remembers the last ten dealings and moves its supply and
  hiring prices by up to 10%. Both are computed from kept receipts, nothing new is
  counted. A buyer now sends the price on the screen and a changed one is refused.
  Rules in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#5-renown-and-settlement-memory).
  Paths: `packages/game-core/src/contracts/{repeat-orders,standing}.ts`,
  `apps/server/src/contracts/`, `apps/web/src/game/standing.tsx`. Checks: 130
  database tests of jobs, companies and the world, 2,275 unit tests, types, lint
  PASS. A look in the browser NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Better gear comes off stronger
  bandits. Grown raider camps hold a veteran with a war axe and a leather coat, and
  deserters in mail with a captain in plate sit at the old mill. What they wear
  lies on the ground in the state the fight left it. One captain in three carries a
  named sword or plate. Released fights keep their foes and gear. Texts of the new
  mechanics went through an independent review, 19 of 20 remarks applied: lair
  briefs now stay true for many days, and an injury says that it is for ever. A
  sighting of lair foes links to their own card. Rules and simulated win rates in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#3-gear-tiers-and-named-items).
  Paths: `packages/game-core/src/world/bandits.ts`, `apps/server/src/contracts/first-hunt-gear.ts`,
  `apps/web/src/`. Checks: 75 database tests of jobs and battles, 1,141 web and
  protocol tests, types, lint PASS. The bandits use existing figures, so mail and
  plate are not drawn. A look in the browser NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. One stranger differs from
  another. A recruit has one of ten pasts that sets the starting skills, price and
  wage, one or two traits, and a talent that learns one skill faster. Traits show
  after a battle or three campaign days, the talent after three battles or seven
  days, or at once for a paid tryout. Offers used to send every practice speed to
  the browser, which would have shown the talent; they no longer do. Migration
  `0037_recruit_tryouts`. An older build cannot read a person with traits. People
  already hired keep their numbers. Owner decision of 23 December, rules in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#4-pasts-traits-and-hidden-talents).
  Paths: `packages/game-core/src/company/backgrounds.ts`,
  `apps/server/src/company/recruit-tryout.ts`, `apps/web/src/game/`. Checks: 190
  database tests before the merge with lairs, 2,164 unit tests after it, types and
  lint PASS. Play in a signed-in browser NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Dangers renew by themselves.
  Eight places get a wolf pack or a raiders' camp that grows each campaign day
  until somebody touches it, and the village pays by what lives there. Another
  company may take the reward until a battle starts. Whoever brings the trophy is
  paid once, and a cleared lair is replaced the next day. Places take turns, and
  two easy ones always reopen. Clock-gated bounties no longer open. Owner decision
  of 23 December, rules in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#1-living-threats-and-the-renewing-board).
  Paths: `packages/game-core/src/world/lairs.ts`, `apps/server/src/contracts/lairs.ts`,
  `apps/web/src/game/`. Checks: 72 database tests of jobs and battles, unit tests,
  types, lint PASS. In headless Chrome two companies saw growth, took a lair from
  each other and got the notice. A lair battle and its pay in the browser NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. Better gear changes a fight.
  Five weapons and six armours of tiers 2 to 4 carry their own numbers into battle,
  heavy armour costs stamina and initiative, a war axe ignores a raised shield, and
  a save can hold a named item with two rolled bonuses. Old battles replay
  unchanged. Nobody can obtain the gear yet: foes and the shop come next. Rules in
  [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#3-gear-tiers-and-named-items).
  Paths: `packages/game-core/src/combat/`, `packages/game-core/src/company/named-items.ts`,
  roster, loot and trader in `apps/web/src/game/`. Checks: unit tests, types, lint
  PASS. Database tests on the merged branch and a browser view NOT_RUN.

- 2026-12-24, `codex/beta-readiness-plan` — PR 456. A fallen fighter can come back
  from a won battle. If the company still holds the field, half of its fallen are
  found alive with 1 health, a severe wound and one of seven permanent injuries.
  A captain who survives stays captain. Retreat, defeat and a wipe still kill.
  During the battle the log says «Упал», because nobody knows yet. Owner decision
  of 23 December, rules in [sandbox depth](docs/work-packages/SANDBOX-DEPTH.md#2-survival-with-permanent-injury).
  Paths: `packages/game-core/src/company/combat-survival.ts`,
  `apps/server/src/encounters/`, battle result and roster in `apps/web`. An older
  build cannot read a save with an injury. Checks: 61 database tests and 2,047 unit
  tests PASS. A look in the browser NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Naming an heir no longer fails
  with a server error when the battle settles at the same moment. The two took the
  account and the battle in opposite order and could deadlock. The choice now
  takes the account first. The [test plan](docs/work-packages/PUBLIC-TEST.md)
  records the repeat replay and says that a broke company cannot recover once work
  runs out. Path: `apps/server/src/encounters/leadership.ts`. Checks: the
  extended heir test failed before the fix with the same error, and 45 database
  tests that name heirs or settle battles PASS. Full suite NOT_RUN after this fix.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. New people come to be hired. A
  world had six open recruits, each hired once, so a company that lost two people
  late could not rebuild. A hired person's place now gets a newcomer, one
  per three campaign days at most. Provisional, waiting for the owner. The second replay of
  four companies is recorded: nobody was blocked, work lasts about three real
  days, and a company founded on day 20 earned nothing. Paths:
  `apps/server/src/company/recruitment.ts`, `RecruitmentPanel.tsx`,
  [test plan](docs/work-packages/PUBLIC-TEST.md). Checks: 204 database
  tests and the nine-step `scripts/verify.mjs` PASS. The late starter with new
  recruits NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. A running lesson no longer
  blocks payment. The server refused to settle a waiting company's time while
  someone was learning, so a trophy, a contract, a story reward or a dead
  fighter's wages could not be paid until another order moved the clock. The
  lesson now settles with that time and keeps its progress. The replay found it.
  Paths: `apps/server/src/company/executor.ts`, `learning-observation.ts`. Check:
  `reopened-jobs.integration.test.ts` failed before the fix. The full database
  suite is in the [test plan](docs/work-packages/PUBLIC-TEST.md).

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. The hosting rehearsal passed
  on the images of `5d875d35`. On the same images a company was founded, won a
  battle over the secure WebSocket, was paid and survived a server restart. A
  first session downloads about 40 MB. Results and limits are in the
  [test plan](docs/work-packages/PUBLIC-TEST.md). Documents only. The packaged
  site in Chrome and a real host NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Loot after a fight shows its
  condition as a percentage and goes to the baggage in one click when that is the
  only place for it. In Chrome all four battle orders worked. A spearman learned
  the long thrust and the rally, used both in one fight, the page was reloaded,
  and the job paid. The [test plan](docs/work-packages/PUBLIC-TEST.md) records it.
  `node scripts/verify.mjs` passed on `913f26ff`, before this loot change. After
  it, web game tests, typecheck and lint passed.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. In battle, retreat cells now
  show their price in action points instead of map coordinates. Encounter tests,
  typecheck and lint passed. In Chrome a company retreated from four wolves, gave
  the hunt up and took it again. After it was wiped out, the same account founded
  a new company and found that hunt open. All 38 database test files passed (204
  tests).

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. The job board lists a
  company's own hunts first, then offers from the easiest to the ones that need
  help. New players used to find the opening fight last. Scrollbars are dark and
  the page declares Russian. Web game tests, typecheck and lint passed. Chrome
  showed the new order at 1440×900. The map, a place and the job board fit at
  1280×720, and the map and a place at 844×390.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. The first session takes fewer
  clicks. One button puts on everything still packed, the wage warning appears
  only for people away from the party, and paid days fold away. The absence
  report opens after 90 minutes or a late job, not on every refresh
  ([rule](docs/work-packages/CAMPAIGN-DEPTH.md)). The battle overview button is an
  icon that fits. The browser check caught a crash on loading the map that 366
  unit tests and lint had missed. A test and an ast-grep rule now catch hooks
  placed after an early return. Web game tests, typecheck, lint and a live
  one-click outfit in Chrome at 1440×900 passed. Smaller sizes NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. One
  [public test plan](docs/work-packages/PUBLIC-TEST.md) now owns the order of
  work, the pass marks and the rules waiting for the owner. A
  [comparison](docs/wiki/genre-pacing.md) with Battle Brothers and similar games
  gives the reasons. The roadmap, release plan, beta checklist and wiki index
  link to it. Documents only, no game tests needed.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Paid work lasts longer and
  comes back. Twelve [watch bounties](docs/work-packages/M1-WATCH-BOUNTIES.md)
  pay 560 crowns, and the first is a daylight fight in the founding yard. A
  beaten company can leave a hunt, a finished company releases what it held, and
  a returned parcel reopens its job. A trophy appears when the last foes
  surrender. A fled foe regains its nerve before a rematch and keeps its wounds.
  Battles of about 16 blows or more could fail to settle and now do. All rules
  are provisional. Migration 0036 adds a derived finished-company column. Deploy
  server and web together. Contract, encounter, company and world database tests
  and 1,755 unit tests passed. Browser play NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. A fighter can know two battle
  orders: one from Defense 3 and one from level 5 of a weapon skill. Each shows
  its own price, targets and refusal reason. 24 weak options are no longer
  offered, and their holders keep them. [Skill tree](docs/wiki/skill-tree.md).
  No migration or new ruleset. Deploy server and web together and reload open
  tabs. An older server cannot read a save with a `v4-*` choice. In 2,700
  automated battles per row two orders win 64.0% against 63.3% for one, which is
  noise. Unit, integration and one browser battle passed. Human play NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Rest in camp restores 25
  morale a day instead of 10, and Каменный Брод gains ten repair kits a day up to 120. In 30 days of accelerated play the hunters rested 19.5 of 20.2 days, and
  two companies bought 109 of 120 kits. Both rules are provisional. No migration:
  stock follows from the sales count and the world tick. Affected unit and shop
  database tests passed. The new pace is NOT_RUN in play.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. A closed test can run on one
  small VM. Adds two images, `compose.production.yaml`, backup, restore and
  rehearsal scripts, an invitation list, request limits, a problem report button
  and the [runbook](docs/engineering/PUBLIC_TEST_RUNBOOK.md). A server failure no
  longer sends its cause to the player. An earlier image passed the scripted
  rehearsal, including a restore with 57 equal tables. The rehearsal of the final
  image and a battle in the packaged stack are NOT_RUN. Nothing is deployed.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. `pnpm check:head [paths]`
  builds, type-checks and tests HEAD from a clean export. A partly staged commit
  in the shared checkout did not build while every check in the working tree
  passed. That commit was amended before publication.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Every battle job says how
  many fighters it needs, because the card showed pay and nothing about odds.
  Figures come from 200 automated battles per party size, not from people.
  `hunt-advice.ts`, `FirstHunt.tsx`. Hunt panel tests passed. Chrome NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. One armour repair can use
  [several kits](docs/work-packages/M1-SUPPLIES.md#repair-kits-for-sale--23-december-2026),
  because a full coat took eight orders. `RepairItem` takes an optional `kits`
  count and the roster offers the fullest repair the wagon allows. Deploy server
  and web together. Company command database tests and roster tests passed.
  Chrome NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. A finished battle adds about
  5 KB to a company's save instead of up to 0.8 MB. `combat-aggregate.ts` now
  keeps a SHA-256 digest of the battle's evidence, which is only compared for
  equality on a retry. Older saves still load and retry. Measured on accelerated
  playtest saves, where four battles took 2.4 of 3.5 MB. The digest test and the
  combat consequence tests passed. Request time under live load NOT_MEASURED.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. `pnpm test:db <slot>` runs
  database tests on a disposable PostgreSQL capped at 700 MB, after an uncapped
  one exhausted Docker and killed an unrelated container. Added the Claude Code
  role `warwrit-implementer`. Dated workflow history moved unchanged from
  `AGENT_TEAM.md` to [its own page](docs/engineering/AGENT_TEAM_HISTORY.md).
  The script was tried from a cold start. The role has not been used yet.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Каменный Брод sells [repair
  kits](docs/work-packages/M1-SUPPLIES.md#repair-kits-for-sale--23-december-2026)
  for 2 crowns, 120 per world, so armour can be restored. Adds migration 0035,
  `REPAIR_UNIT` in `BuySupplies` and a third row in the shop. Deploy server and
  web together. Affected PostgreSQL, web and migration checks passed. Price and
  stock await the owner. Chrome NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. Purses travel with their
  owners. Wages paid away from the founding town now reach people instead of
  staying set aside, and the paid guard at Каменный Брод accepts a company that
  has not traded there yet. In `apps/server/src/company/{executor,supplies}.ts`.
  The guard-service test fails without the change. All 43 payroll and company
  PostgreSQL cases passed. Wages already stuck settle at the next payment.
  Chrome NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. A company can recover from
  hunger and from defeat. [Past hungry time settles](docs/work-packages/M1-SUPPLIES.md#recovery-after-hunger--23-december-2026)
  before an order, a settlement stays reachable unfed, and exhausted people
  still arrive. An account whose company is finished can found another
  ([ADR 0004](docs/architecture/0004-company-identity-succession-boundary.md#amendment-2026-12-23-a-new-company-after-the-run-ends)).
  The fourth place opens at Leadership 5, and attacks, guards and command cycles
  give twice the experience. Deploy with no active encounters. Affected
  PostgreSQL files and unit tests passed. All three rules await the owner's
  approval. Chrome NOT_RUN.

- 2026-12-23, `codex/beta-readiness-plan` — PR 456. One battle that cannot settle
  no longer blocks later payouts. Each battle takes its own enemy step per
  worker pass, and a battle whose replay diverges now reaches the log. An
  unreadable company no longer closes a place to visitors. Movement reads leave
  the shared world clock unlocked until an arrival is due. Restored the lint,
  format, pattern and unit baseline. `pnpm verify` reports every failure.
  Claude Code roles are named in `AGENTS.md`. All nine verify checks and 77
  focused PostgreSQL cases passed. Live load NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. [Two payments and two
  restarts](docs/work-packages/BETA-READINESS.md#candidate-f1e951fd--20-december-2026)
  verified in normal time. Fixed the new V7 admission check in server
  encounters. Warned returning companies of [elapsed food shortages](docs/work-packages/M1-SUPPLIES.md#returning-after-the-last-ration--20-december-2026)
  in protocol, server and web. Cleared stale order confirmations. Chrome
  on restored saves, targeted PostgreSQL and web tests, types, scoped
  lint and format passed. Starvation recovery and pilot remain open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Opened an exit on
  sheepfold rematches in `game-core`, corrected guard and retreat guidance
  and removed the unrelated loading title in `web`. [Two Chrome runs](docs/work-packages/M1-CAMPAIGN-BATTLE.md#leave-room-to-act-at-the-sheepfold),
  three replays, 20 core and 92 web tests, types, lint and format passed.
  Travel and rest used QA time. No pilot or release.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Split the release handoff into
  [specialist assignments](docs/engineering/RELEASE_ASSIGNMENTS.md) and aligned
  the beta checklist with the current quest title and new V7 admissions.
  Checked links, job coverage and diff. Planning only.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Updated the
  [release handoff](docs/engineering/NEXT_SESSION_HANDOFF.md), roadmap and
  beta checklist to separate pilot criteria from the complete private game.
  Links, trace coverage and diff checked. Docs only. No release decision.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Shortened testing guidance in
  `AGENTS.md` to prioritize product code and fixture reuse. Diff check passed. Docs only.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Shared
  [contract and company fixtures](docs/engineering/HARNESS_EVAL.md#reuse-scenario-setup--20-december-2026)
  across server and testkit, reused GameShell setup and updated AGENTS.md.
  111 PostgreSQL cases and 167 focused tests passed with types, lint
  and the architecture check. Full suite NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Server encounters now
  [warn a trapped fighter before flight](docs/work-packages/M1-CAMPAIGN-BATTLE.md#when-flight-spends-a-turn-in-place).
  Updated the combat guide. Private projection, types, scoped lint and
  four mounted Chrome sizes passed. Native touch NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added
  [shield timing and morale warnings](docs/work-packages/M1-CAMPAIGN-BATTLE.md#raise-the-shield-before-leaving-contact),
  deferred late return reports and taught web and protocol to read blocked
  flight. Updated the combat guide. Two saved losses replayed exactly.
  Focused tests, Chrome, types, lint and web build passed with a chunk
  warning. Live brace then move NOT_RUN. The server flag follows separately.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Kept the selected
  [route visible and restored pending battles before the map](docs/work-packages/M1-CAMPAIGN-BATTLE.md#return-to-the-unfinished-battle-first).
  Updated server encounter quotes, web startup, forecasts and combat guide.
  Two saved V7 fights replayed exactly. Chrome recovery, focused tests,
  types, lint and web build passed with a chunk warning. Native touch NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added a
  [route preview for screened enemies](docs/work-packages/M1-CAMPAIGN-BATTLE.md#find-a-line-around-the-fence)
  and private defense price readers to web and protocol. Focused
  tests, types, lint and four mounted Chrome sizes passed. The server
  still sends the earlier fields at this step.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Matched
  [overview markers to movement forecasts](docs/work-packages/M1-CAMPAIGN-BATTLE.md#which-wolf-is-it)
  in the web battle HUD and guide so similar opponents are identifiable.
  Mounted Chrome layouts, focused tests, types, lint and web build
  passed with a chunk warning. Native touch NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Connected
  [private departure forecasts](docs/work-packages/M1-CAMPAIGN-BATTLE.md#who-can-hit-me-if-i-leave)
  in server encounters and updated the combat guide. Chrome and a
  saved hunt confirmed attacker, chance and cost. Compared four weapons
  offline. Projection checks, server types, lint and web build passed
  with a chunk warning. Live multi-attacker withdrawal NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Corrected
  [armor risk on withdrawal](docs/work-packages/M1-CAMPAIGN-BATTLE.md#who-can-hit-me-if-i-leave)
  in game-core player forecasts and added protocol and web readers.
  Core, protocol and web checks and 12 Chrome layouts passed.
  Server emission follows separately. Native touch NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Updated the
  [landscape battle camera and orders](docs/work-packages/M1-CAMPAIGN-BATTLE.md#reading-a-fight-on-a-short-screen)
  under `apps/web/src` to separate crowded fighters and keep exits
  reachable. Live Chrome confirmed portrait focus, Home and timed return.
  Mounted controls passed 24 layouts. Focused tests, lint and web build
  passed with a chunk warning. Native touch NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Server encounters now
  quote reachable enemies privately and apply the AFK deadline on
  consecutive turns. The [battle HUD and guide](docs/work-packages/M1-CAMPAIGN-BATTLE.md#expired-turns-and-a-return-to-manual-orders)
  show route risks and the return to manual orders. Chrome, focused web,
  server and PostgreSQL checks, types and lint passed. Live recovery
  preceded the timer correction. Full suite NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added
  [post-move targets and attack costs](docs/work-packages/M1-CAMPAIGN-BATTLE.md#who-can-i-reach-from-here)
  to the core preview and the protocol and web readers. Checked resource
  limits, stale grants and legacy input with focused tests, types and lint.
  The server still sends the earlier fields at this step.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Enabled
  [spear cover](docs/work-packages/M1-CAMPAIGN-BATTLE.md#a-clear-thrust-in-new-campaign-fights)
  for new server admissions and aligned roster forecasts, skill text
  and the combat guide. PostgreSQL admission and withdrawal, two hunt
  maps, focused tests and builds passed. Preserve reader `100c5efe`
  or later after V7 writes. Manual campaign testing remains open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added
  [V7 spear rules and save readers](docs/work-packages/M1-CAMPAIGN-BATTLE.md#a-clear-thrust-in-new-campaign-fights)
  across core, protocol and server. The web battle panel explains blocked
  and distant targets. New campaign fights still use V6 at this step.
  Focused tests, V6 PostgreSQL JOIN, replay, types, Chrome fixtures and
  web build passed with a bundle size warning. Live V7 play remains open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added a private
  [weapon comparison](docs/work-packages/M1-CAMPAIGN-BATTLE.md#compare-weapons-before-an-order)
  in protocol, server and web so players can review the exact handoff
  before disarming a companion. Restored eligible loot in the hunt list
  when another enemy escaped. Updated the combat guide. Chrome reload,
  isolated PostgreSQL, focused tests, types and web build passed.
  A mixed escape through pickup in live play remains unverified.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Charged
  [passenger portions](docs/work-packages/M1-SUPPLIES.md#feeding-rescued-travellers)
  in server and core. Show travel reserves in web using the private
  protocol view. Corrected diversion hints and the return report.
  Chrome, PostgreSQL, focused tests, builds and types passed. Keep
  `a487c0d2` or later for saves with the new food entries.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added a compatible
  [guest ration reader](docs/work-packages/M1-SUPPLIES.md#feeding-rescued-travellers)
  in game-core before enabling writes. Core build, 18 server food tests,
  lint and format passed. No retroactive changes or new charges.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Compared
  [rescue options](docs/work-packages/M1-QUESTS.md#from-the-granary-to-the-rescue)
  side by side, restored the latest personal outcome and respected reduced
  motion in web. Added private settlement time to server and protocol.
  Chrome, restart, 446 tests, builds, types and lint passed. The trip
  exposed missing food consumption for a rescued passenger.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added optional
  [first orders](docs/work-packages/BETA-READINESS.md#from-the-bag-to-the-ford)
  from the roster to a paid job in web and the guide. Server and protocol
  expose weapon hand count to warn about incompatible shields. Two Chrome
  companies, lost reply, restart, 395 tests, builds, types and lint passed.
  No live fight or uncoached pilot in this run.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added a
  [pre-battle equipment check](docs/work-packages/M1-CAMPAIGN-BATTLE.md#check-the-company-before-confirming-readiness)
  to web hunt cards and the guide. Return from the roster after equipping.
  Two Chrome companies, restart, 390 tests, build, types and lint passed.
  No combat or pilot in this check.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Linked
  [nearby threats](docs/work-packages/M1-QUESTS.md#what-the-company-saw-outside-the-square)
  to known hunt cards in web and the guide. Refresh at dawn and dusk.
  Server sightings and service checks now exclude surrendered enemies.
  Chrome, 411 checks, types, web build and lint passed. Pilot still open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added private
  [road sightings](docs/work-packages/M1-FREE-MOVEMENT.md#two-views-of-the-bridge)
  to server, migration 0034, protocol, painted map and guide. Keep the
  company flag and controls visible on short screens. Two Chrome accounts,
  restarts, 364 tests, migration smoke, builds, types and lint passed.
  Quiet-first pilot and forced contact remain open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Updated game-core,
  server, web and guide for [scouting and arrival](docs/work-packages/M1-FREE-MOVEMENT.md#follow-a-scouting-order-to-its-stop).
  Avoid long detours, retain the intended site on reload, save confirmed
  visits and refuse hex previews on the painted map. Two Chrome companies,
  a separate QA hunt, 358 checks, builds, types and lint passed. No pilot.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added participant-only
  [job deadlines and a shorter return journal](docs/work-packages/M1-QUESTS.md#follow-a-specific-lead)
  in protocol, server, web and guide. Two Chrome accounts and PostgreSQL
  confirmed one payment through restart. 351 tests passed serially after
  one timeout. Builds, types and lint passed. Live expiry NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Updated the web
  [departure list and roster](docs/work-packages/BETA-READINESS.md#a-coat-on-the-road)
  and combat guide. Show usable bag items, equipped roles and when to
  change gear after a roadside halt. Two Chrome companies, 302 tests,
  lint, formatting and build passed. Unaided play NOT_MEASURED.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Corrected [fighter assets and local launch instructions](docs/work-packages/BETA-READINESS.md#match-the-release-to-its-sources)
  in the manifest, validator, README, environment example and development guide.
  Matched 427 packed frames against the build. Content, lint, formatting and
  script checks passed. No binaries removed. Fresh bootstrap NOT_RUN.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Reused [battle drawings](docs/work-packages/BETA-READINESS.md#reuse-the-drawing-under-the-pointer)
  in the web renderer. Fixed [keyboard focus](docs/work-packages/M1-CAMPAIGN-BATTLE.md#keep-keyboard-control-on-the-field)
  and deferred the absence report on rejoin. Updated the guide. Chrome,
  470 focused tests, types, lint, formatting and build passed. Timed QA
  loss, no measured speedup. Vite chunk warning remains.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added [keyboard travel and destination changes](docs/work-packages/BETA-READINESS.md#choose-a-destination-without-a-right-click)
  to the web map and guide. Continuous maps can offer named places without
  WebGL. Two local companies, restart, 56 tests, lint, formatting, writing,
  architecture and build passed. Combat still requires WebGL.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Reduced [login and map downloads](docs/work-packages/BETA-READINESS.md#first-map-and-rendering-cost--20-december-2026)
  in the web renderer and combat scenes. Chrome, 373 tests, lint, formatting,
  architecture and build passed. Timed fight ended in defeat. Final terrain
  checked separately. Continuous map without WebGL still needs recovery.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Tightened web FirstHunt
  spacing so the [sheepfold offer](docs/work-packages/M1-CAMPAIGN-BATTLE.md#night-and-recovery)
  shows both actions at 1280 × 720. Chrome keyboard and reload, 79 tests,
  lint, formatting and build passed. No unaided pilot. Bundle warning remains.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Broke eight
  [battle dependency cycles](docs/work-packages/BETA-READINESS.md#battle-and-save-compatibility)
  in protocol and web. Moved cross-package checks to root and testkit.
  Linked previous treatment evidence. Architecture, types, lint, formatting,
  build, 534 tests, 52 integration cases, Chrome replay and reconnect passed.
  Campaign check ended in a timeout loss. QA advanced dusk. Bundle warning remains.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Made [first hire costs](docs/work-packages/COMBAT-SKILLS.md#know-the-cost-of-the-first-company)
  and [current wages](docs/work-packages/WP-02.3.md#check-the-agreement-after-hiring)
  visible across core, protocol, server, web and the guide. Kept names on
  repricing. Two Chrome accounts, restart, five browser scenarios, 30 tests,
  three PostgreSQL cases, lint, formatting, writing, types and build passed.
  Unaided pilot pending. Existing architecture failures and bundle warning remain.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Changed core and server
  [pursuit positions](docs/work-packages/M1-CAMPAIGN-BATTLE.md#cut-off-the-pack-at-the-footbridge)
  so the captain can intercept the last wolf. Clarified web results and
  landscape log layout. Updated the [guide](docs/wiki/combat-guide.md).
  Chrome, restart, 161 focused tests, ten PostgreSQL cases, lint, formatting,
  writing checks, types and web build passed. QA advanced time. The bundle
  warning remains. Legacy AI was outside this change.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Compared target health
  with damage and restored [combat log order](docs/work-packages/M1-CAMPAIGN-BATTLE.md#read-the-last-exchange-in-order)
  in the web client. Matched [fighter scale and wounds](docs/work-packages/COMBAT-SKILLS.md#recognise-the-survivor-before-learning-a-technique)
  across development, departure and recovery. Updated the
  [guide](docs/wiki/combat-guide.md). Chrome, 163 tests, lint, formatting
  and web build passed. QA advanced rest. Two pursuits ended before a
  manual turn. The large web bundle warning persists.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Matched the web
  [survivor nickname](docs/work-packages/WP-02.2.md#how-the-company-remembers-a-survivor)
  to the observed fighter through acceptance, history and equipment.
  Updated the combat guide. Chrome reload, 24 tests, lint, formatting
  and web build passed. Unknown sex retains the previous wording.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Fixed survivor admission,
  pursuit and payment for [Чьи волки](docs/work-packages/M1-QUESTS.md#two-outcomes-on-day-nine)
  across core, server and web. Restored [payroll and rest after travel](docs/work-packages/WP-02.3.md#paying-at-the-next-stop)
  and updated the [guide](docs/wiki/combat-guide.md). Both Chrome endings,
  restarts, 251 focused tests, 41 PostgreSQL cases, the revised ten-case
  hunt matrix, lint, formatting, types and web build passed. QA advanced
  time. Personal wallet transport and the large bundle warning remain open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Distinguished
  [two wolf hunts](docs/work-packages/M1-QUESTS.md#two-returns-and-a-visitor)
  in the web journal, sightings and combat. Added local news, the
  [guide](docs/wiki/combat-guide.md) and server proof checks. Two Chrome
  payments, restart, observer, 218 web and 38 PostgreSQL tests, lint,
  types and build passed. QA travel used. Bundle warning remains.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Restored Тихон's
  testimony and [both private report endings](docs/work-packages/M1-QUESTS.md#who-heard-the-report)
  in the web journal and village. Added server projection and web focus
  tests. Two Chrome returns, observer, restarts, 118 focused tests, lint,
  formatting, types and web build passed. QA travel used. Helper play
  checked in code. The bundle warning remains.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Connected the
  [well and roadside rescue](docs/work-packages/M1-QUESTS.md#the-well-and-the-roadside)
  across server, protocol, web journal, map and [guide](docs/wiki/economy-quests/available.md).
  Fixed carried funds for chapel care, stale medical stock and lost
  unpaid handovers. Four Chrome returns, two companies, restarts,
  193 focused tests, 38 PostgreSQL tests, lint, formatting, types and
  builds passed. QA clock used. Bundle warning and unaided play remain open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Restored
  [rescue returns](docs/work-packages/M1-QUESTS.md#bringing-nastya-home)
  after withdrawal in game-core, server and web. Prevented split
  custody, kept older saves playable and clarified the two routes in
  the journal and [guide](docs/wiki/economy-quests/available.md).
  Four Chrome returns, restart, 163 focused tests, eight PostgreSQL
  tests, lint, formatting, types and builds passed. Old split saves
  were reconstructed. Bundle warning remains. Unaided play unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Clarified
  [shared hunts](docs/work-packages/M1-CAMPAIGN-BATTLE.md#two-captains-at-the-mill)
  in the web journal and map. Kept nicknames on departure and grouped
  matching care notices. Updated the [guide](docs/wiki/combat-guide.md).
  [Solo and cooperative Chrome runs](docs/work-packages/CAMPAIGN-DEPTH.md#from-the-hunt-to-payday),
  restart, 151 web tests, lint, formatting, types and build passed.
  QA clock used outside combat. Bundle warning and route detours remain.
  Unaided play and balance unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Kept [Frol's clue](docs/work-packages/M1-QUESTS.md#from-frol-to-the-old-mill)
  on the web travel panel, fixed [interior proportions](docs/work-packages/M1-LIVING-PLACES.md#arrival-at-the-mill-and-forge)
  and showed [repair stock](docs/work-packages/WP-02.4.md#repair-before-the-next-departure)
  by damaged armour. Updated the combat guide. Chrome, QA travel,
  restart, night withdrawal, 99 web tests, lint, types and build passed.
  Bundle warning remains. Unaided play and balance unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Updated web
  [hunt cards](docs/work-packages/M1-CAMPAIGN-BATTLE.md#before-joining-a-hunt),
  roster shortcuts, [payroll and the next lead](docs/work-packages/CAMPAIGN-DEPTH.md#from-the-hunt-to-payday)
  and [combat guide](docs/wiki/combat-guide.md). Resting fighters still
  fight. Chrome withdrawals, restart, QA payday, 134 web tests, lint,
  types and build passed. Bundle warning remains. Balance and unaided
  play are unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Made [first hire,
  equipment and offers](docs/work-packages/CAMPAIGN-DEPTH.md#from-the-first-purse-to-the-first-offer)
  easier to compare and reach in web. Showed the confirmed route in the
  journal. Preserved records after defeat and stopped [live server sightings](docs/work-packages/M1-FREE-MOVEMENT.md#after-the-last-observer-is-gone)
  for empty or ended companies. Updated the guide. Chrome, restart,
  177 focused tests, 19 PostgreSQL checks, lint, types and both builds
  passed. The web bundle warning remains. Unaided play and balance
  are unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Aligned the web
  [sheepfold grid and hurdles](docs/work-packages/M1-CAMPAIGN-BATTLE.md#reading-the-gap-and-the-free-strike)
  with the yard. Kept combat feedback beside its target through zoom
  and cleared it under the result. Updated the guide. Chrome at both
  desktop sizes, 75 focused tests, lint, types and web build passed.
  Full roster facing and unaided recognition remain open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added private
  move and attack costs to the campaign preview across server, protocol
  and web. Kept the result open through succession checks and lost replies.
  Updated the [guide](docs/wiki/combat-guide.md) and [sheepfold trials](docs/work-packages/M1-CAMPAIGN-BATTLE.md#two-ways-out-of-the-sheepfold).
  Chrome, restart, 210 focused tests, 10 selected SQL tests, lint, types
  and web build passed. Uncoached play and balance remain unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Saved hunt lighting in
  server migration 0033 and protocol. Fixed web battle startup, panic
  orders, survivor readings and the no-successor report. Updated the
  [guide](docs/wiki/combat-guide.md) and [campaign checks](docs/work-packages/M1-CAMPAIGN-BATTLE.md#from-sunset-to-the-company-archive).
  Chrome, 254 focused tests, 184 SQL tests and web build passed.
  Unaided play and the full facing comparison remain open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Fixed misplaced battle
  feedback and the return to [the active hunt](docs/work-packages/M1-CAMPAIGN-BATTLE.md#wolf-trail-trials)
  in web. Corrected Tikhon's brief and updated the combat guide. Chrome
  compared two openings and withdrawal on identical setups. 214 focused
  checks and web build passed. Player preference remains unmeasured.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Added a roster shortcut,
  self-care label, travel to the required wallet and named rest retries in
  the [recovery panels](docs/work-packages/WP-02.4.md#rest-after-a-severe-wound).
  Updated the guide and campaign trace. 39 focused checks and web build
  passed. Chrome verified healing, family payments and the next delivery
  after restart on QA time. Paid care remains untested on this route.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Connected the web
  [mill rescue, hunt and investigation](docs/work-packages/M1-STORY-MISSIONS.md#finding-the-mill-job-from-the-square).
  Fixed night lighting, missing testimony and the return to interviews.
  Updated guides and campaign traces. 181 focused checks and web build
  passed. Two companies verified separate payments and knowledge across
  restart on QA time. Manual fight comparison remains open.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. The web journal now
  [opens the chosen contract](docs/work-packages/M1-QUESTS.md#follow-a-specific-lead),
  separates the flour choices and keeps unresolved replies visible.
  Updated the guide and campaign trace. 82 focused tests and web build
  passed. Two companies verified the outcome after restart using QA time.
  The full-sack return was not replayed in Chrome.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Made
  [armour repair and a recruit’s first handoff](docs/work-packages/WP-02.4.md#repair-before-the-next-departure)
  playable in core, protocol, server and web. Updated the campaign trace
  and guide. Chrome verified a lost reply and two existing hires. 109
  focused checks and 36 integration-suite checks passed. Only wagon kits
  are supported.

- 2026-12-20, `codex/beta-readiness-plan` — LOCAL. Kept
  [tavern recruits](docs/work-packages/COMBAT-SKILLS.md#replacing-a-fallen-companion)
  recognizable and the next step visible after refresh. Updated recruitment,
  protocol, web and combat guide. Chrome verified two hires and joins.
  83 focused checks and four PostgreSQL cases passed. Faces can repeat.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Named each fighter’s
  [hunt outcome and family payment](docs/work-packages/M1-CAMPAIGN-BATTLE.md#who-came-home-from-the-hunt).
  Kept abandoned gear out of the wagon and prevented stale
  [story replies](docs/work-packages/M1-STORY-MISSIONS.md#after-a-refused-story-action).
  Updated web, server holdings, protocol and combat guide. 124 focused
  tests, six PostgreSQL cases and a projection check passed. Chrome verified a lost payment
  reply, restart and cargo. The new outcome layout used a fixture.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Returned interrupted
  sign-ins to the game and kept each new companion recognizable from
  [hiring through battle](docs/work-packages/COMBAT-SKILLS.md#from-first-hire-to-first-order).
  Updated server, protocol, web, campaign goals and player guide.
  149 focused and seven PostgreSQL checks passed. Chrome confirmed
  shield practice and recovery across restart. Existing companies retain
  their faces. Invitation delivery and account recovery remain open.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. New hunts preserve
  health and stamina above combat limits. Updated game-core, testkit,
  server integration checks and the combat guide. [Fresh hunt and restart](docs/work-packages/M1-CAMPAIGN-BATTLE.md#lasting-health-and-stamina-after-a-hunt)
  matched the log. 59 focused and 11 PostgreSQL tests passed. Existing
  encounters retain their original settlement. Treatment remains open.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Added a compatible
  [hunt settlement reader](docs/work-packages/M1-CAMPAIGN-BATTLE.md#lasting-health-and-stamina-after-a-hunt)
  in `packages/game-core` with `packages/testkit` checks for lasting
  damage, recovery and replay. 113 tests, core build, testkit types and
  lint passed. New writes and live verification follow separately.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Keep both fighters,
  the timer and the first order in view. Campaign orders now require a
  chosen target or cell for attacks and moves, reject unaffordable defense
  in the server preview and warn about free strikes. Updated `apps/server`,
  `apps/web` and the [combat guide](docs/wiki/combat-guide.md).
  [Campaign checks](docs/work-packages/CAMPAIGN-DEPTH.md#orders-and-recovery-in-play)
  cover withdrawal, rest, payroll, 166 tests and the web build. Some world
  time was accelerated. Lasting health loss on battle entry remains open.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. A captain can stop to
  watch road traffic, judge daylight, visit the observed ground or resume
  a saved destination. Updated protocol, server, web, map labels and fog
  guide. [Crossing results](docs/work-packages/M1-FREE-MOVEMENT.md#local-crossing-results)
  cover Chrome travel and restart, 36 focused tests and four PostgreSQL
  cases. Travel used QA time advances. No forced encounter or pursuit.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Made the next departure
  easier to plan, added visible road groups and optional first-turn guidance,
  and fixed contract, payroll, daylight and defeat feedback. Changed
  `packages/{game-core,protocol}`, `apps/{server,web}`, the player guide
  and beta tasks. [Campaign evidence](docs/work-packages/CAMPAIGN-DEPTH.md#paid-company-run)
  covers the 80-crown replay, recovery and a separate night defeat.
  241 focused tests, 28 PostgreSQL cases, scoped lint, types and builds
  passed. Natural wound care and an uninterrupted fresh run remain open.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Charted the bridge road,
  added a peaceful return from the wolf hunt and opened two leads in the
  rye case. Updated core, server, web, map labels and quest wiki. Fixed an
  early ford disclosure. [Playthroughs and limits](docs/work-packages/M1-QUESTS.md#the-bridge-road-and-the-watch--2026-12-19)
  cover both rye endings, 95 focused tests and six PostgreSQL cases.
  Natural-time pacing and the fight remain untested in this pass.

- 2026-12-19, `codex/beta-readiness-plan` — LOCAL. Linked the
  [campaign depth plan](docs/work-packages/CAMPAIGN-DEPTH.md) from the roadmap
  and beta checklist. It orders the second departure, road and combat trials,
  the nine additional jobs and comparative playtests. Checked links, task
  coverage and formatting. Documentation only. Gameplay and preference untested.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Added a delayed raid
  and three paid errands after trophy presentation in core, protocol, server
  and web. Updated the [29-job wiki](docs/wiki/economy-quests/available.md)
  and the testkit shop fixture. [Verification](docs/work-packages/M1-QUESTS.md#local-results-for-jobs-2629)
  covered 186 focused tests, 17 PostgreSQL cases and four Chrome previews.
  Rates are provisional. Full travel and restart remain untested.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Expanded the
  [campaign from 20 to 25 jobs](docs/wiki/economy-quests/available.md)
  with three fights and paid freight in both directions. Updated core,
  protocol, server and web. [Checks and limits](docs/work-packages/M1-QUESTS.md#local-results-for-jobs-2125)
  cover 173 focused tests, seven PostgreSQL scenarios and Chrome cards.
  Prices are provisional. Full solo travel and restart remain untested.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Added a
  [choice of five campaign techniques](docs/work-packages/COMBAT-SKILLS.md#first-campaign-technique--2026-12-18)
  so development changes combat orders. Updated core, protocol, server,
  web and the [player guide](docs/wiki/combat-guide.md#как-выбрать-специализацию).
  Passed 443 focused tests, six PostgreSQL scenarios, builds and Chrome
  fixtures. Full campaign and balance untested. Testkit typecheck still
  fails on the unrelated supplies fixture.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Indexed all 20
  [campaign quests](docs/wiki/economy-quests/available.md) by settlement
  and separated offer requirements from conditions for rescue and payment.
  [Checks](docs/work-packages/M1-QUESTS.md#campaign-quest-index--2026-12-18)
  covered profiles, venues, rewards, links and both possible refusals.
  Documentation only. No fresh playthrough.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Added four
  [quest skills](.agents/skills/README.md#quests-and-player-text) and revised
  the writer so paid work can stay short. Fixed the brief length check for
  adjacent terms and replies. Recorded [draft trials](docs/work-packages/QUEST-CAMPAIGN-PLAN.md#10-проверка-авторского-процесса).
  Five skill validations and 38 text checks passed. No runtime changes or
  player measurements.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Reused battle queue
  profiles in the web specialization switcher so players can recognize
  fighters by face. [Checks](docs/work-packages/COMBAT-SKILLS.md#fighter-profiles-in-the-specialization-switcher)
  cover 119 focused tests, web build and Chrome fixtures with up to six
  fighters. Live campaign not run.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Expanded campaign
  [fighter development](docs/wiki/combat-guide.md#как-выбрать-специализацию)
  from one pair to 27 across core, protocol, server and web. Added early
  equipment and stamina choices, licensed icons and a comparison sheet.
  [Checks](docs/work-packages/COMBAT-SKILLS.md) include 265 focused tests,
  seven SQL tests, Chrome and web build. Testkit typecheck has unrelated
  supplies fixture errors. Campaign pacing unmeasured.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Linked the
  [campaign design plan](docs/work-packages/QUEST-CAMPAIGN-PLAN.md) from
  M1-QUESTS and BETA-READINESS. Traced all 20 cases and tested both endings
  of the standalone watch scene in Chrome at two sizes. Checked text and
  links. No game changes or independent player measurements.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Added a
  [screen and copy review](docs/engineering/TEXT_REVIEW_2026-12-18.md)
  and [text inventory](docs/engineering/TEXT_INVENTORY_2026-12-18.csv) to
  BETA-READINESS 5.13. Traced story access, travel and quest feedback in
  Chrome with two companies. Verified the CSV and 302 focused tests.
  No gameplay edits, live battle or full beta sign-off.

- 2026-12-18, `codex/beta-readiness-plan` — LOCAL. Compared five games to
  [revisit fighter development](docs/wiki/skill-tree-references.md) and
  linked the proposal from the ability catalogue and COMBAT-SKILLS. Checked
  13 references and a local equipment and leadership prototype in Chrome.
  No campaign changes, live playthrough or balance measurement.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Added a
  [skill tree review](docs/wiki/skill-tree-review.md) to the wiki and
  COMBAT-SKILLS to assess leadership, succession and progression pacing.
  115 focused tests passed. Checked isolated calculations and first-skill
  edge cases. No gameplay changes or live campaign run.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Grouped skills consistently
  and rewrote Russian descriptions, specialization and training text in
  `apps/web/src/game`. Updated the [guide](docs/wiki/combat-guide.md),
  [study](docs/wiki/character-screen-review.md), screenshots and
  [checks](docs/work-packages/COMBAT-SKILLS.md). Passed 197 game tests,
  lint, web build, content validation and Chrome fixture checks. No live
  campaign or new-player study.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Compared the
  [character screen](docs/wiki/character-screen-review.md) with three RPGs
  and recorded a proposal for keeping the fighter in view through training
  and specialization. Updated COMBAT-SKILLS and added two design captures.
  Verified the local prototype in Chrome at four sizes. No live UI or
  campaign changes. Player comprehension remains unmeasured.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Replaced stray beams
  and misplaced mill debris with [46 local obstacles](docs/work-packages/BATTLE-LANDSCAPE.md#obstacles-that-belong-to-the-site)
  across twelve battle sites. Updated `apps/web`, `apps/server`,
  `packages/protocol`, combat art, manifest and battlefield wiki. Passed
  436 tests, types, lint, build, content validation, 1,008 route checks
  and a Chrome sandbox replay. Campaign encounters used fixtures.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Shared training settlement
  and request validation in `apps/server`, removed four import cycles and
  switched `apps/web` to hunt IDs from `packages/protocol`. Updated SQL tests
  and registered two art commands in `.fallowrc.jsonc`. Passed 255 server,
  681 web and protocol tests, 30 focused PostgreSQL cases, builds, types
  and lint. [Source cleanup](docs/work-packages/BETA-READINESS.md#4-remove-waste-safely)
  records the remaining import issues and limits of the SQL reruns.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Made six unused exports
  private in `apps/web/src/combat-lab` during [source cleanup](docs/work-packages/BETA-READINESS.md#4-remove-waste-safely).
  Web types, focused web lint and 346 battle, renderer and protocol tests
  passed. No visual or gameplay changes intended. No new browser run.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Added the illustrated
  [combat guide](docs/wiki/combat-guide.md) and in-battle order help. Fixed
  clipped retreat controls, disconnected fighter progression and unavailable
  loadouts across `apps/web/src/{combat-lab,encounter,game,playground}`.
  Passed 551 focused web tests, lint, build and content validation. Chrome
  used test data. Live progression through level 25 was not run. The wider
  [tree](docs/work-packages/COMBAT-SKILLS.md) remains a proposal.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Retired obsolete battle
  filtering advice in `docs/wiki/battlefield-test-maps.md` and recorded the
  cause in `docs/work-packages/BATTLE-LANDSCAPE.md`. Added a
  [visual regression check](docs/engineering/VISUAL_CRITIQUE.md#battle-sprites-at-play-size)
  with matched Chrome captures. Checked links and image provenance.
  Documentation only. No new gameplay run.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Fixed speckled
  [fighters at play size](docs/work-packages/BATTLE-LANDSCAPE.md#fighter-detail-at-play-size)
  in `apps/web/src/combat-lab/sprite-battle-scene.ts`. Units now use the same
  filtering as scenery from first load. Chrome captures at 1× and 2×, lint,
  388 focused tests and the web build passed. Motion was not measured.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Rebuilt the
  [battlefield approaches](docs/work-packages/BATTLE-LANDSCAPE.md#ground-determines-the-road)
  after a raised bank cut across a painted road. Updated workshop generation,
  presets, terrain rendering and fighter cleanup in `apps/web` and
  `apps/server`, with three landscape paintings in `assets/art/combat` and
  `assets/manifest.json`. Passed 461 focused tests, lint, type checks, web
  build, content validation and an 80-command Chrome replay. Fresh-player
  height recognition and full campaign play remain open.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Reworked the
  [battle landscapes](docs/work-packages/BATTLE-LANDSCAPE.md) after visual
  rejection. Updated painted sites, orthographic framing, slopes, movement
  cues and melee spacing in `apps/web`, `assets/art/combat` and the manifest.
  Passed 403 focused tests, web build, content and a Chrome ridge replay
  after 86 commands. Full campaign NOT_RUN. Visual target remains open.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Added two paid recruits,
  a company field guide, a 12-creature editor and five distinct hunt maps
  for [battle choices](docs/work-packages/BATTLE-FIELD-GUIDE.md). Updated
  `apps/{web,server}`, `packages/{protocol,game-core}` and `assets/art/combat`.
  Verified 393 focused tests, 36 PostgreSQL cases, 427 frames and a Chrome
  Playground replay. Continuous campaign and network loss NOT_RUN.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Redrew W03 and W06
  for [battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#fighter-consistency--2026-12-17).
  Aligned portraits and standing pivots in `apps/web/src/combat-lab`.
  Updated `assets/art` and `scripts/art` with reusable requests, crop
  guidance and a Chrome scale check. Verified 379 frames, six directions,
  267 web tests, 11 packer tests, lint, build and content. Live hunt
  and network reconnect NOT_RUN.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Fixed the opposing
  bear in the [turn queue](docs/work-packages/M1-CAMPAIGN-BATTLE.md#battle-facing--2026-12-17)
  and field turns in `apps/web/src/combat-lab`. Added paired previews in
  `scripts/art`. Chrome covered 30 identities and six attack directions.
  264 tests, lint, web build and content validation passed. Live hunt
  and network reconnect NOT_RUN.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Retired the monochrome
  shield fighter and its old W01 version from `assets/`. Updated the
  [art policy](docs/engineering/ART_LORE_POLICY.md), wiki and artist guidance.
  Content validation, Chrome portrait preview, lint and 100 focused tests
  passed. Original generation records retain historical source names.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Fixed overlapping
  [turn portraits](docs/work-packages/M1-CAMPAIGN-BATTLE.md#battle-portrait-placement--2026-12-17)
  in `apps/web/src/combat-lab`, added a shared marking tool in `scripts/art`
  and restored the status slot in the encounter test double. Chrome hunt,
  133 tests, web types, lint and build passed. Human recognition NOT_RUN.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Recorded the [first payment](docs/engineering/WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026)
  on `5cb8031a` in [stage 2](docs/work-packages/BETA-READINESS.md#2-prove-a-reason-to-return)
  and updated the [handoff](docs/engineering/NEXT_SESSION_HANDOFF.md). Chrome,
  PostgreSQL, exact retries and restart passed. Second payment NOT_RUN.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Fixed readiness and the
  migration smoke through 0032 in `apps/server/src/db` and `scripts/`. In
  `apps/web/src`, disabled equipment changes in transit and kept confirmed
  refusals in the roster. Reconciled [story funding](docs/work-packages/M1-STORY-MISSIONS.md#d1--proven-payment)
  and [stage 1](docs/work-packages/BETA-READINESS.md#storage-and-first-launch).
  Smoke, 17 SQL tests, 110 focused tests, types, lint, web build and Chrome
  loss/restart passed. Populated 0025 upgrade and CI NOT_RUN.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Assembled the painted campaign
  from `0890cb63..ecd85e7b` across apps, packages, assets, scripts and docs.
  Preserved December cleanup and reconciled [hunt evidence](docs/engineering/WLC_08_ACCEPTANCE.md#native-hunt-outcomes).
  Verified source parity, catalogue and whitespace. [Stage 1](docs/work-packages/BETA-READINESS.md#local-assembly--17-december)
  launch and SQL checks pending.

- 2026-12-17, `codex/beta-readiness-plan` — LOCAL. Registered three read-only
  beta specialists in `.codex/` for asset, quest and persistence comparisons.
  Verified TOML settings and dispatched the [handoff](docs/engineering/NEXT_SESSION_HANDOFF.md)
  profiles through explicit Sol 6.2 sessions. Fresh-host discovery NOT_RUN.

- 2026-12-16, `codex/beta-readiness-plan` — LOCAL. Updated the [implementation handoff](docs/engineering/NEXT_SESSION_HANDOFF.md)
  and [stage 1](docs/work-packages/BETA-READINESS.md#1-assemble-one-candidate) with Sol 6.2 assignments,
  local branch comparisons and WLC-08 gaps. Checked refs, links and formatting. Integration and game tests NOT_RUN.

- 2026-12-16, `codex/beta-readiness-plan` — LOCAL. Expanded the [beta checklist](docs/work-packages/BETA-READINESS.md)
  with stage dependencies and definitions of done. Mapped the [30 review criteria](docs/engineering/BETA-TRACES.md)
  to retests and evidence. Checked scores, references and formatting. Integrated playtest and CI NOT_RUN.

- 2026-12-16, `codex/beta-readiness-plan` — LOCAL. Added the [30-criterion player review](docs/engineering/PLAYER_REVIEW_2026-12-16.md)
  to [beta readiness](docs/work-packages/BETA-READINESS.md). Tested two local games in Chrome
  with isolated PostgreSQL and Dex. Later candidate legs used QA time. Links and
  scores checked. External signup, human playtests and CI NOT_RUN.

- 2026-12-16, `codex/beta-readiness-plan` — LOCAL. Consolidated stack guidance from
  AGENTS.md into the [technology guide](docs/engineering/AI_TECHNOLOGY_HANDOFF.md).
  Verified Colyseus wiring, toolchain, links and formatting. Game tests and CI NOT_RUN.

- 2026-12-16, `codex/beta-readiness-plan` — LOCAL. Shortened [AGENTS.md](AGENTS.md#authority-and-scope)
  to focus on local docs and the pinned toolchain. Links and formatting checked. Game tests and CI NOT_RUN.

- 2026-12-16, `codex/beta-readiness-plan` — LOCAL. Added the [closed beta checklist](docs/work-packages/BETA-READINESS.md)
  to the roadmap. [AGENTS.md](AGENTS.md#authority-and-scope) and the context and delivery
  skills now use local docs. Architecture passed on main and failed on the painted
  candidate. Game checks and CI NOT_RUN.

- 2026-12-01 — Removed: superseded art studies, renderer capture archives and the historical inventory export from the active checkout. [Cleanup record](docs/engineering/LEGACY_INVENTORY.md#local-project-cleanup--2026-12-01). LOCAL.

- 2026-11-30 — Added: the ochre spearman draws back and recovers with dedicated
  poses around his ordinary thrust. [Animation gallery](docs/wiki/battlefield-test-maps.md#обычный-укол-копейщика-w01). PUBLISHED (draft PR455).

- 2026-11-30 — Added: hire Аграфена at the Bereznyak green for 50 crowns, then
  bring her into the field party. Her green coat shows in the roster and across
  six weapon stances. [Recruitment](docs/work-packages/WP-02.2.md#hire-agrafena-in-bereznyak).
  PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: a 36-fighter editor battle can finish in one Chrome tab
  after bounding retained React development timings during active sandbox play.
  [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#uninterrupted-36-fighter-editor-battle). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: show both of Кондрат’s public lines when a different
  company visits after «Кто выдал тайник» closes.
  [Late story visit](docs/work-packages/M1-STORY-MISSIONS.md#hear-both-lines-as-a-late-visitor--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: play the complete false-accusation endings of «Кто выдал
  тайник» and show the outcome summaries in the journal.
  [Story endings](docs/work-packages/M1-STORY-MISSIONS.md#read-the-complete-false-accusation-endings--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Changed: verify the missing scout rescue from startup fog
  through the saved handover and 80-crown payment.
  [Scout playthrough](docs/work-packages/M1-QUESTS.md#the-missing-scout-from-startup-fog--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: show campaign command status and retry in the painted
  inspection panel, keeping the field and retreat controls clear.
  [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#command-feedback-in-the-painted-battle-hud). PUBLISHED (draft PR455).

- 2026-11-30 — Added: start ordinary local play from a fresh checkout with
  isolated ports, PostgreSQL and Dex. The protected map generator opens for
  an explicitly allowlisted account. [Local startup](docs/engineering/LOCAL_DEVELOPMENT.md#start-a-fresh-local-game-and-playground). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: pick a site by its painted label and show the accepted
  terrain goal without issuing moves from drags or standalone context menus.
  [Painted movement](docs/work-packages/M1-FREE-MOVEMENT.md#painted-site-labels-and-accepted-terrain-targets--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: report the delayed «Чьи волки» raid when the return
  report opens before the hunt board, including a raid skipped by an earlier
  report. [Quest consequence](docs/work-packages/M1-QUESTS.md#чьи-волки--delayed-raid-in-the-return-report). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: refresh surroundings when exploration supersedes map
  tile requests during travel. Current tile failures still show their warning.
  [Free movement](docs/work-packages/M1-FREE-MOVEMENT.md#refresh-the-atlas-during-travel--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: make «Чужая расписка» playable from Tikhon’s house through
  the market clerk and watchhouse to either report. [Quest meetings](docs/work-packages/M1-QUESTS.md#чужая-расписка--local-meetings). PUBLISHED (draft PR455).

- 2026-11-30 — Changed: record the draft release’s twenty quests and where
  each moral choice was verified. [Quest inventory](docs/work-packages/M1-QUESTS.md#release-inventory-and-branch-evidence--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: explain that guard service still requires issuing
  reserved wages when payroll shows nothing overdue to allocate. [Guard service](docs/work-packages/WP-02.3.md#overdue-wages-before-entering-guard-service). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: show whose overdue wages block guard service and allow
  entry after payment and a fresh quote. [Guard service](docs/work-packages/WP-02.3.md#overdue-wages-before-entering-guard-service). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: equip kept hostile loot even when its item ID exceeds
  128 characters. An interrupted equip request can be retried from the company
  panel. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#equip-retained-hostile-loot--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: show Gordey’s guard service as remote while the company is
  on the road and offer a quote after arrival at Kamenny Brod. [Guard service](docs/work-packages/WP-02.3.md#guard-service-status-away-from-kamenny-brod). PUBLISHED (draft PR455).

- 2026-11-30 — Added: the green-coat mercenary draws, fires, moves and reacts
  with twelve dedicated bow frames. [Animation gallery](docs/wiki/battlefield-test-maps.md#движения-наёмницы-w13-с-луком). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: refresh hunt offers while accepting Sidor’s roadside
  contract without a PostgreSQL deadlock. [Quest journal](docs/work-packages/M1-QUESTS.md#hunt-journal-refresh-during-sidor-acceptance). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: let companies accompany Сидор at the roadside, deliver
  him to Березняк after Агафья’s exile, and leave flour with the boys from the
  journal at each step’s location. [Quest actions](docs/work-packages/M1-QUESTS.md#roadside-and-outdoor-quest-actions). PUBLISHED (draft PR455).

- 2026-11-30 — Added: rename and paint both retreat exits on generated fields in
  the two-side battle editor. [Battlefield authoring](docs/wiki/battlefield-test-maps.md#выходы-с-поля-боя). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: select a reachable retreat cell and read its quoted cost
  before issuing Move, then Retreat. Orders return with a fresh grant for the
  same fighter. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#pick-a-retreat-cell-from-battle-orders--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Added: cover player withdrawal from the Wolf Trail, including
  saved survivors and settlement with no proof. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#owned-withdrawal-from-the-wolf-trail--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Added: eight neutral poses complete all six weapon kits for each
  of the nine fighters with interchangeable gear. [Animation gallery](docs/wiki/battlefield-test-maps.md#стойки-для-всех-комплектов-сменного-оружия). PUBLISHED (draft PR455).

- 2026-11-30 — Added: cover an owned order after socket recovery, including its
  accepted receipt and public replay. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#owned-battle-order-after-socket-recovery--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: the automatic campaign battle camera keeps the company in
  view while enemies move. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#company-camera-during-enemy-turns--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Added: download missing first stances for alternate fighter
  kits and plan a drawing using a reference of the same fighter.
  [Gallery and packer](docs/wiki/battlefield-test-maps.md#первые-стойки-для-нового-оружия). PUBLISHED (draft PR455).

- 2026-11-30 — Fixed: company fighters keep their battle portraits when switching
  gear or when the roster changes. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#stable-company-fighter-appearances--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30 — Added: the ginger archer keeps his appearance with a sword and
  shield, hand axe, greatsword or bare fists. [Weapon stances](docs/wiki/battlefield-test-maps.md#сменное-оружие-рыжего-лучника-w05). PUBLISHED (draft PR455).

- 2026-11-30 — Added: the ochre W01 swordsman raises his shield in defense,
  recovers after a swing, and shows two distinct armor-pressure phases.
  [Battle and gallery](docs/wiki/battlefield-test-maps.md#защита-и-атаки-мечника-w01). PUBLISHED (draft PR455).

- 2026-11-30 — Added: assemble the painted campaign, company services and battle
  editor in one release candidate with stable fighter appearances and expanded
  combat art. [Launch and verification](docs/engineering/WLC_08_ACCEPTANCE.md#painted-release-candidate--2026-11-30). PUBLISHED (draft PR455).

- 2026-11-30, `codex/fighter-weapon-sprites` — Added: W09 gains nine halberd
  motion and technique poses, and W10 gains a distinct guard and armor-pressure
  preparation. Runtime scale was checked against each kit's existing frames;
  the packer verifies 347 frames from 101 sheets. [Player path and limits](docs/wiki/battlefield-test-maps.md#алебарда-w09-и-меч-со-щитом-w10). PUBLISHED (PR445).

- 2026-11-30, `codex/fighter-weapon-sprites` — Added: W02, W03 and W04 now have dedicated strides, falls, reactions, defensive poses, rallies and their missing technique phases. The 27 drawings complete the current 336-frame source set. [Player path and checks](docs/wiki/battlefield-test-maps.md). PUBLISHED (PR445).

- 2026-11-30 — Fixed: the Empty Watch journal names Прокоп's delayed
  disclosure «Старый брод у ив». [Pilot](docs/work-packages/M1-QUESTS.md#empty-watch-in-the-painted-campaign). PUBLISHED (draft PR453).

- 2026-11-30 — Fixed: battle control waits for the matching public revision, the painted dock has room for secondary orders, and an occupied hunt explains when helper entry has closed. [Campaign control checks](docs/engineering/WLC_08_ACCEPTANCE.md#control-of-an-admitted-company). PUBLISHED (PR452).

- 2026-11-30 — Fixed: the painted HUD names parties and gate owners in Russian
  and shows the visible turn range when initiative overflows. [Battle HUD](docs/engineering/COMBAT_LAB_CONSOLIDATION.md#readable-party-gate-and-initiative-labels). PUBLISHED (PR451).

- 2026-11-30 — Changed: when a battle action lacks a dedicated drawing, the fighter's own stance shows the weapon or technique motion. [Motion and gallery checks](docs/wiki/battlefield-test-maps.md#движения-без-отдельных-рисунков). PUBLISHED (PR454).

- 2026-11-30 — Added: restore guard service and deceased wage settlement to the
  ordinary company panel. [Company controls](docs/engineering/WLC_08_ACCEPTANCE.md#additional-company-controls). LOCAL.

- 2026-11-30 — Added: company fighters can accept or refuse earned nicknames,
  and the Kamenny Brod guard offers the established sword retraining. [Company progression](docs/work-packages/WP-02.2.md#earned-nicknames-and-retraining-in-the-painted-campaign--2026-11-30). LOCAL.

- 2026-11-30 — Added: restore six named portraits and two illustrated hunt proofs
  to the painted campaign. [Story and hunt art](docs/work-packages/M1-STORY-MISSIONS.md#portrait-integration-in-the-painted-campaign--2026-11-30). LOCAL.

- 2026-11-30 — Added: connect ordinary quests, their delayed outcomes and the
  return report to the painted campaign. [Quest journey](docs/work-packages/M1-QUESTS.md#painted-campaign-quest-path--2026-11-30). PUBLISHED (draft PR453).

- 2026-11-30 — Changed: ordinary hunts use V6 for new encounters and retain
  party control, saved proof and gear consequences. [Campaign battle](docs/work-packages/M1-CAMPAIGN-BATTLE.md#painted-campaign-bridge--2026-11-30). LOCAL.

- 2026-11-30 — Added: the painted Combat Lab can save and replay a 36-fighter,
  three-side scenario with its parties, atlas terrain and named exits. [Editor journey](docs/engineering/COMBAT_LAB_CONSOLIDATION.md#painted-campaign-editor-integration--2026-11-30). PUBLISHED (PR451).

- 2026-11-30 — Fixed: battle recovery appears above the map, and a company whose run ended can read its hunt journal without being offered a rematch. [Recovery and saved loss](docs/engineering/WLC_08_ACCEPTANCE.md#battle-recovery-and-the-saved-loss). PUBLISHED (PR452).

- 2026-11-30 — Changed: the campaign candidate combines company preparation, painted battles,
  trophy payout, training and recovery. [Campaign journey and verification](docs/engineering/WLC_08_ACCEPTANCE.md#campaign-integration-candidate--2026-11-30). PUBLISHED (PR452).

- 2026-11-29 — Fixed: keep equipment controls unavailable while the company reads back the previous order. [Successive equipment checks](docs/engineering/WLC_08_ACCEPTANCE.md#successive-equipment-orders). PUBLISHED (PR437).

- 2026-11-28 — Changed: show companion roles and equipment before hiring, link to settlement offers from the map, and clarify provisions and contract ownership. [First-hour playtest](docs/engineering/WLC_08_ACCEPTANCE.md#first-contract-discovery-and-opening-choice--2026-11-28). LOCAL.

- 2026-11-29 — Fixed: the guard course shows the lesson time and maximum charge the company can afford, then explains when tuition runs out. [Course and campaign checks](docs/work-packages/WP-02.2.md#course-time-the-company-can-afford). PUBLISHED (PR442).

- 2026-11-28, `codex/guard-course-campaign` — Added: completed and stopped courses show the earned skill levels beside the fee. Checking progress supplies a current revision for subsequent course commands. [Course result and checks](docs/work-packages/WP-02.2.md#skill-result-beside-the-course-fee). PUBLISHED (PR442).

- 2026-11-28, `codex/guard-course-campaign` — Added: enroll, stop and complete the guard's sword course in Kamenny Brod. [Course and verification](docs/work-packages/WP-02.2.md#guard-course-in-the-ordinary-campaign). PUBLISHED (PR442).

- 2026-11-28, `codex/company-skill-progress` — Added: the roster explains the current field party limit and which Leadership level adds the next slot. [Player path and checks](docs/work-packages/WP-02.2.md#leadership-and-field-party-capacity). PUBLISHED (PR438).

- 2026-11-28 — Added: show observed skill levels and practice earned in the last battle in the company roster. [Player path and checks](docs/work-packages/WP-02.2.md#campaign-skills-readback--2026-11-28). PUBLISHED (PR438).

- 2026-11-28 — Fixed: allied swordsmen and unarmed fighters get matching, distinct figures and portraits in the opening campaign battle. [Fighter roster](docs/wiki/battlefield-test-maps.md#разные-портреты-союзников--28-ноября-2026). PUBLISHED (PR439).

- 2026-11-30, `codex/fighter-weapon-sprites` — Added: the Old Mill raider uses W15 axe art when the server discloses the supported kit; Combat Lab gains W15 axe/bow frames, W06 knife and W07 hammer armor-pressure phases, and W08 bare-hand movement. [W15 journey and asset checks](docs/wiki/battlefield-test-maps.md#наёмник-в-сером-кафтане--w15). PUBLISHED (PR445).

- 2026-11-30, `codex/fighter-weapon-sprites` — Changed: artists can export the whole-roster frame queue, plan pose batches from its exact IDs and import reviewed geometry drafts atomically. [Fighter art workflow](assets/art/combat/fighter-loadouts/README.md#whole-roster-art-queue). PUBLISHED (PR445).

- 2026-11-29, `codex/fighter-weapon-sprites` — Added: the ginger archer has drawn reactions with bow and spear, the crossbow fighter gains a guard stance, the axe-and-shield veteran joins Combat Lab, and the packer drafts named frames from mixed action rows. [Animations and checks](docs/wiki/battlefield-test-maps.md#рыжий-лучник-и-наёмница-с-топором-и-щитом). PUBLISHED (PR445).

- 2026-11-29 — Added: the green-coat mercenary has drawn movement, guard and reactions with both weapons, and dedicated preparation for her sword and spear techniques. [Fighter animations](docs/wiki/battlefield-test-maps.md#шаг-защита-и-реакции-наёмницы). PUBLISHED (PR445).

- 2026-11-29 — Added: a green-coat mercenary and a spear loadout for the ginger archer, with illustrated techniques. Combat Lab shows missing phases for each weapon. [Fighter workshop](docs/wiki/battlefield-test-maps.md#сменное-оружие-и-проверка-кадров). PUBLISHED (PR445).

- 2026-11-29 — Added: the braided crossbow fighter keeps her portrait across six loadouts and has dedicated technique frames. Combat Lab exposes three more fighters and the packer names attack cells by weapon. [Fighter loadouts and checks](docs/wiki/battlefield-test-maps.md#сменное-оружие-арбалетчицы). PUBLISHED (PR445).

- 2026-11-29 — Fixed: a reloaded hunt explains the wait for commands and shows the final result after combat control ends. The open log keeps the active fighter’s card readable. [Hunt recovery and payout checks](docs/wiki/battlefield-test-maps.md#возврат-в-бой-и-итог-охоты). PUBLISHED (PR445).

- 2026-11-29 — Added: the hooded archer takes drawn steps and falls with either the bow or sword and shield. Combat Lab can replay both motions for every fighter. [Movement and checks](docs/wiki/battlefield-test-maps.md#шаг-и-падение-лучницы). PUBLISHED (PR445).

- 2026-11-29 — Added: the commander has his own sword-and-shield stance, attack, technique, step, reaction and fall drawings in Combat Lab. [Commander animations and checks](docs/wiki/battlefield-test-maps.md#командир-с-мечом-и-щитом). PUBLISHED (PR445).

- 2026-11-29 — Changed: the campaign HUD distinguishes a partner company’s turn and labels combined allied losses. [Shared hunt and checks](docs/wiki/battlefield-test-maps.md#ход-союзного-отряда). PUBLISHED (PR445).

- 2026-11-29 — Added: the braided crossbow fighter takes drawn steps, falls, recoils, dodges and kneels for an aimed shot. The sprite packer drafts named cells and preserves matching frames. [Crossbow animations and checks](docs/wiki/battlefield-test-maps.md#движения-арбалетчицы). PUBLISHED (PR445).

- 2026-11-29 — Fixed: the campaign camera keeps the company and the relevant opponent in view. During an opposing turn the order panel explains when commands will be available. [Campaign camera and checks](docs/wiki/battlefield-test-maps.md#ракурс-на-первом-ходу-боя). PUBLISHED (PR445).

- 2026-11-28 — Added: drawn steps and falls for the ochre swordsman and blue scout. The battle editor can save the scout and hooded archer as distinct profiles. [Human animations and checks](docs/wiki/battlefield-test-maps.md#шаг-и-падение-бойцов). PUBLISHED (PR445).

- 2026-11-28, `codex/fighter-weapon-sprites` — Added: the hooded archer keeps her portrait across six loadouts and gains drawn techniques and reactions. The sprite packer drafts crop and boot positions for regular source grids. [Fighter animation and checks](docs/wiki/battlefield-test-maps.md#сменное-оружие-лучницы-в-капюшоне). PUBLISHED (PR445).

- 2026-11-28, `codex/fighter-weapon-sprites` — Added: six dedicated scout frames distinguish armor strikes, long thrusts and aimed shots from ordinary attacks. Arrows and bolts stay visible against the terrain. [Technique animations and checks](docs/wiki/battlefield-test-maps.md#отдельные-рисунки-для-боевых-приёмов). PUBLISHED (PR445).

- 2026-11-28, `codex/fighter-weapon-sprites` — Added: drawn movement, attacks and reactions for the wolf, brown bear and wild boar. Automatic framing covers the movement path, and a softer hit flash keeps drawn reactions visible. [Beast animations and checks](docs/wiki/battlefield-test-maps.md#движения-зверей). PUBLISHED (PR445).

- 2026-11-28, `codex/fighter-weapon-sprites` — Added: distinct drawn attack phases for the remaining human weapon profiles, three sword fighter reactions, and grounded approaches to melee targets. [Weapon animations and checks](docs/wiki/battlefield-test-maps.md#фазы-атаки-для-профилей-оружия). PUBLISHED (PR445).

- 2026-11-28, `codex/fighter-weapon-sprites` — Added: six illustrated loadouts for the blue scout, dedicated crossbow animation for the braided fighter and a read-only check for packed sprite frames. [Fighter animation and checks](docs/wiki/battlefield-test-maps.md#копейщица-и-арбалетчица). PUBLISHED (PR445).

- 2026-11-28, `codex/fighter-weapon-sprites` — Added: three illustrated fighters keep their identities across six loadouts, with weapon-specific animation, five technique previews and repeatable sprite packing. [Fighter animation and checks](docs/wiki/battlefield-test-maps.md#оружие-стойки-и-приёмы). PUBLISHED (PR445).

- 2026-11-28, `codex/hunt-trophy-handoff` — Changed: hunt results lead to the named trophy and the issuer. The recipient sees the confirmed payment and updated treasury. [Campaign hunt and payment](docs/engineering/WLC_08_ACCEPTANCE.md#from-a-won-hunt-to-payment). PUBLISHED.

- 2026-11-29 — Added: the battlefield atlas downloads filtered map JSON and matching WebP illustrations in one ZIP, with optional height overlays and cancellable progress. [Export and checks](docs/engineering/UNIFIED_MAP_EDITOR.md#export-the-filtered-maps-with-illustrations). PUBLISHED (PR444).

- 2026-11-29, `codex/battlefield-atlas-editor` — Added: atlas previews show both companies’ routes to their gates and mark isolated fighters. Generated obstacles preserve connected ground. [Retreat routes and checks](docs/engineering/UNIFIED_MAP_EDITOR.md#routes-to-retreat-gates). PUBLISHED (PR444).

- 2026-11-28, `codex/battlefield-atlas-editor` — Added: the protected map editor and Combat Lab share an illustrated atlas of 240 fields in 12 places, with named retreat gates, seeded generation and PNG, JSON and filtered ZIP export. [Atlas and checks](docs/engineering/UNIFIED_MAP_EDITOR.md#illustrated-battlefield-atlas). PUBLISHED (PR444).

- 2026-11-28, `codex/painted-campaign-motion` — Fixed: the campaign battle log shows confirmed attacks, damage and losses during battle and at the result screen. Long lists show a scrollbar and accept keyboard navigation. [Battle log and checks](docs/wiki/battlefield-test-maps.md#журнал-боя-в-кампании). PUBLISHED (PR441).

- 2026-11-28, `codex/painted-campaign-motion` — Added: the ochre swordsman winds up, lunges and ducks behind his shield during campaign combat. [Drawn poses and checks](docs/wiki/battlefield-test-maps.md#рисованный-выпад-и-уклонение-мечника). PUBLISHED (PR441).

- 2026-11-28, `codex/painted-campaign-motion` — Added: animate confirmed campaign battle actions and frame both fighters when needed. [Battle motion and checks](docs/wiki/battlefield-test-maps.md#движение-бойцов-в-кампании--28-ноября-2026). PUBLISHED (PR441).

- 2026-11-28 — Fixed: restored Concept A in the shared campaign and editor battle HUD. [Battle UI and checks](docs/wiki/battlefield-test-maps.md#согласованный-интерфейс-боя--28-ноября-2026). PUBLISHED (PR440).

- 2026-11-28 — Added: the missing scout contract shows the next destination, lets the company depart from the journal, and reveals the rescue and handover scenes after their confirmed steps. [Quest and checks](docs/work-packages/M1-QUESTS.md#the-missing-scout-in-the-ordinary-campaign). PUBLISHED (PR446).

- 2026-11-29 — Fixed: a hunt shows when a waiting company must renew its readiness and lets its commander confirm again. [Shared hunt admission](docs/engineering/WLC_08_ACCEPTANCE.md#renewing-hunt-readiness). PUBLISHED (PR447).

- 2026-11-29 — Fixed: a hunt explains how to finish an incomplete hand loadout, and the roster shows which item belongs with the weapon. [Battle entry and checks](docs/engineering/WLC_08_ACCEPTANCE.md#equipment-before-the-wolf-trail-fight). PUBLISHED (PR447).

- 2026-11-29 — Added: recovery shows the remaining rest time and the whole party’s need for new rations. [Forecast and campaign checks](docs/work-packages/WP-02.4.md#time-and-provisions-for-recovery). PUBLISHED (PR449).

- 2026-11-29 — Added: the roster explains what each observed wound needs and shows where to return when the recovery assignment needs its funding wallet. [Care and recovery checks](docs/work-packages/WP-02.4.md#wound-care-in-the-company-roster--2026-11-29). PUBLISHED (PR449).

- 2026-11-28 — Fixed: restored the ink fighters in battles and portraits. [Roster and playable setup](docs/wiki/battlefield-test-maps.md). MERGED (PR435).

- 2026-11-28 — Removed duplicate evidence and art references, retired the c06 kickoff and CURRENT_PLAN check,
  and routed contributors through the roadmap. [Cleanup results](docs/engineering/LEGACY_INVENTORY.md#implementation-record) · [PR #434](https://github.com/Vovanostm/warwrit/pull/434).

- 2026-11-14, `claude/m1-quest-texts` — Added: eleven M1 quest texts in Russian,
  approved by the owner 2026-11-13 ([texts](docs/wiki/economy-quests/m1-quest-texts.md),
  [task](docs/work-packages/M1-QUESTS.md)); the `warwrit-writer` skill with quest
  spec, quality rubric, plain-Russian dictionary, ten common mistakes, owner-remark
  regressions and a checker whose test keeps approved texts at 0 issues. Plain-word
  fixes in the onboarding book; one unnamed church; new quest people as `proposal`.
  Docs/text only; game tests NOT_RUN.

- 2026-11-09 — Changed: finish N01 with the owner-authorized new-save fallback;
  migrated restore, ordinary entry/command/restart and production isolation pass.
  [Result and merge receipt](docs/work-packages/m1-next/01-integration.md). MERGED (PR430).

### Integrate consolidation and verify the ordinary company loop (WLC-08)

- 2026-11-08, `codex/wlc-08-integration`, PUBLISHED [PR430](https://github.com/Vovanostm/warwrit/pull/430), NOT_MERGED.
  Integrate WLC-02–07, remove stale guidance/global visual gating, fix migration
  expectations and development-env leakage into the production web build.
  Add owner-requested guarded Playground time steps with atomic receipts and
  migrations0024–25; correct movement and combat-receipt clock mismatches.
  Ordinary co-op victory/proof/one reward/rest/payroll/next contract/restart/OIDC
  re-entry PASS; failed runs and broader M1 gaps remain explicit. Full local checks
  PASS on executable0c0aae83; no merge/deployment/full-M1 acceptance.
  [Exact results, versions, failures and limits](docs/engineering/WLC_08_ACCEPTANCE.md).
- 2026-11-08 — Changed: authorize the owner-requested PR428 merge, preserving
  existing combat checks and advisory CI limits; [details](docs/engineering/COMBAT_LAB_CONSOLIDATION.md#owner-authorized-integration--2026-11-08). PUBLISHED.

### Consolidate Combat Lab (WLC-06)

- 2026-11-08, `codex/wlc-06-combat-lab`, PUBLISHED [PR428](https://github.com/Vovanostm/warwrit/pull/428), owner-assigned consolidation.
  Reuse protected Playground, existing editor/HUD and authoritative encounter
  executor with isolated durable storage.
  [Owning contract and actual results](docs/engineering/COMBAT_LAB_CONSOLIDATION.md).
  Replace volatile standalone routes/entry/session transport with schema2 bridge-v5
  encounters using the common executor, strict isolated schema and explicit debug clock.
  Add visual setup, field preflight, equipment/pools, commands/receipts/events,
  manual/Step/Autoplay/Pause, response-loss/duplicate/reload diagnostics and digest replay.
  Preserve shared UI/assets and historical replay versions; no game-rule change.
  Owner confirms no active-battle reinforcement rules are added.
  33integration-mode (26SQL/7guards) +67focused tests, types/lint/architecture, migration up/down/up and native
  setup/loss/restart/exact retry/terminal/replay PASS. Screenshots committed.
  CI/full suite/M1 NOT_RUN; no merge or deployment authorized.
  [Publication receipt](docs/engineering/COMBAT_LAB_CONSOLIDATION.md#publication--2026-11-08)
  records implementation6bd10ce0, actual cleanup and the corrected check breakdown.

### Unified Map Editor (WLC-07)

- 2026-11-08, `codex/wlc-07-map-editor`, PUBLISHED [PR429](https://github.com/Vovanostm/warwrit/pull/429), owner-assigned work: protected
  World/Battle authoring, server drafts/validation, versioned artifacts and
  current renderer preview. [Owning scope and checks](docs/engineering/UNIFIED_MAP_EDITOR.md).
  Reuse BattleEditor/Babylon and game-core navigation; extract existing road
  diagnostics without changing rules. Retire standalone Navigation Lab execution
  and old map-file controls; retain battle presets/saves and World Lab.
  Migration0023 adds persistent isolated map documents/receipts. Separate content
  delivery freezes an exact exported artifact for new worlds only, with explicit
  acknowledgement; no automatic world assignment.
- 52focused tests (3real PostgreSQL), native World/Battle journeys, import/export,
  day/night/cameras, explicit artifact publication, lost-response/reload/exact
  retry, migration up/down/up, types/lint/architecture, production builds/artifact
  guards PASS. Fix object-linked corridor errors, wheel scrolling and zoomed SVG
  input overlap found during self-review. CI/full suite/M1/art/deployment NOT_RUN;
  CI advisory; hosted completion not awaited. Existing worlds, saves and revision
  references unchanged. Own test stand cleaned up; no merge or deployment.

### Record WLC-05 merge and local main update

- 2026-11-07, `codex/wlc-05-merge-receipt`, records MERGED
  [PR426](https://github.com/Vovanostm/warwrit/pull/426) at20:09:58UTC as e14e549d,
  expected head cb61d30a, identical reviewed/merged content and clean local-main
  fast-forward. Update CURRENT_PLAN and the
  [owning receipt](docs/engineering/DEVELOPER_PLAYGROUND.md#confirmed-merge--2026-11-07).
  Actual CI logs: unchanged connection.test.ts formatter and contract-link parser
  FAILED; CI advisory, main completion not awaited. Own disposable runtime cleaned
  up; original WIP and saves retained. Scoped documentation format/diff/link readback
  PASS; repeated game/SQL/build checks NOT_RUN. No deployment.

### Developer Playground foundation (WLC-05)

- 2026-11-07, `codex/wlc-05-playground`, LOCAL infrastructure for the owner-assigned
  WLC-05 after merged WLC-04. Owner authorizes standalone PR, merge and clean
  local-main update. Add `/dev/playground/combat` and `/dev/playground/maps` shell,
  authenticated server account allowlist, development/test and production guards,
  migration0021 isolated `playground` schema, versioned shared-entity scenarios,
  exact-retry lifecycle/receipts/audit, TTL cleanup and existing Babylon/replay
  inspection. Editor command functionality remains subsequent work; no world writes.
- Standard server production packaging strips executable dev registrations using
  existing Vite; browser entrypoints are DEV-only dynamic imports. Fix unsaved-draft
  false validation and old-content reinterpretation found in independent review.
  [Owning journey, isolation, setup and actual results](docs/engineering/DEVELOPER_PLAYGROUND.md).
  SQL5 and config/lab16 PASS; scoped types/lint/format/architecture, production
  artifact closure and native lifecycle/drop-reply/reload/retry PASS. Babylon
  engine/scene disposal repeated3 PASS; heap profiling NOT_MEASURED. Independent
  shell/infrastructure ACCEPT after corrections. Full suite/M1/art/deployment NOT_RUN; CI advisory.

### Record WLC-04 merge and local main update

- 2026-11-07, `codex/wlc-04-merge-receipt`, records MERGED
  [PR424](https://github.com/Vovanostm/warwrit/pull/424) at19:31:27UTC as56a34b22,
  expected head24fce727, identical reviewed/merged content and clean local-main
  fast-forward. Update CURRENT_PLAN and the
  [owning receipt](docs/engineering/SERVER_AUTHORITY.md#confirmed-merge--2026-11-07).
  PR-scope failed its contract-link parser; actual log read, CI advisory, main CI
  completion not awaited. Scoped documentation readback/format/diff PASS;
  repeated game/SQL/browser checks NOT_RUN for this documentation-only receipt.
  Original WIP and player saves preserved; owned disposable browser resources
  cleaned up. Full-M1/art limits retained; no deployment.

### Enforce server authority and retain uncertain commands (WLC-04)

- 2026-11-07, `codex/wlc-04-server-authority`, LOCAL implementation for the owner's
  architecture/recovery mission; PUBLISHED as
  [PR424](https://github.com/Vovanostm/warwrit/pull/424). Merge and clean local-main
  update explicitly authorized. [Owning audit, journey and results](docs/engineering/SERVER_AUTHORITY.md).
  Preserve WLC-01/02/03, current game rules and other writers' saved work.
- Ordinary equipment/camp now reuse existing scoped saved attempts/transport,
  block replacement and expose exact retry across reload/re-entry. Company
  projection refresh is independent of pending travel. Movement acknowledgements
  must match the command ID/status; unknown/unauthorized replies and failed storage
  cleanup retain exact retry. No simulated outcomes, new executor or migration.
- Strengthen existing architecture import checks and include an executable boundary
  regression.57integration-mode +49focused tests PASS/1pre-existingSKIP; public library builds,
  web types, scoped lint/format/diff and architecture PASS. Ordinary real commit/
  dropped response/reload/retry and owned API restart recovery PASS on a disposable
  database; source reviewer ACCEPT. Full suite/coverage/hosted CI acceptance NOT_RUN,
  CI advisory; broader scene-art/M1 acceptance unclaimed. No deployment or real-save
  mutation. GitHub delivery PR owns live publication/merge status.

### Record WLC-02 merge and local main update

- 2026-11-07, `codex/wlc-02-merge-receipt`, records MERGED
  [PR420](https://github.com/Vovanostm/warwrit/pull/420) at17:36:10UTC asfd16fd23,
  expected head099cc7d6. Reviewed/merged contents are identical; clean local
  main fast-forwarded tofd16fd23. WLC-03 and original dirty work are retained.
  Update CURRENT_PLAN and the
  [owning receipt](docs/engineering/LEGACY_INVENTORY.md#wlc-02-confirmed-merge--2026-11-07).
  Documentation-only closeout for the owner-authorized WLC-02 mission; scoped
  format/diff/local-link readback PASS, repeated game/SQL/browser/build checks
  NOT_RUN. Retain advisory CI and native campaign-combat limits; no deployment.

### Authorize WLC-02 merge and integrate current main

- 2026-11-07, `codex/wlc-02-remove-playcanvas`, PUBLISHED integration receipt for
  [PR420](https://github.com/Vovanostm/warwrit/pull/420): owner requested
  “merge, update main”. Merge authorization and main93adaef9/WLC-03 integration
  preserve both deliveries, archive decisions and unrelated WIP; only additive
  CURRENT_PLAN/CHANGELOG conflicts were resolved. No gameplay/migration change.
  [Owning integration and evidence limits](docs/engineering/LEGACY_INVENTORY.md#wlc-02-integration-and-merge-authorization--2026-11-07).
  Earlier CI42391670090 FAILED at unchanged connection.test.ts formatting;
  actual logs read, scope PASSED, CI advisory. Fresh web types/74tests/architecture/
  content130/scoped format/diff/link readback PASS; earlier full native campaign
  battle and broader limits retained.
  Merge and clean-main update authorized, not yet performed; no deployment.

### Remove the PlayCanvas renderer pilot (WLC-02)

- 2026-11-07, `codex/wlc-02-remove-playcanvas`, PUBLISHED [PR420](https://github.com/Vovanostm/warwrit/pull/420), owner-requested cleanup
  after WLC-01/PR419: remove `apps/renderer-spike` executable comparison,
  PlayCanvas/baker/query switches/package, obsolete lint/coverage/architecture
  entries and regenerate `pnpm-lock.yaml`. Preserve its public models, baked
  images, manifests and licenses at existing paths, source in Git history and
  PR129's unmerged branch. Retain the engine-neutral GLB inspector. Ordinary
  game/Combat Lab already share Babylon 9.28.0; no game rules, balance, production
  renderer lifecycle, save or database schema change.
- The architecture scanner now follows pnpm's package-manifest boundary so
  retained asset-only directories do not fail its workspace discovery.
  Update ADR0005 SUPERSEDED status, ADR0006 and current run/technology/handoff
  pointers. [Scope and actual checks](docs/engineering/LEGACY_INVENTORY.md#wlc-02--remove-playcanvas-pilot-2026-11-07).
  Frozen install, workspace builds/types, 74 focused tests, architecture/content/
  scoped lint/format/diff PASS. Chromium1440×900 lab manual/auto/day-night/camera/
  scene disposal/re-entry PASS; ordinary App login/map/place/quest/travel/stop
  PASS on a disposable DB. Native campaign battle continuation, independent
  visual acceptance and broad local CI/full suite NOT_RUN; CI advisory.
  PR420 OPEN / NOT_MERGED; hosted CI completion not awaited. Merge/deployment
  not performed.

### Record WLC-03 merge

- 2026-11-07, `codex/wlc-03-merge-receipt`, records MERGED
  [PR421](https://github.com/Vovanostm/warwrit/pull/421) at16:46:47UTC as25743a75,
  expected headf6a3953a, with identical reviewed content. Update CURRENT_PLAN and
  the [owning receipt](docs/engineering/COMBAT_ASSET_CONSOLIDATION.md#confirmed-merge--2026-11-07).
  Documentation-only closeout for the owner-authorized WLC-03 mission;
  scoped format/diff/link readback PASS, repeated game/SQL/build checks NOT_RUN.
  Preserve the recorded advisory CI limits and unrelated work; no deployment.

### Consolidate combat assets and atlas v6 (WLC-03)

- 2026-11-07, `codex/wlc-03-assets`, PUBLISHED [PR421](https://github.com/Vovanostm/warwrit/pull/421), owner request:
  preserve the current sprite HUD and saved-world contracts, archive historical
  combat/map art externally, retain v6 as the editor/runtime atlas and document
  active assets in `assets/manifest.json`.
  [Scope and actual checks](docs/engineering/COMBAT_ASSET_CONSOLIDATION.md).
  Archived199 retired paths with source/checksum manifest and verified download/restore;
  removed old editor geometry and unused tile generation roads. Manifest130 entries
  now records41 active combat and3 map files. Current HUD/core geometry/save contracts
  retained; game dev origin blocks current private authoring modules. Production build,
  40focused tests,11PG regressions and ordinary map MOVE/STOP/reload PASS; independent
  diff review found no material issue; scoped visual preservation ACCEPT (2–3/3).
  Hosted CI on7e1f6b69 failed existing connection.test.ts formatting; scope failed
  its contract-link pattern. Actual logs read; full suite NOT_RUN, CI advisory;
  performance NOT_MEASURED. Review, PR and merge authorized; no deployment or real-save writes.

### Review WLC-01 and authorize its audit merge

- 2026-11-07, `codex/wlc-01-legacy-audit`, PUBLISHED review/authorization
  receipt for [PR419](https://github.com/Vovanostm/warwrit/pull/419).
  Owner requested “review, merge”. Author review of a203510e found no blocking
  source-backed defect; no independent approval claimed. All2171 registry
  entries/source consumer lines and scoped links/format/diff checked;507held
  dependencies and the conditional deletion order remain unchanged. Record
  [review and exact-head merge boundary](docs/engineering/CONSOLIDATION_BASELINE.md#review-and-merge-authorization--2026-11-07).
  Both hosted checks at a203510e FAILED (existing formatter and contract-link
  pattern); actual logs read, CI advisory. Prior builds/29tests not repeated.
  No game/resource/config change, deletion, migration, deployment or successor
  implementation. GitHub PR419 owns the actual merge receipt and live state.

### Audit legacy resources and consolidation dependencies (WLC-01)

- 2026-11-07, `codex/wlc-01-legacy-audit`, PUBLISHED [audit PR419](https://github.com/Vovanostm/warwrit/pull/419), requested by the owner:
  add [inventory](docs/engineering/LEGACY_INVENTORY.md),
  [baseline](docs/engineering/CONSOLIDATION_BASELINE.md) and per-file
  `docs/engineering/legacy-inventory.json`, pinned to main `f3c76d8c`.
  Record renderer/PlayCanvas/paired Babylon experiment, actual shared battle HUD,
  sprite/provenance generations, atlas v6 runtime versus v5 regeneration/editor
  dependencies, client authority, fixture/E2E claim limits, open PRs and CI consumers.
  No game code, resources, dependencies, configuration or player data changed.
- 2171 tracked paths:1040KEEP,618ARCHIVE,507REVIEW_REQUIRED,5MIGRATE,1conditional
  DELETE candidate (test-only hex helper; preserve current mixed-file regressions).
  Frozen install, protocol/web/spike builds and29focused tests PASS; scoped
  JSON/path/consumer/link/format/diff checks PASS after formatting the new files.
  Main CI42385711569 FAILS at existing connection.test.ts formatting; no game
  result follows. Fresh browser/SQL/visual/full-M1/full-suite checks NOT_RUN,
  performance NOT_MEASURED. CI advisory. Inventory/removal order await owner
  acceptance; successor implementation, deletion, merge and deployment not run.
  Preserve the gameplay integrator's CURRENT_PLAN block and original dirty WIP.
  Hosted scope42388956745 FAILED its restricted issue/contract-link pattern
  (0 changed source lines); CI42388956750 IN_PROGRESS at a10eb22a readback,
  no hosted pass claimed. [Baseline](docs/engineering/CONSOLIDATION_BASELINE.md#hosted-publication-readback)
  records the actual logs and advisory boundary.

### Record merged item transfer and updated local main

- 2026-11-07, `codex/item-transfer-339-closeout`, records MERGED
  [PR339](https://github.com/Vovanostm/warwrit/pull/339) at15:15:20UTC as
  `c8128c54`, expected head `957087bc`. Owner explicitly requested merge and
  updating main; clean local main fast-forwarded to the merge with identical
  content to the reviewed head. [Owning receipt](docs/wiki/m1-spec.md#слияние-pr339-и-обновление-main--2026-11-07)
  preserves focused/native/critic evidence, advisory CI and full-M1 limits.
  Update CURRENT_PLAN/ROADMAP; retain #171 OPEN and all unrelated WIP/data.
  Documentation-only receipt: scoped format/plan/diff/local links PASS,
  repeated game/SQL/browser/full-suite checks NOT_RUN. No deployment.

### Authorize item-transfer merge and local main update

- 2026-11-07, `codex/item-transfer-339`, PUBLISHED authorization checkpoint:
  owner explicitly requested “merge, update main” for PR339. Record permission
  for its expected-head merge, necessary delivery receipt and clean local-main
  fast-forward in CURRENT_PLAN and the
  [owning result](docs/wiki/m1-spec.md#интеграция-передачи-вещей-pr339--2026-11-07).
  CI42382366905 stopped at formatting in unchanged encounter/connection.test.ts;
  PR scope42382366947 PASS. Existing focused/native checks retained; repeated
  game checks NOT_RUN. CI advisory, no deployment or data reset authorized.

### Publish the current-main item-transfer integration

- 2026-11-07, `codex/item-transfer-339`, PUBLISHED implementation `0ce317f3`
  in the original [PR339](https://github.com/Vovanostm/warwrit/pull/339), integrating
  main `fbd34b22` and prior head `c2051f3f` without rewriting history. GitHub
  confirms the PR is open and conflict-free; NOT_MERGED. Current checks, native
  journey and independent scoped critic ACCEPT are recorded in the
  [owning wiki](docs/wiki/m1-spec.md#интеграция-передачи-вещей-pr339--2026-11-07).
  This receipt updates delivery status and ROADMAP only. Repeated game checks
  NOT_RUN; CI remains advisory. No merge/deployment permission or data reset.

### Integrate existing-item transfer with the current company panel

- 2026-11-07, `codex/item-transfer-339`, LOCAL owner-requested PR339/#171
  integration on main fbd34b22. Preserve current care/recovery/payroll/recruitment
  and existing transfer retry/ownership/capacity/split semantics. Resolve shared
  protocol, executor, parser, holdings and company-panel conflicts. Use the current
  company refresh callback after transfer. No migration. Fix observed duplicate component keys and preserve CAPACITY in
  the server rejection mapper.25focused,4PG executor,2PG routes,builds/types/lint
  PASS; native sword/equip,split/lost-response/reload/retry and capacity refusal PASS.
  Independent scoped critique ACCEPT (criteria2–3/3);
  CI/full suite/stress NOT_RUN. [Owning journey and results](docs/wiki/m1-spec.md#интеграция-передачи-вещей-pr339--2026-11-07).

### Complete the local item-transfer path and repeated splitting

- 2026-10-28, branch `codex/game-item-transfer`, local implementation for #171:
  enable authenticated owner-preserving transfers using server-derived access,
  private container readback and exact persisted client retries. Normal browser
  login/onboarding, split/full movement, lost successful responses, reload and
  natural-night retry retain one command receipt and identical native state.
  Fix a real repeated-split limit with optional core splitItemId, supplied by
  the new server producer; omitted-field legacy commands retain exact IDs.
  Core2/mounted3/real-PG1, types and scoped checks PASS; independent source
  reviews ACCEPT. Initial hook audit failed four introduced web findings;
  finite panel/terminal correction, real-panel/parser18 and affected review PASS.
  Final-source medical1 loss/reload/night retry preserves identical native state.
  Same critic final absolute bounded UI ACCEPT (six applicable scores2);
  whole-scene REJECT remains separate. Final small submit-message extraction
  retains source ACCEPT and focused18/types/lint PASS. Final normal hook,
  related checks and audit PASS without bypass; hosted gate remains.
  No migration, new
  custody rule, stationary stash, merge or deployment.
  [Owning evidence](docs/engineering/evidence/item-transfer-20261028/README.md).

### Activate owner-preserving player item transfer

- 2026-10-28, branch `codex/game-item-transfer`, local implementation activation
  under the owner's autonomous game mission: scope #171 to moving an existing
  item/quantity between actual accessible co-located company containers through
  the existing TransferItem owner. No new ownership, stationary stash or
  aggregate-load offloading claim. Parent owns documentation/resources/delivery;
  delegated editor owns the isolated vertical source slice. Implementation,
  tests, browser/visual acceptance and publication pending; no merge/deployment.

### Record the merged repeat-hunt delivery

- 2026-11-07, `codex/repeat-hunt-409-closeout`, records the MERGED implementation
  from `codex/repeat-hunt-409`: [PR416](https://github.com/Vovanostm/warwrit/pull/416)
  merged at12:01:02UTC as d19193da with expected head941a505f. Clean local main
  fast-forwarded to that merge; reviewed head and merge have identical content.
  [Owning receipt](docs/wiki/mechanics/retreat.md#слияние-409-и-обновление-main--2026-11-07)
  preserves actual checks and the unproved first-native-escape criterion; #409
  remains OPEN. CURRENT_PLAN and ROADMAP now distinguish merged implementation
  from incomplete full native acceptance. Documentation-only receipt: focused
  plan/format/diff checks PASS, repeated game checks NOT_RUN, CI advisory.

### Authorize repeat-hunt delivery and correct its checkpoint label

- 2026-11-07, `codex/repeat-hunt-409`, PUBLISHED PR416 follow-up: owner explicitly
  requested “merge, update main”, including the documentation receipt. Record
  authority in CURRENT_PLAN and the [owning page](docs/wiki/mechanics/retreat.md#разрешение-на-слияние-409--2026-11-07).
  Rename writer to coordinator/writer so the focused plan validator accepts the
  existing short checkpoint. CI548d0027 failed at that documentation check before
  gameplay verification; PR scope passed. No game-code change or new gameplay
  acceptance claim; previous local results retained. Merge remains a separate
  expected-head operation and deployment is outside this mission.

### Publish the repeat-hunt implementation for review

- 2026-11-07, `codex/repeat-hunt-409`, PUBLISHED as draft
  [PR416](https://github.com/Vovanostm/warwrit/pull/416), implementation head6d1b238e
  against main1d0667ce. [Receipt and limits](docs/wiki/mechanics/retreat.md#публикация-409--pr416-2026-11-07)
  preserve the passing SQL/current App continuation and scoped critic acceptance.
  Full native first hostile escape is still unproved; #409 OPEN, NOT_MERGED.
  Temporary browser fixture/databases and owned preview processes were cleaned up;
  the unsuccessful native save is retained. Documentation-only closeout: local
  repeated game checks NOT_RUN, hosted CI NOT_CHECKED under the advisory policy.

### Integrate repeat hunts with the current ordinary game

- 2026-11-07, `codex/repeat-hunt-409`, LOCAL owner-assigned #409 implementation
  integrated with main1d0667ce, reusing the retained plan/implementation branch.
  Preserve current bearer-paid translations, first-loop behavior and all existing
  history. Migration0020, server admission/effects, protocol and FirstHunt/HuntList
  provide attempt history, one current battle, fresh consent and exact survivors.
  [Owning result](docs/wiki/mechanics/retreat.md#интеграция-409-с-текущим-main--2026-11-07)
  records21focused PASS, public builds/types/lint PASS and real SQL1PASS/24filtered
  SKIP, plus current App repeat/reload/helper LEAVE/lost reply/final proof/payout.
  SQL confirms two attempts, exact10/0/66/20 survivor pools and one redeemed proof.
  Fresh independent API-process read and scoped playable critique ACCEPT.
  New-company native first battle lost all3; first hostile escape remains unproved.
  Preserve that save, keep #409 open. CI/full suite/coverage/stress NOT_RUN.
  CURRENT_PLAN/ROADMAP record the local result and remaining acceptance boundary.

### Repeat unfinished hunts against their saved survivors

- 2026-11-07, `codex/repeat-hunt-409-plan`, LOCAL implementation requested by the
  owner for [retreat #409](docs/wiki/mechanics/retreat.md#локальная-реализация-и-проверки-409--2026-11-07).
  Add ordered migration 0020 with admission history, one current row and
  attempt-scoped JOIN consent. Preserve survivors' exact pools, previous deaths,
  receipts and replay. Current readers, old terminal replay and the next terminal
  settlement understand multiple attempts. Reject unsafe down after repeat use.
- Owner approved central wolf repeat positions after original spawns caused
  instant repeated flight. Existing combat rules now permit interception.
  The ordinary card offers repeat, waits for fresh helper consent and supports
  helper LEAVE/reconfirmation and lost-response recovery. Correct a critic-found
  stale reward balance using the existing app refresh, and remove internal status
  jargon from completion feedback.
- Focused 30 PASS/1 existing skip, server/web types, scoped lint and real
  PostgreSQL 1 PASS/24 filtered skips. SQL covers rollback/races/history/retry,
  migration compatibility, final death, one proof and one 80-crown payout.
  Real App continuation from prepared retreat, helper exit, pickup/payment,
  reload and independent fresh-server read PASS. Source review ACCEPT and
  corrected affected UI readability 2/3. Full native first escape with a new
  company remains NOT_RUN. Existing village scene-art critique stays outside
  this feature and formally BLOCKED. CI/full suite/coverage/stress NOT_RUN.
  The owning result records failed checks and corrected setup. No publication.

### Plan repeated hunting against saved survivors

- 2026-11-07, `codex/repeat-hunt-409-plan`, LOCAL owner-requested implementation
  plan for #409 on main600e19a1. The [owning retreat page](docs/wiki/mechanics/retreat.md#повторная-охота--спецификация-и-план-409-2026-11-07)
  specifies the player path, admission history/current row, attempt-scoped JOIN
  consent, survivor pools, reader/proof/access boundaries, rollback limit and
  three cohesive implementation steps. Preserve existing helper enrollment.
- Source trace found stale consent, single-admission readers, contract-wide
  activation identity and UI polling/discovery assumptions. Carry the ordinary
  escape not reproduced in #378 into #409 acceptance. Clarify that retained
  replay history follows existing active-binding access; archive UI is separate.
  CURRENT_PLAN records specification ready and implementation not started.
  Scoped source/docs/whitespace/link checks PASS. Game/SQL/migration tests NOT_RUN
  for planning. This local plan creates no publication or merge permission.

### Record the merged first-loop delivery

- 2026-11-07, `codex/m1-full-loop-370-closeout`, documents the MERGED #370 result
  from `codex/m1-full-loop-370`. [PR414](https://github.com/Vovanostm/warwrit/pull/414)
  merged at05:47:45UTC asf5709c8c with expected head0e0c5df0. #370 CLOSED.
  Clean local main, origin/main and GitHub main matched that merge, with no
  content diff from the reviewed head. [Owning receipt](docs/engineering/M1_LOCAL_PLAYTEST.md#merged-first-loop-receipt--2026-11-07)
  retains actual player/check results and the fresh-company/no-wound/held-pay
  limitations. This correction updates delivery documents only. Scoped plan,
  format and diff checks PASS; game checks reused, full suite NOT_RUN, CI advisory.

### Publish the reviewed complete first-loop result

- 2026-11-07, `codex/m1-full-loop-370`, PUBLISHED in
  [PR414](https://github.com/Vovanostm/warwrit/pull/414), reviewed source f29e7d86
  on main4a22a09c. Native loop/restart/OIDC retention and finite source/playable
  review ACCEPT with the documented fresh-company, no-wound and pending-pay
  limits. [Owning delivery record](docs/engineering/M1_LOCAL_PLAYTEST.md#published-delivery--pr414-2026-11-07)
  links actual checks and retained resources. Owner explicitly authorized merge
  and updating main, with the PR owning its actual merge receipt/date. This
  closeout changes documents only. Repeated game checks NOT_RUN, CI advisory.

### Distinguish payroll allocation from cash handover

- 2026-11-07, `codex/m1-full-loop-370`, LOCAL final critic correction in web
  PayrollPanel/use-payroll and journey translations. Actions now say allocate,
  targeted buttons include their recipient, and accepted feedback records the
  allocation. The visible wallet-access explanation separates cash issue from
  pending reservation. Requests/payment semantics are unchanged. Two existing
  mounted cases failed before correction,11payroll checks/types/lint PASS after.
  [Owning result](docs/engineering/M1_LOCAL_PLAYTEST.md#payroll-feedback-correction--2026-11-07)
  records native action/readback/refusal and the missing post-edit accepted-status
  capture. Known wallet destinations now appear beside the paying pool, and the
  note explicitly requires payer locality before recipient cash/hold handling. Native primary payroll/restart evidence retains its scope. CI NOT_RUN.

### Retain the complete first ordinary circle across restart

- 2026-11-07, `codex/m1-full-loop-370`, LOCAL #370 completion candidate.
  Native entry/preparation/travel/combat/trophy80reward/rest100/payroll/next-offer
  and owned API/realtime/web restart/OIDC re-entry exercised without clock or
  saved-state edits. Due payroll29.65 comprises9.65cash to Ratko and20pending
  handover under the existing remote-wallet boundary. Company cash780.35/free760.35,
  food33, no known wound, both kits retained. The complete pre-browser restart
  report is equal, and re-entry retains people/items/custody/money/contracts/proof
  and original receipts without duplicate effects. [Owning result and limits](docs/engineering/M1_LOCAL_PLAYTEST.md#full-circle-retained-result--2026-11-07-0834-msk)
  records fresh-company provenance, actual checks and remaining broader limits.
  Final bounded source and finite journey/feedback review ACCEPT; publication pending. Full suite/CI NOT_RUN.

### Complete natural rest before the first payroll

- 2026-11-07, `codex/m1-full-loop-370`, LOCAL #370 native result. The three
  unwounded fighters recovered to100health/stamina with backed food and returned
  FIELD at tick295. Treasury790, stock36 and medical kits2 retained. Source and
  finite changed-feedback critique ACCEPT. [Owning checkpoint](docs/engineering/M1_LOCAL_PLAYTEST.md#recovery-completed-before-payroll--2026-11-07-0414-msk)
  retains pay/next/restart as pending until natural campaign maturity. No new code
  or tests in this checkpoint. Full suite/CI NOT_RUN.

### Keep battle recovery visible in the desktop viewport

- 2026-11-07, `codex/m1-full-loop-370`, LOCAL #370 critic correction in
  EncounterPanel. Failed discovery now scrolls its retry into view after the
  initial desktop screenshot showed it below the map. Fresh native capture
  confirms visible message/control without manual scrolling and successful
  real discovery retry with zero gameplay POSTs. Web13PASS/types/lint PASS.
  [Owning correction](docs/engineering/M1_LOCAL_PLAYTEST.md#visible-retry-correction--2026-11-07-0401-msk)
  retains provenance and the pending final review. Full suite/CI NOT_RUN.

### Preserve the ordinary victory and make its result readable

- 2026-11-07, `codex/m1-full-loop-370`, LOCAL #370 continuation. Server encounter
  food preparation now includes a stationary member's already-backed meal while
  keeping combat-party stock access scoped. The actual retained victory settled,
  one trophy paid80crowns once. Web failed discovery offers retry, and completed
  hunts hide stale instructions and use neutral translated bearer feedback.
  [Owning result and limits](docs/engineering/M1_LOCAL_PLAYTEST.md#combat-reward-and-rest-checkpoint--2026-11-07-0354-msk)
  records native rest, known absence of wounds and pending natural pay/restart.
  Food/recovery27PASS/1existingSKIP, web27PASS, server/web types/lint PASS, source
  review ACCEPT. Full suite/CI NOT_RUN. No schema, dependency or game-rule change.

### Check the complete ordinary first circle

- 2026-11-07, `codex/m1-full-loop-370`, LOCAL owner-requested #370
  implementation/review/merge/update-main mission from integrated main4a22a09c.
  [Owning journey and acceptance](docs/engineering/M1_LOCAL_PLAYTEST.md#complete-first-ordinary-loop--370-2026-11-07)
  records preserved #369 GAME_OVER and a fresh ordinary OIDC company in its own
  named world. Opening, nine equips, actual food purchase/offer and travel are
  exercised without state edits. Initial setup and stale-action retries are
  recorded. Frozen install/shared builds/server+web types PASS. Remaining
  combat/reward/care/rest/pay/next-contract/restart and independent review are
  pending. Full suite/CI NOT_RUN. M1 remains open.
- First blocker fixed in server travel-food/core physical-food. A history-backed
  ration remainder no longer needs a local container when no new stock is due.
  Core independently checks zero units, preserving real-source validation for
  new food and old valid facts. Two fail-before regressions now pass among21
  food checks; core/server/testkit types and scoped lint/format PASS. Actual
  same-company native departure200 and saved route PASS, cash710 unchanged.
  Independent source ACCEPT; playable critique pending. No migration/public API
  or new stock/provider. [Wiki result](docs/wiki/m1-spec.md#полный-первый-круг--370-2026-11-07).

### Complete an authentic next contract with the retained company

- 2026-11-07, `codex/m1-next-contract-368`, PUBLISHED #368 result in
  [PR413](https://github.com/Vovanostm/warwrit/pull/413) superseding the
  initial HUNT-02 route below. The previous hunt was already lost; its saved
  survivors/proof boundary remains open. Same Company2 completed INVEST-02
  through ordinary acceptance, stock record, daytime inspection and report.
  Night inspection was visibly unavailable. Reward40 raised cash693.94→733.94;
  the next ration purchase4 left729.94. Four quest receipts and captured saved
  state persisted across the owned API restart; paid UI/facts survived re-entry.
  [Owning result and limits](docs/engineering/M1_LOCAL_PLAYTEST.md#actual-result--368-2026-11-07)
  distinguishes the report equality from ordinary quest readback. Independent
  finite journey and current-main retained-view ACCEPT. Integrate main668dc68b / PR408/412 unchanged and recheck
  retained UI after protocol build/API restart. No new product code, migration,
  dependency or tests. Full suite NOT_RUN; hosted CI not used as acceptance evidence under advisory policy.

### Continue the recovered and paid company to its next contract

- 2026-11-07, `codex/m1-next-contract-368`, LOCAL owner-requested #368 after
  payroll [PR338](https://github.com/Vovanostm/warwrit/pull/338) mergedb1c7264e at
  approved2b1e834c. CI42286898832/scope42291895718 PASS and clean-main readback
  retain that payroll boundary; #167/#320/#322 CLOSED. Same Company2 now resumes
  its already accepted HUNT-02 through ordinary travel/combat/pelt/reward and
  retained-data restart. [Owning checklist](docs/engineering/M1_LOCAL_PLAYTEST.md#same-company-next-contract--368-2026-11-07)
  names current resources, exact source and remaining limits. No code change or
  fresh game test yet; native continuation and independent critique are pending.
  Integrate merged main35b0e7f3 / PR411 workflow amendment while travelling;
  product source remainsb1c7264e and both changelog histories are retained.

### Record owner authorization for the loss-panel merge

- 2026-11-07, `codex/loss-panel-layout392`, PUBLISHED closeout for
  [PR412](https://github.com/Vovanostm/warwrit/pull/412). Owner explicitly answered
  «Да, слить PR #412». Source/finite visual and36 focused checks retain their
  existing scope. PR scope PASS; full CI still running and advisory. Merge uses
  expected-head protection; the PR owns the actual merge receipt. Full #392 open.

### Publish the reviewed loss-panel correction

- 2026-11-07, `codex/loss-panel-layout392`, PUBLISHED
  [PR412](https://github.com/Vovanostm/warwrit/pull/412) from724bbe76 after source,
  finite visual and direct layout/input checks. Publication status read back.
  The owning wiki and support checkpoint retain replay limits and full #392.
  This closeout changes documents only. Repeated game/full-gate checks NOT_RUN;
  merge permission requested separately. No data reset or migration.

### Accept the scoped loss-panel layout result

- 2026-11-07, `codex/loss-panel-layout392`, LOCAL final integrated result before
  PR publication. Source and finite visual review ACCEPT on e6e8e7c9.36 focused
  tests, web types and scoped lint PASS; actual presentation replay confirms
  16px separation, wheel access and Return callback on720/480px desktop heights.
  [Owning evidence and limits](docs/wiki/m1-spec.md#перекрытие-панелей-после-поражения--392-2026-11-06)
  preserve failed probes and replay provenance. Full native succession/game-over
  NOT_RUN; #392 remains open. Full gate NOT_RUN under advisory CI policy.
  Merge needs the owner's approval for this slice.

### Integrate the delivered hostile-retreat outcome UI

- 2026-11-07, `codex/loss-panel-layout392`, LOCAL integration of main600e19a1 /
  merged PR408. Retain both histories and the current feature-focused workflow.
  The optional outcome note uses the existing shared stack. Recheck affected
  presentation tests/types and replay geometry before publishing the layout fix.
  Server settlement and broader native escape keep PR408's acceptance boundary.

### Record loss-panel layout measurements

- 2026-11-07, `codex/loss-panel-layout392`, LOCAL UI evidence for the scoped
  overlap fix. Preserve current720px and480px scroll states with the owning
  [measurements and provenance](docs/wiki/m1-spec.md#перекрытие-панелей-после-поражения--392-2026-11-06).
  Actual wheel scrolling reaches the complete notice and Return button. Source
  review ACCEPT, current visual review pending. Native succession NOT_RUN.

### Integrate the current playable-first workflow

- 2026-11-07, `codex/loss-panel-layout392`, LOCAL integration of main35b0e7f /
  merged PR411. Retain both dated histories and the new AGENTS instructions.
  This integration changes documentation only. Existing focused checks and
  presentation-replay evidence retain their scope. Repeated full-suite/CI
  diagnostics NOT_RUN under the current advisory policy.

### Integrate payroll before validating the loss-panel layout

- 2026-11-07, `codex/loss-panel-layout392`, LOCAL integration of main b1c7264e /
  merged PR338. Preserve both changelog/wiki histories and the payroll owner's
  checkpoint. The loss-panel correction remains confined to its disjoint files.
  Presentation-replay checks already measure a16px gap on1280×720/480, pointer
  access and actual Return callback. Source review ACCEPT. Recheck integrated
  types/layout and scoped image critique before publication. Existing saved defeat
  and all world data retained. [Owning result](docs/wiki/m1-spec.md#перекрытие-панелей-после-поражения--392-2026-11-06).

### Stack the leader-death notice and battle outcome together

- 2026-11-07, `codex/loss-panel-layout392`, LOCAL implementation of the
  owner-selected overlap correction within #392. EncounterPanel passes its
  existing leadership notice through the BattleView terminal slot. Fullscreen
  game.css owns a bounded scrollable vertical stack and resets both child
  positions. Restore notice typography after the inherited HUD font shrank it.
  BattleOutcome/battle-view.css remain owned by PR408. New structural regression
  first failed, then30 targeted tests/web types/lint PASS. Independent source
  review ACCEPT. Actual retained loss reached revision62 with effects applied;
  layout/pointer checks use a labelled presentation replay of its public data.
  [Owning result and limits](docs/wiki/m1-spec.md#перекрытие-панелей-после-поражения--392-2026-11-06).
  Fresh native loss/succession/game-over acceptance NOT_RUN. Full #392 stays open.
  Current-image critic, publication and CI pending.

### Specify the bounded loss-panel overlap fix

- 2026-11-06, `codex/loss-panel-layout392`, LOCAL specification following the
  owner's choice to fix the overlapping leader-death/outcome panels from #392.
  [Owning scope and checks](docs/wiki/m1-spec.md#перекрытие-панелей-после-поражения--392-2026-11-06)
  reserve disjoint EncounterPanel/BattleView/props/game.css paths while PR408
  retains BattleOutcome/battle-view.css. Full succession/game-over acceptance
  stays with #392. Source/native/review/visual checks initially NOT_RUN.

### Resume the necessary hostile-retreat delivery

- 2026-11-07, `codex/m1-hostile-retreat-378`, PUBLISHED PR408 follow-up under
  the owner's request to finish #378 with only necessary work and defer minors.
  CI42290393599 at3e6557a0 completed SUCCESS, including both browser journeys
  and the corrected audit. Reuse the accepted source/SQL/finite UI results.
  Integrate current main before merge. Repeat admission stays #409, the existing
  loss-panel defect #392, captivity #377. Native escape remains not reproduced.
  Roadmap/queue describe those boundaries. No new gameplay feature or broad checks.
- Integrate main35b0e7f3 with payroll PR338 and policy PR411. Preserve both
  histories and current game-first/advisory-CI policy. Final integrated checks
  PASS for32 focused tests/1 existing skipped, server/web types and the real
  PostgreSQL hostile-retreat regression1 PASS/24 filtered skips. Its disposable
  database was removed. Gameplay source is unchanged by the documentation merge.

### Integrate the merged startup correction before retreat delivery

- 2026-11-06, `codex/m1-hostile-retreat-378`, LOCAL integration of main12edc308
  (PR407/410). Preserve both changelog histories and the launch checkpoint;
  startup code is inherited unchanged. #378 terminal/UI behavior is unchanged.
  Guidance correction5f86606a is published and independently accepted; PR CI did
  not start while the changelog merge conflict existed. Resolve that conflict
  and rerun the integrated PR pipeline. Integrated config/guidance26 tests PASS.
  Initial merged changelog format check failed; formatting corrected before final
  CI. No migration or retained-save change.

### Simplify hunt guidance after final CI audit

- 2026-11-06, `codex/m1-hostile-retreat-378`, LOCAL correction for
  [PR408](https://github.com/Vovanostm/warwrit/pull/408). CI42283935845 passed
  bootstrap, SQL/migrations, both browser journeys and unit coverage, then
  rejected introduced `firstHuntGuidance` complexity (23 cyclomatic/29 cognitive).
- Dispatch by contract state and keep participation guidance in one cohesive
  helper; preserve player text and terminal feedback priority. Add a public
  regression for the fresh-hunt owner/helper journey. Focused14 tests, web types
  and scoped lint PASS. Fresh focused coverage plus scoped health diagnostic no
  longer reports either guidance function; this is not a full PR audit verdict.
  Independent source review ACCEPT; final published-head CI remains pending.
  [Owning result](docs/wiki/mechanics/retreat.md#реализация-378--2026-11-06).

### Verify hostile-retreat settlement and clarify its player feedback

- 2026-11-06, `codex/m1-hostile-retreat-378`, PUBLISHED
  [PR408](https://github.com/Vovanostm/warwrit/pull/408); local feedback corrections
  follow independent critique. [Owning result](docs/wiki/mechanics/retreat.md#реализация-378--2026-11-06)
  records clean integrated gate PASS (1264 unit/100 skipped,10000 stress,90 SQL,
  migrations), source/infrastructure ACCEPT on d199895f and actual limitations.
- The native new-company route reached the wolf fight after server restart, but
  the9HP/28morale leader did not flee. Waiting and subsequent timeout handling
  ended in a retained defeat; native hostile retreat is not accepted from it.
  Finite component captures use actual successful SQL scenario HTTP responses,
  explicitly separate from native play. No game state was rewritten for a capture.
- Critic found that the battle note implied saved effects while the contract was
  pending, and inherited tiny header typography. Use persistence-neutral wording
  and a readable note class; preserve the round header. Six presentation tests
  PASS, scoped lint/web types PASS; independent affected screenshot review ACCEPT.
  Stale built protocol after integration caused initial type errors; normal rebuild
  resolved them. Final PR CI pending. No migration.
  Initial PR scope failed because the description lacked the required Refs marker;
  corrected metadata, current scope PASS. Merge has not occurred at this checkpoint.

### Clarify scoped acceptance after integration review

- 2026-11-06, `codex/m1-hostile-retreat-378`, LOCAL correction from independent
  review of cae315e7 against main a2348871: clarify historical global visual
  BLOCKED in [M1 status](docs/wiki/m1-spec.md); #401 remains accepted in scope,
  broader scene quality unassessed. Source/workflow review found no confirmed
  code defect and accepted infrastructure changes. Native journey continues;
  clean integrated verification is running. No gameplay behavior changes.

### Integrate company recovery into hostile-retreat delivery

- 2026-11-06, `codex/m1-hostile-retreat-378`, LOCAL integration of merged
  [PR363](https://github.com/Vovanostm/warwrit/pull/363), main a2348871.
  Preserve recovery source and both changelog histories; reconcile the active
  checkpoint and retain the incoming checkpoint as dated history. #378 remains
  the active slice here; payroll and the repeat-contract loop retain their owner.
  Initial full check found only ignored local diagnostic scripts in ESLint;
  clean-copy verification was started. Integrated-head checks are pending.

### Apply accepted hostile-retreat consequences without a false trophy

- 2026-11-06, `codex/m1-hostile-retreat-378`, LOCAL implementation of the accepted
  #376 policy under the owner's implement/review/PR/review/merge/update-main mission.
  [Owning result](docs/wiki/mechanics/retreat.md#реализация-378--2026-11-06): V4/V5
  hostile retreat now prepares atomic release; living targets do not create proof.
  Persist terminal policy version in audit/request evidence, preserve old replay
  and V2/V3 behavior, retain surrender residual. No migration or retry-admission change.
- Participant-scoped contract summary distinguishes pending/applied consequences
  and unfinished hunt, survives helper leave/reload; battle result names escaped
  objectives without claiming saved effects. UI stops offering pending leave or
  rediscovering an applied battle. Optional DTO preserves reading old responses.
- 31 focused checks PASS / 1 existing skipped; server/web types and scoped lint PASS.
  Real SQL JOIN/commands/AI, rollback, release/no-proof, helper LEAVE and reopened
  connection/retry PASS. First test world yielded all deaths; a reproducible world
  was selected for the real escape regression without editing persisted battle state.
  First independent source review at c403788c found no confirmed code defect and
  flagged stale CURRENT_PLAN; corrected its local implementation/SQL status.
  Native outcome/full gate/publication/merge NOT_RUN at this step.

### Accept hostile-retreat policy and separate captivity

- 2026-11-06, `codex/m1-terminal-policy-376`, LOCAL recording of the owner's
  explicit answer: «Принять; плен определить отдельно (рекомендую)».
  [Accepted contract amendment](docs/content/CONTRACTS_M1_DERIVATIVE.md#accepted-hostile-retreat-policy--2026-11-06):
  escaped hostiles remain alive in the same area with retained wounds/pools;
  companies are released after atomic consequences; no trophy/reward for a living
  objective; later attempts reuse survivors without free healing. Captivity stays
  undefined. The feature specification, Roadmap, queue and CURRENT_PLAN resolve
  #378's source prerequisite while retaining #377's source gap.
- Documentation-only decision; no game code/migration/save changes. The prior
  four focused tests are unchanged evidence; new gameplay/SQL/UI/full gate NOT_RUN.
  Scoped formatting, CURRENT_PLAN, diff and tracked local-link checks PASS.
  GitHub issue bodies #376/#377/#378 updated and read back with the decision and
  remaining boundaries; issues remain open. Repository edits remain LOCAL.
  No successor implementation or merge is implied by this decision record.

### Specify terminal outcomes and isolate remaining product decisions

- 2026-11-06, `codex/m1-terminal-policy-376`, LOCAL #376 source/specification
  requested by the owner before implementation. The [owning feature page](docs/wiki/mechanics/retreat.md#терминальные-исходы--спецификация-376-2026-11-06)
  maps current surrender/retreat reachability, company/custody/proof consequences,
  proposed behavior, transaction/version boundaries and small #377/#378 steps.
  Ordinary V5 wolf fights cannot surrender; hostile retreat remains pending.
  Removing that guard alone would enable proof from tactical victory over living
  targets. Repeat admission also needs a separate storage change, not a reset.
- Update the source derivative, Roadmap, task queue and CURRENT_PLAN with the
  exact dependency. Proposed retreat policy awaits an owner answer; capture stays
  undefined. No source rule, game code, migration, retained world or issue closure
  changes. Existing kernel/server checks: 4 PASS; 18 not run (filter/existing skip).
  New ordinary hostile-retreat JOIN, SQL recovery and native UI NOT_RUN; full gate
  and visual acceptance NOT_RUN for this documentation task. Publication/merge
  not performed; the specification does not activate successor implementation.
  Scoped formatting, CURRENT_PLAN guard, diff and 18 local tracked-file links PASS.

### Start terminal-outcome specification on current main

- 2026-11-06, `codex/m1-terminal-policy-376`, LOCAL start of owner-assigned #376.
  Integrate main0f9ea2a1 (#176 launch) while preserving local workflow/retreat
  closeout and both changelog histories. Resolve documentation-only conflicts;
  inherited startup source is unchanged. CURRENT_PLAN records the specification
  scope and separate recovery/payroll owner. Formatting/plan/diff checks PASS;
  gameplay/full gate NOT_RUN for this integration. No new outcome rule or merge
  authorization follows from this local branch integration.

### Focus feature delivery on the product and remove global visual blocking

- 2026-11-06, `codex/product-feature-workflow`, LOCAL instruction/planning change
  requested by the owner. [AGENTS](AGENTS.md#feature-specification-before-implementation)
  now requires a complete owning feature specification before code: expected player
  improvement, full behavior/state, architecture/tradeoffs/known extensions and
  small tasks with direct acceptance. Context/domain/delivery skills reuse that
  contract and remove the mandatory handoff inventory. No new approval ceremony.
- [Visual review](docs/engineering/VISUAL_CRITIQUE.md), critic role instructions
  and art guidance remove universal capture packs, score/finding quotas and the
  fixed-round technique switch. Align optional Orca/3D guidance without activating
  their workflows. Only scoped unmet criteria block their acceptance;
  broader missing evidence is unassessed work. Preserve style/lore and real defects.
  CURRENT_PLAN, Roadmap, production plan, task queue and the retreat result record
  the policy change. Previous checkpoint and failed evidence remain in history.
- Scoped formatting, CURRENT_PLAN guard, diff and local-link checks PASS.
  New gameplay/visual/device/full-gate checks NOT_RUN: no game code changed.
  Full loop/M1 remains open; this change does not claim visual acceptance, publish
  remote task updates, merge another PR or start a successor implementation.

### Record the approved retreat applicability merge

- 2026-11-06, `codex/m1-retreat-401-closeout`, LOCAL documentation closeout
  for the owner's “approve”. [PR405](https://github.com/Vovanostm/warwrit/pull/405)
  is MERGED as149fa8e6 from agreed head95de47b6 with expected-head protection.
  GitHub/origin/main and empty merged-tree diff confirm actual integration.
  #401 is closed; #398 retains broader acceptance. CURRENT_PLAN, task queue,
  M1 wiki and the [owning retreat result](docs/wiki/mechanics/retreat.md#интерфейс-постоянного-боя--2026-11-06)
  record successful exact-head CI42256073173 and current PR scope42260946534.
  Preserve the first CI failure, failed native attempt, equivalent-HTML/native
  limits and overall visual BLOCKED. Scoped formatting/current-plan/diff checks
  PASS. New gameplay/full gate NOT_RUN for this documentation-only closeout.
  This checkpoint is local; the merged implementation/evidence is in PR405.

### Prioritize playable game development and make CI advisory

- 2026-11-07, `codex/game-first-advisory-ci`, LOCAL owner-requested update to
  [AGENTS.md](AGENTS.md#playable-game-priority--owner-decision-2026-11-07).
  Prioritize game logic, complete player scenarios, UX, visual coherence and
  convenient controls. Describe behavior before code and deliver small playable
  improvements using simple, extensible architecture.
- Permit skipping CI and ignoring its status for implementation, PR publication
  and owner-authorized merges. Replace mandatory full-suite and static-audit
  gates with focused checks of concrete gameplay/state risks. Defer supporting
  tooling and optional hardening until needed by a playable scenario.
  Scoped instruction readback and whitespace check PASS. Game tests and CI
  NOT_RUN for this documentation change.

### Retain the completed launch receipt before payroll CI

- 2026-11-06, `codex/game-payroll-integration`, LOCAL integration of
  main12edc308 / launch-closeout PR410. This documentation-only main update landed
  during payroll publication and initially prevented its CI merge ref. Preserve
  both changelog histories, append the final launch receipt to plan history and
  retain payroll as current. Product source and accepted native/UI evidence stay
  atb6b1ff86 with merged startup4c1f0ce4. Scoped docs/plan/diff checks apply;
  game tests were NOT_RUN again for this documentation integration.

### Include the final blank-database launch guard before payroll publication

- 2026-11-06, `codex/game-payroll-integration`, PUBLISHED integration of merged
  [PR407](https://github.com/Vovanostm/warwrit/pull/407) / main4c1f0ce4 before
  publishing the new payroll head. Preserve its config/tests/runbook exactly and
  both histories in the CHANGELOG-only conflict; archive the completed launch
  checkpoint. Payroll source/native result remainsb6b1ff86. Independent staged integration
  and current finite day/night UI ACCEPT (all4applicable scores2). Final current-head
  hosted CI and merge permission remain required. [Payroll owner](docs/work-packages/WP-02.3.md#payroll-delivery-resume--2026-11-06).

### Validate current-main payroll on the retained company

- 2026-11-06, `codex/game-payroll-integration`, LOCAL result for
  [PR338](https://github.com/Vovanostm/warwrit/pull/338). Corrected current-time
  observation leaves five cash balances unchanged. Native TARGETED50 and DEFAULT50
  lost-reply/reload/exact retries each retain one receipt/event. Rell's50 is a
  backed hold; physician receives50 actual cash (743.94→693.94 company,
  56.06→106.06 physician), total cash conserved. Complete saved report matches
  across API restart. Independent source and current finite day/night UI ACCEPT;
  new-head hosted CI remains required. [Owning result](docs/work-packages/WP-02.3.md#current-main-payroll-native-result--2026-11-06)
  retains transient tile409/network errors, measured viewport sizes and limits.

### Refresh earned payroll after healthy FIELD time

- 2026-11-06, `codex/game-payroll-integration`, LOCAL correction in
  [PR338](https://github.com/Vovanostm/warwrit/pull/338). Ordinary saved entry
  reproduced company tick2635 despite real world past7000: matching body snapshots
  and FIELD assignments skipped future payroll observation, hiding newly due
  payments. Reuse ordered local observations for each paid account needing current
  confirmation. Keep cash, remote knowledge, food/learning admission and same-tick
  idempotency. Existing route regression now uses public GET after the isolated
  clock change instead of a domain-accrual helper. Red1000/expected2000 reproduced;
  corrected real SQL18/18/types/lint PASS. [Owning result](docs/work-packages/WP-02.3.md#healthy-field-payroll-read-correction)
  records the initial invalid setup and remaining native/review/CI checks.

### Resume payroll after integrated company recovery

- 2026-11-06, `codex/game-payroll-integration`, LOCAL work under the owner's
  “next issue” request. Recovery [PR363](https://github.com/Vovanostm/warwrit/pull/363)
  MERGED a2348871 at approved63e66ccb; full CI42272733258/scope42277998663 PASS and
  local main matches. Resume #167 in existing [PR338](https://github.com/Vovanostm/warwrit/pull/338),
  integrate maina2348871 and preserve both histories in four document conflicts.
  Product files merge automatically. Archive the older payroll checkpoint and
  update current scope/wiki plus the [owning payroll contract](docs/work-packages/WP-02.3.md#payroll-delivery-resume--2026-11-06).
  Protocol build/types,59 focused tests,18 real PostgreSQL scenarios and scoped
  lint PASS. Current native readback/new-head hosted CI remain pending; earlier
  source/UI/native evidence retains its original boundary. Payroll merge requires
  separate permission on its final head.

### Play integrated payroll through reload and server restart

- 2026-11-05, `codex/game-payroll-integration`, LOCAL follow-up for
  [PR338](https://github.com/Vovanostm/warwrit/pull/338). Source integration and
  finite day/night payroll UI ACCEPT. On a new retained-save copy, normal
  TARGETED19.04 and DEFAULT6.33 lost-reply/reload/exact retries each retain
  2identicalPOSTs/1receipt/1event and an unchanged complete root on retry.
  Restart preserves saved root/receipts/events. Actual6.06kr reaches the hired
  physician with balanced wallets;19.31 for remote personal wallets is reserved,
  not paid. [Owning result](docs/work-packages/WP-02.3.md#current-build-native-continuation-and-acceptance)
  records the personal-wallet travel gap, prior battle assistance and exact limits.
  No new clock/save edits, financial rules, migration, dependency or art. Existing
  PR338 will temporarily target reviewed recovery PR363; both remain unmerged
  and need separate permission. Recovery final CI/scope PASS, payroll hosted
  integrated gate still required. Detailed new evidence stays ignored or in CI.

### Reconcile ordinary payroll with the current company loop

- 2026-11-05, `codex/game-payroll-integration`, LOCAL integration preparation for
  [PR338](https://github.com/Vovanostm/warwrit/pull/338). Combine its existing
  PayClaims implementation with merged care/recruitment and proposed recovery
  candidate2d6bf3cc; retain both command registries, server evidence and Company
  controls. Recovery PR363 is NOT_MERGED and still needs its separate owner
  permission. Preserve both histories and existing financial rules; no migration,
  dependency or art change. [Owning acceptance](docs/work-packages/WP-02.3.md#ordinary-payroll-integration--2026-11-05)
  records the local integration boundary. Types/lint, payroll/roster48, recovery/
  shell/projection11 and real company SQL18/18 PASS. Correct the old fixture to
  compare the persisted post-observation revision while retaining financial and
  retry/refusal assertions; route payroll refresh through the existing company
  callback. Formatting initially flagged three merged documents; pinned formatting
  applied. Current native path/review NOT_RUN; historical PR338 evidence does not
  establish new-head acceptance.

### Complete payroll presentation and exact retry evidence

- 2026-10-28, branch `codex/game-payroll`, local correction superseding the
  earlier rework checkpoint below: strict parsing/readback, shared record guards
  and component-owned CSS pass normal audit; server/client source ACCEPT,
  realPG/focused47 and latest mounted8/types/lint/format PASS. Final controls
  retain amount/mode/payee across unknown/reload/confirmation and show actual
  claim deadlines from the server calendar. Current-source TARGETED10kr lost
  successful response/reload/retry preserves one receipt/event, revision7 and
  830.83 company/69.17 Rell. Same critic's second absolute bounded payroll ACCEPT,
  seven applicable scores2; whole-scene visual/stability remains separate.
  Canonical time preparation is synthetic on owned restored clones. No new
  finance rule or migration; normal commit/PR/CI/merge not yet performed.
  [Owning result](docs/engineering/evidence/payroll-20261028/README.md),
  [player-facing behavior](docs/wiki/m1-spec.md#выплата-заработанного-жалованья--локальный-цикл-2026-10-28).

- Same-day correction: actual stale-revision browser refusal exposed its
  explanation being cleared during a same-company revision refresh. Preserve
  terminal messages within that scope, clear on account/company change; mounted8/
  types/lint and independent affected-source ACCEPT. Clean browser rerun keeps
  refusal and unchanged scoped state/receipt/audit counts. Real PG routes2 PASS
  now also covers a fresh same-ID/different-body race, one winning payment and
  one idempotency conflict; independent test-source ACCEPT. No production server
  or finance rule change in this correction. Final normal hook/PR/CI pending.

- Final-source browser DEFAULT40 successful-response loss/reload and natural
  night retry PASS:790.83 company/109.17 Rell, one receipt/event and revision13
  unchanged on retry. Native prior/default/targeted/refusal records keep their
  separate source/time provenance; no new full-game acceptance.

- Final third absolute payroll critique ACCEPT, eight applicable scores2 on
  current refusal and DEFAULT day/night/retry captures. Initial normal hook audit
  passed but its hidden related tests failed the integration-DB prefix guard;
  preserve the failure, create a proper empty owned integration DB and migrate
  without weakening the guard. A subsequent unrelated world assertion compared
  unchanged audit rows in SQL's unspecified order; add one event_id ORDER BY in
  its existing test readback. Independent correction SOURCE ACCEPT and exact
  regression1PASS13filteredSKIP. Final whole-scope normal hook pending; no new
  production behavior in this test correction. Final whole-scope normal commit
  hook/related tests/audit PASS on the proper isolated DB, without bypass.

### Payroll hosted formatting correction

- 2026-10-28, branch `codex/game-payroll`, local correction to published
  PR338: first CI40755025345 stopped at formatting in executor.ts and22
  native evidence JSON files. Apply the pinned formatter; ordinary source diff
  changes only line wrapping and parsed evidence values remain equal. No
  finance/request behavior changed. Normal hooks and current-head CI remain
  required. The staged-only hook refresh initially omitted unchanged branch
  client coverage; fresh whole-branch related coverage457 PASS/21 SKIP is reused
  through the existing source-freshness-checked report merger, with independent
  source ACCEPT. No audit-base/threshold change; no merge or deployment.
  Final ordinary hook/related/audit PASS; corrected-head hosted CI remains.
  See the owning payroll evidence.

### Pay earned wages through the company panel

- 2026-10-28, branch `codex/game-payroll`, LOCAL: the autonomous game mission
  adds the real PayClaims V2 adapter and company-panel DEFAULT/TARGETED controls,
  retaining immutable scoped requests across unknown responses and reload.
  Existing core finance/access rules, transactional root/receipts and prospective
  qualification observation are reused; no migration or new financial policy.
  Corrected source server/web ACCEPT; focused32+5 and actual PG2 PASS. Parent
  browser DEFAULT19.17kr committed-response loss/reload/retry PASS with one
  receipt/event, revision4 and unchanged balances on retry. Time preparation used
  canonical AdvanceCampaign on a restored disposable clone, not direct claim or
  money edits. Fresh unit coverage1220 PASS/84 skipped; normal audit FAILED new
  complexity/guard clone/selectors and quality rework is active without bypass.
  TARGETED browser, final-source acceptance/commit/PR/CI and full game remain
  pending. [Journey and actual limits](docs/engineering/evidence/payroll-20261028/README.md).

### Close the merged blank-database startup correction

- 2026-11-06, originating branch `codex/launch-blank-database`, source MERGED
  through [PR407](https://github.com/Vovanostm/warwrit/pull/407) as 4c1f0ce4 at
  expected head32b4cca2 under the owner's continue/merge request. Current main
  recovery integration and both document histories are retained. Source and
  conflict-resolution review ACCEPT. CI42280535817 and scope42280535469 SUCCESS,
  full logs read. 1264 tests/99 skipped, 10000 stress battles, migration smoke/89
  real SQL scenarios, both browser journeys, coverage/aggregation/native audit
  PASS. Clean main checkout updated, reviewed/merged contents equal.
  [Owning correction](docs/engineering/M1_LOCAL_PLAYTEST.md#post-review-blank-database-correction--2026-11-06)
  and wiki/checkpoint record the actual result. Author's invalid-config process
  and19 focused checks retain their stated scope. Full M1/hosted/visual/device
  acceptance remains open. Retained player worlds were not used by the regression.

### Integrate recovery before merging the blank-database correction

- 2026-11-06, `codex/launch-blank-database`, PUBLISHED PR407 follow-up under the
  owner's continue/merge request. Main a2348871 now includes recovery PR363.
  Integrate it with both changelog histories and the recovery current checkpoint
  retained. Blank-DB source/tests remain unchanged. Update the owning launch
  result and retain source review ACCEPT. Integrated protocol build, server types
  and19 focused tests PASS. New integrated CI pending.
  [Follow-up](docs/engineering/M1_LOCAL_PLAYTEST.md#post-review-blank-database-correction--2026-11-06).
  No saved-world operation or new gameplay change in this integration.

### Reject blank database settings before local identity startup

- 2026-11-06, branch `codex/launch-blank-database`, LOCAL follow-up to the owner's
  review/fix/PR/merge request for #176. Actual development startup with full OIDC
  and whitespace DATABASE_URL returned ready200/auth404. Normalize the trimmed
  empty URL to missing before the existing identity/fixture guards. Production
  already refused it at a later guard. Valid padded URLs retain trimmed values.
  New cross-environment regression first failed. Corrected entry process exits1
  before listening. Config/tests, identity docs, playtest/wiki and CURRENT_PLAN
  record the boundary and checks. [Owning result](docs/engineering/M1_LOCAL_PLAYTEST.md#post-review-blank-database-correction--2026-11-06).
  Focused19 tests, server types, lint/format and independent source review ACCEPT.
  CI/publication/merge pending. Fresh valid-config browser/SQL NOT_RUN. No migration
  or game-rule change. Existing world volumes retained.

### Integrate the merged reproducible launch into recovery

- 2026-11-06, `codex/company-recovery`, LOCAL follow-up to
  [PR363](https://github.com/Vovanostm/warwrit/pull/363). Full CI42267843778 and
  scope42267843972 PASS at4549975a with1259 unit tests/99 skipped,10000 stress
  battles,89 real SQL scenarios, both browser journeys, measured coverage and
  native audit (zero introduced complexity errors/clone groups). During that
  run, launch PR334/406 advanced main to0f9ea2a1. Integrate its startup/readiness
  fixes unchanged, preserving both histories. Only CHANGELOG conflicted.
  Move the completed launch checkpoint to history and retain recovery as current.
  Recovery product source/native proof is unchanged; startup/database12 tests
  and server types PASS. Integrated CI and separate
  new-head merge permission remain required. [Owning result](docs/work-packages/WP-02.4.md#recovery-delivery-resume--2026-11-06).

### Resume explicit company recovery on current integrated main

- 2026-11-06, `codex/company-recovery`, PUBLISHED continuation in
  [PR363](https://github.com/Vovanostm/warwrit/pull/363) under the owner's request
  to implement company recovery. Integrate main149fa8e6, retaining ordinary
  request recovery, retreat applicability, current skills and both changelog
  histories. The recovery slice remains explicit FIELD↔RECOVERY, fed future
  observation, exact retry and return to the same party slot. Earlier source,
  native and CI evidence retain their recorded revisions. Protocol build, web/server types,13 focused web tests and scoped lint PASS.
  Current saved-game native PASS on1acd5063 covers37→54HP on real future fed
  ticks, lost-response/reload/exact retry with one receipt, identical restart
  readback and same-party FIELD return. Real PostgreSQL18/18 PASS. Current
  independent source/finite UI review ACCEPT; the linked PR owns required
  new-head hosted CI and live delivery state. New-head merge permission is pending. [Owning contract](docs/work-packages/WP-02.4.md#recovery-delivery-resume--2026-11-06).

### Integrate merged quality feedback into recovery verification

- 2026-11-05, `codex/company-recovery`, LOCAL integration of maincf973d35 /
  merged [PR362](https://github.com/Vovanostm/warwrit/pull/362). Preserve both
  changelog histories, the native audit reporter/artifacts, inherited35-minute
  whole-job allowance and unchanged individual scenario/quality gates. Recovery
  product source is unchanged from7b90194f; source/SQL18 and finite UI acceptance
  retain their stated scope. [Recovery owner](docs/work-packages/WP-02.4.md#explicit-recovery-assignment--2026-11-05)
  records integration review ACCEPT; new-head CI remains pending.

### Separate local observation preparation from persistence

- 2026-11-05, `codex/company-recovery`, LOCAL correction for
  [PR363](https://github.com/Vovanostm/warwrit/pull/363). CI42049872539 passed full
  bootstrap, SQL89, unit coverage and both browser journeys, then the final
  audit flagged observer cognitive complexity21 above15. Extract the complete
  bounded observation-preparation loop; retain local admission and persistence
  in the caller and prepare every draft before any write. No rule/UI change.
  Server types and real executor/routes/recruitment SQL18/18 PASS. Local
  structural diagnostic no longer flags either function; stale local coverage
  is not used as CRAP acceptance. Independent affected review ACCEPT; new-head CI pending.
  [Owning result](docs/work-packages/WP-02.4.md#explicit-recovery-assignment--2026-11-05).

### Select the company tab by its exact name in the painted journey

- 2026-11-05, `codex/company-recovery`, LOCAL correction to
  [PR363](https://github.com/Vovanostm/warwrit/pull/363). CI42044125361 passed
  bootstrap1247/99 SKIP, stress10000, SQL89, measured unit coverage and the world
  browser. The painted probe then matched both the Отряд tab and the new refresh
  button. Use exact tab names at all three existing Отряд selectors; preserve
  clicks, selected-tab assertions and journey steps. Native UI confirms two
  substring matches, one exact match and selected tab=true. Syntax/lint/format
  and independent affected readback PASS; new-head CI remains required.
  [Recovery owner](docs/work-packages/WP-02.4.md#explicit-recovery-assignment--2026-11-05).

### Preserve current fixture revisions after company observation

- 2026-11-05, `codex/company-recovery`, LOCAL test-setup correction for
  [PR363](https://github.com/Vovanostm/warwrit/pull/363). Full CI42040569966 passed
  verify1247/99 SKIP and combat stress10000, then SQL88 passed/1 failed. The old
  recruitment privacy fixture rewrote a genesis root after a lawful body
  observation advanced its persisted revision. Retain the current aggregate and
  known revision when preparing hidden variants and later hire requests; preserve
  repository scope guards and all privacy/payment/replay assertions. Gameplay
  source is unchanged. [Owning recovery result](docs/work-packages/WP-02.4.md#explicit-recovery-assignment--2026-11-05)
  records the exact result. Original failure reproduced; corrected recruitment SQL1,
  server types and scoped lint/format PASS. Independent affected readback ACCEPT; new-head CI remains pending.

### Connect treatment to explicit recovery

- 2026-11-05, `codex/company-recovery`, LOCAL work on main1121665c. Expose the
  existing FIELD↔RECOVERY assignment and lawful future fed refresh in the Company
  screen; retain exact saved retries and party membership. No implicit settlement
  healing or retroactive recovery. [Owning acceptance](docs/work-packages/WP-02.4.md#explicit-recovery-assignment--2026-11-05)
  records native saved-game PASS: no historical healing,17→20→31HP on future fed
  ticks, lost-reply/reload/exact retry, unchanged restart and same-slot FIELD return.
  Focused web9/SQL17/projection5 and types/lint PASS. First UI critique REWORK
  corrections add wound labels, exact-repeat explanation and visible refresh
  success/error; native corrected UI PASS. Source/finite day UI ACCEPT; final night readability
  and integrated CI remain pending.
- PR360 recruitment is MERGED as1121665c with explicit owner permission for final
  23aa287b, full CI42028536324/scope42032224662 PASS and clean-main readback.
  [Recruitment closeout](docs/work-packages/WP-02.2.md#merged-ordinary-recruitment--2026-11-05).

### Close the merged reproducible-launch delivery

- 2026-11-06, originating branch `codex/repro-launch176`, source MERGED through
  [PR334](https://github.com/Vovanostm/warwrit/pull/334) as bd919d1a at expected
  head adedf6c0. Owner authorized the complete spec/review/implementation/review/
  merge/update-main cycle. Issue176 CLOSED; clean main checkout fast-forwarded,
  reviewed/merged contents equal. CI42266945856 and final scope42267008090 SUCCESS,
  logs read. 1259 unit tests/98 skipped, 10000 stress battles, migration smoke/88 real SQL
  checks, both browser journeys, measured coverage/aggregation and quality audit.
  Owning playtest/wiki/checkpoint now record actual integration and limits.
  [Closeout](docs/engineering/M1_LOCAL_PLAYTEST.md#merged-launch-closeout--2026-11-06).
  Local stack stopped with volumes/active encounter retained; external-provider,
  full-M1/visual/device, hosted/backup/restore/deployment NOT_RUN; FPS NOT_MEASURED.

### Make ordinary launch reproducible in an isolated worktree

- 2026-11-06, `codex/repro-launch176`, LOCAL owner-requested #176 cycle reuses
  [PR334](https://github.com/Vovanostm/warwrit/pull/334). Root dev builds public
  workspace exports after the observed clean-install failure. Compose Dex port/
  config overrides and example realtime settings support private resources.
  The reused production guard requires DB/OIDC. A real DB shutdown exposed an
  unhandled pg idle-client event; handle it with a sanitized fixed warning so
  live200/ready503 recover to ready200. No schema/game-rule change. Spec and
  executable-source review ACCEPT. Install/migrate19/OIDC/company/equip9/supplies/
  contract/full-stop-restart/re-entry and16focused tests/server types/lint PASS.
  Runbook, playtest, identity contract, wiki and checkpoint record actual checks,
  initial failures and limits. [Owning result](docs/engineering/M1_LOCAL_PLAYTEST.md#launch-implementation-and-verification--2026-11-06).
  Ordinary travel/HUNT-02/JOIN and established realtime3577 smoke PASS; server
  stopped with the active encounter retained. Hosted CI pending; no full-M1/hosted/
  deployment acceptance.

### Require playable dependencies before production startup

- 2026-10-28, branch `codex/game-production-readiness`, published in
  [PR334](https://github.com/Vovanostm/warwrit/pull/334): the owner's
  autonomous game-completion mission includes correcting a production server
  that could start without database/identity game routes and report ready.
  `loadServerConfig` now requires nonblank DATABASE_URL and complete validated
  OIDC in production; development health-only use remains supported. No new
  dependency, migration or gameplay rule. Config/app12, package builds/server
  types, formatting/diff and an actual missing-config entry-process refusal PASS;
  independent source review ACCEPT. Real database-down/issuer journey, hosted CI
  and deployment NOT_RUN. [Configuration contract](docs/engineering/ID01-IDENTITY.md).

### Specify the isolated reproducible-launch cycle

- 2026-11-06, `codex/repro-launch176`, LOCAL specification for owner-requested
  #176 spec/review/implement/review/merge/update-main. Reserve private resources,
  reuse PR334 and define clean install, ordinary OIDC/company entry, retained-data
  restart, database readiness and encounter smoke in the
  [existing playtest contract](docs/engineering/M1_LOCAL_PLAYTEST.md#reproducible-launch-contract--176-2026-11-06).
  CURRENT_PLAN records ownership. Initial specification state was NOT_RUN; dated
  implementation results below supersede it for the affected checks.

### Integrate current main before rerunning the retreat PR

- 2026-11-06, `codex/m1-retreat-401`, LOCAL PR405 integration with main802fb89a
  after PR404 landed during the first CI. Preserve both changelog histories,
  newly adopted skills and the merged deterministic SQL fixture repair. Product
  retreat/retry code retains the native-tested behavior plus the identical-HTML
  message rendering. First audit failure remains recorded. Focused36 tests,
  web/server types PASS. Initial merged CHANGELOG formatting failed and was
  corrected; scoped format/diff/current-plan checks then PASS. Current clean
  hosted CI is required on the integrated head; no new native battle/full local
  gate for this integration. [Owning result](docs/wiki/mechanics/retreat.md#нативный-результат-401).

### Simplify the retreat feedback row after the first PR audit

- 2026-11-06, `codex/m1-retreat-401`, LOCAL follow-up in PR405. Exact-head
  CI42232438150 passed bootstrap, real PostgreSQL, stress, both browser journeys
  and measured units, then failed native audit for EncounterCommandDesk cognitive18.
  Retain the failed report. Filter the finite two-message list and render it once;
  source-only metrics are now cyclomatic2/cognitive15 (within default thresholds).
  Ten targeted tests, web types/scoped lint and exact rendered-HTML equivalence
  for nine message-presence combinations PASS. Standalone SSR attempts first
  failed root React resolution and CSS loading; the owning Vitest runner passed
  the comparison. This structural report does not replace measured current-head
  audit. Owning retreat wiki/CURRENT_PLAN retain native evidence and scope;
  second exact-head hosted CI pending. No new native battle was run for the
  HTML-equivalent change.

### Verify retreat applicability and exact recovery through the ordinary game

- 2026-11-06, `codex/m1-retreat-401`, LOCAL native recheck on1bb63f8b.
  New19-migration isolated DB; normal Dex OIDC, company/equipment/travel and
  elder wolf contract/JOIN. Off-exit retreat is disabled with actual own exit
  coordinates. Native movement to an exit enables retreat. Lose accepted reply,
  reload, wait for sender readiness and exact retry returns original receipt8;
  one command/receipt persists, current scoped pending clears. All3 actors then
  retreat alive (56HP each), six accepted actions/zero refusals, final revision12.
  Preserve first run's two deaths and old pending request. Retreat wiki and
  CURRENT_PLAN/public JSON/images record results, transient reload frame and
  corrected first-terminal file-capture error. Independent finite control checks
  score3/3/2/3/2 with no material #401 finding; overall visual acceptance remains
  BLOCKED/NOT_SCORED for missing broader scene inputs. Hosted CI pending.
  Full M1/reward and broader terminal/visual acceptance remain open. Fault proxy
  stopped; ordinary realtime restored. New full gate NOT_RUN locally; publication
  CI owns final verification.

### Gate restored-command retry until the transport can send it

- 2026-11-06, `codex/m1-retreat-401`, LOCAL step2 for #401's native retry.
  First native run passed off-exit disable, legal movement and one accepted
  retreat, then the harness clicked Retry before the reloaded sender was ready.
  The enabled control silently sent nothing; the harness stopped and subsequent
  AFK progression killed two companions. Preserve the retained encounter8169a64a
  and its first accepted receipt8. Fullscreen and inline Retry now require a
  connected sender. The existing mounted regression fails on609eb99a, then the
  corrected6files/36tests, web types/scoped lint PASS. Include an irregular
  configured-exit assertion in the retreat regression. Owning retreat wiki and
  CURRENT_PLAN record the failure and pending native recheck. New normally
  migrated DB is separate; older worlds/defeats stay retained. Full gate NOT_RUN
  at this step.

### Match the retreat button to the current side's exit cells

- 2026-11-06, `codex/m1-retreat-401`, LOCAL step1 for owner-requested #401.
  The owner-only V4/V5 tactical grant copies current-side retreatHexes; the
  additive optional protocol field stays readable when absent on older servers.
  EncounterPanel checks actor position separately from condition capability,
  disables unconfirmed/off-exit retreat and shows exit coordinates in the existing
  command feedback row. No core/replay change. The existing mounted regression
  reproduced the old enabled-button defect (1 FAIL), then5files/32tests PASS.
  Protocol build, web/server types and scoped ESLint PASS. The first reader run
  used stale protocol dist; rebuilding its owning package resolved that failure.
  CURRENT_PLAN and the [owning retreat page](docs/wiki/mechanics/retreat.md#интерфейс-постоянного-боя--2026-11-06)
  retain native legal-retreat/retry and independent critique as pending. Full gate
  NOT_RUN at this step; earlier worlds and defeats retained.

### Record the approved battle recovery merge

- 2026-11-06, `codex/m1-recovery-372-closeout`, LOCAL documentation closeout
  for the owner's “approve”. [PR402](https://github.com/Vovanostm/warwrit/pull/402)
  is MERGED as `ffaa84a5` from the agreed head `9ceb09a6` with expected-head
  protection. GitHub/origin/main and empty merged-tree diff confirm integration.
  #372 is closed and its #174 leaf checkbox updated. CURRENT_PLAN, task queue,
  M1 wiki and the [owning report](docs/engineering/evidence/command-recovery-20261028/README.md#current-battle-recovery-result--2026-11-06)
  record actual CI/merge status. Exact-head CI42208620357 and current PR scope
  PASS; preserve native/critic boundaries, both defeats and open #401/#392.
  Documentation diff/current-plan checks PASS. New gameplay/full gate NOT_RUN
  for this closeout. This follow-up documentation is local; the merged product
  and evidence remain in PR402.

### Make the wolf settlement regression use reproducible combat inputs

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL correction for
  [PR404](https://github.com/Vovanostm/warwrit/pull/404) attempt 1. Existing SQL
  scenario failed terminal evidence after its random world selected a different
  battle. The victory helper also permits hostile retreat, which V4/V5 deliberately
  leave pending. Set deterministic world/actor/item fixture IDs and assert dead
  hostiles before preserving actual settlement/replay/retry checks. Keep the
  separate pending-retreat regression and random defaults for other fixtures.
  Exact failed terminal state was unavailable. Focused real PostgreSQL 17 case
  and file-wide V8/source-mode SQL24 PASS; pending-retreat unit1 PASS. Initial
  world-ID type inference failure corrected with an explicit string parameter;
  server types/scoped lint PASS. Owned DB removed. Independent repair source
  review ACCEPT; fresh hosted checks and final-head review remain required. [Cause and verification](docs/engineering/research/AGENT_TEAM_RESEARCH.md#publication-ci-fixture-repair--2026-11-06).

### Prepare reviewed game skills for publication on current main

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL integration for
  [#403](https://github.com/Vovanostm/warwrit/issues/403). Owner explicitly requested
  “pr, review, merge”. Integrate current main `ffaa84a5`, retaining both changelog
  histories. The PR delta contains the reviewed skill instructions, discovery,
  formatting scope and prior pinned research/installation records. Applicable
  hosted checks and final integrated independent review are required before
  the authorized manual merge. Trial evidence retains its original revision and
  limitations. [Owning result](docs/engineering/research/AGENT_TEAM_RESEARCH.md#game-skill-adoption-and-forward-trials--2026-11-06).

### Adopt bounded game skills and remove stale workflow directions

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL. Owner authorized
  review/add/try with subagents. Add project-local adapted Babylon diagnosis and
  balance-eval skills with pinned provenance/licenses and host discovery links.
  Extend existing review with on-demand narrative/quest/UX checks. Narrow Colyseus
  activation, select current 2D references, preserve transparent sprite alpha,
  scope retained 3D work and replace PlayCanvas-specific inspector guidance.
  Remove stale audit bypass and nested art CLI/model recipe. Preserve parser and
  existing distinct workflows. [Adoption decisions and trials](docs/engineering/research/AGENT_TEAM_RESEARCH.md#game-skill-adoption-and-forward-trials--2026-11-06)
  records three independent task attempts, requested clarification and the actual
  eight-battle sample. Manifest, local-link, discovery, format/diff checks PASS and independent sampled
  source/diff review ACCEPT. Two first submissions accepted, third accepted after
  review-timing clarification. Product browser/SQL/release checks NOT_RUN.
  General efficiency NOT_MEASURED.

### Select game-development skill candidates against Warwrit's actual stack

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL. Owner requested a
  game/theme-specific skill search. Inspect 50 documents: 44 pinned GitHub
  artifacts from 16 repositories and six official engine/network pages; compare
  31 skills against Babylon 9.28, Colyseus 0.18, PostgreSQL canonical ownership,
  the finite playable journey and approved dark-fantasy canon/style. Recommend
  bounded Babylon 9 reference and conditional balance-eval use; identify precise
  narrative audits with unresolved licensing and reject incompatible engine,
  monetization, world-generation and studio defaults. [Survey, ratings and sources](docs/engineering/research/AGENT_TEAM_RESEARCH.md#game-development-skills-for-warwrit--2026-11-06).
  Existing Colyseus entry matches pinned upstream. Static API/manifest probes
  retain their limitations; no installation, game tests, product change, merge
  or measured effectiveness claimed. Independent source/sample review ACCEPT;
  source-count/deduplication, score arithmetic, local pointers, formatting and scoped
  diff PASS. Game tests NOT_RUN; effectiveness NOT_MEASURED.

### Install the selected property-testing skill with bounded activation

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL. Owner requested installation
  following the expanded survey. Add pinned Trail of Bits property-based-testing
  to the user Codex directory with its license and modification provenance.
  Remove unsupported effort metadata, narrow its trigger and bound refactoring,
  integration claims and severity heuristics. Retain the two existing diagnostic
  skills. Manifest/source/license/reference readback PASS; no new product test
  dependency or game-code change. Behavioral tests NOT_RUN; effectiveness
  NOT_MEASURED. [Installation result](docs/engineering/research/AGENT_TEAM_RESEARCH.md#diagnostic-skill-installation-after-survey--2026-11-06).

### Expand diagnostic skill research to 62 rated sources

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL. Owner requested at least
  50 sources and ratings after the initial comparison was too narrow. Compare
  23 skill/agent/command candidates using 38 pinned GitHub documents from 13
  repositories, 12 primary studies/reports and 12 opened Reddit discussions.
  Separate suitability scores, popularity, anecdotes and measured effects;
  downgrade the earlier generic-debugging recommendation to an optional trial.
  Property-testing adoption stays conditional: fast-check already exists, but
  the unchanged upstream manifest fails the local validator on `effort`.
  [Expanded survey, method, ratings and all sources](docs/engineering/research/AGENT_TEAM_RESEARCH.md#expanded-diagnostic-skill-survey--2026-11-06).
  No new installation, product change, paid evaluation or game tests. Actual
  effectiveness remains NOT_MEASURED. Independent source/sample review ACCEPT;
  source-count/deduplication, score arithmetic, local links, formatting and scoped
  diff PASS. These checks establish only their stated boundaries.

### Select standalone diagnostic skills after GitHub source review

- 2026-11-06, `codex/harness-diagnostic-skills`, LOCAL. Owner requested a deep
  GitHub skill comparison and installation for project error finding. Install
  pinned debugging-strategies and variant-analysis in the user's Codex skill
  directory, retaining upstream licenses/provenance. Reject conflicting repeat-check,
  size-gate and plugin-heavy alternatives; keep Warwrit's domain/browser workflows.
  [Research and acceptance](docs/engineering/research/AGENT_TEAM_RESEARCH.md#github-diagnostic-skills--2026-11-06)
  records source evidence, limitations and the next trial. Manifest validation,
  source/license/provenance/local-reference readback PASS; report formatting was
  corrected. Product source, CURRENT_PLAN and existing skills are unchanged;
  effectiveness NOT_MEASURED. No game tests required or run.

### Complete the current battle recovery boundary and retain failed exits

- 2026-11-06, `codex/m1-battle-recovery-372`, LOCAL #372 native recheck on
  product46c3b75a. Fresh19-migration isolated DB; normal OIDC company opening,
  nine equips, travel and wolf offer/JOIN. Lost accepted wait→real deadline→
  re-entry/exact retry retains one original command/receipt and one later timeout.
  HUMAN resume and an old activation with current actor/revision15 return
  UNAUTHORIZED without changing active state/counts. Current frame no longer
  shows the legacy stale-authority overlap. Native socket/storage/SQL assertions
  PASS. The exit automation then repeated46 enabled-but-refused Retreat attempts;
  no retreat passed and real AFK progression killed all3. Retain this defeat,
  the earlier defeat and the old database without reset. A local harness guard
  stops future known refusals (new gameplay guard execution NOT_RUN).
  [#401](https://github.com/Vovanostm/warwrit/issues/401) owns the separate
  retreat-applicability/actual-exit gap. Owning report, CURRENT_PLAN and M1 wiki
  distinguish recovery acceptance from failed exits. Independent finite playable
  ACCEPT at46c3b75a (2/2/3/2/2), with #401 and loss-layout #392 explicitly open;
  current Retry screenshot is marked in-flight, later HUMAN frame/JSON own
  confirmation. Final CI still pending. No new server/rule/protocol/schema change
  or full-M1 acceptance. Fault proxy stopped; normal realtime3529 restored.
  [Current evidence](docs/engineering/evidence/command-recovery-20261028/README.md#current-battle-recovery-result--2026-11-06).

### Keep pending battle feedback out of legacy authority hints

- 2026-11-06, `codex/m1-battle-recovery-372`, LOCAL fix for the actual #372
  unknown-result capture: legacy inline hints overlapped the fullscreen heading
  and falsely described a pending command as stale authority. Restrict those
  hints to inline mode and omit the stale hint while a command is pending;
  preserve the fullscreen live lane, Retry and transport/storage rules.
  Existing mounted regression failed on old source (1 failure), then recovery/
  live-lane files passed (5 tests); web types and scoped ESLint PASS.
  [Owning result](docs/engineering/evidence/command-recovery-20261028/README.md#pending-feedback-correction--2026-11-06-local)
  and M1 wiki/CURRENT_PLAN retain the pre-fix battle evidence and pending new
  native/independent acceptance. Full gate NOT_RUN at this step.

### Exercise a real lost battle reply across its deadline

- 2026-11-06, `codex/m1-battle-recovery-372`, LOCAL partial #372 evidence on
  merged product496ca5f5. Normal OIDC/travel/elder offer/JOIN led to one real
  wolf encounter. An accepted wait reply was lost; re-entry after the actual
  deadline restored the identical saved body and replayed its original receipt.
  Real SQL/socket/storage assertions passed: one manual command/receipt, no
  timeout for its completed activation, one timeout for the next expired
  activation, unchanged saved policy, cleared pending request. The author did
  not resume manual control promptly; AFK automation killed all three allies.
  Retain that defeat and the post-terminal refusal; do not claim the missing
  active-battle obsolete-activation probe or independent critique complete.
  [Owning report](docs/engineering/evidence/command-recovery-20261028/README.md#native-battle-deadline-recovery--2026-11-06-partial),
  CURRENT_PLAN and M1 wiki record the boundary. No product code or rule change;
  new game suites/full gate NOT_RUN for this evidence-only step.

### Merge ordinary command recovery and activate the battle deadline scenario

- 2026-11-06, `codex/m1-battle-recovery-372`: MERGED correction for
  [PR335](https://github.com/Vovanostm/warwrit/pull/335), merge496ca5f5 from
  reviewed head30e06f15, following the owner's explicit “merge, next - #372”.
  Fresh CI/scope and empty review-thread readback passed; the actual merged tree
  matches the verified candidate. Hosted CI42116755511 attempt2 passed bootstrap
  and measured coverage (1256 passed/98 skipped each), real PostgreSQL88,
  stress10000, both browser journeys and changed-code audit. Preserve attempt1's
  unchanged road-junction coverage timeout in the PR report. #371 is complete;
  CURRENT_PLAN activates only #372's real WebSocket/manual-vs-automatic/deadline
  scenario in the existing isolated world. That scenario is NOT_RUN at activation;
  no new combat policy, deployment or successor merge permission.

### Reconcile pending-command recovery with the current ordinary game

- 2026-11-06, `codex/m1-recovery-371`, LOCAL continuation of existing PR335 for
  owner-requested stepwise implementation (#371). Merge candidate ab7c59c7 with
  main b89f4128 and the local #369 result. Retain current care/recruitment,
  painted actual-place guards, contract facts and resolved-battle return wiring;
  preserve both changelog/wiki histories and archive the old candidate checkpoint.
  Reuse the original scoped storage/ordinary hook and paired encounter adapter,
  without changing server, rules, protocol or schema. Web types, scoped lint,
  eight focused client files/31 tests PASS. Independent source and finite playable
  critique ACCEPT at5e3dcd5c. Real committed HELP reply loss→reload→identical-body
  retry PASS: two posts/one HELP effect, total receipts2/revision2,850crowns retained.
  Conflicting-body same-ID probe rejects409 with unchanged receipt/revision counts.
  Current public native JSON and screenshot accompany the owning result; an initial
  raw-response ordering oracle was corrected without changing product code.
  Hosted CI/publication pending; real battle/deadline #372 remains NOT_RUN.
  Old worktree's publication-status WIP remains untouched.
  [Owning result](docs/engineering/evidence/command-recovery-20261028/README.md).

### Prove ordinary entry and preparation for the first real offer

- 2026-11-06, `codex/m1-entry-369`, LOCAL result for owner-requested stepwise
  implementation. Existing main b89f4128 passes #369 without product changes:
  local Dex OIDC→one company/two companions→nine equips→ten rations for40crowns→
  authentic mill-worker ACCEPT→logout/re-entry with unchanged ownership/items/costs.
  Real SQL readback: one account/company,11company receipts,one ordinary ACCEPT.
  [Playtest result](docs/engineering/M1_LOCAL_PLAYTEST.md#ordinary-entry-checked--2026-11-06)
  records invalid-selection/quantity checks, isolated resources, startup/tooling
  limitations and unexecuted full-game acceptance. Update CURRENT_PLAN and owning
  M1 wiki; keep recovery/payroll with their current owner. Next #371/PR335.
  No new tests, gameplay rule, migration, merge or deployment; documentation
  scoped format/diff and CURRENT_PLAN checks PASS; new combat/reward/recovery/full gate NOT_RUN.

### Split the remaining M1 work into bounded AI tasks

- 2026-11-05, originating branch codex/game-roadmap-20261105, LOCAL documentation
  follow-up to the owner's request for small AI development tasks.
  [AI queue](docs/engineering/PARALLEL_WAVES.md#ai-task-contract) defines one result,
  dependencies, write boundary, exclusions and direct verification per card.
  GitHub leaf issues #368–#400 are PUBLISHED / PLANNED; seven bounded existing
  entries reuse recovery/payroll/transfer/service/nickname/performance/launch.
  Keep original parent acceptance, all eight contracts/eleven scenes and source
  gates. Separate mill clues, night hunt and worker delivery without a cycle;
  split course/retraining and individual crash boundaries. Update ROADMAP,
  M1_PRODUCTION_PLAN, CURRENT_PLAN and the owning M1 wiki. No game implementation,
  agent launch, new policy, merge to main or deployment. Updated 15 parent/existing
  issues and the canonical Airtable Roadmap/M1 pointers; readback matches all
  48 issue bodies and both Airtable amendments. Dependency references/acyclicity,
  scoped format/diff, 9 added local links/anchors and CURRENT_PLAN (26/40) PASS.
  Publication continues in [PR366](https://github.com/Vovanostm/warwrit/pull/366);
  new-head hosted checks remain pending. Game/browser/SQL/visual checks NOT_RUN.
  Publication base refreshed to b6a04977 (already merged CI-only PR367);
  preserve both changelog additions. The PR delta remains documentation only.

### Reconcile the game roadmap and tasks with current implementation

- 2026-11-05, originating branch codex/game-roadmap-20261105, LOCAL planning
  at the owner's request. Replace the September ROADMAP/PARALLEL_WAVES dispatch,
  refresh CURRENT_PLAN and M1_PRODUCTION_PLAN, and update the owning M1 wiki,
  navigation and playtest status. Preserve superseded baselines in CURRENT_PLAN_HISTORY.
  Record merged atlas/markers/care/recruitment, candidate recovery/payroll,
  conflicting transfer/retry work and the remaining full-M1 scope.
  [Assessment and evidence boundary](docs/wiki/m1-spec.md#state-2026-11-05)
  distinguishes current source, earlier runtime and unexecuted acceptance.
  Task tracking PUBLISHED: 16 existing GitHub issues updated with preserved criteria/history;
  [outcome task #364](https://github.com/Vovanostm/warwrit/issues/364) created;
  canonical Airtable Roadmap/M1 index amended and M1 corrected from Planned to In Progress.
  GitHub readback matches all 16 updates. Scoped format/diff, 45 added local links
  and CURRENT_PLAN (23/40 nonempty lines) PASS. Documentation PR publication is
  tracked separately from integration. New game/browser/SQL/load/visual/full gates NOT_RUN,
  FPS/capacity NOT_MEASURED. No game-code change, merge or deployment.

### Capture browser failures before measured unit coverage

- 2026-11-05, `codex/harness-browser-phase-order`, LOCAL, owner-requested
  explore/spec/fix/review/check after repeated late delivery failures. Keep
  bootstrap first; expose capture/merge phases in the existing CI launchers,
  run browsers before measured units, then preserve world/self/painted conversion
  order and native gates. World aggregation publishes only after both passes.
  Actual-probe CLI regression, ten workflow groups, scoped types/lint/syntax/diff
  PASS after fixing local fixture setup errors. Product source, scenario deadlines,
  cleanup and default launcher behavior are retained. Local native capture and
  full suites NOT_RUN; independent final review/hosted order and savings remain
  pending. [Owning specification/result](docs/engineering/HARNESS_EVAL.md#earlier-browser-failure-feedback--2026-11-05).

### Clarify cancelled-step evidence and focus the recovery SQL consumer

- 2026-11-05, `codex/harness-quality-feedback`, LOCAL documentation correction.
  CI42044643870's browser and launcher printed PASS before GitHub cancelled
  their step; native audit remained NOT_RUN. Preserve that boundary in the
  [owning evaluation](docs/engineering/HARNESS_EVAL.md#whole-job-budget-cancellation).
  Add one existing recruitment integration scenario to focused checks for changed
  company observation/roster semantics, after PR363's genesis-root fixture mismatch.
  Product source and checks are unchanged; scoped docs format/link/diff PASS.
  The research did not run a new product scenario. Final review/CI remain pending.

### Give measured CI phases bounded whole-job headroom

- 2026-11-05, `codex/harness-quality-feedback`, LOCAL. GitHub cancelled
  CI42044643870 at the30-minute job cap during ordinary-browser execution,
  after successful bootstrap/coverage/world checks. Raise only the whole-job
  allowance to35 minutes; keep individual scenario deadlines, assertions,
  phases and native quality gates unchanged. No remaining check is claimed
  passed from the cancelled job. [Owning evidence](docs/engineering/HARNESS_EVAL.md#whole-job-budget-cancellation)
  records the exact timeout annotation and pending final-head verification.

### Remove a redundant diagnostic callback branch found by hosted audit

- 2026-11-05, `codex/harness-quality-feedback`, LOCAL correction after
  CI42039004046 passed browsers but rejected the new ready callback at CRAP30.
  The new native failure artifact identified that single finding without another
  local coverage run. Remove the author's unnecessary null fallback, preserving
  an explicit marker-presence diagnostic and all readiness/STOP conditions.
  Source-only structural inspection reports cyclomatic4/cognitive1; current-head
  measured coverage/CRAP remain pending. No counters, gates or suppressions change.
  Scoped syntax/lint/format/diff PASS. [Owning result](docs/engineering/HARNESS_EVAL.md#hosted-failure-artifact-and-source-only-complexity-correction)
  retains the failed head, actual failure-artifact acceptance and final CI limits.

### Retain failed pursuit preparation and verify reused-agent routes

- 2026-11-05, `codex/harness-quality-feedback`, LOCAL correction after integrated
  CI42032918779 failed readiness before the pursuit STOP probe. Persist the real
  accepted request before awaiting readiness and report its last API/UI predicates
  and remaining budget on timeout. Deadlines, game code and STOP oracles remain
  unchanged; the timeout cause is still unproven. Isolated native browser journey
  PASS with actual409→200; scoped syntax/lint/format/diff PASS. A reused reviewer
  also exposed an omitted checkout in its follow-up: add the route to the existing
  delegation template and verify it through warwrit-context before discovery.
  [Owning evaluation](docs/engineering/HARNESS_EVAL.md#integrated-browser-failure-and-retained-preparation-evidence)
  retains the failure, read-only routing correction, attempt-counting limitation
  and pending final-head review/CI. No general speedup or flaky-test fix claimed.

### Integrate recruitment main into quality-feedback verification

- 2026-11-05, `codex/harness-quality-feedback`, LOCAL integration of main
  `1121665c` / merged [PR360](https://github.com/Vovanostm/warwrit/pull/360)
  during support CI42030162311. Preserve both changelog histories and every
  product/checkpoint/coverage-merger byte from main. Independent initial review
  ACCEPT at `93ef169e`; its CI applies to the earlier care baseline. Current
  integrated-head review and CI remain required. [Owning evaluation](docs/engineering/HARNESS_EVAL.md#actionable-quality-audit-diagnostics--2026-11-05)
  and issue361 retain final evidence and the repeated-CI observation.

### Explain introduced quality findings and retain native audit inputs

- 2026-11-05, `codex/harness-quality-feedback`, LOCAL. Owner-requested harness
  improvement after PR360's late mixed-attribution audit required expensive
  local reproduction. CI runs one native JSON audit with unchanged exit/gates,
  prints introduced complexity/clones separately and retains allowlisted native
  JSON/stderr/revision context/final coverage for seven days. Workflow fixtures
  exercise exits0/1/2, one run, attribution and invalid reports. Nine groups and
  scoped syntax/lint/format/diff PASS; saved native-report readback PASS. Hosted
  acceptance/final review remain pending. No product change or measured general
  throughput gain. [Owning evaluation](docs/engineering/HARNESS_EVAL.md#actionable-quality-audit-diagnostics--2026-11-05),
  [issue361](https://github.com/Vovanostm/warwrit/issues/361).

### Run the coverage CLI regression from a clean checkout

- 2026-11-05, `codex/ordinary-recruitment`, LOCAL test-setup correction to
  [PR360](https://github.com/Vovanostm/warwrit/pull/360). A fresh-root replay
  reproduced ENOENT because ignored output/ was absent. Create the parent before
  the owned temporary child; clean-root regression, focused types/lint/format
  and independent readback PASS. [Owning diagnosis](docs/work-packages/WP-02.2.md#browser-measurement-audit-diagnosis--2026-11-05).
  Production merger/gameplay/counters are unchanged; new-head CI is required.

### Merge ordinary wound care into main

- 2026-11-05, originating branch `codex/game-care-delivery`, MERGED
  [PR350](https://github.com/Vovanostm/warwrit/pull/350) as `f0461180` after
  explicit owner approval for `319b901e`, full CI42020812490 and scope42024966505
  PASS. Live PR/main and clean detached local-main readback agree; its tree
  matches the checked candidate. [Care closeout](docs/work-packages/WP-02.4.md#merged-care-delivery--2026-11-05)
  retains native treatment/retry/restart evidence and partial visual limits.
  Recruitment remains a separate unmerged prerequisite for the retained save.

### Preserve declared callback identity in runtime coverage

- 2026-11-05, `codex/ordinary-recruitment`, LOCAL measurement correction after
  reproducing PR360's quality failure. Adding ordinary browser coverage changed
  inherited attribution for unchanged useCallback functions, without changing
  their metrics or hit counts. Derive anonymous callback names from their exact
  source binding, retaining counters and locations; no game/dependency/threshold
  change. [Owning diagnosis](docs/work-packages/WP-02.2.md#browser-measurement-audit-diagnosis--2026-11-05)
  retains full unit1244/SQL88/browser results, independent equality proof and the
  rejected partial Fallow upgrade. Focused CLI regression, lint/format/syntax,
  genuine-new-complexity rejection control and independent source review PASS;
  full measured re-audit PASS with zero introduced findings. All472 App function
  hits and the three zero-hit callbacks are retained. Final hosted CI is pending.

### Integrate the accepted pursuit setup fix into recruitment

- 2026-11-05, `codex/ordinary-recruitment`, LOCAL integration of care `319b901e`.
  Preserve both histories and unchanged gameplay source. CI42016253535 passed
  bootstrap, SQL/stress and both browsers, then failed the final audit. Fresh
  unit1244/98 SKIP and SQL88 PASS; their combined coverage audit has zero new
  findings. Browser measurement composition is the next diagnostic boundary,
  not a reason to change gameplay on static estimates. [Owning result](docs/work-packages/WP-02.2.md#browser-measurement-audit-diagnosis--2026-11-05).

### Integrate recruitment with the current care candidate

- 2026-11-05, `codex/ordinary-recruitment`, LOCAL integration of care `76147b2f`
  and main `9bb2d703`. Preserve both histories and the accepted focused document
  validator. Recruitment/care gameplay source is unchanged. Care's prior head
  `6967f234` passed full CI42008831586 attempt2; current integrated-head checks
  and separate exact-head merge permissions remain pending. Native hire/Join/care
  evidence retains its scope and visual limitations. [Owning continuation](docs/work-packages/WP-02.2.md#current-care-integration--2026-11-05).

### Correct the published recruitment formatting preflight

- 2026-11-05, `codex/ordinary-recruitment`, published correction to
  [PR360](https://github.com/Vovanostm/warwrit/pull/360). CI42014352340 stopped
  before product tests on RecruitmentPanel.prepareHire formatting. Apply the
  pinned formatter to its signature; command semantics and markup are unchanged.
  [Owning results](docs/work-packages/WP-02.2.md#quality-closeout-correction--2026-11-05)
  retain the failed run and current verification. No migration change.

### Complete the native recruitment and care continuation

- 2026-11-05, `codex/ordinary-recruitment`, local integration of care6967f234
  and merged main81e7931b. Native travel/inn inspection/hire/separate Join/care,
  dropped successful replies, reload/exact retries and restart PASS at3583d002.
  Each accepted command has one receipt for two identical requests. Treasury
  800→750, medical units2→1, medicine XP150→190; health17 remains unchanged.
  Independent source review and finite gameplay critique ACCEPT; care-control
  visual capture remains PARTIAL. [Owning results](docs/work-packages/WP-02.2.md#ordinary-local-recruitment--2026-11-05-owner-approved-temporary-profile)
  retain initial failures and saved-trial limits. Delayed-Join SQL3, types/lint,
  client2 and corrected migration smoke PASS. Earlier full unit1242/stress10000
  PASS; final composed clean gate and hosted CI remain pending. Care/recruitment
  are not merged; original wounded saves remain retained. Composed unit1242
  and stress10000 PASS; SQL87 passed and one stale migration suffix failed. Its
  focused corrected retry PASS. Reuse the protocol offer DTO and isolate roster
  controls. Final cohesive handler extraction, exact-scope busy recovery and
  shared scalar protocol guards pass affected source review, client4/protocol20/
  SQL3 checks, web types and scoped lint. Static diagnostics have zero introduced
  clones/hard complexity breaches; full hosted measured quality remains required.

### Preserve recruitment ownership and observed roster state

- 2026-11-05, `codex/ordinary-recruitment`, local correction after independent
  review. Recover missing offer consumption from accepted hire receipts across
  migration rollback; share local contact admission; derive roster actions from
  observations and observe successful Join. Real SQL rollback/replay/race,
  hidden-state invariance, reserve contact and capacity PASS, as do server types
  and scoped lint. Initial fixture errors and the missing Join observation are
  recorded in the [owning result](docs/work-packages/WP-02.2.md#ordinary-local-recruitment--2026-11-05-owner-approved-temporary-profile).
  Re-review removed an unsafe JSON cast of opaque legacy receipt keys; the
  rollback regression also covers such a key containing the same offer ID.
  Hire/Join persist the exact scoped request and expose retry after remount;
  focused client regression2/2 and web types PASS. Parent lint found and corrected
  two unused initial assignments. Re-review adds stale-account completion guards
  so an old reply cannot hide another company's pending retry.
  The first full gate stopped before game tests on four unused recruitment
  exports, now removed or made private; the second found two locale-dependent
  sorts, changed to compareCodeUnits. Native hire exposed missing carried-purse
  attestation; reuse the existing opening proof and keep remote wallets inaccessible.
  Native lost-hire/reload/exact retry PASS with one50-crown transfer. Reuse
  existing witnessed-death holdings facts so a dead captain cannot fill a known
  party slot. Delayed native Join exposed missing food access for a local reserve;
  include its exact co-location with company stock in stationary food evidence.
  Unit1242/stress10000 PASS; update migration smoke expectations for0019 after
  its stale-list failure. Native care and affected checks remain open; nothing is merged.

### Add ordinary local recruitment to the company loop

- 2026-11-05, originating branch `codex/ordinary-recruitment`, local change on
  `516c1eb`. Add the owner-approved finite world pool, physician at Каменный Брод,
  offer inspection with skills, aptitudes, condition and explicit no-equipment
  disclosure, 50-crown hiring and 10-crown base wage with existing qualification
  multipliers. Hiring does not add the person to the field party; Join remains a
  separate, capacity-checked action. The pool initializes on server startup and
  backfills missing offers. Focused PostgreSQL integration PASS on an isolated
  temporary database; migration structure and scoped formatting PASS. Typechecks
  last run reported protocol, area-narrowing and DTO diagnostics; those were fixed
  afterward but not rerun. Startup/runtime, native player journey, full integrated
  quality and hosted CI are NOT_RUN. The slice is local and uncommitted at entry.
  [Owning acceptance](docs/work-packages/WP-02.2.md#ordinary-local-recruitment--2026-11-05-owner-approved-temporary-profile).
  Parent continuation makes additive roster flags optional for existing callers;
  fresh protocol build and server/web types PASS. Existing unsupported-action
  coverage now uses SetAssignment because Recruit has a strict enabled payload.
  The exact roster oracle includes the new scoped flags. Both existing SQL route
  scenarios and recruitment SQL PASS after that fixture correction; scoped lint PASS after removing the unused wage-rule import.

### Reacquire expired pursuit preparation before the STOP browser probe

- 2026-11-05, `codex/game-care-delivery`, LOCAL correction after
  CI42015936183 repeated the accepted-but-expired pursuit setup failure. A live
  LAST_SEEN order had no enabled Stop and no pursuit STOP was sent. Read the
  same accepted order until its matching target/Stop is ready, or reacquire a
  lawful observed target through ordinary input if it expires. Count accepted
  expired orders inside the existing three-attempt/45s preparation budget.
  Preserve actual delayed STOP, stale-response identities, epochs and retained/
  cancelled-order assertions. Gameplay source is unchanged. Scoped syntax/lint/
  format/diff and frozen real-browser journey PASS, including actual409→200.
  Independent affected source review ACCEPT after tying UI readiness to a
  post-acceptance sequence. Current-head hosted verification remains required.
  [Owning result](docs/work-packages/WP-02.4.md#expired-pursuit-preparation-correction--2026-11-05).

### Integrate care with changed-document validation

- 2026-11-05, `codex/game-care-delivery`, LOCAL integration of main `9bb2d703`
  / merged PR358–359. Preserve both changelog histories and main's focused
  documentation validator; care gameplay source is unchanged. Existing native
  treatment/retry/restart and independent source acceptance retain their scope.
  [Care contract](docs/work-packages/WP-02.4.md#main-validation-integration--2026-11-05)
  records the current checks. CI and merge permission for the integrated head
  remain pending; the owner's earlier permission names only `6967f234`.

### Verify native care and integrate merged objective markers

- 2026-11-05, `codex/game-care-delivery`, local update to
  [PR350](https://github.com/Vovanostm/warwrit/pull/350), integrating main81e7931b.
  PR353 is MERGED as81e7931b after explicit owner permission for headb9f150ba,
  full CI42003635623 and scope42003688757 PASS; readback matches the tested tree.
  Preserve both branches' history and the accepted CI harness. Native copied-save
  travel/hire/Join/care, deliberately lost replies, exact retries and server restart
  PASS on recruitment3583d002, with one50-crown payment, one medical unit and40 XP.
  [Care result](docs/work-packages/WP-02.4.md#native-treatment-completion--2026-11-05)
  records unchanged care source, evidence and trial limits. Current integration
  CI remains pending; independent finite playable critique ACCEPT after actual
  captures/receipt readback. Care/recruitment are unmerged.

### Integrate the merged browser harness into the care candidate

- 2026-11-05, `codex/game-care-delivery`, local integration of main`92c0f534`
  / merged [PR349](https://github.com/Vovanostm/warwrit/pull/349). Resolve the
  workflow, changelog and browser conflicts, retaining both histories, shared
  readiness/STOP observations, semantic hit guards, own-tile recovery and diagnostics.
  Keep the coordinator explicit in the care checkpoint, verified by the plan check.
  Preserve care's finite native retry/acquisition and real movement assertions.
  Integrated world browser/aggregation, syntax/lint/format and independent
  source/infra ACCEPT. Unchanged care unit1240/SQL86/ordinary browser results remain
  applicable. Repeated local aggregation overflowed the audit reader's counter;
  integrated quality requires clean hosted CI. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Record changed-document CI acceptance on the current product baseline

- 2026-11-05, `codex/harness-docs-format-closeout`, LOCAL documentation receipt
  for MERGED [PR358](https://github.com/Vovanostm/warwrit/pull/358), merge `7bb8185e`.
  Independent integrated review ACCEPT and CI42010314464 PASS in23m21s on product
  main `81e7931b`, including both unit phases, SQL/stress, browsers and audit.
  The earlier17m19s run keeps its older baseline scope. The
  [owning evaluation](docs/engineering/HARNESS_EVAL.md#changed-format-implementation-receipt-and-documentation-trial)
  retains attribution limits and the separate real changed-file-formatting trial.
  [Issue357](https://github.com/Vovanostm/warwrit/issues/357) and the closeout PR own
  its final timing and executed/skipped checks. Scoped document format/link/diff
  readback PASS. No product implementation change. Comparative throughput NOT_MEASURED.

### Integrate the newly merged product baseline during harness validation

- 2026-11-05, `codex/harness-docs-format`, LOCAL integration of main `81e7931b`
  / merged [PR353](https://github.com/Vovanostm/warwrit/pull/353). The first
  harness head `34777036` passed full CI42006925023 in17m19s, but main advanced
  during that run with product changes and a changelog conflict. Preserve both
  changelog histories, all main product source and the game integrator's plan.
  The earlier CI retains its frozen-head scope; integrated CI and source review
  are required. [Owning record](docs/engineering/HARNESS_EVAL.md#product-baseline-advance-during-verification).

### Format changed documents through the existing validator in CI

- 2026-11-05, originating branch `codex/harness-docs-format`, LOCAL.
  Continued owner harness work measured about36.5s spent formatting the whole
  repository in the first95s documentation job. Reuse the existing focused
  validator for committed changed-file formatting after pinned install/shim setup.
  Pin its baseline to the tested checkout's merge base so an advanced fetched
  base does not create a new stale-base failure. Eight fixture groups verify the
  actual workflow command, detached/advanced-base handling, scoped formatter and
  missing-base rejection. Syntax/format/diff PASS. The
  [owning evaluation](docs/engineering/HARNESS_EVAL.md#changed-document-formatting-and-historical-ci-evidence--2026-11-05)
  records the corrected exit-code fixture and a separate PR353 evidence-reuse
  idea with the historical API-field limitation. Final review, full-route CI and
  hosted documentation timing remain pending. Comparative throughput NOT_MEASURED.

### Reveal accepted battle-contract destinations without charting the road

- 2026-11-05, `codex/contract-objective-markers`, published in
  [PR353](https://github.com/Vovanostm/warwrit/pull/353). Implementation of the
  owner's «Показывать метку цели, путь разведывать» decision. HUNT01–HUNT03
  ACCEPT/HELP persist the existing company QUEST_MARKER grant atomically with
  participation. Ordinary atlas reads reconcile accepted old saves. Marker-only
  editions preserve unexplored terrain and existing movement access checks.
  Affected owners are contract routes, ordinary cartography and the
  [map contract](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#accepted-hunt-objective-markers--2026-11-05).
  Two real PostgreSQL cartography checks, server types and scoped lint PASS after
  correcting the type/test-fixture errors recorded there. Native acceptance,
  label SITE input and restart PASS on a separate ordinary world. Reuse care's
  existing actionable-label CSS and explain MAP_INFORMATION_REQUIRED as exploration.
  Derived optional questMarker metadata keeps names readable at overview, including
  observed sites. Source and finite marker readability ACCEPT. Full CI42000045363 and scope
  PASS at3374894b; subsequent PR356 integration changes documentation only.
  Inherited atlas/fog art acceptance remains open under the full-game objective.
  No migration. Care PR350 at516c1eb2 remains draft with green full CI/scope.

### Record scoped-CI implementation acceptance

- 2026-11-05, originating branch `codex/harness-docs-ci-closeout`, LOCAL
  documentation receipt for MERGED [PR355](https://github.com/Vovanostm/warwrit/pull/355),
  merge `fc130c1b`. Independent review ACCEPT and full-route CI41996228132 PASS
  in21m24s, including both unit-resolution phases, SQL/stress, both browsers and
  quality audit. This dated receipt supersedes pending implementation status
  below. The existing
  [evaluation](docs/engineering/HARNESS_EVAL.md#implementation-receipt-and-documentation-trial)
  retains audit limits and the separate documentation-only hosted trial.
  [Issue354](https://github.com/Vovanostm/warwrit/issues/354) and the closeout PR
  own its execution timing, explicit skipped product checks and final acceptance.
  Scoped documentation format/link/diff readback PASS. No product implementation
  change. Comparative product throughput NOT_MEASURED.

### Scope documentation CI and stop rejected local validation early

- 2026-11-05, originating branch `codex/harness-scoped-ci`, LOCAL.
  Continued owner efficiency work with independent verification found builds/tests
  continuing after a failed cheap preflight when the plan was unchanged. Move the
  existing failure exit outside that conditional, backed by a failing-then-passing
  isolated regression. Reuse the existing changed-path classifier for pure
  documentation PR CI, with pinned install/format and harness/plan/migration checks.
  Every code/mixed/unknown change and main push keeps full verification. Preserve
  both unit-resolution boundaries. The
  [owning evaluation](docs/engineering/HARNESS_EVAL.md#scoped-ci-and-rejected-local-preflight--2026-11-05)
  records independent findings, actual timings, the repaired CI-selector fixture,
  checks and remaining limits. Seven focused fixture groups and four hook tests,
  syntax/format/diff PASS. Full-route CI, a hosted documentation-only trial and
  final review remain pending. Comparative product throughput NOT_MEASURED.

### Detect checkpoint errors before expensive product checks

- 2026-11-05, originating branch `codex/harness-early-feedback`, LOCAL.
  Continued owner review of PR350 found a documentation-only correction followed
  by another29min full gate, a failed21min optional memory query and native care
  blocked by a missing physician. Move the existing plan check from PR scope to
  the start of CI. Check committed plan edits/deletions in `orca-validate.sh` before
  format/product commands. Update existing context/delivery skills with targeted
  optional retrieval and feasible timed native scenarios. Clarify fresh local
  coverage aggregation after the observed u32 overflow. The
  [owning observation](docs/engineering/HARNESS_EVAL.md#care-delivery-bottlenecks-and-earlier-feedback--2026-11-05)
  preserves evidence, actual checks and limits. Isolated workflow fixtures,
  syntax, two skill validators and scoped formatting PASS. Independent review and
  published-head CI are pending. Comparative agent speed/quality NOT_MEASURED.

### Let the finite preparation approach arrive before pursuit

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL correction to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). CI41971533246 recorded
  positive camera STOP200, then preparation STOP409 and a stationary final UI.
  Client source requires an existing pursuit order for automatic stale retry.
  Preparation now waits for natural approach arrival and a public moving target
  within its existing 45-second budget, then requires no pursuit. Keep the
  separate positive moving STOP, later pursuit cancellation and SQL assertions.
  Scoped syntax/lint/format/diff PASS. Current real browser journey PASS with
  native409→200 cancellation and measured approach execution. Final review
  and CI are pending. The
  [owning record](docs/engineering/HARNESS_EVAL.md#finite-approach-arrival-before-pursuit)
  preserves the failed run and unobserved exact transition/rejection body.

### Share browser observations after the changed-file quality failure

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL correction to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). CI41966525264 passed both
  real browser journeys and the runtime gates, then rejected duplicated STOP
  collectors and five complexity findings. Share browser UI observations, live
  freshness checks and actual STOP status collection. Preserve readiness, native
  input and outcome requirements. Scoped lint/syntax/format/diff PASS; Fallow's
  duplicate diagnostic has no groups and the five findings are absent. Current
  real browser journey PASS with native409→200 cancellation. Regenerated
  intentional-failure diagnostics retain shared UI/native STOP200 evidence.
  Independent review and measured CI are pending.
  The [owning record](docs/engineering/HARNESS_EVAL.md#shared-browser-observations-and-quality-audit-follow-up)
  keeps the failed gate, coverage-attribution limit and successful runtime evidence.

### Wait for the required moving observation within the original budget

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL correction to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). CI41962444693 passed real
  map recovery and STOP, then a single post-STOP read contained no moving threat.
  Share the existing 45-second preparation budget across approach, STOP and public
  observation readiness, retaining failure at exhaustion and all pursuit/result
  requirements. Include actual observed group states in that failure diagnostic.
  Current local real journey PASS with successful native cancellation; scoped
  lint/syntax/format/diff PASS. The
  [owning record](docs/engineering/HARNESS_EVAL.md#moving-target-readiness-within-the-existing-preparation-budget)
  preserves the failed CI and unobserved NPC transition. Fresh final-head CI is required.

### Match native map input to the intended current target

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL correction to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). CI41957100334 awaited
  ground movement while UI reported accepted pursuit. Calculate the fresh screen
  point and semantic hit target together. Ground input excludes group/site targets;
  marker input requires the intended selector. Preserve native input, server
  oracles and deadlines. Full current browser journey PASS with actual409→200
  cancellation. A real overlap probe verified terrain input/no pursuit separately
  from its lawful422 route rejection. The earlier overstrict probe failure and a
  transient local port conflict remain in the
  [owning record](docs/engineering/HARNESS_EVAL.md#native-click-target-readiness).
  Scoped lint/syntax/format/diff PASS. Fresh final-head CI is required.

### Verify current visible tile recovery and both finite stale outcomes

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL follow-up to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). CI41950810244 exposed an
  invalid same-full-URL tile recovery oracle. Abort the currently loaded own tile
  on same-slot reentry and require its same-origin/coordinate200 plus loaded
  images, allowing current revision. Retain per-slot evidence. Adapt the game
  author's `32eb91a5` finite pursuit assertions. Separate actual409→200 cancellation
  from actual409→409 bounded rejection; the latter cannot close cancellation.
  Both real browser branches PASS in separate positive/negative runs. Preserve
  the positive SQL gate. Set command workdirs explicitly after a reviewer used
  the host's unrelated checkout. Root 167 lines / 10,077 bytes. Scoped checks and
  [owning evidence](docs/engineering/HARNESS_EVAL.md#current-tile-recovery-and-finite-stale-outcomes)
  record limitations. Fresh final source review and CI are required.

### Stabilize initial pursuit setup after the observed CI rejection

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL correction to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). CI41946278698 retained
  real native STOP200, then initial pursuit returned409. End the approach through
  the existing STOP and read current visible moving targets before pursuit.
  Preserve initial200, later exact409→200, timeouts and product rules. Capture
  the initial rejection request/status/body for diagnosis. Combined real browser
  PASS, actual stale-request diagnostic probe PASS, scoped lint/syntax/format and
  artifact path checks PASS. The exact original409 code remains unknown.
  [Owning follow-up](docs/engineering/HARNESS_EVAL.md#initial-pursuit-preparation-follow-up).

### Retain evidence for the browser CI STOP failures

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL follow-up to
  [PR349](https://github.com/Vovanostm/warwrit/pull/349). Two same-head required CI
  attempts timed out at different STOP waits. Their root cause remains unresolved.
  Preserve native input/UI and real STOP request/status diagnostics, and upload
  the existing failure/pursuit JSON with map artifacts. The original journey
  assertions and deadlines remain intact. Focused actual browser PASS, deliberate
  failure-capture probe PASS, scoped lint/syntax/format/artifact paths and diff PASS.
  The owning [CI follow-up](docs/engineering/HARNESS_EVAL.md#browser-ci-diagnostic-follow-up)
  records both failures, local observations and the initial aggregation failure
  due to missing prior migration evidence. Reuse only the finished moving-STOP
  probe delta from the game author's `e57d6e8b` / draft PR350. The combined real
  browser journey PASS, with a stricter moving precondition. Fresh combined-head
  review and CI are required.

### Apply task-quality research to the existing agent workflow

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL.
  Per owner request, update AGENTS.md and the context/review/delivery skills with
  requirement-grounded acceptance, invalid-check diagnosis, repaired-fixture
  review and explicit partial-result boundaries. Keep detailed evaluation telemetry
  on demand. [Instruction rollout](docs/engineering/HARNESS_EVAL.md#instruction-rollout--2026-11-05)
  and [issue348](https://github.com/Vovanostm/warwrit/issues/348) own scope,
  permission and delivery. Preserve CURRENT_PLAN and active game worktrees.
  Three skill validators, scoped formatting, added local links/anchors, plan and
  diff checks PASS. Root context is 166 lines / 10,039 bytes. The linked issue/PR
  owns final review, CI and merge status. Game tests NOT_RUN locally for instruction
  changes. Native reload and quality/cost effects NOT_MEASURED.

### Evaluate task quality and the evidence behind acceptance

- 2026-11-05, originating branch `codex/harness-task-quality`, LOCAL.
  Per owner request, reviewed seven additional primary materials on agent
  evaluation and developer productivity. Updated the existing research and
  [evaluation method](docs/engineering/HARNESS_EVAL.md#task-quality-assessment--2026-11-05)
  with outcome/evidence/effort separation, evaluator validation, unfinished-attempt
  accounting and qualified historical replay. Recorded an in-progress care
  observation with SQL setup failures, targeted recovery and pending browser
  acceptance. Preserved the game integrator's CURRENT_PLAN. Scoped formatting,
  added local links/anchors and diff checks PASS. The owning page records a
  pre-existing historical-link failure from a broader probe. Independent read-only
  review ACCEPT, including care log readback. Game tests NOT_RUN for this
  documentation. Comparative quality/cost
  remains NOT_MEASURED.

### Close introduced care quality findings with measured client retry

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350), after CI41970247645 passed
  both browser paths but failed quality. Separate care selection/controls and
  financial observation predicates; keep label DOM facts separate from selection
  policy. Add one client transport regression for exact pending-request reuse
  after network loss, remount and401, without a successful-treatment response.
  Fresh local measured unit1240/SQL86/migration smoke, both browser journeys,
  runtime aggregation, scoped lint/types/format and quality audit PASS. Introduced
  code/duplicate findings0, CSS advisory retained. Independent source ACCEPT.
  PR350 owns live hosted CI. Native care remains open. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Settle actual scouting before the pursuit probe

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350). CI41958320560 passed code
  and coverage, then initial pursuit returned409 without a recorded reason.
  Stop an active scouting move before target selection and refresh its real state;
  retain required pursuit200 and report any future initial rejection code.
  Local browser checkpoints PASS before the conditional refinement; later coverage
  aggregation still rejects stale prior SQL. Source ACCEPT, final lint/format/diff PASS; new-head
  hosted verification pending. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

- 2026-11-05 correction, same branch, local. CI41961030529 captured the actual
  initial422 TARGET_NOT_VISIBLE. Reacquire lawful moving targets after missing
  markers, visibility loss or stale requests, bounded to three POSTs/45s observation
  window and still requiring actual200. Frozen local browser PASS including
  STOP409→200; later SQL-coverage aggregation remains stale. Source ACCEPT and
  lint/format/diff PASS; new hosted verification pending.

- 2026-11-05 correction, same branch, local. CI41964009252 passed code/coverage
  but the auxiliary scouting STOP timed out. Wait for actual scout arrival before
  acquisition; retain the separate keyboard/pursuit STOP checks. Frozen browser,
  lint/format/diff PASS, source ACCEPT; later SQL aggregation remains stale.
  New-head hosted verification pending.

- 2026-11-05 correction, same branch, local. CI41966782146 reached the camera
  STOP with the documented manual-retry prompt. After a real stale rejection,
  retry by a fresh native keypress, at most three times, still requiring200 and
  actual stopped state; arrival after rejection cannot pass. Wait for actual
  movement progress instead of a fixed1s delay. Frozen browser/lint/format/diff
  PASS, source ACCEPT; stale local SQL aggregation and new hosted CI remain open.

### Keep care observation preparation and persistence explicit

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350). CI41954434203 passed the
  clean gate, coverage and both browser journeys, then rejected introduced code
  complexity and duplication. Prepare one local observation draft separately
  while retaining recovery-aware selection and all-drafts-before-writes. Share
  the identical account-row lock across three company routes and the STOP reply
  predicate across two browser probes. Actual PostgreSQL16checks, server types,
  scoped lint/format and observation health PASS; independent source ACCEPT.
  New-head hosted verification remains pending. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Verify the finite outcome when a refreshed pursuit STOP is stale again

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350). CI41949560552 passed the
  clean gate/coverage but its real worker invalidated both STOP attempts. Check
  exact409→200 cancellation or exact409→409 rejection with retained pursuit and
  visible error, retaining one automatic retry. Independent source ACCEPT and
  scoped lint/format and frozen-source browser PASS; later aggregation rejects
  stale prior SQL coverage, hosted CI pending. The single
  revised native HUNT02 trial retained a heavy wound but lost its sole physician,
  so care/retry remain unexecuted. Succession/return and untreated save restart
  PASS. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Select a named atlas place when its label is clicked

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350). Native HUNT03 navigation
  reproduced a label passing RMB to the ground, ending115m away. Let actionable
  labels receive the click. Native SITE/arrival/JOIN and the resolved-battle return
  passed. The existing browser probe now chooses a visible label and retains
  SITE/movement/STOP checks. Scoped lint/format/diff PASS; source review has no
  remaining finding. Native care and current-head hosted verification remain open.
  [Owning map correction](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#actionable-site-label-input-correction--2026-11-05).

### Send the stale-pursuit STOP while the target is still being chased

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350). CI41942555733 passed the
  clean gate, coverage and camera STOP, then timed out in the separate pursuit
  scenario. Install interception before starting pursuit, wait for live CHASING
  UI with enabled STOP and press Space promptly on the map. Preserve the actual
  worker epoch delay and exact409→200 assertions. The local browser phase PASS;
  its measurement merger still rejects the recorded stale prior SQL report.
  Retain existing sanitized browser diagnostics in CI artifacts. Scoped lint,
  format/diff PASS; independent source review found no defect, with runtime
  acceptance reserved for hosted CI. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Keep the browser STOP probe moving until its keyboard action

- 2026-11-05, `codex/game-care-delivery`, local correction to published draft
  [PR350](https://github.com/Vovanostm/warwrit/pull/350). CI41938162496 passed the
  full clean gate and coverage, then its short world-map movement probe timed out
  awaiting STOP after the captured company had arrived. Increase that test leg
  from26to52source pixels and require its moving/POST200 path, preserving actual
  keyboard STOP and stale-retry assertions. The local browser journey PASS after
  both corrections. Its later measurement aggregation
  FAIL on stale prior SQL coverage, preserved as a separate limit. New hosted
  verification remains pending. [Owning results](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Integrate current main into the care candidate

- 2026-11-05, `codex/game-care-delivery`, local. Integrate main `456c6c1d` /
  PR347 before care publication, retaining both changelog histories and the game
  coordinator's care checkpoint. Upstream changes affect guidance/harness only.
  Previously executed game checks retain their source scope; hosted care CI is
  pending. [Current slice](docs/engineering/CURRENT_PLAN.md).

### Let the ordinary campaign continue after the battle result

- 2026-11-05, `codex/game-care-delivery`, local. The native HUNT02 journey won
  with three survivors, but its fullscreen result blocked the contract behind it.
  Add a resolved-result return button through the existing battle presentation;
  it refreshes the authenticated journey and saved company/world. Web types,
  27 presentation checks and scoped lint PASS; independent source review ACCEPT.
  The authoring refresh unmounted the first result before the click could be
  verified. That navigation check remains pending on the next native battle.
  [Journey and limits](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Disclose actual local wounds before company care

- 2026-11-05, `codex/game-care-delivery`, local. Authenticated company reads
  prepare and persist existing scoped Observe commands for changed local own-party
  conditions. Respect movement/encounter/contact, current time, actual food and
  existing payroll qualification rules. Repeated unchanged reads keep their
  revision. The shared qualification query preserves the existing consumer rule.
  PostgreSQL executor/routes16PASS, payroll/core41PASS, types/lint/format PASS.
  A reviewer-found recovery-boundary defect was reproduced in SQL and corrected
  by reselecting subjects after time advance. Native journey and final acceptance
  remain pending. [Contract](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05),
  [wiki](docs/wiki/mechanics/wounds.md#уход-компании--локальная-реализация-2026-11-05).

### Respect personal property and container access during care

- 2026-11-05, `codex/game-care-delivery`, local. Reproduced unauthorized material
  consumption in PostgreSQL, then restricted the company doctor producer to
  company-owned medical units in COMPANY-accessible local containers. A member's
  personal stock or OWNER-only pack cannot fund this company command. Both care
  SQL scenarios, server types and scoped lint/format PASS.
  [Care contract and remaining acceptance](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Bring company medicine into ordinary commands and roster

- 2026-11-05, `codex/game-care-delivery`, local. Reuse the parked care producer,
  V2 ApplyCare payload, owner-private treatment options and Company panel on
  main`ee03f4ee`, with the owner-approved5/10practice challenges. Care uses actual
  local provider/material facts and the existing atomic economy executor.
  Types,7client/shell checks and2actual PostgreSQL care scenarios PASS. Native
  care/retry/restart and final acceptance are pending. [Owning contract](docs/work-packages/WP-02.4.md#ordinary-care-delivery-resume--2026-11-05).

### Painted campaign atlas delivered to main

- 2026-11-05, originating branch `codex/game-painted-delivery`, merged in
  [PR344](https://github.com/Vovanostm/warwrit/pull/344) as `ee03f4ee` from the
  owner-approved head `dcaf84a6`. Current-head CI41922441689, scope and post-merge
  main CI41925505728 PASS. Actual main/tree match the checked head. Ordinary
  company-private atlas, movement/STOP/reload and shared-world journeys passed.
  [Acceptance and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#painted-ordinary-atlas-merged--2026-11-05).
  This post-merge wiki/checkpoint receipt is local. Further campaign care and
  combat presentation remain active. Original saves are retained.

### Upstream guidance visibility and checkpoint ownership

- 2026-11-05, originating branch `codex/harness-effectiveness-review`, LOCAL.
  Per continued owner investigation, record PR345 adoption and shared-status
  conflicts during PR344 integration. Preserve the game integrator's CURRENT_PLAN
  block. Supporting tasks keep status in their existing owning page. Preflight
  reports locally known upstream guidance changes since the branch fork and
  drops the unrelated worktree inventory, retaining checkout/dirty visibility.
  Existing isolated Node regressions 4/4, Bash syntax, scoped lint/format and diff
  PASS. Independent frozen-head source readback found no findings at `a6890305`.
  Integrated main `ee03f4ee`, preserving its CURRENT_PLAN and both changelog entries.
  [Delivery issue346](https://github.com/Vovanostm/warwrit/issues/346) owns PR/CI/merge
  status. Native session reload, gameplay throughput
  and cost effects NOT_RUN/NOT_MEASURED.
  [Owning follow-up](docs/engineering/HARNESS_EVAL.md#rollout-and-checkpoint-ownership-follow-up--2026-11-05).

### Observed harness effectiveness

- 2026-11-05, originating branch `codex/harness-effectiveness-review`, LOCAL.
  Per owner request, compared the current publication-readiness chat with actual
  writer source and live PR344/CI. Recorded committed/player-visible map progress,
  verified removal of hidden commit checks, partial harness adoption, parent token
  telemetry, three corrected integration defects and remaining startup diagnostics.
  [Owning assessment](docs/engineering/HARNESS_EVAL.md#observed-delivery-follow-up--2026-11-05).
  Analysis is observational. Controlled efficiency/cost and whole-game acceptance
  remain unmeasured. Source/CI readback, scoped documentation formatting, current
  plan validation and diff checks PASS. Game tests NOT_RUN for this documentation.

### Preserve the green atlas while integrating current agent guidance

- 2026-11-05, `codex/game-painted-delivery`, local integration of main`e31c5a56`
  / PR345 into published [PR344](https://github.com/Vovanostm/warwrit/pull/344).
  Prior head`2a63e830` passed CI41918700198, scope and both browser journeys;
  screenshots and journey summaries are retained in CI. Resolve documentation
  conflicts, keep both histories and retain main's harness checks. Game source
  is unchanged. [Acceptance and current limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#map-only-delivery-candidate--2026-10-29).

### Give isolated Dex storage its pinned process owner

- 2026-11-05, `codex/game-painted-delivery`, local correction to published
  [PR344](https://github.com/Vovanostm/warwrit/pull/344). CI41914938844 reached
  the ordinary browser launcher, where root-owned tmpfs prevented Dex SQLite
  startup. Set that private mount's UID/GID1001 and mode0700. Matched Docker
  failure/readiness probes, shell syntax and source review PASS.
  [Current checks and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#map-only-delivery-candidate--2026-10-29).

### Keep camera types independent of authored navigation

- 2026-11-05, `codex/game-painted-delivery`, local correction to published
  [PR344](https://github.com/Vovanostm/warwrit/pull/344). CI41913320457 exposed
  a clean-build race through the camera's Pixel type. Move that unchanged type
  to the shared camera and retain the navigation re-export. Source review ACCEPT.
  Web types/compiler inputs,3camera checks and scoped lint/format PASS.
  [Checks and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#map-only-delivery-candidate--2026-10-29).

### Resolve Vite URL assets in architecture checks

- 2026-11-05, `codex/game-painted-delivery`, local correction to published
  [PR344](https://github.com/Vovanostm/warwrit/pull/344). Resolve trailing `?url`
  before normal asset lookup after CI41912100206 stopped on the paper import.
  Positive and missing-asset probes, scoped lint/format and source review PASS.
  [Current gate limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#map-only-delivery-candidate--2026-10-29).

### Close the paused painted-map integration

- 2026-11-04, `codex/game-painted-delivery` (local). Give the map's DOM,
  camera and cartography references one stable lifecycle owner. Save browser
  measurements before reload so the executed context-menu order is retained.
  The ordinary OIDC/company/map/MOVE_TO/STOP/reload journey, web types and scoped
  lint passed. The changed-file audit passed with zero introduced dead-code,
  complexity or duplication findings. Existing CSS advisories remain.
  Source committed as `d9c0f303` with normal hooks. The candidate now integrates main5c2b3cd7 and applies PR340's arrival
  revision guard to painted maps. Web/server types,15 focused tests,8 ordinary
  browser checkpoints and the integration audit passed. Independent source
  review accepted the resolved source and CI artifact step. The workflow keeps
  journey JSON and screenshots for7days. Upload execution awaits PR CI.
  Normal integration committed as `7903a587`. Its audit passed after separately
  measuring the existing observation suite7PASS. The old hook's editor-test
  failure remains recorded; isolated V8 rerun has15PASS/3timeouts.
  A second normal merge includes main`b89bed3e` / PR342 with its explicit checks
  and concise current plan, retaining both histories. Game production source
  is unchanged by that second merge, saved as`0d52c37b`. Final affected source
  review accepted CI/history integration. Ordinary editor rerun18/18PASS; V8
  failure remains recorded. Current-head hosted CI is pending.
  A separate retained preview on5228 opens a company on the painted atlas in
  the owner's browser, using a new database and preserving prior campaigns.
  The original campaign databases are preserved. [Delivery contract](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#map-only-delivery-candidate--2026-10-29).

### Focus delivery on one campaign journey

- 2026-10-30, `codex/game-painted-delivery`, local: apply the owner's delivery
  reset: one finite browser journey, at most two active worktrees, finished-step
  commits, final acceptance reviews and execution output in CI/local artifacts.
  Pause visual expansion and reuse PR334–339 rather than rebuilding their work.
  Live queue readback found all six conflicting with main5c2b3cd7; their successful
  checks precede that integration. No merge permission is inferred.
  [Current scope and next action](docs/engineering/CURRENT_PLAN.md).
  Internal pursuit moves reuse their already locked observation, avoiding a
  second state settlement; submitted revisions and core guards are unchanged.
  Server types/lint, actual PostgreSQL pursuit6/6 and world/ordinary browser
  journeys PASS. Source-checked Vite measurement uses the module runner.
  First normal commit refused one unused export (removed); its V8 run failed
  three files, whose same23checks then passed alone. Coverage mode now uses one
  worker with unchanged tests/deadlines; ordinary mode retains two. The next
  hook has no failed test files; audit retained one map-component finding.
  Route presentation and cartography refresh now have separate owners. Static
  paper import avoids a measured Vite dev source-map shift from multiline
  new-URL rewriting. Position probe, web types/lint and current ordinary
  browser PASS; normal audit/commit pending.

### Keep atlas authoring separate from private game origins

- 2026-10-30, `codex/game-painted-delivery`, local: restore `dev:map` and the
  legacy-control CI journey on dedicated loopback5326, with no campaign API
  proxy. Private5338/5228 file guards remain intact. Captured authoring process
  joins owned cleanup/readiness and actual coverage. Full world journey now
  PASS, including real pursuit/STOP409→200 and legacy controls, zero pageerrors;
  347+2current runtime scripts merged with currentSQL82/migration evidence.
  Infrastructure/driver source ACCEPT; syntax/lint PASS. [Result and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#full-world-journey-and-authoring-origin-separation--2026-10-30).
  Current ordinary browser8checkpoints/zero pageerrors/313actual scripts also PASS.
  Normal audit/commit/PR and new main5c2b3cd7 integration pending.
  No main merge/deploy/paid/Orca.

### Validate STOP before its own arrival settlement

- 2026-10-30, `codex/game-painted-delivery`, local: remove STOP's unnecessary
  cartography/state pre-read that could settle arrival and self-reject its valid
  revision. Core checks, ownership/pursuit token, replay and atomic cancellation
  remain. Independent source ACCEPT; actual exact-arrival regression PASS,
  current measured SQL82PASS and migration smoke PASS; types/lint PASS.
  Driver fresh-marker/STOP synchronization and actual response diagnostics
  source ACCEPT; latest browser/audit/commit/PR pending. [Owning result](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#stop-arrival-boundary-correction--2026-10-30).
  This source delta remains in delivery candidate; parent transfer pending.
  No main merge, deployment, paid provisioning or Orca.

### Закрепить выбранную камеру и сетку боя в геймдизайне

- 2026-10-30, ветка `codex/game-painted-map`, local: владелец повторно выбрал
  кадр высотной пробы и уточнил, что FoV означает перспективу камеры.
  В существующем [владельце боя](docs/wiki/battlefield-test-maps.md#камера-сетка-и-высоты--решение-владельца-2026-10-30)
  закреплены ортографические «ровные ряды», тонкая сетка на поверхности,
  выраженные уступы, подписи уровня/перепада и проверяемая приёмка переноса.
  Vision ссылается на этот единственный подробный контракт; прежние решения
  сохранены с датированной поправкой. Открытый бой пока не соответствует
  эталону; перенос и игровая приёмка NOT_RUN. Только документация,
  игровых/SQL проверок для неё не запускали; main merge/deploy не выполнялись.

### Preserve one observation time across concurrent world updates

- 2026-10-30, branch `codex/game-painted-delivery`, local: fix actual world-lab
  visit500 caused by loading a newly committed NPC plan after sampling own time.
  Capture NPC/other-player inputs first; retain one own timestamp, STOP ordering
  and fixed-past rejection. Independent source ACCEPT, actual separate-pool
  regression1PASS, complete measured SQL81PASS and migration smoke PASS; server
  types/scoped lint PASS after removing the unused wage-rule import. Retain earlier failed wrapper and browser attempts;
  current browser/normal audit/commit/PR pending. [Owning correction](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#shared-observation-clock-correction--2026-10-30).
  Source correction mirrored into the unfinished parent combat tree; original
  databases preserved. No main merge, deployment, paid provisioning or Orca.

### Preserve legacy navigation startup warmup

- 2026-10-30, branch `codex/game-painted-delivery`, local correction: deleting
  the unused field binding also removed its original cache warmup. Serialized
  measurement still timed out4early cases; actual probe1919.78ms cold vs0.0027ms
  cached. Restore the same startup call without the unused binding, retaining
  the shared field owner and all command/coordinate rules. Same6previously timed
  out SQL cases now V8PASS with the unchanged5000ms deadline; complete80rerun
  active, previous full wrapper remainsFAIL. [Correction/evidence](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#integrated-gate-and-measurement-resource-correction--2026-10-30).
  No quality baseline/timeout change, commit/main merge/deployment yet.

### Validate the painted-map candidate and isolate measured SQL files

- 2026-10-30, branch `codex/game-painted-delivery`, local: current verify1229/90SKIP
  and combat stress10000 PASS. Measured SQL78PASS/2timeouts kept full bootstrap
  FAIL; same2cases under V8 passed in isolation. Coverage mode now serializes
  test files while preserving5000ms deadlines and each scenario's competing
  connections; independent source ACCEPT, full80case rerun active. Browser
  driver belongs to root tools (`scripts/world-map/painted-game.browser.mjs`),
  with existing root dev dependency. No new dependency or audit/timeout weakening.
  [Actual checks and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#integrated-gate-and-measurement-resource-correction--2026-10-30).
  Current runtime/quality closeout and normal commit/PR pending. No main merge,
  deploy, paid provisioning or Orca activation.

### Prepare an independent painted-map delivery

- 2026-10-29, branch `codex/game-painted-delivery`, local: preserve unfinished
  combat in its source tree and prepare the accepted ordinary painted map as
  one cohesive candidate. Reconcile fog974a87e1 with current main48d8a2ae and
  accepted map refinements; retain old company saves and existing stands.
  Add an isolated ordinary-game browser/Node measurement path to PR CI, using
  actual OIDC, commands and scoped tiles. Current1003unit/72SKIP, web/server
  types/scoped lint and strict ordinary browser8checkpoints PASS;304actual runtime
  scripts merged, pageerrors0. Infrastructure source ACCEPT; retained failed
  setup/script attempts recorded. Normal audit/commit/current clean gate pending;
  no audit suppression or threshold change.
  [Delivery boundary and checks](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#map-only-delivery-candidate--2026-10-29).
  Combat remains locally REJECT/BLOCKED, documented in its existing owner page;
  earlier combined-branch entries below describe that separate source history.
  No main merge, deployment, paid provisioning or Orca activation.

### Accept the painted map and exercise the ordinary battle-to-payment path

- 2026-10-29, branch `codex/game-painted-map`, local integration under the owner
  map/combat/wiki request. Full repeated map visual ACCEPT (all applicable2),
  unchangedv6 geography. Share immutable navigation field to remove duplicate
  compilation; same5s instrumented ordinary case and all15world SQL checks PASS.
  Restore observed female identity in ordinary combat, add matching spear art,
  preserve XYWH bounds and correct automatic camera framing. Bridge source
  ACCEPT;20focused combat checks/2actualPG company tests and latest18framing
  checks/types PASS. One ordinary HUNT02 now reaches round5victory, physical
  trophy,80crown payment and reload880 with3survivors. Fresh combat art/captures
  await full visual acceptance; required height/largecreature cases pending.
  [Map result](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#painted-map-acceptance-and-ordinary-combat-handoff--2026-10-29)
  and [battle result/limits](docs/wiki/battlefield-test-maps.md#ordinary-battle-integration-checkpoint--2026-10-29).
  Prior failed/blocked passes and QA losses preserved. Normal audit/commit/PR,
  final current clean gate pending; no main merge/deploy/paid/Orca activation.

### Exercise and refine the ordinary painted-map journey

- 2026-10-29, branch `codex/game-painted-map`, local: explicit owner-approved
  fixture login enabled normal company/travel/STOP/arrival/reload/place checks
  and controlled API restart with exact accepted-goal recovery. Fix tile-edge404,
  shared known bounds and own-marker click interception;42336cell/14m pixel
  comparison PASS. First full visual REJECT for square fog edges; inward-only
  cached reveal and privacy invariant added, current visual acceptance pending.
  Corrected clean bootstrap1228/stress10000/actualPG80 PASS predates the later
  UI refinements. Extra instrumented runs have retained timeouts, quality audit
  still FAIL, no bypass/commit/PR. [Detailed result and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#native-ordinary-journey-and-refinement--2026-10-29).
  M1§17 and local playtest now distinguish current gaps, separate open PRs and
  actual ordinary controls from historical claims/reset instructions. No main
  merge/deployment/paid/Orca activation.

### Integrate painted map with ordinary company authentication

- 2026-10-29, branch `codex/game-painted-map`, local source implementation,
  player acceptance pending. Reuse v6 plus existing cartography in the ordinary
  shell and one server-selected atlas world; keep legacy saves/routes unchanged.
  Private scoped raster/knowledge, exact retry and mill alias authority tested
  with actual PostgreSQL1 PASS; source reviews ACCEPT after six client fixes
  and one backend bypass fix. Types/lint and relevant9/30 checks PASS.
  [Results, failures and limits](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#ordinary-integration-checkpoint--2026-10-29).
  Unified existing vision/map/fog/combat/quest wiki owners. Native login awaits
  explicit fixture permission after auto-review rejection; no visual/game
  completion, PR/main merge/deployment.

### Activate painted atlas in ordinary game

- 2026-10-29, branch `codex/game-painted-map`, local integration under owner's
  map/combat/wiki request. Reuse current main's v6/roads and existing local fog
  implementation, preserving both branch histories.
  [Active result boundary](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#ordinary-game-painted-map-activation--2026-10-29):
  ordinary login/company/map/move/reload, one region/cartography owner, old
  coordinates/routes retained. Implementation and acceptance pending; no main
  merge, publication or deployment yet.

### Authoritative company cartography in the shared-world lab

- 2026-10-28, branch `codex/world-map-fog-design`, local implementation:
  owner requested implementation with subagents. Added migration0018 for frozen
  chart editions/grants, company exploration chunks, place observations and
  progression cursors. Server sight uses authored terrain and a provisional
  immutable light/weather profile. HTTP/realtime omit hidden groups; movement
  rejects unknown routes uniformly and explicit reachable entry records visits.
  The world client loads authenticated, byte-masked PNG tiles and lawful sites;
  its Vite origin denies private source/raw artwork. Unknown terrain has an
  opaque non-geographic surface; chart knowledge, exploration and live sight
  remain distinct. [Owning result](docs/wiki/world/fog-of-war.md#серверная-реализация-стенда--2026-10-28).
  Clean verify1222/stress10000/migration smoke PASS; full SQL78 PASS and the
  one outdated migration-list case fixed and separately PASS. Native privacy,
  movement/visit/input/session and real API recovery PASS. Third full visual
  ACCEPT (eight criteria2); initial source/privacy review ACCEPT. Final quality
  refactor: isolated SQL10/native9 + actual restart, related1007/71 skipped,
  types/lint/format and unchanged source-matched audit PASS. Bounded source
  readback found no concrete defect; no thresholds or suppressions changed.
  Local source commit `a2388f57`, normal hook/audit PASS without bypass.
  Existing persistent lab data retained. No merchant pricing/payment UI,
  production rollout, PR/merge, Orca or automation activation; load/fun NOT_MEASURED.

### Personal cartographic persistence proposal

- 2026-10-28, branch `codex/world-map-fog-design`, local documentation:
  owner confirmed visit-based place discovery and asked how personal map/fog
  knowledge should persist. [Owning proposal](docs/wiki/world/fog-of-war.md#предлагаемое-хранение--postgresql-и-знание-компании)
  specifies one shared world, company-scoped immutable map grants, sparse
  exploration bitmaps, observed/visited-place evidence and region revisions.
  Live FOV remains server-derived; purchases preserve their actual information
  coverage. Reviewed current PostgreSQL/world knowledge seams; no schema/runtime
  mutation. Markdown format/local links/new anchor/scoped diff PASS;
  SQL/game/browser/load NOT_RUN/NOT_MEASURED.

### Merchant chart content correction

- 2026-10-28, branch `codex/world-map-fog-design`, local documentation:
  corrected the author's mistaken city-street-plan interpretation. Owner means
  merchant maps with different information coverage: a whole region, cities
  only, one location or another stated subset, all enriching the company atlas.
  [Owning rule](docs/wiki/world/fog-of-war.md#карты-городов-мест-и-квестовые-наводки--решение-владельца-2026-10-28)
  now requires per-map content/coverage grants rather than region IDs alone.
  Wiki only; Markdown format/local links/scoped diff PASS. Runtime/purchasing
  unchanged; game/browser/SQL NOT_RUN.

### City/place charts and quest location clues

- 2026-10-28, branch `codex/world-map-fog-design`, local wiki update: owner
  added city and individual-place maps, and distinguished explicit quest marks
  from approximate verbal directions without a map point. The [owning rule](docs/wiki/world/fog-of-war.md#карты-городов-мест-и-квестовые-наводки--решение-владельца-2026-10-28)
  and quest wiki preserve chart coverage and live-visibility boundaries; verbal
  clues do not automatically gain a search area or hidden coordinate payload.
  Documentation only; Markdown format/local links/new anchors/scoped diff PASS. Game/browser/SQL
  NOT_RUN; runtime and existing quest cards unchanged.

### Company home-region atlas

- 2026-10-28, branch `codex/world-map-fog-design`, local: owner clarified that
  a company starts with its home-region chart only. Further regional maps must
  be acquired or land explored personally. Updated the [owning specification](docs/wiki/world/fog-of-war.md),
  example09 labels and chart projection, excluding towns of unacquired regions.
  Map ownership, personal exploration and live observation stay separate;
  economic/server implementation and prices remain outside this design correction.
  Seven model cases/types/lint/format,20 native states and source-checked audit
  PASS; affected example09 visual ACCEPT (four criteria2). Independent input
  replay and production regional-map purchasing/privacy NOT_RUN.

### Fog of war design and examples

- 2026-10-27, branch `codex/world-map-fog-design`, local: owner requested a
  specification and ten visual/code examples for authoritative sight, public map
  knowledge and gradual exploration. Added an isolated synthetic before/after
  gallery with real optical examples, remembered terrain, last-seen pursuit,
  approximate rumours, overview and paired-hidden-world projection. The
  [owning specification](docs/wiki/world/fog-of-war.md) records game references,
  current source seams, authenticated map assets, transport/route privacy and
  server implementation acceptance. Six model cases, types/lint/architecture,20
  native states, metadata/keyboard/1050 and source-checked audit PASS. First visual
  REJECT fixed source/age and terrain cues; full repeat ACCEPT, four criteria2.
  No production server/core/SQL or
  public-map behavior changes; server fog/load/fun NOT_RUN/NOT_MEASURED.

### Networked atlas merged

- 2026-10-27, branch `codex/world-map-mmo-design`, merged in
  [PR330](https://github.com/Vovanostm/warwrit/pull/330) as `5ecb4eb3` from
  expected head `74e4a584`. Includes the networked lab, observed pursuit,
  icons/labels, own camera and migrations0015–0017. Independent exact-head
  integration/infrastructure ACCEPT; CI40557403570 and latest scope40560485057
  SUCCESS, no blocking reviews/threads. Merged/checked trees match; local main
  and origin/main read back at `5ecb4eb3`, primary WIP preserved. CI fixed missing
  SQL/browser measurements without changing thresholds; first failed run retained
  below. Earlier local/pending source statuses are superseded by this delivery.
  This documentation readback is local; no deployment/automation.
  [Owning result](docs/wiki/world/map.md#слияние-сетевого-атласа--2026-10-27).

### Gameplay-focused agent harness

- 2026-11-04, originating branch `codex/gameplay-focused-harness`, PUBLISHED. Per owner
  research follow-up, trim always-loaded rules/role prerequisites, attach gameplay
  completion to the existing contract's observed player actions and next failing
  step, and keep evaluation replay optional. Existing local validation now exposes
  failed diagnostics and an exact rerun command while retaining nonzero status/logs.
  Correct source interpretation and stale audit-on-commit advice. Preserve the
  prior checkpoint with PR342's actual merge/CI receipt. Affected AGENTS, roles,
  context/domain/delivery skills, local checker/fixture and owning process docs.
  [Research and application](docs/engineering/research/AGENT_TEAM_RESEARCH.md#research-correction-and-application--2026-11-04).
  Shell routing/stop/scope/failure-feedback fixtures, Node 3/3, syntax/format,
  role TOML, links/anchors and diff PASS. Final independent source review ACCEPT.
  [Delivery issue343](https://github.com/Vovanostm/warwrit/issues/343) tracks PR/CI/merge.
  First PR CI failed archive formatting. Corrected the file and checked every
  changed path. Fresh full CI required. Gameplay/adherence/cost benefit
  NOT_RUN/NOT_MEASURED.

### Agent context and commit-hook cleanup

- 2026-11-04, originating branch `codex/agent-harness-cleanup`, PUBLISHED. Per owner
  request, analyzed the publication-readiness chat and removed automatic test,
  coverage and runtime-report processing from step commits. Local Git hooks check
  staged whitespace; clean PR CI owns the existing measured quality gates.
  Removed the duplicate Claude audit script/hook and automatic remote inventory
  on session start. Consolidated AGENTS, scoped context/delivery guidance and
  moved superseded CURRENT_PLAN entries into dated history with repaired links.
  Recorded the mission's finite journey, two active writing worktrees and final
  review correction. [Owning findings and limits](docs/engineering/AGENT_TEAM_HISTORY.md#harness-cleanup--2026-11-04).
  Hook/startup regressions 3/3, scoped ESLint/format/syntax, plan, archive retention,
  new links and diff checks PASS. Final independent source review ACCEPT.
  Owner follow-up authorizes review, publication, merge and local main update.
  Re-review corrected the obsolete commit-time runtime-coverage recipe and current
  Vitest/Orca comments. Hook regressions and focused checks pass again. Final
  affected review ACCEPT. [Delivery issue341](https://github.com/Vovanostm/warwrit/issues/341).
  Published [PR342](https://github.com/Vovanostm/warwrit/pull/342); its live checks and merge receipt
  establish remote delivery. Actual token/time/error savings NOT_MEASURED.

### Local company entry and actual Place navigation

- 2026-10-30, branch `codex/local-entry-and-current-place`, LOCAL: per owner
  requests, add four development/loopback-only quick-login slots with separate
  persistent companies and bind **Место** to actual stationary presence instead
  of remote map selection. Reuse ordinary session rotation and company creation;
  close building visits on departure, keep remote selection on travel and avoid
  raw coordinate labels. Affected paths: server config/auth, web SignIn/App/
  GameShell, focused tests and [local instructions](docs/engineering/LOCAL_DEVELOPMENT.md#quick-company-entry-and-current-place).
  Scope excludes unpublished painted-map/combat WIP and migrations. Owner's
  «pr, review, merge» authorizes this bounded delivery after review/green checks;
  initial exact-main types/lint/focused17 and normal hook PASS at0b9e71ac.
  Independent review found old-place display during arrival projection lag;
  require matching party/movement revisions and retry world refresh, sharing
  the confirmed boundary with ambience/observations. Correction types/lint and
  UI/contract8 PASS; independent final source ACCEPT and normal correction
  hook PASS atd559e283, no introduced findings. PR/clean-checkout CI/merge pending;
  no bypass/deploy.

### Restore exact ordinary and encounter requests after reload

- 2026-10-28, branch `codex/game-command-recovery`, local: the owner's
  autonomous game-completion mission includes keeping uncertain commands
  recoverable across page reload. Account/company-scoped ordinary attempts and
  additional encounter-scoped attempts persist before send, retain unknown/auth
  outcomes and clear only the matching terminal response. Storage failures block
  unsafe sends; scope/unmount generations fence late responses. An independent
  source finding corrected an unreachable encounter disposer and gained a mounted
  regression. Focused8 files/31 tests, web types/lint/format PASS; source ACCEPT
  before quality rework. Normal commit audit FAILED new callback complexity and
  storage clones; corrected with one scoped lifecycle hook/shared storage owner.
  Final focused6 files/17 tests with fresh V8, lint/types/format/diff and normal
  pnpm check:changes PASS; independent post-extraction source ACCEPT, no bypass.
  Actual local OIDC/two-company HELP response-loss/reload/retry and PostgreSQL
  unchanged receipt/revision/count PASS. New real battle/WebSocket loss, full
  day/night visual acceptance and full M1 NOT_RUN. No protocol/server/migration
  or finance change. [Journey, screenshots and limits](docs/engineering/evidence/command-recovery-20261028/README.md).

### Road diagnostics publication activation

- 2026-10-28, branch `codex/map-road-diagnostics`, published in
  [PR333](https://github.com/Vovanostm/warwrit/pull/333), head `2a89ee58`:
  owner authorizes «ok, pr, merge» for the current diagnostic overlay, two
  corridor regressions, concise map-art skill and source-grounded explanation.
  Diagnostic code remains `dea28641`; prior local/visual checks retained;
  independent source ACCEPT applies to the initial published head. Scope40703225664
  PASS; CI40703225465 bootstrap PASS, coverage failed a5000ms negative-test timeout.
  Test-only correction cuts one actual road edge in a copied compiled field instead
  of rebuilding the full atlas in the test; assertions and timeout retained. Focused
  V8 coverage3 PASS, test bodies37ms; independent correction SOURCE ACCEPT,
  new CI required before merge.
  Field/road speed values and pathfinding behavior remain unchanged. Retain worktree;
  no deployment. This publication-status readback is local.
  [Publication contract](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#road-diagnostics-pr-activation--2026-10-28).

### Explain the Bereznyak field shortcut

- 2026-10-28, branch `codex/map-road-navigation`, local diagnostic: reproduce
  the owner's screenshot route using approximate landmark coordinates. Actual
  plan comparison gives929m/797s vs1264m/830s via the northern road/trail.
  Record current speed/classification assumptions and coordinate limits in the
  [owning map result](docs/wiki/world/map.md#срез-через-поле-от-березняка--проверка-2026-10-28).
  No pathfinding/balance change or new runtime acceptance; game/browser/SQL NOT_RUN.

### Inspect declared road continuity on the atlas

- 2026-10-28, branch `codex/map-road-navigation`, local: owner activates the
  first proposed diagnostic cycle and prioritizes agent freedom over excess
  instructions. The optional map-lab overlay shows the actual137 road nodes
  and140 road edges; checks the two repaired corridors separately from grid
  bypasses and alternate roads; names missing anchors/disconnections. Ordinary
  dead ends remain allowed. `pnpm test:map` includes the negative continuity
  regression and DOM toggle; art skill replaces its fixed recipe with a concise
  synchronized-result requirement. No movement/server/plan/dependency changes.
  Map23/types/lint and author native toggle/Space/day-night/zoom/arrival PASS;
  code `dea28641`, normal commit hook/audit PASS; independent visual ACCEPT,
  five applicable scores2 after supplying missing paired comparisons/references.
  Initial test exposed an alternate-road bypass
  and led to corridor-scoped checks; detached DOM fixture corrected before PASS.
  Independent native replay/full game/SQL gates NOT_RUN; local lab-only delivery.
  [Owning result](docs/wiki/world/map.md#диагностика-дорожных-соединений--2026-10-28).

### Map improvement source research

- 2026-10-28, branch `codex/map-road-navigation`, local proposal: owner asks
  for more useful web/GitHub examples. Record pinned Tiled, Azgaar and
  PathFinding.js source comparisons plus Red Blob guidance in the
  [owning map research](docs/wiki/world/map.md#примеры-из-github-и-веба-для-следующего-улучшения-карты--2026-10-28).
  Recommend road-subgraph checks and extending existing geometry overlays;
  retain current cost-aware routing. No code, skill or dependency changes;
  foreign tests/runtime/benchmarks NOT_RUN/NOT_MEASURED. No publication.
  Scoped formatting, research links and plan check PASS after initial table reformat.

### Map art updates require regenerated navigation

- 2026-10-28, branch `codex/map-road-navigation`, local: owner requires zones
  and paths regenerated after every map update. Extend
  [warwrit-art](.agents/skills/warwrit-art/SKILL.md#every-map-revision-rebuild-zones-and-navigation)
  with zone/road synchronization, navigation-field rebuild, fresh route and
  browser checks, and combined art/geometry critique evidence. Image-only delivery
  cannot close a map revision. Preserve shared geometry, frozen accepted plans
  and runtime permissions. Instruction-only change; game/browser tests NOT_RUN.
  Skill schema, scoped formatting, local link targets and plan checks PASS;
  initial plan check required explicit coordinator naming, corrected before commit.

### Atlas road nodes follow the repaired painting

- 2026-10-28, branch `codex/map-road-navigation`, merged2026-10-28 as
  `caee351b` in
  [PR332](https://github.com/Vovanostm/warwrit/pull/332): owner asks whether
  road nodes and pathfinding were rebuilt and requests retaining the worktree.
  Reproduced missing road surfaces at both repaired links and the old eastern
  shortcut across a field. Trace corrected polygons and graph stations in the
  shared atlas source; both labs and the server rebuild their compiled field
  from it. Existing algorithms/profiles and accepted-plan timing remain.
  Two public regressions FAIL before correction; atlas5/exact-free22/map20,
  types/build/lint/format and author native two-road journeys now PASS.
  Accepted plans retain timing; only new plans use rebuilt geometry. Independent
  absolute playable ACCEPT at `a7bc171f`, six applicable scores2. The commit hook
  reported a suppressed related-test failure; exact standalone rerun/coverage
  PASS739/66 skipped without code changes. Normal audit PASS; scope40676883890
  PASS; CI40676883813 verify1206/stress PASS but SQL73/74 failed one bow/terminal
  scenario. Its test now handles the same required successor choice as adjacent
  cases via real leadership API, retaining non-null terminal/idempotency assertions.
  Actual isolated PG1 PASS/23 skipped; independent correction SOURCE ACCEPT,
  optional branch execution unproven. Final CI40680047382 PASS: verify/coverage1206
  (84 skipped in unit runs), stress10000, migration smoke, all74 real SQL cases,
  actual browser journeys and audit; final scope40681842613 PASS. Expected head
  `52bd7825` merged normally; live PR/main read back and merge tree matches the
  tested tree. Combat production rules and gate thresholds remain unchanged.
  This post-merge documentation readback is local; worktree retained by owner.
  [Owning contract](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md#road-navigation-amendment--2026-10-28).

### Painted atlas road continuity

- 2026-10-28, branch `codex/map-road-continuity`, merged2026-10-28 as
  `2ef8bfef` in
  [PR331](https://github.com/Vovanostm/warwrit/pull/331): owner reported two
  roads terminating against ploughed fields. Add `atlas-v6.png` with local
  imagegen repairs connecting the southern forest road to Tikhaya's junction
  and Brod's eastern approach to its village lane. Both lab consumers now use
  v6; v5/history retained. Exact prompts, crop/blend geometry and a road-tracing
  acceptance rule accompany the image. Movement/terrain/SQL remain unchanged.
  Map20/types and author browser day/night/zoom/overview/arrival PASS after
  building initially missing protocol/testkit outputs. Independent visual ACCEPT
  at `27b989bc`, six applicable scores2; normal commit hook/audit PASS with a
  syntactic attribution warning. PNG4608×3072; no changed pixel outside the two
  repair bounds. Initial scope check required the coordinator label and tracked
  contract link; corrected without changing art/code. Final CI40665712843 and
  scope40665746964 PASS; expected-head merge/main readback confirmed. This
  post-merge status correction is local in the clean worktree; the app blocks
  primary-checkout archival. Test server stopped and evidence preserved.
  [Result](docs/wiki/world/map.md#исправление-обрывов-дорог--2026-10-28).

### Networked atlas CI measurements

- 2026-10-27, branch `codex/world-map-mmo-design`, local correction to
  [PR330](https://github.com/Vovanostm/warwrit/pull/330): CI40549906440 passed
  bootstrap/stress/SQL and unit coverage but its audit had no SQL/browser evidence.
  Add same-run coverage to the existing SQL execution, real Chromium/server
  journeys and guarded source-matched report merging. Pin Playwright1.64.1 as
  development tooling; preserve all thresholds and default migration behavior.
  Instrumented migration smoke/SQL74, unit1204, real six-phase browser journey,
  source-checked merge and unchanged audit PASS locally. Driver waits for the
  accepted order's rendered snapshot, specific visit interruption and retained SDK
  session on reconnect. Unique runtime directories and waited child cleanup retain
  prior evidence without reusing it. Source concerns closed; provisional independent
  infrastructure ACCEPT, exact-head/hosted CI pending.
  [Owning delivery](docs/wiki/world/map.md#поставка-сетевого-атласа--2026-10-27).

### Networked atlas PR integration

- 2026-10-27, branch `codex/world-map-mmo-design`, local: owner authorized
  “pr, merge” for the current map branch. Integrated main `e4876962` (mill PR329),
  preserving both changelogs, the mill entry points and map tooling. Resolved
  only documentation conflicts; frozen-lockfile installation PASS. Scope includes
  the networked lab, pursuit, icons/labels and own-party camera, migrations0015–0017.
  Existing local source/visual/native/SQL results remain bounded to their records;
  final integration review and hosted CI pending. No deployment/automation.
  [Delivery contract](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md).

### Own-party follow camera

- 2026-10-27, branch `codex/world-map-mmo-design`, local: owner requested
  continued map improvements after icons. Added optional own-party camera follow,
  preserving zoom on follow/Center-own. Drag, WASD and overview release follow;
  wheel zoom retains it. Camera samples the same bounded rendered position as
  the marker; sessions reset the toggle. Fixed focused-checkbox WASD suppression
  in the shared input guard while retaining native Space and text/dialog guards.
  Map20/types, scoped lint/format and24 native + seven supplemental checks PASS.
  The initial legacy pan probe was at a fully fitted map; corrected zoomed probe
  confirms pan, checkbox Space and text-input isolation. Day/night and60 actual
  moving frames captured. Source review closed its finding; independent visual
  ACCEPT and normal hook/audit PASS at `5dac02c7`. First audit required fresh measurements for two
  retained UI branches; actual STOP409→retry200 and visit network recovery now
  PASS (four checks), without threshold/source changes for the audit.
  Independent native replay NOT_RUN; human preference NOT_MEASURED.
  Server/core/protocol and game rules unchanged.
  [Owning result](docs/wiki/world/map.md#камера-за-своим-отрядом--2026-10-27).

### Readable world-map icons

- 2026-10-27, branch `codex/world-map-mmo-design`, local: owner requested
  professional map icons. Replaced geometric party/place marks with24 SVG
  silhouettes for player companies, patrols, threats and34 existing POIs; nearby
  keys use the same mapping. Reused the established Game Icons family with pinned
  provenance, CC BY3.0 credits and three local neutral symbols. Corrected pasture,
  burnt-wagon and domestic-ruin identities during independent source review.
  Party icons retain screen size through zoom/resize; own badge does not intercept enemy
  input. Actual macOS Bash3.2 startup failed on an empty optional argument array;
  guarded expansion restores normal `pnpm dev:world` without changing its ports/data.
  Script types/lint/format and sprite/site references PASS. Initial visual
  critique rejected label collisions and overview hierarchy; added anchored label
  placement/priority with hover names, muted overview POIs and immediate camera
  relayout. Current native23, day/night probes,100 pan frames, two-tab and stale-order
  checks PASS; source review has no remaining material defect. Repeat absolute
  visual ACCEPT (seven applicable scores2), normal hook/audit PASS at `9dd85bd8`.
  Corrected a mislabeled night capture with rendered NIGHT checked before/after
  the1050×800 screenshot. Server/core/protocol unchanged; no new
  raster art, battle/PvP rules, dependencies or production delivery.
  [Owning result and limits](docs/wiki/world/map.md#иконки-отрядов-и-мест--2026-10-27).

### Observed hostile pursuit

- 2026-10-27, branch `codex/world-map-mmo-design`, local: owner requested RMB
  pursuit of enemy groups and accepted travel to the last observed position on
  sight loss. Added server-persisted lab pursuit, observed-target replanning,
  atomic STOP/ground cancellation, own target ring/status and guarded stale-order
  retry. Stable order IDs prevent an old tab cancelling a newer pursuit.
  Migrations0016/0017 preserve existing local data and refuse destructive rollback
  while pursuits exist. Shared mover joins a caller transaction and retains its
  default behavior for the main API. Hostile lab NPCs only; no battle or PvP.
  Seven focused cases,23 real-PG scenarios, migration smoke, types/lint and native
  moving-target/STOP/ground/two-tab probes passed within their recorded scope.
  Independent source review: no material findings. Clean verify1204/stress10000
  and all74 SQL scenarios PASS; scoped client checks repeated after target-ring
  readability fixes. Independent visual ACCEPT, six applicable scores2; native input replay
  belongs to the author. Normal hook/audit PASS at `9b2c41a5`, without bypass. A real plain-server
  restart retained the pursuit order; native RMB/STOP and visit network recovery
  passed. [Behavior, checks and limits](docs/wiki/world/map.md#преследование-видимой-угрозы--2026-10-27).

### Networked painted-atlas laboratory

- 2026-10-26, branch `codex/world-map-mmo-design`, local: owner requested
  implementation with delegated agents. Added a runnable two-player laboratory
  using the existing server movement executor, shared atlas geometry, persistent
  patrol/bandits/wildlife/night creature, isolated PostgreSQL and personalized
  Colyseus observations. New `pnpm dev:world` serves UI5338/API3038/WS3039;
  migration0015 adds lab slots/NPCs. Existing stand5326 and campaign defaults
  remain usable. Fixed atlas plan readback, exact outskirts STOP, trusted clock
  sampling, stale-response ordering and independent lab cookies during real
  integration. [Owning implementation and checks](docs/wiki/world/map.md#сетевая-лаборатория--реализация-2026-10-26).
  Two-context/native, no-viewer, server restart and night-creature probes PASS;
  four real-PostgreSQL cases PASS. Independent source/visual ACCEPT; clean
  verify1200/stress10000 PASS; migration smoke and all69 SQL scenarios PASS
  across the full run and affected rerun. Migration rollback lists include0015;
  a type-only SupplyShop child-prop split removes an existing whole-tree gate
  blocker. Coverage now retains failed-run evidence without changing test exit
  or thresholds. Shared camera/style/geometry/STOP/ticket helpers remove introduced
  duplication; the legacy wheel regression found during extraction is fixed.
  Native network18/legacy18, session/entry rejection and actual SDK reconnect PASS.
  Optional source-matched engine coverage augments ordinary unit/SQL evidence;
  stale-source rejection leaves its target unchanged. Source review ACCEPT.
  Added a public-boundary regression rejecting a retained trip for a stationary
  company; targeted check PASS. Source-declaration reconciliation preserves real
  hit totals; the combined audit now reports zero introduced code findings.
  Normal related-test hook/audit PASS at `114028e3`, without bypass. Ordinary
  runtime restart and final native7 PASS; local only, load/fun NOT_MEASURED.

### MMO map movement architecture proposal

- 2026-10-26, branch `codex/world-map-mmo-design`, local: owner requested a
  concept-backed design for own/other players, patrols, bandits and wildlife.
  Source inspection found server-owned player routes but stationary-only
  surroundings, plus an atlas/server map-edition mismatch. Proposed the existing
  world module with a separate instance/database for the lab, shared rules,
  lawful realtime visibility, persistent NPC goals and a six-group first cycle.
  [Owning design](docs/wiki/world/map.md#общая-карта-mmo-движущиеся-отряды--проработка-2026-10-26).
  Planning only; no runtime or new accepted gameplay policy. Full live canonical
  Notes/Purpose read; new links/anchors, format/status/diff PASS;
  game/SQL/browser/load NOT_RUN.

### Map controls PR merged and local main updated

- 2026-10-26, originating branch `codex/map-controls-hint`, merged:
  [PR #328](https://github.com/Vovanostm/warwrit/pull/328), expected head
  `b24016f7`, normal merge `6dbdc00f`. Source and visual reviews ACCEPT;
  20 map/types, 23 native browser checks, normal hook/audit PASS.
  CI40294682426 full bootstrap/verify/stress/real-PG checks, coverage/audit and
  latest scope40296349349 SUCCESS. Checked/merged trees match; remote main,
  local main and this worktree read back at the merge. Primary checkout WIP
  preserved. Earlier local/pending entries retain their dated context;
  this post-merge documentation amendment is local.
  [Owning closeout](docs/wiki/world/map.md#слияние-улучшений-управления--2026-10-26).

### Mill delivery: asset URL compatibility

- 2026-10-27, branch `codex/mill-scene-delivery`, published in
  [PR #329](https://github.com/Vovanostm/warwrit/pull/329): first hosted CI stopped
  because architecture resolution does not support Vite `?url` import suffixes.
  Replaced the two viewer asset imports with static `new URL(..., import.meta.url)`;
  retained the checker. Architecture, lint/types and native GLB/reference loading
  PASS; source image decoded at 1254 square, console errors empty. Scope CI PASS;
  full clean-checkout CI rerun pending. Prior source review ACCEPT at e61fc807.
  [Owning result](docs/wiki/mill-3d-scene.md#поставка-отдельной-пробы--2026-10-27).

### Mill inspection and refinement delivery

- 2026-10-27, branch `codex/mill-scene-delivery`, local: owner authorized fix,
  PR and normal merge. Selected only mill viewer/assets/scripts and the refinement
  skill from the original branch; preserved unrelated ancestor work. Tracked the
  original one-material source so fresh clones can replay the positive golden
  path. Retained the material improvements and interrupted-projection guards.
  Normal hook/audit, web types/lint, native viewer controls and 1K recovery PASS.
  Review added the Claude discovery link; marker/report JSON now replace atomically,
  verified with interrupted writes and recovery. Final review/hosted CI pending. Historical
  full-scene art REJECT remains explicit; no combat integration or deployment.
  [Contract](docs/work-packages/MILL-3D-INSPECTION.md) ·
  [Owning result](docs/wiki/mill-3d-scene.md#поставка-отдельной-пробы--2026-10-27).

### Scene refinement skill: review fixes

- 2026-10-27, branch `codex/mill-3d-scene`, local: owner requested review and
  improvement. Reproduced successful packing after an interrupted projection
  had updated one atlas while retaining the old report. Projection now retains
  pending-part state until completion; packing refuses unfinished batches and
  incomplete projection inputs. Fixed the README recipe's source/output directory
  collision and clarified `prepare` reuse versus mandatory `pack` after painting.
  Real interruption/refusal/recovery, GLB roundtrip, selective-update preservation,
  corrected 1K preparation, syntax, scoped Ruff and skill validation PASS.
  One Blender startup crashed during verification; the separate retry passed.
  Runtime scene unchanged, art acceptance NOT_RUN; existing coverage/commit
  blocker remains. [Review details](docs/wiki/mill-3d-scene.md#review-skill--2026-10-27).

### Generated locations: verified refinement skill

- 2026-10-27, branch `codex/mill-3d-scene`, local: owner requested a reusable,
  verified workflow with scripts, a golden path and correct examples only.
  Added `.agents/skills/scene-3d-refinement/`: registered seven-view clay/albedo
  inspection, scoped diagnosis and staged material refinement. Extended
  `scripts/mill-3d/` with configurable probe budgets, preflight, reduced view
  inputs and atlas-only updates. Real 1K preparation/projection/GLB roundtrip,
  camera registration, preservation guards, scoped Ruff and skill validation PASS;
  an independent agent followed the instructions and inspected captures.
  Projection measured 14.62 s for three atlases and 5.09 s for the mill alone;
  these are texture-processing timings, not location-generation timings.
  Neural generation, new 4K export and live viewer acceptance NOT_RUN in this
  skill task. Runtime assets were preserved; full-scene REJECT is unchanged.
  Local commit remains blocked by the existing missing-coverage audit; no new
  bypass authorized. [Owning result](docs/wiki/mill-3d-scene.md#skill-для-быстрой-доработки-локаций--2026-10-27).

### Old mill: registered texture repaint and display resolution

- 2026-10-26, branch `codex/mill-3d-scene`, local: owner requested clearer
  textures and a more usable game asset. Repainted five registered model views,
  repacked mill/yard/downward atlases, welded coincident vertices and exported
  JPEG color while retaining a lossless Blender master. Added repeatable Blender
  and AssetFurnace projection scripts and exact input/prompt provenance. Fixed
  reversed Retina scaling in `apps/web/src/mill-preview/main.ts` and set 8×
  anisotropy. Geometry bounds are unchanged; collision/navigation are NOT_RUN.
  Source textures require more decoded memory despite the smaller download.
  Blender roundtrip, web lint/types and browser controls/error recovery PASS.
  Independent review confirms clearer materials (2/2); whole scene remains
  REJECT for rendering, night hierarchy and close wheel/bank integration.
  Coverage audit NOT_RUN (missing report); local checkpoint awaits permission.
  Full result and local commit status are recorded in the
  [owning result](docs/wiki/mill-3d-scene.md#3d-мельница-и-двор--отдельная-сцена-2026-10-26).
  No publication, merge or deployment.

### Old mill: second-view refinement

- 2026-10-26, branch `codex/mill-3d-scene`, local: per owner approval installed
  5.9 GB multiview flows, generated the complete rear reference and rebuilt the
  entire field. Added rear prompts, elevated generation cameras and photo-camera
  calibration in `scripts/mill-3d/`. Calibration fixes observed false bridge and
  rear-wall projections; whole-mesh orientation now uses the courtyard surface.
  Current GLB: 115,726 triangles, 29.62 MiB; no authored scenery. Updated framing,
  night lighting and explicit shadow-shader imports in the standalone viewer.
  Camera reproduction, Blender roundtrip, Python syntax, web lint/types and
  desktop controls/error recovery PASS. Independent visual REJECT remains:
  softened materials, wheel/bridge readability and weak night hierarchy.
  Checkpoint `79c8f564` used the first audit bypass; on 2026-10-26 the owner
  explicitly authorized a second local checkpoint without the coverage audit.
  Audit NOT_RUN (file absent). No publication,
  merge, deploy or combat/navigation acceptance.
  [Owning record](docs/wiki/mill-3d-scene.md#3d-мельница-и-двор--отдельная-сцена-2026-10-26).

### Old mill: complete battlefield generated from one image

- 2026-10-26, branch `codex/mill-3d-scene`, local: owner requested image-to-3dlab
  and a separate inspection scene, then rejected the mixed generated building
  and authored yard. Superseding direction: generate the entire battlefield
  from one image. Added that source, exact prompt, one generated 112,772-triangle
  GLB/Blender master and `scripts/mill-3d/prepare_battlefield.py`; the latter
  normalizes/exports and adds no scenery. `apps/web/mill.html` and its viewer
  provide orbit, day/night, close/reset and source comparison. Added matching
  `@babylonjs/loaders` 9.28.0 via pnpm. Existing AssetFurnace installation reused.
  Generation/Finish, Blender roundtrip, web types/scoped lint and desktop browser
  controls/error recovery PASS; independent visual REJECT for blurred detail,
  rear geometry and night hierarchy. Technical prototype only. Commit audit NOT_RUN:
  coverage file absent. Owner authorized one local checkpoint commit without that
  audit and the second-view/5.9 GB refinement on 2026-10-26. No combat/domain/
  migration changes, publishing or deploy.
  [Owning record](docs/wiki/mill-3d-scene.md#3d-мельница-и-двор--отдельная-сцена-2026-10-26)
  preserves the rejected first approach, actual checks and inferred geometry.

### Familiar map movement controls

- 2026-10-26, branch `codex/map-controls-hint`, local: owner requested further
  UX review/improvement, PR, merge and local-main update. RMB now starts travel;
  LMB previews and map-focused Space pauses/resumes without taking form/POI keys.
  Water rejection preserves the paused route. Initial map has no example route;
  arrival cannot replay/teleport. Nearby Enter moves into the toolbar and the
  overlapping START label is removed. No new art, core rules or migrations.
  Twenty map/types and 23 native browser checks PASS; scoped lint/format PASS.
  Source review ACCEPT at `3d854e93`; visual critic ACCEPT (six criteria2),
  author native journeys; independent native replay NOT_RUN. Normal hook/audit PASS;
  hosted CI pending.
  [Owning result](docs/wiki/world/map.md#управление-без-перекрытия-карты--2026-10-26).

### Map controls hint outside the canvas

- 2026-10-26, branch `codex/map-controls-hint`, local: owner reported a large
  hover tooltip obscuring the map. Removed the SVG title that generated it;
  the concise footer hint now also explains Walk and supplies the map's ARIA
  description. Browser hover/DOM, hint placement and wheel/WASD/RMB checks PASS;
  handlers unchanged, game tests NOT_RUN for this HTML-only fix.
  [Owning result](docs/wiki/world/map.md#подсказка-управления-вне-карты--2026-10-26).

### World-map stand merged

- 2026-10-26, originating branch `codex/world-map-painted`, merged:
  [PR #327](https://github.com/Vovanostm/warwrit/pull/327), expected head
  `70ec192f`, normal merge `c4e3f27e`. Independent source/tooling review ACCEPT,
  preset continuity fix checked in browser; CI40249250063 (full clean-checkout
  bootstrap, coverage/audit) and latest scope40250278331 SUCCESS. Checked/merged
  trees matched; remote main read back, this worktree fast-forwarded.
  [Owning result and limits](docs/wiki/world/map.md#слияние-стенда-карты--2026-10-26).
  Earlier local entries retain their dated context. This closeout amendment is
  local metadata after merge; it adds no gameplay, deployment or operations.

### Route-example continuity before PR

- 2026-10-26, branch `codex/world-map-painted`, local: independent pre-merge
  review found that selecting a route example while moving/paused reset the
  party to its authored origin. Examples now choose only the destination and
  route from the current party; UI explains this distinction. Twenty map
  checks/types, scoped lint/format and native pause/rest/moving reroute PASS.
  [Owning review record](docs/wiki/world/map.md#подготовка-pr-и-ревью-ветки--2026-10-26).
  Initial spawn/manual start placement remain diagnostic setup. Independent
  source/tooling/cohesion re-review ACCEPT at `e2eb5135`; normal audit PASS.
  Hosted CI pending.

### World-map PR integration

- 2026-10-26, branch `codex/world-map-painted`, local: owner requested review,
  PR publication and merge of the map stand. Integrated main `f5fe0052`, retaining
  both map and art-kit histories and the current art policy. Added the finite
  [delivery contract](docs/work-packages/WORLD-MAP-NAVIGATION-LAB.md) linking the
  owning wiki. Only checkpoint/changelog required conflict resolution; runtime
  source unchanged. Integrated review/checks and hosted CI pending; no merge yet.

### Settlement areas and intentional visits

- 2026-10-26, branch `codex/world-map-painted`, local: owner approved the
  [area UX proposal](docs/wiki/world/map.md#общие-зоны-и-намерение-посетить--реализация-2026-10-26).
  Bereznyak/Brod now use one dry outskirts polygon each instead of three road
  circles. Boundary candidate plans are trimmed and compared by travel time;
  passive nearby Enter works without prior selection and never interrupts
  ordinary travel. Explicit Visit starts travel and opens the scene on arrival;
  a new ground/place order cancels intent. Return preserves world position.
- Native browser testing found an old-frame timestamp preceding immediate Visit
  startup; the controller now clamps negative frame elapsed time and preserves
  monotonic frame time. Twenty focused scenarios/types and scoped lint PASS;
  full native flow rerun PASS without page errors. Source `09c4b592` passed the
  normal hook/audit after contextual-label cleanup. First critic REJECT for
  faint overview boundary; a continuous ochre/dark outline replaces the dashed
  edge. Revision `77a6adae` received absolute visual ACCEPT (six applicable scores2).
  Expert usability assessment finds Visit/Walk and nearby Enter understandable;
  independent full native flow remains NOT_RUN, separate from author PASS.
- The normal hook exposed a focused-coverage selection gap for this standalone
  DOM entry. `scripts/git-hooks/pre-commit` now also selects its existing owning
  map suite when that entry changes, preserving real collaborator coverage;
  browser-only controller coverage, audit base and thresholds are unchanged.
  Shell syntax, normal hook/audit and generated coverage readback PASS; existing
  attribution/CSS advisories retained.
  Core/server/save/dependencies/art unchanged; no external operations.

### Settlement area UX recommendation

- 2026-10-26, branch `codex/world-map-painted`, local documentation: owner
  questioned three mandatory approach zones. The
  [map proposal](docs/wiki/world/map.md#общая-зона-поселения-вместо-трёх-подходов--ux-предложение-2026-10-26)
  recommends a coherent dry settlement area, passive entry availability and an
  explicit Visit intent for travel/opening. Warband manual, Battle Brothers
  developer response and Bannerlord API evidence are distinguished from UX
  hypotheses. Current runtime remains the two-place pilot; no gameplay rules
  approved or changed. Runtime checks NOT_RUN; usability NOT_MEASURED.

### Place arrival and explicit visits

- 2026-10-26, branch `codex/world-map-painted`, local: owner approved the
  outskirts proposal. Bereznyak and Kamenny Brod on atlas/v2 now have three
  authored approach zones each; movement selects the fastest trimmed approach
  plan. Entry requires local unobstructed reach; open water cannot be bypassed
  by a radius. Other destinations retain point behavior with a visible notice.
- Explicit Enter opens the existing settlement scene; return/Escape preserves
  world position, passing through never opens it, and modal focus blocks WASD.
  Selected-only contours/approaches and an arrival action accompany travel.
  Nineteen focused scenarios/types and scoped lint/format PASS; native browser
  journeys and remaining acceptance limits are in the
  [owning result](docs/wiki/world/map.md#вход-с-окраины--рабочий-пилот-2026-10-26).
  Independent visual ACCEPT (six applicable criteria2); source `88114965`,
  normal commit hook/audit PASS after shared-entry-eligibility cleanup. Existing
  attribution/CSS advisories retained. No core/server/save, dependencies or art
  changed; no external operations.

### Settlement outskirts and entrance research

- 2026-10-26, branch `codex/world-map-painted`, local: owner requested
  outskirts-based visits and comparison with other games. The
  [owning map record](docs/wiki/world/map.md#окрестности-и-входы-в-места--исследование-2026-10-26)
  distinguishes Heroes III gate visits, Bannerlord entrance coordinates and
  Battle Brothers' historical pass-through entry bug from a proposed local
  approach-area/explicit-entry flow. No runtime, access rule, radius or art
  changed; game tests NOT_RUN for this research-only amendment.

### WASD map camera

- 2026-10-26, branch `codex/world-map-painted`, local: owner requested WASD.
  Held physical keys now pan the zoomed map continuously, with normalized
  diagonals and existing bounds; release stops. Editable/select focus and
  browser shortcuts keep their keyboard input; explicit map gestures focus
  the camera. Wheel zoom and keyboard pan can run together.
- Fifteen focused scenarios/types, scoped lint/format and native key/release/
  input-focus/wheel checks PASS; independent visual ACCEPT. Real tab/window
  blur NOT_MEASURED in this runner; explicit blur-handler exercise is separate.
  [Owning result and evidence](docs/wiki/world/map.md#обзор-карты-на-wasd--2026-10-26).
  Source saved locally as `71f099df`; normal commit hook/audit PASS.
  No art, domain rules, dependencies, server/save or external operations changed.

### Smooth map zoom and right-click movement target

- 2026-10-26, branch `codex/world-map-painted`, local: owner requested smooth
  zoom and RMB marking. The stand now eases proportional wheel deltas around
  the cursor; pan, location focus and fit cancel pending zoom. RMB chooses the
  goal from the current party and suppresses the browser menu; Walk remains
  explicit. Continuation now also applies to the old v5 preview.
- `scripts/world-map/map-camera.ts` owns finite camera math; no dependencies,
  artwork or game rules changed. Fourteen focused scenarios/types and scoped
  lint/format PASS; native mouse-wheel/RMB/pan/reset/water/paused-start checks
  and independent visual ACCEPT in the
  [owning record](docs/wiki/world/map.md#плавный-зум-и-цель-по-пкм--2026-10-26).
  Source saved locally as `b9353990`; normal commit hook/audit PASS.

### Porechye: nine-tile atlas and 24 contract proposals

- 2026-10-25, branch `codex/world-map-painted`, local: owner requested roughly
  9× more territory and 20+ varied contracts/POIs. Eight generated native tiles
  surround the existing district at unchanged metres-per-pixel, producing a
  4608×3072, 7.2×4.8km proposal atlas with 34 selectable destinations. The stand
  defaults to the atlas and retains v2/v5; core navigation, save/server and
  dependencies are unchanged. Two center bridges remain the only main crossings.
- `scripts/world-map/porechye-atlas-contracts.ts` owns 24 RU/EN proposal previews,
  distinct work types, named speakers and designer-only conditional outcomes.
  Travel to issuer/site is available; quest acceptance, rewards and execution
  are not implemented. Text critic ACCEPT; owner canon approval is not inferred.
- Twelve focused scenarios/types, scoped lint/format and architecture PASS;
  far route, localization and water checks are recorded with their actual limits
  in the [owning map record](docs/wiki/world/map.md#атлас-33-и-24-проекта-контрактов--2026-10-25).
  Initial river-copying artwork was rejected and regenerated from layout plus a
  land-texture crop. Vertical joins rejected in v3 were repainted locally; final
  v5 visual critic ACCEPT (six applicable scores2), far browser trip and onward
  start/pause/selection checks PASS. Change audit PASS; details in owning record.
  Source/art saved locally as `1eac2e8d`; normal commit hook PASS without bypass.
  No publication, merge, deployment, automation or Orca restart.

### Porechye v2: credible district scale and places

- 2026-10-25, branch `codex/world-map-painted`, local: owner rejected the
  diorama scale and requested real medieval map references, perceptible distances
  and enough places of interest. Wharram Percy archaeological plan, Laxton (1635)
  estate map and York reconstruction inform a new top-down land-use composition.
  `assets/art/world/porechye-v2/porechye-regional-v4.png` uses local bridge and terrain-landmark
  edits after scale/visibility rejections. Draft 2.4×1.6km extent; native 1536×1024,
  no canonical map edition or claimed resolution increase.
- `scripts/world-map/porechye-regional.ts` owns new image-grounded water/woodland,
  road/bridge corridors and 10 selectable source-backed places. The stand defaults
  to v2, retains v5 selection, shows metres/500m ruler, POI descriptions and
  continuous onward journeys. Local 1 m/s field playback calibration makes 820 m
  display 7m43s; speed-profile ratios and core plans stay unchanged. No quests,
  loot, save/server integration or new runtime dependency.
- Eight focused scenarios/types and scoped lint/architecture PASS; real browser
  consecutive 820 m and 1187 m legs arrived, pause/keyboard/pointer and water rejection
  checked. Change audit PASS after sharing road geometry and simplifying UI functions;
  final integrated v4 critic ACCEPT (all applicable scores2). Local code/art
  commit `defbe8da` passed the normal hook/change audit without bypass. Historical research,
  iteration failures, checks and limits: [owning map page](docs/wiki/world/map.md#реалистичный-округ-планы-масштаб-и-работающая-v2--2026-10-25).

### Painted Porechye navigation stand

- 2026-10-25, branch `codex/world-map-painted`, local: owner requested biome
  zones and pathfinding on the generated map, then chose an interactive stand
  before game integration. `scripts/world-map/` uses the existing public
  game-core weighted navigation on first-pass Porechye v5 polygons and road
  corridors. Toggleable layers, start/goal, travel time, moving token,
  stop/resume/arrival, zoom/pan and a night preview are available via `pnpm dev:map`.
  Existing V3 speeds remain authoritative; no new runtime dependency, canonical
  map edition, migration or game-save change. [Owning map page](docs/wiki/world/map.md#стенд-проходимости-поречья--2026-10-25)
  records GitHub alternatives, checks, corrections and acceptance limits.
  Five focused scenarios and Chrome interaction PASS; third independent
  diagnostic-stand visual pass ACCEPT (all applicable scores≥2), change audit
  PASS with attribution/CSS advisories retained. Geometry is coarse and time
  uses an experimental scale; this does not accept integrated MMO movement.
- Owner follow-up: river must be impassable. Re-annotated its banks after
  the critic found painted water classified as dry ground; water wins over
  settlement clearings. Six source-water probes and real Brod→Mill movement
  sampling PASS. Owner then approved a more spacious layout with clearer roads,
  river, fields and villages: `assets/art/world/porechye-v2/` contains the
  scheme and two built-in imagegen drafts with exact prompts/provenance.
  V1 failed guide/lore critique; V2 standalone review ACCEPT (seven scores2,
  motionN/A), with25–55px drift from guide requiring tracing actual art.
  Both returned1536×1024, not the requested3072×2048; no upscale or new-map
  navigation integration is claimed. The running stand retains corrected v5.

### Art styles merged and local main updated — 2026-10-25

- Origin branch `codex/novel-art-style-profiles`, merged: owner requested
  «merge, update main». [PR #326](https://github.com/Vovanostm/warwrit/pull/326)
  merged expected head `9d320aa9` as `06c2dda6`; local main fast-forwarded,
  original combat/3D WIP preserved. CI `40220951284` and latest scope
  `40222331013` SUCCESS; no blocking threads, merged tree equals checked head.
  Updated CURRENT_PLAN and [owning delivery](docs/wiki/vision.md#слияние-художественного-комплекта--2026-10-25)
  to supersede pending/not-authorized historical checkpoints. This local
  documentation closeout changes no art/code; scoped format/plan/diff checks
  run before commit. New prompt generation and game integration NOT_RUN.

### Isolated publication candidate for the selected art styles

- 2026-10-25, branch `codex/novel-art-style-profiles`, published: owner requested
  commit/push/PR and local-main update. Isolated this chat’s art, JSON and wiki
  changes from the dirty combat checkout onto current main `7389e822`.
  Preserved main’s ART_LORE_POLICY and agent workflow. Selected PNGs, boards
  and gallery are included; historical iterations and the large local ZIP are
  excluded. JSON/reference/gallery-file/format/content/short-plan checks PASS;
  normal commit audit PASS. Asset commit `10e8084c` pushed; local main safely
  fast-forwarded to `7389e822`, original checkout/WIP preserved. PR creation/CI
  pending at this checkpoint; merge not authorized. Generation with new requests
  and game integration NOT_RUN. [Delivery record](docs/wiki/vision.md#публикация-художественного-комплекта--2026-10-25).

### Ready-to-submit image-generation JSON and researched prompts

- 2026-10-25, branch `codex/sprite-combat-stage1`, local prompts/docs:
  owner clarified that direct JSON generation requests are needed. Added four
  standalone files under `assets/art/styles/requests/` for both selected styles,
  each with separate opaque-scene/transparent-sprite prompts. Applied current
  official OpenAI image-prompting/generation guidance; linked sources and
  explained direct use in the style README and
  [owning wiki section](docs/wiki/vision.md#основной-стиль-и-профиль-локаций--решение-2026-10-25).
  Requests contain only supported built-in-tool arguments and no placeholders;
  JSON/arguments/scoped formatting checked. Generation and quality comparison
  NOT_RUN; no API invocation, new assets, runtime change or publication.

### Main 2D style selected and reusable generation profiles

- 2026-10-25, branch `codex/sprite-combat-stage1`, local documentation/config:
  owner selected «Сдержанный графический роман» as the main 2D direction and
  «Туман и мокрый камень» for selected locations. Added
  `assets/art/styles/{graphic-novel,fog-wet-stone}.json`, thirteen permanent
  selected reference PNGs and profile usage instructions; preserved the ten-style
  study and existing art. Updated AGENTS, ADR-0006, visual-critique/terrain
  reference guidance, wiki navigation/log and current plan around the
  [owning decision](docs/wiki/vision.md#основной-стиль-и-профиль-локаций--решение-2026-10-25).
  Two JSON profiles, all reference paths, six template input sets and four
  assembled example requests validated; formatting PASS. No location assignment
  list invented. New image generation, alpha/pivot and runtime acceptance
  NOT_RUN; no renderer/camera/3D-workflow change or publication.

### Ten visual-novel directions across seven subjects

- 2026-10-25, branch `codex/sprite-combat-stage1`, local art proposals:
  per owner request, produced a 70-image comparison study (character, ruined
  watermill, town, village, field, marsh, forest × ten treatments) in
  `assets/art/novel/style-study-2026-10-25/`, with exact prompts, local gallery
  and superseded iterations. First source-preserving batch failed independent
  static critique; rebuilt broad shapes/medium directions and focal framing.
  Gallery filters/zoom/grayscale/reset and 70/70 final image loading checked;
  HTML/JSON formatting passed. Independent static concept critique ACCEPT after
  correcting six silhouette scenes and four focal-light scenes. Ten comparison
  sheets and a selected-assets archive are saved locally. Updated the
  [owning result](docs/wiki/vision.md#сравнительный-комплект--2026-10-25)
  and current plan. Game integration/acceptance NOT_RUN; no new canon or release.

### Readable dark-fantasy illustrations for visual novels

- 2026-10-25, branch `codex/sprite-combat-stage1`, local documentation:
  per owner request, inspected existing ink/place illustrations, researched
  composition and lighting references, and proposed ten treatments with less
  visual noise and selective contrast in the
  [owning vision section](docs/wiki/vision.md#иллюстрации-новелл-меньше-пестроты--предложение-2026-10-25).
  Updated `docs/engineering/CURRENT_PLAN.md`; preserves ADR-0006 and quest/lore
  authority. New art, runtime checks and visual acceptance NOT_RUN; no game code.

### Integrate accepted #319 after #325 — 2026-10-25, LOCAL

- Branch `Vovanostm/wages-local-evidence-319`; owner authorized these two
  deliveries: «Ок, продолжай - merge, next worktree implement + merge».
  Merge main `e216b0e1` into the existing published branch without rewriting
  history. CHANGELOG conflict retains both dated histories; current status
  names this bounded #319 completion. Existing three payroll producer/test files
  remain unchanged from accepted `42a4f583`; no missing criterion or production
  defect identified. Focused real-core producer tests (30), protocol build,
  server types and scoped lint/format/diff PASS. Fresh integrated reviewer ACCEPT
  at `8c073ad9550664ae0eb3f7f0d574bc1f7eef4a23`, no material findings;
  [retained report](docs/engineering/evidence/wages-local-evidence-319/review-integration.md).
  This final records-only successor changes no accepted code;
  normal merge commit `0308738d` audit PASS without bypass (zero new findings;
  syntactic-attribution warning retained). [Integration result](docs/engineering/evidence/wages-local-evidence-319/integration-2026-10-25.md).
- Dated correction to prior #321/workflow LOCAL/PENDING entries: PR #325 merged
  normally at `e216b0e1f44fd91b899227f7135d00ba7903e14a` on 2026-10-25;
  #321 closed completed. Parent readback: CI `40145187358` and scope
  `40145187326` SUCCESS, reviewed tree unchanged. Clean bootstrap passed 1143
  ordinary tests (75 mode skips), 10000 combat stress cases and 65 integration
  tests; migrations clean, audit zero new findings with syntactic-attribution
  warning. Those are #325 CI results, not an executed #319 integrated gate.
- #319/PR #324 publication and merge belong to parent after fresh independent
  review and exact-head CI. #320, endpoint/persistence/browser/payment #167,
  automation, deployment and paid services remain outside this slice.

### Authorize two reviewed deliveries — 2026-10-25, LOCAL

- Branch `Vovanostm/wages-projection-321`; owner explicitly requested merge,
  then completion and merge of the next worktree. Current mission covers this
  #321/workflow branch and existing #319 / PR #324 after independent acceptance
  and applicable CI; no automation, deployment or wider backlog activation.
- Retained local [#321 review](docs/engineering/evidence/wages-projection-321/review.md)
  and [actual HTTP/PG result](docs/engineering/evidence/wages-projection-321/http-readback.json)
  alongside the change. Source accepted at `b1194a94`; workflow at `a3ba1e8c`.
  This documentation-only publication preparation changes no game behavior.
  Status-block check initially rejected the missing coordinator label; corrected
  to name the local parent, then PASS. Scoped formatting/diff and normal commit
  audit PASS. PR CI and merges pending; source/browser/payment limits remain.

### Expose safe owner payroll snapshot — 2026-10-25, LOCAL

- Branch `Vovanostm/wages-projection-321`, owner-requested completion of
  [#321](https://github.com/Vovanostm/warwrit/issues/321): optional protocol payroll
  block maps the existing public finance observation; holdings wage totals now
  exclude unknown claims and use its snapshot tick. Exact q, pending versus paid,
  and retained settled/ended-service history are preserved. No allocation rules,
  commands, canonical storage, migrations or UI changes.
- Affected: `packages/protocol/src/company.ts`, server `company/holdings.ts`,
  `payroll-view.ts` and focused projection/route tests.
  [Owning wiki result](docs/wiki/m1-spec.md#третий-цикл-весь-объём-и-итоговая-приёмка)
  and [current status](docs/engineering/CURRENT_PLAN_HISTORY.md#local-completion-of-321--2026-10-25).
  Projector/economy/privacy tests (10), authenticated real-PG route tests (2, no
  skips), protocol build, protocol/server/web types and scoped lint/format/diff
  PASS. Initial invalid synthetic test fixture corrected before passing aggregate
  roundtrip. Author route evidence uses Fastify.inject. Independent Sol 6.1
  ACCEPT at first submitted implementation `b1194a94`, no material findings/code
  rework. Parent real loopback HTTP/PG PASS: exact 993-q owed, 7-q pending,
  986-q duePayable, owner200/anonymous401/other-account empty, repeated GET,
  public revision and unchanged root. Two parent probe setup/fixture failures
  were repaired without production changes. Normal hook audit PASS with
  syntactic-attribution warning; private runtime resources disposed.
  Pilot used one author plus one reviewer; comparative savings, effort/tokens
  NOT_MEASURED. Full game gates, browser/payment UI, publication and merge NOT_RUN.

### Accept local workflow review — 2026-10-25, LOCAL

- Branch `codex/agent-workflow-improvements`; independent reviewer ACCEPT for
  `a3ba1e8c6c42d377b88bf974e46754f8e73db841`, R1/R2 resolved. Four instruction
  counterexamples and reviewer diff check PASS; unchanged script evidence reused.
  Bounded grades: AGENTS.md 24/24; affected skills/prompts 24/24. These are review
  judgments, not measured savings or certification of untouched skills.
- [Owning acceptance](docs/engineering/AGENT_DEVELOPMENT_PREPARATION.md#independent-acceptance--2026-10-25)
  names the reviewer-owned local report and preserves first-pass history.
  This docs-only successor changes no implementation. Scoped format/status/diff
  checks PASS; normal documentation-only hook path, no bypass. Unpublished;
  gameplay pilot/full game gate/publication/merge NOT_RUN, savings NOT_MEASURED.
  Orca/automation remain stopped.

### Align workflow acceptance consumers — 2026-10-25, LOCAL

- Branch `codex/agent-workflow-improvements`; independent review R1/R2 on
  `f3099e38` found stale required-contract/runtime and visual/missing-evidence
  instructions. Review/evaluation now use assigned accepted criteria without a
  mandatory slice file/heading; runtime commands require explicit owned resources.
  Missing criteria/resources/proof yields non-passing BLOCKED_ENV.
- Orca skill tier table and evaluator/visual prompts retain independent scored
  critique for substantive visuals in U/T as well as V. Common rules apply to
  every worker; CURRENT_PLAN distinguishes authorized local Codex work from
  stopped Orca workers. [Owning corrections/checks](docs/engineering/AGENT_DEVELOPMENT_PREPARATION.md#independent-review-corrections--2026-10-25).
- Counterexample read-through, scoped Markdown format/link/status/diff checks PASS.
  Scripts unchanged; applicable fixture checks reused. Normal docs-only hook path,
  no bypass. Independent re-review pending; game suites/pilot/publication/merge
  NOT_RUN, savings NOT_MEASURED. No runtime/automation/GitHub mutation.

### Bound agent workflow and preserve owner stop — 2026-10-25, LOCAL

- Branch `codex/agent-workflow-improvements`; owner-approved A–D and first-result
  guidance amend the former one-issue/300-line cap, contract/stub rituals,
  unconditional scout/refill and historical merge-on-gates activation. Current
  authority is centralized in AGENTS; editor/branch-owner modes are explicit.
  [Owning preparation/results](docs/engineering/AGENT_DEVELOPMENT_PREPARATION.md#current-workflow--2026-10-25)
  retains sources, affected contracts and limits. Domain/visual acceptance stays.
- Tick checks STOPPED_BY_OWNER before side effects and between iterations;
  exit 20 stops looping without removing the marker. Scope reports advisory
  size, retains task linkage and fails on missing base/diff/body. Validation
  includes deletions/renames and shared-contract consumers; executable/config/
  lock/unknown changes route conservatively. One owner runs relevant local checks.
- Focused stubbed fixtures, shell syntax, status-block and TOML checks PASS;
  scoped format/link/diff readback PASS. Normal commit audit PASS on `1346ea49`
  (syntactic-attribution warning retained in owning results). Existing CI job identity, bootstrap, commit hooks, thresholds and
  sandbox controls are preserved (guard comment corrected only).
  Independent review pending; gameplay pilot/full game suites/publication/merge
  NOT_RUN, savings NOT_MEASURED. No automation, runtime, DB or GitHub writes.

### Accept #319 local payroll preparation gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/wages-local-evidence-319`, [#319](https://github.com/Vovanostm/warwrit/issues/319):
  fresh reviewer and evaluator ACCEPT at `42a4f583`; the evaluator independently
  passed 30 real producer/core tests, including distinct remote pool-wallet refusal
  without input mutation. [Evaluation](docs/engineering/evidence/wages-local-evidence-319/eval-2.md)
  and adjacent review preserve the exact boundary. Coordinator validation remains
  exit 0, nine checks PASS; whole-PR source scope 296/300.
- Both gate workers settled, acknowledged and released; direct process readback
  found no remaining worker checks. [PR #324](https://github.com/Vovanostm/warwrit/pull/324) publishes evidence; final records-head CI is pending. #167 retains
  authenticated API/PostgreSQL, durable retry/reload and day/night browser acceptance.
  Full integrated gates NOT_RUN. No production rule, schema or dependency change.
- The next core allocation is accepted #321, safe optional payroll projection and
  retained history (task `task_c3c90d43c45e`, branch `Vovanostm/wages-projection-321`).
  It owns four contract paths and focused checks; no runtime.
  [Current plan](docs/engineering/CURRENT_PLAN.md) records allocation and remaining gates.
  Existing blocked slices and #315 retain their holds.

### Revalidate #319 distinct pool-wallet regression — 2026-10-24, PUBLISHED

- Branch `Vovanostm/wages-local-evidence-319`, [#319](https://github.com/Vovanostm/warwrit/issues/319):
  rework 1/2 adds one regression in `apps/server/src/company/payroll-access.test.ts`
  at `d9bdea97`. A separate remote pool wallet is refused while the carried purse
  and operator remain local; the input stays unchanged. No production rule change.
- Builder: 30 payroll tests, scoped lint/format, server types and normal commit audit
  PASS. Initial formatting check failed, then passed after formatting. Coordinator
  `orca-validate.sh` exits 0 with all nine checks PASS; source scope remains 296/300.
  Logs remain at `.orca/validate-*.log`; local report retains all executed checks.
- [Current plan](docs/engineering/CURRENT_PLAN.md) allocates fresh round 2 reviewer
  and evaluator at the frozen records successor. Prior reviewer REWORK and evaluator
  ACCEPT remain historical; fresh verdicts and PR/merge are pending. Settled builder
  acknowledged/released, direct process cleanup confirmed. #321 waits for checks.
- Main CI `40085288476` PASS. No PR merged this tick; full integrated gates NOT_RUN.
  #167 browser/API/PostgreSQL/recovery acceptance and inherited visual blocks remain.

### Return #319 for distinct pool-wallet regression — 2026-10-24, PUBLISHED

- Branch `Vovanostm/wages-local-evidence-319`, [#319](https://github.com/Vovanostm/warwrit/issues/319):
  evaluator ACCEPT at `651e6ee4`, 29 focused producer/core tests PASS;
  independent reviewer REWORK because a separate remote requested pool wallet
  has no regression. Existing code checks its locality; no production defect reproduced.
- Coordinator allocates rework 1/2 to `apps/server/src/company/payroll-access.test.ts`
  only, plus the local report: reject that remote pool with the purse/operator local
  and prove input nonmutation. Reports remain at `.orca/wages-local-evidence-319/`.
  [Current plan](docs/engineering/CURRENT_PLAN.md) records the gate outcomes and queue.
- Both settled reports acknowledged/released; direct process check found no remaining
  worker checks. #321 waits for the sole core slot. New regression, revalidation and
  fresh gates are pending; prior validate 9/9 is not proof of the future change.
  #167 browser/API/PostgreSQL/recovery acceptance remains pending. No game source
  changed in this records commit; full integrated gates NOT_RUN, no PR merged.

### Merge #318 and validate #319 local payroll preparation — 2026-10-24, PUBLISHED

- Branch `Vovanostm/wages-local-evidence-319`: implement accepted child #319 in
  `apps/server/src/company/payroll-access.ts`, `payroll-observation.ts` and their
  owned test. Exact local contact/purse evidence and sequential real-core Observe
  preparations return one unsaved draft with retained allocations; no endpoint,
  persistence, new finance policy or player text. Source scope 296/300.
- Builder `2f6535b1`: 29 focused tests, server types, scoped lint/format and normal
  commit audit PASS. Main merged without conflicts at `53c8e107`; coordinator
  `orca-validate.sh` exits 0, all nine checks PASS. Initial merge hook FAIL:
  its incoming-file coverage omitted the already-committed payroll functions.
  Normal hook retry appended the owned payroll test to its related-test command
  and pinned the audit to origin/main; PASS, no threshold/hook bypass.
- [PR #323](https://github.com/Vovanostm/warwrit/pull/323) is MERGED at `1c793e16`,
  with both checks green at expected head `ed5bd53f`, Tier L ACCEPT, and
  [ordinary browser/API/PG proof](docs/engineering/evidence/wages-command-seams-318/eval-2.md).
  #318 closed/relabelled done; clean fully pushed worktree removed after retaining
  local evidence. This supersedes its pending publication status below.
- [Current plan](docs/engineering/CURRENT_PLAN.md) allocates fresh #319 review and
  producer/core evaluation next; #321 waits for exclusive checks. Those verdicts,
  #319 PR/merge and #167 integrated payroll/browser/recovery acceptance are pending.
  Full integrated gates NOT_RUN. Inherited blocks and daily-work completion remain.

### Accept #318 ordinary-command gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/wages-command-seams-318`, [#318](https://github.com/Vovanostm/warwrit/issues/318):
  Tier L reviewer ACCEPT at `771fcb07` and evaluator ACCEPT at `36b6aa5e`;
  subsequent source diff is empty. The earlier environment blocker is resolved.
  [Evaluation](docs/engineering/evidence/wages-command-seams-318/eval-2.md),
  adjacent review and seven JPEGs retain the independent proof.
- Actual authenticated company opening, equipment, begin/end camp, atomic stale
  refusal, ordinary retry and reload passed against private PostgreSQL. Evaluator
  reran 11 focused integration tests with zero skips. Rename/perk lack UI controls
  and are executor-tested; ordinary retry after refusal uses a new ID.
  Coordinator validation remains exit 0, 9/9 checks; source scope 184/300.
- Direct cleanup confirmed all 13 named app/browser PIDs absent, private ports
  unused and profile/pidfile absent. Both disposable Dex/PostgreSQL projects and
  volumes were removed after settlement. [Current plan](docs/engineering/CURRENT_PLAN.md)
  records [PR #323](https://github.com/Vovanostm/warwrit/pull/323) published and unchanged #167 payroll/lost-response/day-night
  acceptance. No source, schema, finance rule or API change this tick;
  full integrated gates NOT_RUN. Existing blocked labels remain binding.
- Coordinator allocates accepted #319 contract to the sole core builder in
  `Vovanostm/wages-local-evidence-319` (task `task_504917a385f9`): three owned
  payroll access/observation files, focused checks, no runtime or endpoint.
  #321 waits for that slot; implementation results remain pending.

### Recover #318 campaign evaluation environment — 2026-10-24, LOCAL

- Branch `Vovanostm/wages-command-seams-318`, [#318](https://github.com/Vovanostm/warwrit/issues/318):
  reviewer ACCEPT at `771fcb07`; evaluator round 1 BLOCKED_ENV because the combat
  launcher clears database/OIDC configuration and omits company routes.
  Reports remain at `.orca/wages-command-seams-318/review-1.md` and `eval-1.md`.
  No source defect or player acceptance inferred; no source rework round charged.
- Coordinator configured an isolated test Dex plus the existing private PostgreSQL
  under `.orca/campaign-318/`, applied existing migrations to that disposable DB,
  and checked campaign readiness (200), session/company GET (401), command POST
  (403). These probes prove route availability only. All prior evaluator processes,
  ports, profile and pidfile were absent; preflight API/web then stopped cleanly.
- [Current plan](docs/engineering/CURRENT_PLAN.md) assigns only evaluator recovery;
  containers remain coordinator-owned until settlement. Existing source validation
  and review are retained; authenticated play, full integrated gates and merge
  remain pending. #167 owns payroll acceptance; inherited blocks stay unchanged.
  No source/schema/migration/protocol edits. Earlier LOCAL #318 implementation
  was published at `771fcb07`; this entry adds the subsequent gate/environment result.

### Validate ordinary command seams for #318 — 2026-10-24, LOCAL

- Branch `Vovanostm/wages-command-seams-318`, [#318](https://github.com/Vovanostm/warwrit/issues/318):
  extract ordinary intent selection and result predicates to
  `apps/server/src/company/ordinary-command.ts` for the accepted #167 split.
  Executor retains authorization, historical receipts, locks and persistence;
  rename/perk/equipment/camp behavior stays covered by real PostgreSQL regressions.
- Source `c017d1b1`, report `f47c2e2c`; 184/300 changed source lines.
  Builder real PG tests 11/11 PASS without skips, typecheck/lint/normal audit PASS.
  Coordinator validation exit 0, 9/9 PASS; related tests 61 PASS and 55 skipped.
  [Build report](.orca/wages-command-seams-318/report.md) retains the initial
  environment failure, corrected test expectations and initial audit failures.
- [Current plan](docs/engineering/CURRENT_PLAN.md) records pending independent
  Tier L review/playtesting and the retained #319/#321 queue. This is local
  implementation awaiting publication; no PR, merge or player acceptance claimed.
  Payroll and the integrated #167 journey remain pending. No finance rule,
  protocol, schema, replay or migration changed; full integrated gates NOT_RUN.

### Confirm #307 corrected-head merge gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-polling`, [PR #314](https://github.com/Vovanostm/warwrit/pull/314):
  corrected head `174b6cb6` passes both CI checks, superseding the formatting
  failure below. Main `99e513f5` CI `40067442240` remains successful; branch is
  current with main, clean and fully pushed. No blocked label or unresolved
  review thread; scope recheck PASS at 197/300, closing only #307.
- Independent Tier L ACCEPT at `6485ed80`, validation exit 0 and day/night
  playable proof remain valid: later changes contain evidence/shared records only.
  [Current plan](docs/engineering/CURRENT_PLAN.md) requires final CI and expected-head
  merge after this records-only commit. Merge is not yet claimed. Parent #263,
  H1/H2 and all blocked acceptance remain open; game checks NOT_RUN this tick.

### Correct #307 published evidence formatting — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-polling`, [PR #314](https://github.com/Vovanostm/warwrit/pull/314):
  CI run `40070438983`, job `120802529102`, failed Prettier on the coordinator-published
  `eval-1.md` and `review-1.md` under `docs/engineering/evidence/qa-action-polling/`.
  Apply the existing formatter to those two files; verdicts and accepted source
  `6485ed80` remain unchanged. This corrects evidence publication, not gameplay.
- Scoped Prettier, single-status-block and diff checks PASS. Game checks
  NOT_RUN for this documentation-only correction.
  Failed CI stopped before lint/build/typecheck/unit/coverage/audit; none passed
  in that run. Existing coordinator validation and Tier L evidence remain valid
  for unchanged source; final corrected-head CI is still required before merge.
- [Current plan](docs/engineering/CURRENT_PLAN.md) retains the pending delivery,
  parent #263/H1/H2 acceptance and all existing blocked holds. No merge claimed.

### Accept #307 shared-read and polling gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-polling`, [#307](https://github.com/Vovanostm/warwrit/issues/307):
  independent Tier L reviewer and evaluator ACCEPT at `6485ed80`, superseding
  the pending gates below. Source remains `67f49bf2`; no source correction.
- [Evaluation](docs/engineering/evidence/qa-action-polling/eval-1.md) records
  160 focused tests PASS and two ordinary day/night round-7 victories, with
  no further POST after stop or terminal waits. Adjacent review and 23 JPEGs
  retain the gate evidence. Coordinator validation: exit 0, 9/9 checks,
  187 related tests PASS; whole-PR source scope 197/300.
- Direct coordinator cleanup confirms all 17 named PIDs absent, both private
  ports unused and pidfile/profile absent. Evaluator settled and acknowledged;
  runtime/checks reservations released. [Current plan](docs/engineering/CURRENT_PLAN.md)
  records [PR #314](https://github.com/Vovanostm/warwrit/pull/314) published;
  final PR CI pending, no merge yet.
- Full integrated gates and fresh live-main comparison NOT_RUN. Parent #263,
  H1/H2 and blocked #179/#209/#310/#297 acceptance remain open. No rules,
  API/protocol, replay, schema, migration or dependency changes.

### Validate #307 shared reads and polling — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-polling`, [#307](https://github.com/Vovanostm/warwrit/issues/307):
  extract shared authenticated reads and polling continuation into `controller.ts`;
  `CombatLab.tsx` retains refs, timers and identity-safe abort/cleanup. Preserve
  initial/post-settlement 750 ms polling, 550 ms autoplay and exact-body retries.
  Whole-PR source scope 197/300; no rules, protocol, schema or dependency changes.
- Builder source `67f49bf2`, report head `f9d7c28b`: 160 focused tests, normal
  audits and ordinary day/night round-7 author victories reported PASS.
  Coordinator `orca-validate.sh` exits 0, all 9 checks and 187 related tests PASS. Report and local
  captures: `.orca/qa-action-polling/report.md`; independent Tier L gates pending.
- Direct cleanup confirms 37 named PIDs absent (including two failed-launch
  PIDs), private ports unused and pidfile/browser profiles absent. Builder
  settlement acknowledged; release returned retained/no_owned_resource.
  [Current plan](docs/engineering/CURRENT_PLAN.md) allocates independent source
  review and evaluation, with exclusive checks/private runtime for the evaluator.
- Published branch checkpoint, not a PR or merged/player-accepted result.
  Main CI `40067442240` PASS at `99e513f5`. Full integrated gates and fresh
  live-main comparison NOT_RUN. #263/H1/H2, recovery budgets and blocked holds
  remain unchanged. Documentation format/status/diff checks accompany this commit.

### Allocate #307 shared-read and polling build — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-polling`: accept the five-section #307 contract
  after merged #306/PR #313. The [coordinator decision](https://github.com/Vovanostm/warwrit/issues/307#issuecomment-6380577929)
  allocates existing `apps/web/src/combat-lab/CombatLab.mounted.test.tsx` alongside
  CombatLab/controller source and tests, so real timer/unmount wiring can be proved.
- [Current plan](docs/engineering/CURRENT_PLAN.md) assigns one web builder,
  exclusive sequential focused checks and private ports 23201/25201. Preserve
  initial 750 ms polling, cadence after settlement, shared-read identity/cleanup,
  550 ms autoplay/stop and exact-body retry. Whole-PR source cap remains 300;
  original #263/H1/H2 acceptance, consumed budgets and blocked holds remain binding.
- Contract worker settled successfully; receipt acknowledged, release returned
  retained/no_owned_resource. Main `99e513f5` CI `40067442240` is in progress.
  This is a published allocation, not implemented or accepted gameplay; no PR merged.
  Documentation format/status/diff checks accompany the commit. #307 game checks,
  smoke, coordinator validation, independent gates and full integrated gates NOT_RUN.
  No rules, protocol, replay, schema, migration or dependency changes.

### Merge #306 and start #307 contract — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-polling` records [PR #313](https://github.com/Vovanostm/warwrit/pull/313)
  MERGED as `99e513f5`; #306 closed and agent:done. This supersedes pending-merge
  entries below. Expected head `7c07db71`, PR CI/scope and pre-merge main CI passed;
  final whole-PR scope 245/300. No post-merge main CI run observed yet.
- Prior validation 9/9, 145 related tests and Tier L ACCEPT `090843b5` retained.
  [Evaluation](docs/engineering/evidence/qa-action-transport/eval-1.md) records
  118 focused tests, two day/night victories and three retry probes. Later commits
  contain only evidence and coordinator records. One playable-proof merge this tick.
- The existing sequential #307 now has its own worktree and read-only contract
  task on merged main. [Current plan](docs/engineering/CURRENT_PLAN.md) names the
  next check; no builder/runtime allocation, new game code or acceptance waiver.
  #263/H1/H2, consumed budgets and #179/#209/#310/#297 holds remain unchanged.
  Full integrated game gates and fresh live-main comparison NOT_RUN this tick.
  Local coordinator fetch hit sandbox EPERM; Orca creation refreshed main and
  returned the verified `99e513f5` base. Documentation checks accompany this commit.

### Accept #306 command transport gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-transport`, [#306](https://github.com/Vovanostm/warwrit/issues/306):
  independent Tier L reviewer and evaluator ACCEPT at `090843b5`, superseding
  the pending gates below. Source remains validated `804d5983`; no source changes.
- [Evaluation](docs/engineering/evidence/qa-action-transport/eval-1.md) records
  118 focused tests PASS, two ordinary day/night round-7 victories and three
  browser retry probes PASS. Adjacent review and JPEGs preserve the gate evidence.
  Coordinator validation remains exit 0, 9/9 checks, 145 related tests, scope 245/300.
- Direct cleanup confirms all 17 owned PIDs absent, both private ports unused,
  pidfile/profile absent; evaluator settled and runtime/checks reservations released.
  [Current plan](docs/engineering/CURRENT_PLAN.md) records
  [PR #313](https://github.com/Vovanostm/warwrit/pull/313), published with CI pending.
  Full integrated game gates NOT_RUN; fresh live-main comparison NOT_RUN.
  Parent #263, #307, H1/H2 and blocked visual acceptance remain open. No rules,
  API/protocol, replay, schema, migration or dependency changes.

### Validate #306 transport callbacks for independent gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-transport`, [#306](https://github.com/Vovanostm/warwrit/issues/306):
  source commits `a7e6b359` / `804d5983` extract authenticated submission/manual
  orders/exact-body retries into `controller.ts`; `CombatLab.tsx` retains refs
  and rejects stale POST/read JSON completion. This implements the accepted
  #263 R3b allocation; mounted/controller tests cover actual async boundaries.
- Coordinator `orca-validate.sh` exit 0, all 9 checks PASS, 145 related tests,
  whole-PR scope 245/300. Builder reports 118 focused tests, normal audited
  commits and one ordinary round-7 victory with paired day/night captures;
  800 ms stop/terminal waits issued no further POST. Independent acceptance pending.
- [Current plan](docs/engineering/CURRENT_PLAN.md) allocates fresh Tier L review
  and evaluation. Five recorded PIDs absent, no worktree runtime process matches,
  private ports unused and pidfile absent; initial sandbox `ps` denied, direct
  escalated readback succeeded. Build report: `.orca/qa-action-transport/report.md`.
- Published branch checkpoint, no PR/merge or player acceptance. #307, #263/H1/H2
  and blocked visual acceptance remain open. Full integrated gates NOT_RUN;
  no rules, API/protocol, replay, schema, migration or dependency changes.

### Allocate #306 action transport build — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-transport`: accept the five-section #306 contract
  under the existing #263 split. Resolve its engineering ownership questions:
  include `CombatLab.mounted.test.tsx` and only minimal post-JSON generation/abort
  guards in `CombatLab.tsx::refreshLatest` required by late-response AC3.
  `controller.ts` and existing CombatLab/controller tests retain their scope;
  #307 keeps polling extraction. No acceptance or recovery-budget reset.
- [Current plan](docs/engineering/CURRENT_PLAN.md) allocates builder task
  `task_a0148fe23e8b`, exclusive private runtime and sequential focused checks.
  [Issue decision](https://github.com/Vovanostm/warwrit/issues/306#issuecomment-6379966728)
  records the boundary; local contract/brief are named in the plan. This is
  published coordination only, not implemented or accepted gameplay.
- Main CI `40062633985` PASS at `1d6df3af`; this supersedes the in-progress
  observation below. Contract settlement read back; no source changes.
  Documentation format, status-block and diff checks PASS. Game checks,
  author smoke, coordinator validation and independent #306 gates NOT_RUN.
  No rules, protocol, replay, schema, migration or dependency changes; all
  parent H1/H2 and blocked visual/PR acceptance remain open. No PR merged this tick.

### Merge #305 and allocate #306 contract — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-transport`: records-only continuation after
  [PR #312](https://github.com/Vovanostm/warwrit/pull/312) merged as `1d6df3af`
  at expected head `ebcc3f34`; #305 is closed. This supersedes its CI-pending
  status below. Pre-merge main and PR CI/scope PASS; new main CI is in progress.
- Existing Tier L ACCEPT, validation 9/9, 115 related tests and independent
  day/night journeys remain the delivery evidence. Final scope check PASS,
  169/300 source lines and one closing issue. No game checks rerun this tick.
- [Current plan](docs/engineering/CURRENT_PLAN.md) allocates the #306 contract
  on merged main under the accepted sequential split. No source, rules, API,
  protocol, replay, schema or migration changes; parent and visual limits remain.
  One PR with playable proof merged this tick; #306 implementation is not started.
- Final readback initially failed: inherited history contained extra pipeline-status
  headings. Renamed those historical headings; one-current-status readback now PASS.

### Accept #305 action admission and retry gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-admission`, [#305](https://github.com/Vovanostm/warwrit/issues/305):
  independent reviewer and evaluator ACCEPT at `a54b65c6`. This supersedes the
  pending independent gates below; source remains the validated `31d6fa5f`.
- [Evaluation](docs/engineering/evidence/qa-action-admission/eval-1.md) records
  88 focused tests PASS, ordinary day/night round-7 victories and three browser
  retry probes PASS. Small JPEG captures and the source review accompany it.
  Prior coordinator validation 9/9 PASS, 115 related tests and scope 169/300 remain valid.
- Direct cleanup confirmed 17 PIDs absent, ports 23685/25685 unused, pidfile and
  isolated browser profile absent. [Current plan](docs/engineering/CURRENT_PLAN.md)
  records [PR #312](https://github.com/Vovanostm/warwrit/pull/312) as published, CI pending. No new source, rules, API, protocol, replay, schema or
  migration changes; full game gates NOT_RUN this tick. Parent #263, #306/#307,
  H1/H2 and blocked visual acceptance remain open.

### Validate #305 mounted completion for independent gates — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-admission`, [#305](https://github.com/Vovanostm/warwrit/issues/305):
  normal audited integration/test commit `31d6fa5f` completes genuine mounted
  coverage in `CombatLab.mounted.test.tsx`; production CombatLab/controller bytes
  remain unchanged from the frozen allocation. This supersedes the integration
  blocker below; original failures and consumed recovery budgets remain history.
- Coordinator `orca-validate.sh` exit 0: all 9 checks PASS, 115 related tests,
  scope 169/300 source lines. Builder reports 88 focused tests and day/night
  ordinary mill victories; stop intervals 1070/1079 ms had no further POST.
  One favicon 404 remains an author-smoke limitation. Independent Tier L review
  and evaluation are pending; no playable acceptance, PR CI or merge is claimed.
- [Current plan](docs/engineering/CURRENT_PLAN.md) assigns the independent gates.
  Direct cleanup confirms all 21 recorded private processes absent and both
  runtime ports unused before transfer. No source recovery, rules, API, protocol,
  replay, schema, migration or setup change; full game gates NOT_RUN.

### Merge #309 and prepare test-only #305 completion — 2026-10-24, PUBLISHED

- [PR #311](https://github.com/Vovanostm/warwrit/pull/311), branch
  `Vovanostm/qa-mounted-submit`, MERGED as `96f5b2b9` on 2026-10-24; #309 closed.
  CI `40057987825` and PR scope PASS at `85fc298b`; independent Tier D ACCEPT
  `c50c0c76`, source validation 9/9 PASS, and records-only successors verified.
  This supersedes prior pending-merge entries. Playable proof NOT_RUN: Tier D only.
- Branch `Vovanostm/qa-action-admission` prepares integration and preserves both
  branches' history. Coordinator prepares one test-only completion allocation for
  #305 using `CombatLab.mounted.test.tsx`; production source stays frozen at the
  preserved WIP, and consumed recovery budgets remain unchanged. No new source
  recovery, #306/#307 work or acceptance waiver. Independent Tier L still required.
- [Current plan](docs/engineering/CURRENT_PLAN.md) records the merged prerequisite
  and next allocation. Documentation conflicts only; no production-source conflict.
  Scoped format/status/diff checks PASS. Integration probe: 83 focused tests and
  combined normal audit PASS, but merge pre-commit refreshed only the newly staged
  mounted file and failed on `endBattle` CRAP 90 / 0%. Merge was aborted; production
  WIP is preserved. Worker must resolve genuine coverage and commit normally; no bypass.
  Browser and independent Tier L NOT_RUN.
  Existing blocked labels, canon and API/protocol/replay/schema contracts unchanged.

### Preserve #305 WIP and isolate its mounted-test prerequisite — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-admission`; owner orchestration handoff policy
  requires preserving unfinished work before the tick stops. The existing
  `CombatLab.tsx` / `controller.ts` admission, uncertainty and settled-reply
  extraction plus `controller.test.ts` are published as WIP only. The source
  remains frozen and unaccepted; no normal source delivery commit is claimed.
- Fallback step 1 made no source changes. Worker reports 82 focused tests,
  web typecheck and scoped lint/format PASS; executed normal audit FAIL:
  `submitAction` CRAP 210 at 0% focused coverage. WIP commit hook NOT_RUN via
  the AGENTS orchestration exception; the normal audit must pass before a PR.
  Coordinator directly verified no prior lane processes or private listeners.
- Coordinator allocated [#309](https://github.com/Vovanostm/warwrit/issues/309)
  as an isolated Tier D prerequisite: supported DOM test environment and a
  real mounted POST-boundary regression on main. Its read-only contract is
  started; dependency/configuration implementation is NOT_RUN. Original #305
  recovery budget, source freeze, <=300 source lines and parent #263/H1/H2
  remain binding. #306/#307 wait; no gate is waived.
- Daily scout started on main with exclusive private runtime; metrics/digest
  were already posted. No merge this tick. #305 validation, browser acceptance,
  independent Tier L and candidate CI are NOT_RUN. See
  [current status](docs/engineering/CURRENT_PLAN.md) and
  [#305](https://github.com/Vovanostm/warwrit/issues/305). No setup/API/wiki
  behavior contract changed; setup capability remains proposed in #309.

### Resume #305 after the commit-audit failure — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-action-admission`; coordinator fallback step 1 under the
  owner delegation. The builder preserved an uncommitted 169-source-line
  admission/uncertainty/reply extraction in `CombatLab.tsx` and `controller.ts`,
  plus `controller.test.ts`. This documentation checkpoint is published;
  implementation remains LOCAL and incomplete, with no gameplay acceptance.
- Worker reports 82 focused tests, web typecheck, lint and format PASS, but
  normal audit FAIL: `submitAction` CRAP 210 at 0% focused coverage. A fresh
  builder must supply real coverage and only the necessary owned restructuring;
  normal audit, <=300 source lines and original #263/H1/H2 contracts remain.
  No transport/poll extraction, dependency change or weakened check is allowed.
- Coordinator verified no listeners on 23685/25685, no play.pid or lane check
  process before resource handover. Validation, independent Tier L, browser
  acceptance and candidate CI are NOT_RUN. Main CI `40015365287` is successful.
  See [current status](docs/engineering/CURRENT_PLAN.md) and
  [#305](https://github.com/Vovanostm/warwrit/issues/305).

### Prepare mounted-submit prerequisite for gated merge — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-mounted-submit`, [PR #311](https://github.com/Vovanostm/warwrit/pull/311):
  CI and PR scope PASS at `a046ceeb`; main CI `40015365287` PASS. Independent
  Tier D ACCEPT remains `c50c0c76`; subsequent changes affect only shared records.
  Coordinator validation at source `38d9757c` remains 9/9 PASS; no source changed.
- Pre-merge scope check PASS: 1/300 source lines and one closing issue (#309).
  This records-only commit updates the [current plan](docs/engineering/CURRENT_PLAN.md);
  its CI and expected-head merge are pending. The prior CI-pending status is superseded.
  After merge, #305 may complete tests against its frozen source; no recovery budget reset.
  New game tests, browser/playable proof and full game gates NOT_RUN this tick.

### Accept independent mounted-submit review — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-mounted-submit`, [#309](https://github.com/Vovanostm/warwrit/issues/309):
  independent Tier D reviewer 1 ACCEPT at `c50c0c76`, with no blocking findings.
  This supersedes the review-pending status below; coordinator validation remains
  9/9 PASS at source `38d9757c`. PR CI and merge remain pending.
- Records-only update to this changelog and [current plan](docs/engineering/CURRENT_PLAN.md).
  Reviewer did not rerun checks; no new game tests or browser proof in this tick.
  #305 stays frozen until this prerequisite merges; existing visual blocks remain.

### Add mounted submit regression capability — 2026-10-24, PUBLISHED

- Branch `Vovanostm/qa-mounted-submit`, [#309](https://github.com/Vovanostm/warwrit/issues/309):
  add pinned jsdom 27.4.0 and a file-local mounted CombatLab regression because
  #305 lacked DOM proof of the real submitAction callback. Paths: `package.json`,
  `pnpm-lock.yaml`, `apps/web/src/combat-lab/CombatLab.mounted.test.tsx`.
- A real wait-button click exercises authenticated POST, duplicate-click blocking,
  pending through refresh, and teardown. Focused 68 tests, actual V8 callback and
  POST/settlement hits, typecheck, lint, format, normal audit, and coordinator
  validation 9/9 PASS at `38d9757c`; source scope 1/300. Review and PR CI pending.
  This is Tier D fixture evidence; playable acceptance and #305 acceptance remain open.
- [Current plan](docs/engineering/CURRENT_PLAN.md) restores the Orca coordinator
  status and routes #310's non-product question to dependency-blocked engineering
  work. Rework 2/2, parent freezes and failed gates remain; no extra round allocated.
  No setup, production, API, rules, protocol, replay, schema or migration changes.

### Close #262 and #269; the full play-through is #303 — 2026-10-23, PUBLISHED

- Owner decision 2026-10-23: close #269 and #262. Menu extraction is on main
  `cf3b2901` ([PR #302](https://github.com/Vovanostm/warwrit/pull/302)). The
  complexity criterion is the `CombatLab` component: 13/13, CRAP 13.0, measured
  with 67 focused tests. `submitAction`, `poll`, `act` and `request` stay with
  #263.
- Independent full play-through ACCEPT on `cf3b2901` against baseline
  `690d140b`: day and night, seed 20261009, 1440×900. Every step matched,
  including menu close order, refused manual orders during autoplay, one
  delete then one create on restart, and a round-8 victory. Opponent turn,
  pending, deleting and lost-session were NOT_REACHED on both sides. Evidence
  is local under each worktree's `.orca/eval-269/`.
  [#303](https://github.com/Vovanostm/warwrit/issues/303) records that result.

### Extract the combat-lab battle menu — 2026-10-23, PUBLISHED

- `Vovanostm/qa-269-menu-extract`, #269, part of #262: the battle menu JSX now
  lives in `CombatLabMenu`, `CombatLabMenuPanel`, and `CombatLabAutoplayToggle`.
  `menuOpen` stays in the selection hook. Restart and editor close the menu
  before their lifecycle callbacks. Download and one step leave it open.
  Disabled predicates are unchanged.
- Source budget 226/300 against main. Focused `CombatLab.test.tsx` and
  `controller.test.ts` 67 PASS, web typecheck PASS, eslint and prettier PASS,
  `pnpm check:changes` PASS. Measured complexity: `CombatLab` 13/13,
  `combatLabMenuDisabled` 11/5, `CombatLabMenu` 2/9. Per-function CRAP scores
  were NOT_MEASURED; the audit passed without printing them. The independent
  mounted mill journey is NOT_RUN.
- [PR #287](https://github.com/Vovanostm/warwrit/pull/287) merged as `690d140b`
  and closed #272. The earlier "CI pending / not merged" line for that pull
  request is superseded. Parent #262 stays open.

### Update #272 onto the isolated main — 2026-10-23, PUBLISHED

- [PR #292](https://github.com/Vovanostm/warwrit/pull/292) merged as `e0c8cb2e`
  and closed #285. The hosted timing gate stays PASS: baseline median 63.66s,
  candidate median 71.75s, ratio 1.127081 (run `39874638529`).
- `Vovanostm/codex-oidc-count-isolation-272`, #272: bring
  [PR #287](https://github.com/Vovanostm/warwrit/pull/287) onto that main.
  The test still counts only its own issuer's accounts and joined sessions.
  CI on this merge head is pending. Not merged.

### Bring #285 onto main after the timing gate — 2026-10-23, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285: hosted timing run
  [39874638529](https://github.com/Vovanostm/warwrit/actions/runs/39874638529)
  on harness `625c9774` (PR #301, closes #295). Baseline median 63.66s
  (`65d7466bb5bd34ae04ad0ef8e252b5d8808fa5a0`), candidate median 71.75s
  (`cf6a6fb544bca5e553704225f1b6d104ae903298`), ratio 1.127081, result PASS.
  All six samples exited 0. Artifact `integration-timing-39874638529-1`.
- Full CI on `cf6a6fb5`, run `39760378548`, attempts 4 through 8 succeeded in a
  row. Attempt 3 failed a unit-test timeout in
  `packages/testkit/src/world-free-movement.spec.test.ts`, not an integration
  assertion.
- This merge updates the branch onto main `625c9774`. CI on the merge head is
  pending. Not merged.

### Measure matched integration command wall times — 2026-10-23, PUBLISHED

- `Vovanostm/core-hosted-integration-timing`, #295, Refs #285: a manual
  `workflow_dispatch` harness times the unchanged `pnpm test:migrations` for
  three sequential baseline/candidate pairs. Baseline
  `65d7466bb5bd34ae04ad0ef8e252b5d8808fa5a0`, candidate
  `cf6a6fb544bca5e553704225f1b6d104ae903298`. Each sample is its own clean
  checkout and a new disposable PostgreSQL. Medians are reported only when all
  three pairs are valid; the timing result is PASS only when the candidate
  median is at most 1.20 times the baseline median.
- Ordinary CI, bootstrap, packages, tests, migrations and dependencies are
  unchanged. Hosted dispatch and the six measured timings remain NOT_MEASURED
  until the workflow is on main. Published as a pull request; not merged.

### #293 merged — 2026-10-23, MERGED

- [PR #299](https://github.com/Vovanostm/warwrit/pull/299) merge `19e62633` closed #293.
  Owner disposition 2026-10-23: merge at `720bf05c` without the missing E2
  clipboard archive. Independent visual scores on that head were all at least 2;
  the verdict had been BLOCKED only for that missing file. E3 before rows were
  captured locally at `c62ad2d0` and were not committed.

### Rework #293 desktop HUD opening fit — 2026-10-22, LOCAL

- `Vovanostm/uix-179-desktop-composition-rework`, #293 Part of #179: technique
  change after visual-1 scene integration 1 — focus-only overhead badge reservation,
  milder initial-frame span (0.86), night unit emissive darkened (far mode no longer
  brighter), HUD opening margins, dock compaction, no clearHover on HUD resize.
- Source budget **291/300** against main (tests excluded). Initiative cards are 74px
  wide so six queue portraits fit at 1366×768 / 125%. Focused framing/scene
  tests and typecheck PASS. Independent visual-4 scores every applicable criterion
  ≥2 at AC1 short/125 including night value/palette; E1 on/off pairs captured on
  rework head. E2 exact `codex-clipboard-6235d07a…` PNG/state remains **NOT_FOUND**
  after bounded workspace/evidence/codex/GitHub search; E3 `c62ad2d0` before rows
  **NOT_RUN** until baseline capture. Hover-after-dock-resize drops fixed by not
  clearing hover on ResizeObserver.
- No rules/protocol/replay/schema/migration/dependency/art catalogue change.

### Publish independent session and editor proof — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-session-editor`, [PR #294](https://github.com/Vovanostm/warwrit/pull/294), #268: owner-requested #262/#231 extraction
  and issue-recorded pure autoplay/disabled allocation preserve the existing
  player journey. Source `973e036a`, independent Tier U ACCEPT at `46514ddb`,
  source scope 256/300; [contract, full retained proof, verdict and 20 JPEGs](docs/engineering/evidence/qa-hooks-session-editor/README.md).
- Coordinator validator exit 0, all nine gates PASS; evaluator 62 focused tests,
  typecheck/lint/format, genuine day/night round-8 victories and fresh mounted
  lifecycle/guards/timers PASS. Direct 25-PID/port cleanup verified before handback.
  Normal evidence commit hook PASS; final-head hosted CI remains required.
- [Current plan](docs/engineering/CURRENT_PLAN.md) reconciles #293's settled
  `79a5e407` candidate, coordinator validation 9/9 and fresh full Tier V workers;
  author matrix is not acceptance. Short native readability and E1/E2/E3 stay open.
  PR #292 attempts 4–8 now satisfy five consecutive full hosted passes; matched
  timing remains NOT_MEASURED and blocks merge. No source or acceptance waiver.
- #269 AND #262 final 20/15 and all parent gates remain required. New coordinator
  gameplay/full suites NOT_RUN; performance NOT_MEASURED. No setup/API/wiki,
  rule/protocol/replay/schema/migration/dependency change. Published as PR #294;
  final-head hosted CI and merge pending.

### Gate the owner-scope prompt and reconcile coordinator records — 2026-10-22, PUBLISHED

- `claude/tick-prompt-owner-scope`, [PR #291](https://github.com/Vovanostm/warwrit/pull/291),
  #290: source `a198ef98` independently ACCEPTed; coordinator setup PASS and
  validator exit 0, all 6 applicable gates PASS. Scope 2/300 and one closing issue;
  shell syntax/diff checks PASS. No TypeScript diff, so related tests/lint/audit
  are NOT_RUN by validator. End-to-end coordinator/model compliance NOT_RUN.
- Coordinator-only CHANGELOG/CURRENT_PLAN follow the gated source. The current
  plan now has one active status block, actual owner delegation and preserved
  history. The rejection guard remains a separate follow-up; final-head hosted
  CI and merge pending. [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md).
- #268 ordinary rework 2 follows a source-grounded pure autoplay/disabled
  allocation repair; staged 170/300 preserved, normal audit/<=300/full Tier U
  still required. Final #269 AND #26220/15, consumed fallback 1 and last ordinary
  round unchanged. #293's disjoint source-only contract prepares ahead; its
  source/runtime grant waits the sole web slot. Prior source/failure evidence kept.
- PR #292 unchanged `cf6a6fb5`: historical two CI passes, then attempt 3 failed
  coverage world-free-movement with a 5000 ms timeout; consecutive count 0/5.
  One unchanged-candidate diagnostic attempt 4 requested without code/test-limit
  changes; five passes/matched timing remain required. 0 merged PRs with playable
  proof this tick. No game-rule/API/protocol/replay/schema/migration/dependency
  change; gameplay/full suites NOT_RUN, performance NOT_MEASURED.

### Publish local isolation gates and advance independent web work — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285, owner-requested single tick:
  fresh independent reviewer4 and local evaluator4 ACCEPT at `0ffa146d`;
  source `b4d033ca`, 219/300. [Tracked evidence](docs/engineering/evidence/core-integration-db-isolation/README.md)
  includes complete contract, both verdicts and genuine day/night/victory JPEGs.
  Independent 19 lifecycle PASS, global-only child exits 0/1/7; one complete
  native smoke/eight-file 60/60 PASS with distinct migrated clones, default
  overlap/disposal and original persistent wolf effects/replay/idempotency.
  Coordinator directly verified 950 recorded PIDs absent, 21 ports clear,
  empty project-labelled Docker inventories and no play.pid before slot transfer.
- Existing coordinator validator at `fbf8ec9a`: exit 0, all 9 PASS; source unchanged.
  Evidence and coordinator records alone follow gated head. Publication enables
  required hosted proof, not whole-issue acceptance or merge: historical
  intermittent null-effects cause UNPROVEN, three matched hosted <=20% samples
  NOT_MEASURED and five complete consecutive CI NOT_RUN. #272/PR #287 held;
  #282 nested rollback/transaction assertions preserved. Main advanced through
  separately merged #289; newest main CI was in progress when checked.
- #179 independent full visual2 settled BLOCKED_ENV plus visible REWORK,
  repeated scene integration1 at native1366x768/125. Same-state all-overlays-off,
  exact historical rejected state and ten baseline rows remain missing. Source
  frozen989669ef at298/300; no new source round, cap reset or AC/Tier V waiver.
  Coordinator engineering decision allocates only read-only technique/split
  contract task_ef3fb77b5feb, actual HUD opening/camera fit/body-ground hierarchy.
- #268 accepted contract advances to sole web builder task_723e5b9418b1 with
  exclusive local checks/runtime; original three paths/<=300/normal audits/Tier U.
  Only coordinator publication audit uses existing coverage alongside source work;
  no coordinator test or runtime is allocated. #214 waits179; final component20/15
  remains on BOTH269 AND262; #263/#231 original gates retained. Native state and
  five-line issue handoffs are read back; [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md)
  is rewritten with the current queue. Daily work already complete, no duplicate
  scout/digest. This tick:0 merged PRs with playable proof; no production/rule/API,
  protocol/replay/schema/migration/dependency change. New coordinator game tests,
  full verify/stress/migrations/browser NOT_RUN; performance NOT_MEASURED.

### Validate global teardown exit propagation — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285, owner-requested single tick:
  supplemental source `b4d033ca`, report `f41b926c`, total source 219/300.
  Returned global teardown preserves nonzero process status, sets failure on real
  disposal rejection and rethrows the original error. Author 19 real-PG lifecycle
  tests PASS, including actual global-only child exits 0/1/7. Initial incomplete
  script typecheck failed; corrected complete script program and normal audit PASS.
- Ordinary merge of main `ff2f5f96` at `fbf8ec9a` has no conflicts. Coordinator
  validator exit 0, all 9 checks PASS; related 1 PASS / 18 SKIP without DB is not
  fresh database acceptance. Direct native cleanup confirms 145 recorded PIDs
  absent, six ports clear and empty project-labelled Docker inventories.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records fresh independent Tier L
  round 4 allocation; reviewer source-only, evaluator exclusive runtime. Full
  owning contract/report and earlier evidence remain under the dedicated worktree's
  .orca/core-integration-db-isolation/ (local paths). No new source round granted.
  Original failed 2/2 history, historical encounter null-effects cause UNPROVEN,
  matched hosted <=20% timing NOT_MEASURED and five full CI NOT_RUN remain required.
- WIP branch publication only, no #285 PR/merge or whole-issue acceptance. This
  tick: 0 merged PRs with playable proof. #272/PR #287 remains held for its existing
  encounter failure. #179 evaluator REWORK and live image-only visual round 2
  retain full Tier V; #214 waits #179, #268 waits exclusive checks/runtime.
  Daily work already complete. No setup/API/wiki/game-rule/protocol/replay/schema,
  migration or dependency change; coordinator full verify/stress/migrations and
  browser NOT_RUN. Documentation diff/format/readback checked before publication.

### Validate final database closure rework and resume engineering queue — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285, owner-requested single tick:
  final rework 2/2 source `83372b0b`, report `05bca4f3`, 211/300 source lines.
  Real PostgreSQL regressions reproduce lost shutdown FATAL after settled DROP,
  including prior query failure; helper retains distinct errors through completed
  closure and preserves identity. Author 15/15 real-PG lifecycle checks PASS;
  no production/assertion/worker-count/default-parallelism change.
- Coordinator validator at `05bca4f3`: exit 0, all 9 gates PASS. Related tests
  1 PASS / 14 SKIP without DB are not fresh PG acceptance. Native settlement and
  ordinary source commits verified; all 136 declared PIDs absent, 14 ports clear,
  and labelled Docker inventories empty before exclusive runtime transfer.
- Independent source-only diagnosis is committed at
  .orca/core-integration-db-isolation/terminal-effects-diagnosis.md.
  The previous eight-file 59 PASS / 1 FAIL is retained: null terminal effects at
  unchanged encounter line 4156 remains unexplained. Batch selection, outer guard
  or leadership deferral require the original invocation's branch trace before
  cleanup. Leadership is a lead, not a reproduced cause or authorized fix.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records fresh Tier L round 3
  reviewer/evaluator allocation, exclusive runtime and preserved #272/#282 proof.
  Original hosted <=20% timing NOT_MEASURED and five full CI NOT_RUN remain gates.
  Under 2026-10-21 engineering delegation, #179's process-only recovery question
  is resolved: one supplemental shared-projection correction, total <=300, all
  original AC/DoD and full Tier V; original two failed reworks remain recorded.
  #179 waits #285 cleanup; #214 waits #179, #268 its web turn. No acceptance waiver.
- Published WIP branch only; no #285 PR/merge or player acceptance, 0 merged PRs
  with playable proof this tick. #274/#280 unresolved REWORK still blocks merge.
  Daily work already complete; no duplicate scout/metrics/digest. Coordinator
  browser/full verify/stress/migrations NOT_RUN; hosted timing NOT_MEASURED.
  Documentation format/diff/readback checked. No setup/API/wiki/game-rule,
  protocol/replay/schema/migration/dependency contract changed.

### Retain isolated encounter failure and queue final lifecycle rework — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285, owner-requested single tick:
  evaluator round 2 REWORK at `0998c1d5`; source `9ea84fcf` unchanged, 200/300.
  Independent 13 real-PG lifecycle tests PASS. SQL confirms eight distinct
  migrated databases, default parallel execution and per-file/global disposal.
- Native migration suite: 59 PASS / 1 FAIL / 0 SKIP. The unchanged encounter
  terminal-effects assertion at line 4156 still fails after victory; later
  terminal proof/root/receipt/idempotency assertions NOT_RUN. Shared-database
  causality and the remaining fixture/clock/batch cause remain UNPROVEN.
  Mill day/night move/bow and round-7 victory are sampled browser evidence only.
- Reviewer round 2 REWORK identifies lost Client error during awaited end();
  source risk UNEXECUTED. Queue final rework 2/2 within the same seven paths,
  retaining all original AC/Tier L, normal audit and <=300 source-line scope.
  Remaining encounter failure needs separately bounded diagnosis; no production
  or assertion change is authorized by this lifecycle allocation.
- Exact evaluator settlement verified and recorded before acknowledgment.
  Coordinator directly checked all 23 recorded PIDs absent, six ports clear,
  and empty project-labelled Docker container/network/volume inventories.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records exclusive runtime
  handoff and queue. Verdict/evidence remain in the dedicated worktree under
  .orca/core-integration-db-isolation/eval-2.md and eval-2-evidence/ (local paths).
- WIP branch publication only; no PR/merge or acceptance. Matched hosted <=20%
  timing NOT_MEASURED; five full CI runs NOT_RUN. #272/#282 evidence retained.
  Coordinator tests/typecheck/validate/browser NOT_RUN this tick; documentation
  format/diff/readback checked before publication. No setup/API/wiki/game rule,
  protocol/replay/schema/migration/dependency change.

### Validate database lifecycle rework and request fresh Tier L — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285, owner-requested single tick:
  rework 1/2 source `9ea84fcf`, report `2824c81f`, source scope 200/300. Exact
  generated database targets enter the cleanup ledger before CREATE; Client error
  events reject the awaited lifecycle operation; failed cleanup retains both
  original and complete cleanup errors. Four allocated source/test paths changed;
  no production, assertion, worker-count or default-parallelism change.
- Author real PostgreSQL regressions cover committed CREATE with lost reply for
  empty/template/clone allocations, SQL existence before cleanup, absence after,
  another run's surviving database and real cleanup-error identity: 13 PASS.
  These repair the reproduced round-1 findings; fresh independent acceptance is
  still required. Local owning report: core-integration-db-isolation/.orca/
  core-integration-db-isolation/report.md (tracked on this branch).
- Coordinator verified native settlement and clean committed source; validator
  at `2824c81f` exit 0, all 9 gates PASS. Related 1 PASS / 12 SKIP without DB
  supplies no fresh database proof. All 44 declared PIDs absent, all 18 ports
  clear and labelled Compose inventories empty before exclusive slot transfer.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records fresh round-2 Tier L
  review/evaluation allocation. Preserve historical REWORK/eight-file/60-test
  evidence, #272 accepted proof and #282 assertions; hosted <=20% timing remains
  NOT_MEASURED, five full CI runs NOT_RUN. WIP branch checkpoint publication only;
  no PR, merge or player-acceptance claim; 0 merged PRs with playable proof.
  No setup/API/wiki/rule/protocol/replay/schema/migration/dependency change.
  Full local verify/stress/migrations/browser NOT_RUN by coordinator this tick.

### Reproduce database cleanup failure and schedule bounded rework — 2026-10-22, LOCAL

- `Vovanostm/core-integration-db-isolation`, #285: owner-requested single tick
  records independent Tier L evaluator REWORK at `284efd79`. A real PostgreSQL
  CREATE reply dropped by a private TCP proxy reproduced the missing cleanup
  ledger entry and unhandled Client error. This supersedes the earlier source
  risk's UNEXECUTED status; no implementation fix or acceptance claimed here.
- Evaluator ran all eight native integration files / 60 tests and nine lifecycle
  checks successfully, observed migration status, overlap and per-file disposal,
  and played the mill through move/bow and round-7 victory with day/night captures.
  Persistent encounter assertions and browser lab smoke remain separate evidence.
  Local verdict/evidence: core-integration-db-isolation/.orca/
  core-integration-db-isolation/eval-1.md and eval-1-evidence/ (untracked).
- Exact native settlement/result verified, recorded before acknowledgement and
  released. Coordinator independently found 18 owned PIDs absent, seven ports
  clear and empty labelled Compose inventories. First rework 1/2 is allocated
  inside the existing seven-path ownership, preserving exact-name cleanup,
  original errors/assertions, ordinary audit, <=300 source lines and Tier L.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) holds the operational handoff.
  Matched hosted <=20% duration NOT_MEASURED and five full CI runs NOT_RUN remain
  mandatory. Source unchanged `0b0c44eb`; no PR/merge, zero merged PRs with playable
  proof. Coordinator game checks/runtime NOT_RUN; documentation checks only.
  No rule, API, wiki, schema, replay, migration or dependency change. Existing
  #179 cap question, #272/#282 proof, #274/#280 REWORK and daily marker retained.

### Queue isolation rework after independent source review — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285: fresh Tier L source reviewer
  returned REWORK at `284efd79`. In `scripts/integration-database.ts`, a committed
  CREATE with a failed acknowledgement can escape the cleanup ledger, which is
  updated only after success. This is an independently traced source risk;
  reproduction NOT_RUN. Reserve only exact run-owned targets before CREATE and
  retain original errors in the next bounded rework; no source fix in this tick.
- Exact task/dispatch/sender/result and full verdict were checked, recorded before
  acknowledgement, then released. Local verdict path:
  core-integration-db-isolation/.orca/core-integration-db-isolation/review-1.md.
  Evaluator `task_cf926bbb6c7d` / `ctx_c4c26582a636` remains live with exclusive
  checks/DB/browser/runtime; finding forwarded. Combine all gate findings after
  its settlement and positive cleanup before starting the first rework.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records this one-tick handoff.
  Source remains `0b0c44eb`, scope 176/300; prior validator exit 0 / 9 gates PASS
  is retained evidence. New coordinator game tests/typecheck/validator/runtime
  NOT_RUN. Original full eight-file cleanup/persistent journey, matched hosted
  <=20% timing and five full CI runs remain outstanding; no acceptance waiver.
  No issue-state transition, PR or merge; 0 merged PRs with playable proof.
  #179 recovery cap, #214/#268 queue, #272 failed CI and #274/#280 REWORK retained;
  daily work already complete. No setup/API/wiki/rule/protocol/replay/schema/
  migration/dependency contract changed. Documentation commit publication only.

### Advance file-isolation implementation to independent gates — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`, #285: source `0b0c44eb`, report
  `9896b585`; branch checkpoint only, no PR or merge. Owner-requested single tick
  verifies exact native settlement and normal commits, records/acknowledges both
  messages and releases the settled builder. Source scope 176/300.
- Four integration lifecycle scripts, integration-only Vitest hooks and
  `test:migrations` now allocate a migrated template, one database per selected
  file and isolated migration smoke. All eight files selected; worker count and
  existing assertions unchanged. No production or released migration changed.
- [Build report](.orca/core-integration-db-isolation/report.md): nine real-PG
  lifecycle checks and two native integration files are author evidence;
  coordinator validator exit 0, 9/9 PASS at `9896b585`. Related test result
  1 PASS / 8 SKIP without a DB is not additional database proof. Direct coordinator
  readback found all 16 reported PIDs absent and three ports clear. SQL cleanup
  raw log missing; independently repeat. Lost-CREATE-reply cleanup advisory
  retained for fresh reviewer, not reproduced or accepted.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) schedules fresh Tier L review
  and exclusive evaluator checks/runtime. Full eight-file/migration and persistent
  victory/effects proof pending; matched hosted <=20% timing NOT_MEASURED and five
  full CI runs NOT_RUN. #272/#282 proofs retained, PR #287 CI failed; #179 remains
  at its existing recovery-cap question. No new issue, duplicate daily work or
  criterion waiver. Zero merged PRs with playable proof; no rule/API/wiki/replay/
  schema/dependency change. Full local verify/stress suites NOT_RUN.

### Accept isolation contract and retain exact CI blocker — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`: owner-requested single pipeline tick
  accepts #285's complete five-section contract after exact native settlement,
  result and live-issue readback. Contract worker released (`no_owned_resource`).
  Finite proposed lifecycle-script/config/test ownership is recorded in local
  slice overrides; implementation waits for #179 exclusive checks/runtime cleanup.
  Existing CI enables two integration files, proposed isolation enables eight;
  shared-database causality and the <=20% timing target remain unproven.
  All original disposal, parallelism, five full CI and Tier L gates remain.
- [PR #287](https://github.com/Vovanostm/warwrit/pull/287) native `c07b88d9`
  remains OPEN/red. Advisory leadership-choice pause is an unproven diagnostic
  lead for the null terminal timestamp, not a diagnosed cause or production fix.
  Preserve the assertion; next owned rerun observes admission/revision/leadership
  state. Original #272 proof and merged #282 rollback regression stay intact.
- Recorded/acknowledged four mailbox messages; forwarded sampled short-desktop
  day/night readability concerns to the sole #179 builder. No final Tier V
  verdict or repeated measurement is claimed. [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md)
  retains all original criteria, exclusive runtime ownership and deferred slices.
  No new worker, issue, label change or daily repeat; 0 merged PRs with playable
  proof. Local game tests/typecheck/build/DB/browser NOT_RUN, performance
  NOT_MEASURED; no setup implementation/API/wiki/game-rule/replay/migration change.
  Initial Markdown format check failed; formatting corrected before commit.
  The pnpm wrapper materialized pinned dependencies automatically during that
  check; no source or lockfile change and no setup/runtime/DB command ran.

### Resume interrupted coordinator checkpoint — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`: owner-requested single pipeline tick
  completes the interrupted documentation correction below. The new OIDC proof
  link points to unmerged PR #287, where that evidence exists; historical records
  remain intact. [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) retains #285's
  live read-only contract and #179's sole builder/checks/runtime allocation.
- Recorded and acknowledged two #179 advisories before relaying to its existing
  dispatch: possible initial-fit/full-field pan-limit overwrite (sender source
  review; browser NOT_RUN), and provisional ground detail concerns (cause
  unverified). Original full Tier V and size/depth/matrix criteria remain.
  Clean #179 head `514943b7` observed; no evaluator acceptance is claimed.
- Native PR #287 still has failed final-head CI at `c07b88d9`; #274/#280 retain
  REWORK. No PR merged, no duplicate worker or daily work. Markdown format,
  scoped diff and changed-section local links checked; local game tests,
  typecheck, build, DB/browser and full suites NOT_RUN; performance NOT_MEASURED.
  No source, setup/API/wiki/game-rule/replay/schema/migration contract changed.

### Route encounter CI failure to existing isolation issue — 2026-10-22, PUBLISHED

- `Vovanostm/core-integration-db-isolation`: one owner-requested pipeline tick;
  #272 / PR #287 at `c07b88d9` remains unmerged after native CI run
  `39715279402` failed the encounter v5 wolf terminal-effects assertion at
  `postgres.integration.test.ts:4156` (`effects_applied_at` null, 24 pass / 1 fail).
  Existing #285 already reports this exact failure; no duplicate issue and no
  independently proven shared-database cause. OIDC source and Tier L proof remain.
- Coordinator activates #285 as a dedicated Tier L read-only contract, retaining
  every original criterion, including <=20% integration duration and five full
  CI passes. Setup, source, checks and runtime are deferred while #179 owns its
  exclusive slot; contract must establish minimal ownership and shared-script
  sequencing before any implementation. No #285 fix or acceptance is claimed.
- Native #179 builder remains live, feature `6ce7f587` clean at observation.
  Coordinator directs removal of the newly added optional bespoke PNG byte
  decoder through a normal follow-up commit; preserve catalogue fit/upward-step/
  widened-B001/unchanged-height regressions, browser alpha measurements and
  original full Tier V. Existing #214 freeze and #268 queue remain.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records current continuation;
  issue comments read back exactly, mailbox advisory recorded before ack,
  #285 dispatch/worktree/liveness verified. Local game tests, typecheck, builds,
  DB/browser and full suites NOT_RUN; performance NOT_MEASURED. Documentation
  format/diff checks apply; no game-rule/API/wiki/replay/schema/migration change.
  Initial local-link check failed: OIDC evidence exists only on unmerged #287;
  corrected the new status link to that PR. Zero merged PRs with playable proof;
  daily work already complete.

### Restore coordinator history before OIDC merge — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`, [PR #287](https://github.com/Vovanostm/warwrit/pull/287):
  final diff inspection found integration `30a38904` had removed historical
  CHANGELOG/CURRENT_PLAN entries. Restore the dated records from both parents;
  this corrects earlier claims that both histories had been retained.
- Source `37f35c6b`, Tier L reviewer/evaluator ACCEPT and integrated validator
  9/9 remain unchanged. Final published head `47bd3a8b` had green clean-checkout
  CI and PR scope; this documentation correction requires fresh hosted CI.
- #179 keeps its live sole web builder and exclusive runtime; #268 remains queued,
  #214 waits scene integration. Interim critic observations are advisory only;
  exact W01/80 px and full Tier V acceptance remain unproven. #274/#280 REWORK.
- Ordinary diff, history readback, local links, Markdown format and PR scope are
  the relevant checks; game tests/typecheck/runtime NOT_RUN for this docs-only
  correction. [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records continuation.

### Publish accepted OIDC test isolation — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`, #272: replace global rejection
  counts with one finite test-owned issuer query, including the attempted
  wrong issuer and sessions joined to owned accounts; original assertions and
  ordinary parallelism remain. No production authentication change.
- [Contract, author history, independent verdicts and day/night proof](docs/engineering/evidence/core-oidc-count-isolation/README.md):
  reviewer ACCEPT `72b6e4eb`, evaluator ACCEPT `6db7dd20`; source `37f35c6b`
  unchanged. Author account/session mutations fail the preserved equality and
  restore; five consecutive real PostgreSQL parallel runs PASS 60/60 each.
  Evaluator inspected those logs and independently played mill to round-8
  victory; independent OIDC auth runtime NOT_RUN.
- Ordinary main `c62ad2d0` integration `30a38904` conflicts only in coordinator
  records; both histories retained. Validator exit 0, 9/9 PASS; related OIDC
  skips without DB and does not replace author proof. Positive browser PID/port
  cleanup confirmed. This commit is being published; final CI/merge pending; no waiver.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records #179 next sole web
  allocation and frozen #214. Complete ignored native proof is retained in the
  coordinator before cleanup. No setup/API/wiki/rule/replay/schema/migration/
  dependency change; full local integrated suites NOT_RUN, performance NOT_MEASURED.
- Record-update automation initially could not locate the merged history marker;
  conflict resolution had succeeded, but the status rewrite was NOT_RUN then.
  This entry and the new status block correct that record before publication.

### Publish accepted selection and autoplay extraction — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-selection-autoplay`, [PR #286](https://github.com/Vovanostm/warwrit/pull/286),
  #267: independent Tier U ACCEPT at `de77fa3d`, source frozen `9ccabbd9`.
  Extraction `b2520b1b` and callback regression relocation `cc98765f` preserve
  controls, refs, 550/750 ms timers, guards and transport. Scope 159/300.
- [Contract, complete author history, independent verdict and eleven JPEG captures](docs/engineering/evidence/qa-hooks-selection-autoplay/README.md)
  accompany publication. Coordinator validate exit 0, 9/9 PASS; 49 related tests,
  callback hits 10/17 after ordinary refresh. Evaluator independently passed
  49 focused tests and genuine day/night mill victories, real mounted
  selection/reset, 549+1 timing, React-only unmount/listener cleanup,
  held-response/replacement and reachable failure/admission states.
- Opponent-view browser row unreachable through ordinary synchronous routes:
  current source + existing production-policy regression, per documented
  proof-format decision. Internal ref ordering remains source-only where stated;
  baseline console comparison NOT_RUN, initial favicon 404 retained without
  inherited-error claim. Owned runtime/browser stopped; tracked tree clean.
- Only evidence and coordinator records follow gated head. Hosted final-head CI
  and merge pending; 0 merged PRs with playable proof so far this tick.
  #272 retains mutation/five real parallel-pass/Tier L gates; #214 next web slot.
  #268/#269/#262/#263/#231 remain open; final component 20/15 still required on
  #269 AND #262. Infrastructure #274/#280 unresolved REWORK blocks merge.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records continuation.
  No setup/API/wiki/rule/replay/schema/migration/dependency change; full local
  verify/stress/migrations/build NOT_RUN, performance NOT_MEASURED.

### Tick prompt is not owner scope — 2026-10-22, PUBLISHED

- `claude/tick-prompt-owner-scope`, #290: the coordinator wrote status blocks in
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) whose scope line quotes the
  tick prompt as the owner's words, against
  [warwrit-orca](.agents/skills/warwrit-orca/SKILL.md). The prompt in
  `scripts/orca-pipeline-tick.sh` now says it is the tick script, never owner
  scope, and that CURRENT_PLAN keeps exactly one status block. CURRENT_PLAN is
  left to its single writer, the coordinator.
- A `scripts/check-current-plan.sh` rule rejecting "Perform exactly ONE tick" is
  deferred to a follow-up on #290: it would fail every PR's "PR scope" job until
  main's CURRENT_PLAN is clean. Checks: `bash -n` on the script and
  `scripts/check-pr-scope.sh`; effect on ticks NOT_MEASURED until ticks run on main.

### Cut coordinator tick context — 2026-10-22, MERGED

- Merged 2026-10-22 as [PR #289](https://github.com/Vovanostm/warwrit/pull/289) (65d7466b).
- `claude/orca-coordinator-context`, #288: coordinator cost. Measured
  2026-10-21/22: 100 ticks, 181.9M input of which 11.0M uncached, versus 5.5M
  uncached for all workers. Per-call context climbed from 27k to 110–125k tokens
  within a tick, mostly from whole-file reads of the skill and a 397 KB
  `checkpoint.json` holding 134 history keys and 19 finished slices.
- New `scripts/orca-checkpoint-compact.sh` runs before every tick and removes
  tick records, worker receipts, old history entries and finished-slice detail
  (400 KB → 122 KB on a copy of the live file); removed parts go to
  `.orca/pipeline/archive/checkpoint-history.jsonl`. The digest lists active
  slices, the tick prompt asks for narrow reads, and `scripts/orca-metrics.sh`
  reports uncached input and output separately. Rule in
  [warwrit-orca](.agents/skills/warwrit-orca/SKILL.md) § Principles.
- Review: independent critic REWORK on `64da03fe` (ownership lists trimmed,
  [ready] rework budget and findings dropped); fixed by removing only known
  history keys. Checks: compaction run twice on a copy (second run no-op; all
  `ownership`, rework-round and pending-findings keys kept), digest and metrics
  run against live state, `bash -n` on changed scripts. Effect on tokens per
  tick NOT_MEASURED until ticks run on main.

### Retain initial sizing evidence and sequence existing P0 — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-selection-autoplay`: coordinator processed two preparation
  messages for existing [#179](https://github.com/Vovanostm/warwrit/issues/179#issuecomment-6330520609).
  Independent critic reports W01 A 18±5 px / C 19±5 px in the initial 1440×900
  frame against wiki D3 80 px; width ratio about 25±8% is less certain.
  Coordinator checked native evaluator Start/seed/viewport → screenshot → later
  Overview ordering, and current D3 text; pixel measurements were not repeated.
  This is inherited sizing debt, not a claimed #267 extraction regression or
  full visual verdict.
- Under delegated sequencing authority, local pipeline overrides put #179 after
  reserved #214 and before inactive #201/playback owners. No source start,
  numerical spacing decision, new mechanic, ownership expansion or acceptance
  waiver. Original catalogue-derived spacing, AC/DoD and full Tier V remain.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records the queue; the issue
  comment was read back exactly after one write. First comparison incorrectly
  stripped its trailing newline; corrected comparison PASS.
- #267 evaluator remains live with the exclusive checks/runtime slot; #272
  waits next for checks, #214 for the next web result. PRs #274 and #280 have
  green snapshot CI but unresolved REWORK, so neither merges. Daily work was
  already complete; no duplicate scout. This tick: 0 merged PRs with playable
  proof. Game tests/typecheck/runtime NOT_RUN, performance NOT_MEASURED.
  No setup/API/wiki/game-rule/protocol/replay/migration contract changed.

### Validate selection extraction after callback discovery repair — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-selection-autoplay`, #267: normal test commit `cc98765f`
  relocates existing production callback regressions with all assertions intact;
  extraction `b2520b1b` is unchanged. Author focused/related 49 tests, normal
  audit and validator 9/9 PASS; real callback hits 10/17 survive ordinary refresh.
  Source scope 159/300. Mounted timing, admission and day/night victory smoke
  are author evidence; independent Tier U retains all unmeasured cases.
- Ordinary main `00117aa1` integration preserves both changelog histories;
  only the changelog conflicted, no source conflict. Coordinator validation at
  `9ccabbd9`: exit 0, all 9 gates PASS, related 49 tests. Fresh Tier U task
  `task_99c8547e4ba0` / `ctx_a1732d6d1a89` is live; no ACCEPT/PR yet. Local proof:
  `.orca/qa-hooks-selection-autoplay/` in its dedicated worktree.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records queue and gates.
  Final component 20/15 remains on #269 AND #262; #268 follows #267.
  #272 preserves original mutation/five-pass/Tier L after merged #282.
  No setup/API/wiki/rule/migration change; full local suites NOT_RUN,
  performance NOT_MEASURED. Fresh source-only PR #274 review allocated at
  `684b7ba3` settled REWORK: stale main-CI evidence risk and tilde-fence
  status-length bypass. Exact settlement/report recorded, ack/release complete;
  source-only review, runtime NOT_RUN. Existing author fixes before fresh gates.
  #267 proof-format clarification uses current server source and existing policy
  regression for unreachable opponent-view browser state; all reachable mounted
  and day/night criteria retained. Local contract appendix records the decision.
  This tick: 0 merged PRs with playable proof.

### Resume retained extraction with real callback coverage — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-selection-autoplay`, #267: retained 159-line extraction
  committed normally at `b2520b1b` after merged callback and Start prerequisites.
  Focused 49 tests, typecheck, scoped lint/format, normal audit and validator
  9/9 PASS. Required normal-refresh callback proof FAIL: only 10 consumer tests
  selected; production applyLatest/endBattle remain uncovered. Runtime, mounted
  lifecycle, day/night and independent Tier U NOT_RUN; stash and patch retained.
- Coordinator allocates the existing second rework round to relocate real
  callback regressions into the changed consumer test boundary with all assertions
  preserved. No production/tool change or proof waiver; original budgets and
  final #269 AND #262 component 20/15 remain. Full local owning report and
  amendment: `.orca/qa-hooks-selection-autoplay/` in the dedicated worktree.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md): #214 complete contract accepted
  and queued behind #267; #282 CI pending, #272 follows it. PR #274 hosted CI
  fails bridge-v5 terminal effects assertion. No setup/API/wiki contract change.
  Full verify/stress/migrations/build NOT_RUN locally; performance NOT_MEASURED.

### Integrate prerequisites before retained selection extraction — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-selection-autoplay`, #267: ordinary main `df540c2c`
  integration preserves both record histories. Source WIP retained in exact
  named stash `b2aeabd0` and local binary patch, unapplied until merge finishes.
  First resume stopped on shared-record conflicts only; no checks/runtime.
  Coordinator resolved those conflicts; budgets and accepted scope unchanged.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records merged #271 proof,
  #284 revalidation/CI, #214 read-only contract and #267 continuation.
  No extraction acceptance/source delivery yet; source checks/browser NOT_RUN
  on this resumed candidate, no setup/API/wiki change, performance NOT_MEASURED.

### Accept selection/autoplay contract and assign build — 2026-10-22, LOCAL

- `Vovanostm/qa-hooks-selection-autoplay`, [#267](https://github.com/Vovanostm/warwrit/issues/267):
  accepted the complete five-section child A contract under the existing #262
  engineering split. Exact native completed task/dispatch/result/report matched,
  recorded before acknowledgment and release; clean source base `61a91600`.
- Sole web builder assigned only CombatLab.tsx and allocated tests; controller.ts
  stays read-only. Preserve guards, synchronous refs and 550 ms / 750 ms timers;
  estimate 175–215 source additions plus removals, hard stop 300. Candidate
  scope/complexity NOT_MEASURED; code and runtime acceptance NOT_RUN.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records builder/scout tasks,
  current dependencies and daily metrics: 10 rolling-day merges, at least 5 with
  recorded play proof; 0 failed worker runs versus 5 previously, no regression
  trigger. #262 and #231 remain open; #268/#269 and #263–#265 retain sequencing.
  This tick has 0 merges; no new rule, migration, deployment or acceptance waiver.
- Documentation diff/format/link checks accompany the normal commit; game tests,
  coverage, validation, typecheck and browser NOT_RUN by coordinator. No wiki,
  setup or API contract changed. Native dispatch and handoff follow this push.

### Merge visible Start and integrate rollback candidate — 2026-10-22, PUBLISHED

- `Vovanostm/core-world-rollback-isolation`: [PR #283](https://github.com/Vovanostm/warwrit/pull/283)
  merged as `df540c2c` at expected `3a97b679`; #271 closed/done. Final-head CI,
  scope and independent Tier U proof PASS; 1 merged PR with playable proof this tick.
  [Contract/verdict/captures](docs/engineering/evidence/uix-editor-primary-start/README.md)
  remain tracked; local proof retained and fully-pushed clean worktree removed.
- Ordinary merge of that main into [PR #284](https://github.com/Vovanostm/warwrit/pull/284)
  preserves both record histories; only CHANGELOG/CURRENT_PLAN conflicted.
  Accepted #282 test source unchanged. Integrated validator at `5b6a3e6a`
  exit 0, all 9 gates PASS; final-head hosted CI pending;
  #272 keeps its own mutation/five-pass/Tier L gates. #267 WIP/budgets preserved;
  bounded resume task `task_93e6f5312ecf` is live after both prerequisites merged.
  #214 technical ownership ordering moves before inactive #198/#212; dedicated
  read-only retained-contract refresh `task_cfa9df48704d`, no source/runtime.
  Full original issue proof and visual rubric remain; builder waits #267.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records the continuation.
  No setup/API/wiki change; full suites NOT_RUN locally, performance NOT_MEASURED.

### Readable status block and main-red rule — 2026-10-22, PUBLISHED

- `claude/plan-check-main-red`: owner «да» to the 2026-10-22 proposal after
  main went red on a shared-database race in `oidc.integration.test.ts`
  ([#272](https://github.com/Vovanostm/warwrit/issues/272)) and the coordinator
  wrote tick logs and the tick prompt as «owner scope» into `CURRENT_PLAN`.
- `scripts/check-current-plan.sh` in the `PR scope` workflow: the status block
  (first `##` section) has at most 40 non-empty lines.
- warwrit-orca: main red first (rerun failed jobs once, then a `P0` issue that
  is refilled first and blocks other merges); status block rewritten in place
  with the owner's own words as scope.
- Independent review REWORK on 2a8d6ba8 fixed: a deleted or empty status
  block (history headings only) now fails, `##` inside code fences is ignored,
  the block must name the coordinator, the step runs even after a scope
  failure; main-red is its own step 2a and a condition of the merge row, the
  fix PR is exempt, PRs failing only on the main-red test are held, not
  reworked.
- Checks: current plan PASS (28 lines); deleted block, empty block, fenced
  45-line block, block without coordinator and missing file FAIL; `bash -n`;
  Prettier.

### Publish independently reviewed rollback isolation — 2026-10-22, PUBLISHED

- `Vovanostm/core-world-rollback-isolation`, #282: test-only disposable database
  isolates destructive rollback from ordinary concurrent identity/encounter
  writers. Preserve writer/down blocking, SQLSTATE 55000, exact route/receipt
  identities, complete retained clocks and migration/fresh-install assertions.
  Source `961ff8e3` / `2557e2df`; integrated frozen head `d553215b`.
- Fresh Tier D reviewer ACCEPT based on source and retained native evidence;
  reviewer tests/runtime NOT_RUN. Author baseline identifies 0011 DROP versus
  encounter INSERT lock cycle; five ordinary parallel eight-file runs each
  PASS 60/60, zero skips; two deliberate lifecycle failures clean up. Normal
  commits/audits PASS. Coordinator validate exit 0, 9/9 PASS; related tests
  3 PASS/11 SKIP without DB URLs are not database acceptance.
- [Contract, author report and independent verdict](docs/engineering/evidence/core-world-rollback-isolation/README.md)
  accompany publication. Later commits only evidence/coordinator records;
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records hosted-CI/merge gates.
  No merge or player-feature delivery claimed; 0 merged PRs with playable proof
  this tick. #272 retains separate mutation/Tier L gates after #282; #271 waits
  PR #283 CI; #267 WIP/budgets preserved; no duplicate daily work.
- No production/auth/rule/replay/schema/released migration/setup/API change;
  existing wiki contracts unchanged. Full verify/stress/migrations/browser
  NOT_RUN here; performance NOT_MEASURED. Raw native logs remain local in the
  slice worktree under `.orca/core-world-rollback-isolation/`.

### Text tier for the Orca pipeline — 2026-10-22, PUBLISHED

- `claude/orca-text-tier`: the 2026-10-22 text critique (owner question «Качество
  … текстов на высоком уровне?») rejected the campaign, first-hunt and combat
  UI text; follow-ups #275–#279 need the text critic, but the pipeline had no
  text gate. New tier T (as U + text critic, `prompts/text.md`); builders of
  text slices write `.orca/<slice>/text.md` as the critic's input.
- Independent review REWORK on d6417d5a fixed: rework refreshes `text.md`
  (build steps 3–6); tier T always writes it; a missing/stale input is a
  step-6-only rework outside the budget; tier lists (budget, evaluator, close
  views, slice plan, epic contract) include T; the critic reads its previous
  round and maps REJECT/BLOCKED to REWORK/BLOCKED_ENV.
- Checks: Prettier. Effect NOT_MEASURED.

### Validate rollback DB isolation and dispatch fresh review — 2026-10-22, PUBLISHED

- `Vovanostm/core-world-rollback-isolation`, [#282](https://github.com/Vovanostm/warwrit/issues/282):
  source commits `961ff8e3` / `2557e2df` extract rollback phases and isolate
  destructive test DDL in one disposable database. Only the owned world-route
  integration test changes; production/auth/released migrations stay unchanged.
  Native baseline identifies 0011 FK-table DROP versus encounter-command INSERT.
- Builder evidence: focused real DB checks, two intentional failure-cleanup
  probes, typecheck/format and both normal audits PASS; five consecutive
  default-parallel eight-file runs each 60/60 PASS, zero skips, combined proof
  `d118029f`. Native URL readback retains shared primary OIDC/company/encounter
  and separate FIRST HUNT; all owned DB/client/container/volume/network cleanup
  recorded. Author evidence does not substitute for the fresh reviewer.
- Ordinary main integration `d553215b` preserves both changelog histories;
  no source conflict. Coordinator validator exit 0, 9/9 PASS, scope 0 non-test
  source lines. Related tests: 3 PASS / 11 SKIP without DB URLs, explicitly
  separate from the builder's actual database runs. Fresh Tier D reviewer
  `task_3458072eeedf` is live on that frozen head; no verdict or PR yet.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records the exact handoff,
  pending #283 final CI, preserved #267 WIP and independent #272 mutation/Tier L
  gates. Local contract/report/proof: `.orca/core-world-rollback-isolation/`
  in the dedicated worktree. Source and records published for continuation;
  no #282 merge or player-feature completion claimed, 0 merges this tick.
  Full verify/stress/migration suite/build/browser NOT_RUN for this Tier D;
  test-helper complexity and performance NOT_MEASURED. No API/setup/wiki change.

### Integrate current main for rollback isolation gates — 2026-10-22, LOCAL

- `Vovanostm/core-world-rollback-isolation`, #282: ordinary merge of main
  `fc5d642d` retains both changelog histories; only the changelog conflicted.
  Accepted source commits `961ff8e3` and `2557e2df` are unchanged.
  Coordinator validation and fresh Tier D review remain pending.

### Accept rollback-isolation contract and preserve runtime ownership — 2026-10-22, PUBLISHED

- `Vovanostm/core-world-rollback-isolation`, [#282](https://github.com/Vovanostm/warwrit/issues/282):
  coordinator accepted the complete read-only contract after exact native
  Task/Dispatch/result readback. Shared destructive-DDL exposure is traced;
  the actual deadlock cycle remains unproven. Local contract is
  core-world-rollback-isolation/.orca/core-world-rollback-isolation/contract.md.
- Proposed change owns only world/routes.integration.test.ts: isolate the
  destructive rollback case, preserve all receipt/clock/locking assertions,
  capture native deadlock diagnosis and require five real parallel passes.
  Source implementation and all new game/DB/validator checks NOT_RUN.
  #282 remains planning until live #271 evaluator releases the checks/runtime
  slot; #272 retains `37f35c6b`, its five-pass requirement and Tier L gates.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records continuation,
  preserved #267 WIP/budget and broader visual discovery on existing
  #179/#201/#188/#189 without adding #271 conditions. Contract worker settled,
  recorded before acknowledgment and released (no owned resource).
  Records only are published; no source, API/setup/wiki contract or migration
  change. No PR/merge; 0 merged PRs with playable proof this tick.
  Daily work already complete and not repeated; visual acceptance unclaimed.

### Revalidate visible Start against current main — 2026-10-22, PUBLISHED

- `Vovanostm/codex-uix-start-action-271`, [PR #283](https://github.com/Vovanostm/warwrit/pull/283):
  ordinary merge of current main `fc5d642d`; changelog-only conflict resolved
  retaining both histories. No source conflict or change to accepted UI code
  `f98040f9`; later changes are evidence, records and the main merge.
- Coordinator revalidation at integrated `98cbb077`: exit 0, 9/9 PASS,
  nine related tests PASS. Scope remains 36 source lines, excluding tests.
  Tier U ACCEPT and independent played proof remain valid for unchanged code.
  Final hosted CI and expected-head merge remain pending; 0 merges this tick.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records #282's clean author
  commits and pending independent Tier D review, #272's separate acceptance,
  and retained #267 WIP. Attributed agent scope expansion is recorded locally
  as unverified authority; no new milestone activated. No API/setup/wiki change.
  Full verify/stress/migrations/build NOT_RUN locally; performance NOT_MEASURED.

### Integrate current merge authority before Start delivery — 2026-10-22, LOCAL

- `Vovanostm/codex-uix-start-action-271`, [PR #283](https://github.com/Vovanostm/warwrit/pull/283):
  merge current main `fc5d642d` by ordinary merge before the expected-head gate.
  Preserve both changelog histories; only the changelog needed conflict resolution.
  No source conflict or change to accepted `f98040f9` UI behavior.
  Revalidation and hosted CI for the integrated candidate remain pending.

### Publish first-viewport combat Start proof — 2026-10-22, PUBLISHED

- `Vovanostm/codex-uix-start-action-271`, #271: the existing Start action and
  readiness/error feedback now precede the editor. Frozen source `f98040f9`,
  36 source additions plus removals excluding tests; launch/reset guards retained.
- Independent Tier U ACCEPT: real round-8 mill and round-10 deserter victories,
  first viewport/default/preset/result return, actual draft/request equality,
  keyboard focus/Enter, invalid and duplicate-pending guards; 1440 × 900 day/night,
  bounded 1366 × 768 fit. Runtime/browser cleanup positively confirmed.
  [Contract, full verdict and evaluator captures](docs/engineering/evidence/uix-editor-primary-start/README.md).
- Coordinator validator exit 0, 9/9 PASS, nine related tests PASS; normal audit
  PASS with five inherited findings retained. No duplicate test rerun this tick.
  Hosted CI and merge pending after publication; 0 merged PRs with playable proof so far.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records sole core/check-slot
  handoff to #282 and preserved #272/#267 dependencies. Full verify/stress/migrations/
  production build NOT_RUN locally; performance NOT_MEASURED. Full scene/art/M1
  acceptance unclaimed. No API/setup/wiki/rule/protocol/replay/renderer change.

### Validate visible editor Start and schedule independent proof — 2026-10-22, PUBLISHED

- `Vovanostm/codex-uix-start-action-271`, [#271](https://github.com/Vovanostm/warwrit/issues/271):
  source `f98040f9` moves the single existing Start/reset/feedback group before
  the long editor, retaining guards, current draft and transport. Guarded ready
  feedback, normal-flow spacing and keyboard focus address first-screen
  discoverability. Only two editor functions, guard assertions and action CSS;
  36 source additions plus removals. No mobile layout or new game rule.
- Coordinator validator exit 0, all 9 gates PASS, 9 related tests PASS, scope 36.
  Normal commit/audit PASS; 5 inherited findings and styling advisories retained.
  Full builder contract/report and clean commit matched exact native settlement
  before acknowledgment and release (no owned resource). Builder default/preset/
  result-return, actual payload, pending/invalid, keyboard and day/night journeys
  are local author evidence; independent Tier U acceptance remains pending.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records evaluator
  `task_b9107798fb76`, frozen source and the serial resource handoff: #272 gets
  exclusive checks/DB while #271 evaluator reads source; its browser permit
  follows exact #272 settlement and cleanup. Contract/report/shots remain local
  under `.orca/codex-uix-start-action-271/` in the dedicated worktree.
  Source and records are published for continuation; PR/merge NOT_RUN and
  0 merged PRs with playable proof this tick. #267 WIP/budgets preserved;
  #269/#262 final 20/15 limits remain. Daily work already complete.
- No protocol, replay, renderer, migration, dependency, setup or API change;
  existing wiki contracts unchanged. Full verify/stress/migrations/build NOT_RUN;
  performance NOT_MEASURED. No independent player acceptance claimed.

### Merge session callbacks and assign visible editor Start — 2026-10-22, PUBLISHED

- `Vovanostm/codex-uix-start-action-271` records the pipeline tick and the
  accepted #271 contract assignment after merging [PR #281](https://github.com/Vovanostm/warwrit/pull/281).
  #273 is MERGED as `857b0491` at expected head `c872eab4`, closed/done.
  Tier U ACCEPT, coordinator validate exit 0 (9/9 PASS), source scope 137,
  final-head clean-checkout CI and PR scope PASS; later commits were evidence
  and shared records only. No unresolved review or blocked label at merge.
- [Owning contract, verdict and played day/night proof](docs/engineering/evidence/qa-hooks-session-callbacks/README.md)
  remain tracked. Local evidence retained; clean fully-pushed worktree removed.
  This tick delivered 1 merged PR with playable proof; it preserves behavior
  and does not claim a new player feature or full-M1 acceptance.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) names #271's bounded sole web
  builder task and P0 #272's disjoint core contract reservation. #271 starts
  from merged main; #272 source/DB work awaits accepted contract and resource
  handoff. #267 staged WIP/budgets and #269 AND #262 final gate are preserved.
  Both implementations and their independent gates remain pending.
- Documentation closeout: ordinary scoped diff, formatting and tracked links
  checked; no setup/API/wiki contract change. No repeated game suite for this
  records-only commit; full verify/stress/migrations/build NOT_RUN locally,
  performance NOT_MEASURED. Daily work is already complete, not duplicated.
  No rules, replay, protocol, renderer, dependency or migration change.

### Owner merge gate removed — 2026-10-21, PUBLISHED

- `claude/owner-gate-off`: owner decision «Давай дальше без моих разрешений - добавь в разрешённые работу с github, работу с pr». AGENTS.md hard rule 1,
  warwrit-orca, warwrit-delivery, AGENT_TEAM and the `.codex/rules` header now
  let every PR merge on gates (green CI with `PR scope`, expected head SHA,
  independent reviewer ACCEPT for infrastructure PRs) without an owner message.
  Auto-merge, admin merge, force-push, deployment and paid services unchanged.

### Publish accepted session callback prerequisite — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-session-callbacks`, [PR #281](https://github.com/Vovanostm/warwrit/pull/281),
  closes only #273 after its gates. Independent Tier U ACCEPT for frozen
  `a6b35143`: 48 focused tests PASS, actual day/night mill victories at 1440×900,
  and session/transport/disabled/keyboard guards. Existing callbacks and player
  behavior preserved; 137 source additions plus removals, tests excluded.
- Coordinator validator exit 0, 9/9 PASS, 75 related tests PASS; scope 137 PASS.
  Normal changed-code audit PASS with five inherited findings retained.
  Exact native evaluator task/dispatch/result/full verdict matched, recorded
  before acknowledgment and release (no owned resource).
- [Owning contract, independent verdict and ten JPEGs](docs/engineering/evidence/qa-hooks-session-callbacks/README.md)
  now tracked; later commits change only evidence and coordinator records.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records publication and
  remaining hosted-CI/exact-head/blocked-label gates. Merge NOT_RUN; 0 merged
  PRs with playable proof this tick. #271 remains next after this merge; #267
  staged WIP/budgets preserved. #269 AND #262 final component limits remain;
  #263/#231 stay open. Daily work already complete, not repeated.
- Independent opponent-pause/root-unmount proof NOT_RUN; full limitations in
  verdict. Full verify/stress/migrations/build NOT_RUN locally; performance
  NOT_MEASURED. No rule, protocol, replay, renderer, dependency, migration,
  setup or API behavior change; existing wiki contracts unchanged.

### Validate finite session callbacks and hand off Tier U — 2026-10-22, PUBLISHED

- `Vovanostm/qa-hooks-session-callbacks`, [#273](https://github.com/Vovanostm/warwrit/issues/273):
  expose existing `applyLatest`/`endBattle` through finite typed ports for real
  production-callback tests before #267. Preserve ref ownership, DELETE/restart
  ordering, notices, retry/poll/autoplay and player controls. Normal source
  commit `a6b35143`: three owned source/test paths, 137 changed source lines.
- Coordinator validator exit 0, 9/9 PASS: ancestry, clean tree, scope, package
  builds, typecheck, format, lint, 75 related tests and ordinary audit. Builder
  also reports 48 focused tests and day/night mill victory; independent Tier U
  acceptance is pending on task `task_840ad97b96c0`, frozen source `a6b35143`.
  Exact native builder settlement and structured result matched the full local
  contract/report before acknowledgment and release (no owned resource).
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records the playable journey,
  evaluator handoff and sequence. Local contract/report and validator logs stay
  in the dedicated worktree under `.orca/`; source and records are published
  for continuation. PR/merge NOT_RUN; this tick has 0 merged PRs with playable
  proof. #271 follows this merge; #267 WIP/budgets and #231 acceptance remain.
  Final CombatLab 20/15 gate stays on #269 AND #262; no waiver or duplicate daily work.
- Full verify/stress/migrations/production build NOT_RUN; performance NOT_MEASURED.
  No migration, rule, replay, protocol, renderer, dependency, setup or API change;
  wiki contracts are unchanged. The branch is published; independent player
  acceptance and full M1 delivery remain unclaimed.

### Publish accepted editor extraction — 2026-10-21, PUBLISHED

- `Vovanostm/qa-hooks-editor`, [#261](https://github.com/Vovanostm/warwrit/issues/261),
  finite R1 child of #231: independent Tier U ACCEPT for frozen `4523f609`.
  Editor/validation/start/reset and feedback priority remain unchanged after
  the bounded extraction; four owned source/test files, 182 source lines.
- Evaluator independently played invalid/reset/start once/day/night/return/reset
  at 1440×900 and ran 42 focused tests PASS. Favicon 404 matches main baseline;
  no introduced console/page error or visual regression found. Coordinator
  validator exit 0, 9/9 PASS, 64 related tests PASS. Exact native settlement,
  result and full verdict matched, recorded, acknowledged and released.
- [Owning contract, verdict and JPEG proof](docs/engineering/evidence/qa-hooks-editor/README.md)
  retained on the PR branch; later commits contain only evidence/shared records.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records review → PR and the
  remaining exact-head CI/scope/blocked-label/merge gates. Hosted CI and merge
  pending; this tick has 0 merged PRs with playable proof. #231 stays open and
  #262–#265 preserve sequencing. No duplicate daily scout/digest.
- Local full verify/stress/migrations/build NOT_RUN; performance NOT_MEASURED.
  No rule, protocol, replay, renderer, dependency, migration or deployment change.
  No wiki/setup/API behavior contract changed; no full-M1 acceptance claim.

### Validate editor extraction and dispatch Tier U — 2026-10-21, PUBLISHED

- `Vovanostm/qa-hooks-editor`, [#261](https://github.com/Vovanostm/warwrit/issues/261):
  behavior-preserving editor/start/reset/validation and feedback-reason extraction
  committed normally as `4523f609`; four owned files, 182 changed source lines.
  Focused builder tests 42 PASS; coordinator validator exit 0, 9/9 gates PASS,
  64 related tests PASS, clean tree and scope PASS. No audit thresholds changed.
- Builder performed invalid/reset/start/return and 1440×900 day/night mill smoke;
  favicon 404 is explicit, independent baseline classification remains pending.
  Exact native task/dispatch/result/report recorded before acknowledgment and
  release (no owned resource). #261 advances to review; fresh Tier U evaluator
  `task_4e10f35af809` / `ctx_b7066392e440` is live on frozen `4523f609`.
- Source WIP and coordinator-only records are pushed for continuation; no PR,
  independent ACCEPT or merge yet. [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md)
  names the next gate and retains prior dispatch history. #231 remains open;
  #262–#265 preserve sequencing. Daily work already complete, no duplicate scout.
  This tick: 0 merged PRs with playable proof. Full verify/stress/migrations/build
  NOT_RUN; performance NOT_MEASURED. No rule, protocol, replay, migration,
  deployment or full-M1 claim. No wiki/setup/API behavior contract changed.

### Start bounded editor extraction — 2026-10-21, PUBLISHED

- `Vovanostm/qa-game-hooks`: coordinator records the accepted five-section
  [#261](https://github.com/Vovanostm/warwrit/issues/261) R1 contract and
  planning → implementing transition in the dedicated `qa-hooks-editor` worktree.
  Estimated 220–275 source lines include removals; actual scope remains pending.
  One web builder owns only CombatLab/controller editor/reason extraction and
  matching tests, preserving behavior, feedback priority and normal audit.
- Exact native contract settlement/result matched, recorded before acknowledgment,
  then released (no owned resource). #231 stays open; #262–#265 retain sequencing.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) names the active builder and
  next validation/Tier U gate. Shared records are the only changes on this branch.
- Contract/clean-base/ownership checks passed; documentation format/link/diff
  checks accompany this commit. Implementation/game tests/audit/typecheck/browser
  checks NOT_RUN by coordinator; no playable acceptance or merge this tick.
  Daily scout/digest already complete. No migration, deployment or rule change.

### Split QA hooks into bounded delivery slices — 2026-10-21, PUBLISHED

- `Vovanostm/qa-game-hooks`: coordinator accepted the five-section #231
  contract and created #261–#265 under the owner engineering delegation.
  Preserve original #231 acceptance; the parent stays open until all child
  proof, including actual paced playback after #190, passes. No rule change.
- Dedicated #261 worktree starts only the read-only editor/reason extraction
  contract. Other children are sequenced to preserve one web writer; actual
  source scope must be measured before widening. Evaluator runner adaptation
  is local only; installed skill and #190 source ownership remain intact.
- Original worker result/native settlement recorded before acknowledgment and
  release. This entry and [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md)
  are coordinator records only; implementation/gameplay/typecheck/production
  checks NOT_RUN, performance NOT_MEASURED. Documentation format/link/diff
  checks accompany the normal commit. This tick: 0 merged PRs with playable
  proof. No migration, deployment, acceptance waiver or full-M1 claim.

### Deliver affordability bands and prepare QA hooks — 2026-10-21

- `codex/combat-affordability-184`, [PR260](https://github.com/Vovanostm/warwrit/pull/260),
  MERGED as `b9dc49fc` at expected `c3772f98`: server-derived solid/hatch bands
  and honest legend delivered for #184. Tier V evaluator/visual ACCEPT,
  every applicable score 2; integrated validator 9/9, 48 tests, scope 272;
  hosted CI `39633442903` and scope `39633442871` SUCCESS. Issue closed/done;
  native evidence retained before worktree removal. Earlier pending entries
  are superseded. [Proof and limits](docs/engineering/evidence/uix-affordability-bands/README.md).
- `Vovanostm/qa-game-hooks`, PUBLISHED: coordinator records delivery and starts
  the dedicated read-only #231 contract from actual merged main, following owner priority.
  No hook implementation or new gameplay verification yet (NOT_RUN).
  Exact post-gate diff passed after narrowing an overly broad assertion that
  included the incoming-main lab README; accepted source/tests stayed unchanged.
  [Current queue](docs/engineering/CURRENT_PLAN.md). No migration or deployment.

### Publish accepted affordability bands — 2026-10-21, PUBLISHED

- `codex/combat-affordability-184`, [#184](https://github.com/Vovanostm/warwrit/issues/184):
  fresh Tier V evaluator and absolute visual ACCEPT for `f589f94c`; every
  applicable visual criterion scores 2. B1 actual silhouette/annotation
  intersection is established by eight stable level/0→1→2 on/off pairs.
  Mill manual move/attack/turn and round 11 victory, viewport/native125/CVD
  proof and earlier failed attempts retain their stated boundaries.
- Main `19d2c296` integrated through normal merge `e0c77057`; only shared status
  documents conflicted, both histories preserved. Normal merge audit PASS;
  coordinator integrated validator exit 0, 9/9 PASS, 48 related tests,
  source scope 272. Accepted web game source/tests unchanged after the gates.
  Evidence commits `39f8c0b2`/`dacbb47b` and this shared-record receipt add no
  game code. [Proof, scored review and JPEGs](docs/engineering/evidence/uix-affordability-bands/README.md).
- Publish one PR closing only #184; final hosted CI and merge remain pending.
  PR259/#249 delivered this tick; #249 closed/done and #218 closed with the
  original decision/implementation links. Finished worktree removed after
  native proof retention and clean/no-unpushed checks. One merged PR with
  playable proof; [live queue](docs/engineering/CURRENT_PLAN.md).
  No deployment, new rule, balance/performance measurement or full-M1 claim.

### Accept affordability evidence and integrate delivered bow — 2026-10-21, LOCAL

- `codex/combat-affordability-184`, #184: independent Tier V evaluator and
  absolute visual critic ACCEPT frozen `f589f94c`; every applicable visual score
  is 2. Supported level/0→1→2 crowds establish actual B1 silhouette/annotation
  intersections with eight verified on/off pairs. Actual mill manual input and
  round 11 victory, viewport/native125/CVD proof and limits are retained in
  [evidence](docs/engineering/evidence/uix-affordability-bands/README.md).
- Evidence-only commit `39f8c0b2` follows shared-record receipts. Integrate merged
  PR259 main `19d2c296` by ordinary merge; only CHANGELOG/CURRENT_PLAN conflicted,
  both histories retained. Incoming main contains the delivered persistent bow;
  accepted #184 game source/tests are unchanged. Normal integrated validator
  and hosted CI are pending; no publication, merge or acceptance waiver here.

### Deliver persistent bow and reconcile the pipeline — 2026-10-21, PUBLISHED

- `codex/combat-affordability-184`: coordinator status-only receipt for
  [PR259](https://github.com/Vovanostm/warwrit/pull/259), #249, now MERGED as
  `19d2c296` from expected head `00c8bbcb`. Final hosted clean-checkout CI
  `39627369734` and PR scope SUCCESS; integrated validator 9/9 PASS,
  671 PASS / 52 SKIP, 239 source lines. Independent Tier L review and playable
  ACCEPT retain their exact gated head and fixture limits. The earlier pending
  entries remain history. No new game check or source change in this receipt.
- #249 is closed/done; decision #218 is closed with the original B decision,
  wiki/CHANGELOG record and separate implementation links. Native evidence is
  retained in coordinator `.orca/pipeline/retained/core-bow-three-ap/`.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records one merged PR with
  playable proof this tick and the still-live #184 Tier V gates. Shared records
  are the only changed paths; accepted game source is frozen. #231 and other
  slices keep their prerequisites; no new milestone or deployment.
- Local bookkeeping assertion compared incompatible ranges and failed; a shell
  command continued to the already-authorized expected-head merge. Corrected
  direct main-parent source equality and evidence/records-only range checks
  PASS, and native GitHub readback confirms the expected merge and closed #249.
  No failed assertion is treated as a pass; all merge gates had passed separately.

### Dispatch fresh affordability gates and settle daily scout — 2026-10-21, PUBLISHED

- `codex/combat-affordability-184`, [#184](https://github.com/Vovanostm/warwrit/issues/184):
  integrated validator `74ea6cc3` passed 9/9, 48 tests, scope 272. Fresh Tier V
  evaluator `task_de4f4b0e9d20` and absolute visual critic `task_e8ed7898463d`
  dispatched on `f589f94c`; B1 evidence remains pending. This receipt changes
  only CHANGELOG/CURRENT_PLAN, preserving the frozen game source and all gates.
- Daily scout completed actual pinned-main `46fe0c33` mill and deserter preset
  journeys with day/night screenshots, both round 7 victories. No new finding
  outside 54 open issues; no new issue created. Report/result/native settlement
  read, recorded/acknowledged/released; browser/runtime cleanup recorded.
  Local timing samples overlap coordinator validation and are not accepted
  performance/capacity measurements. Private proof remains in coordinator
  `.orca/scout/2026-10-21/`; no duplicate report added.
- [PR259](https://github.com/Vovanostm/warwrit/pull/259) remains open at `00c8bbcb`,
  PR scope SUCCESS and final clean-checkout CI running. Merge NOT_RUN;
  0 merged PRs with playable proof this tick. [Current checkpoint](docs/engineering/CURRENT_PLAN.md).
  No migration, deployment, balance or full-M1 acceptance claim.

### Validate affordability evidence continuation — 2026-10-21, PUBLISHED

- `codex/combat-affordability-184`, [#184](https://github.com/Vovanostm/warwrit/issues/184):
  integrate actual main `46fe0c33` as `74ea6cc3`. Only CHANGELOG/CURRENT_PLAN
  conflict; both histories preserved. Source `5599c8f1` is unchanged, scope 272.
  Normal main-based coordinator validator exit 0, 9/9 PASS; fresh Tier V
  evaluator and absolute visual critic are next for the bounded B1 proof attempt.
- Preserve two failed default merge audits (17 CRAP findings): the normal hook
  refreshed only staged incoming-main coverage, omitting retained branch code.
  Manual focused coverage 21 PASS did not repair the hook's next overwrite.
  Normal incoming-main audit against branch parent HEAD PASS; subsequent normal
  validator against origin/main refreshes and audits the complete slice, PASS.
  No hook, threshold, assertion, source or accepted rule was weakened.
- [PR259](https://github.com/Vovanostm/warwrit/pull/259) for #249 is open at
  `00c8bbcb`, fresh Tier L ACCEPT retained; final hosted full CI/merge pending.
  Daily scout plays pinned main; performance during local validation overlap
  is NOT_MEASURED for acceptance. [Current checkpoint](docs/engineering/CURRENT_PLAN.md).
  #184 visual acceptance/CI remain pending; #231 waits. No migration/deployment
  or full-M1 claim. This tick: 0 merged PRs with playable proof.

### Resume affordability evidence under owner delegation — 2026-10-21, PUBLISHED

- `codex/combat-affordability-184`, [#184](https://github.com/Vovanostm/warwrit/issues/184):
  coordinator applies the owner's 2026-10-21 evidence/process delegation to the
  existing B1 question. Retain source `5599c8f1`; resume validation, then one
  bounded read-only supported-layout evidence attempt. No third source rework,
  acceptance waiver, rule or rendering change.
- Current-source validation and fresh Tier V gates remain NOT_RUN; the actual
  silhouette/annotation intersection remains unproven. Earlier gate results
  apply only to `06479a47`. Heavy work queues behind the live #249 evaluator and
  daily main scout. This documentation-only update needs no game tests.
  [Current queue and limits](docs/engineering/CURRENT_PLAN.md).

### Preserve final affordability rework and evidence blocker — 2026-10-21, PUBLISHED

- `codex/combat-affordability-184`, issue #184: rework 2 changes the existing
  terrain-clipped hatch shader to projected-width-capped broken ink with dark
  support. Source `5599c8f1`, report `9e47fd82`; renderer and existing hex-mesh
  regression only. Server classification, costs, replay and layering unchanged.
- Builder reports 21 focused coverage tests, web types, scoped lint/format and
  normal audit PASS; 272 source lines, 71 fresh captures and 12 overlay pairs.
  B1 actual silhouette/annotation intersection in the required level/height-step
  crowd remains unproven. No body-crossing defect is established. Current-source
  coordinator validation and fresh evaluator/visual gates: NOT_RUN.
- Budget 2/2 exhausted; fallback steps 1–3 do not apply to this non-audit,
  one-issue proof gap. Move to needs-owner with a recommended single bounded
  evidence-only evaluator attempt, preserving every acceptance criterion.
  Prior `06479a47` evaluator ACCEPT and visual REWORK are retained history.
  Owning local report: `.orca/uix-affordability-bands/report.md`.
  [Checkpoint](docs/engineering/CURRENT_PLAN.md). No PR, merge or deployment.

### Integrate accepted JOIN and affordability rework — 2026-10-21, LOCAL

- `codex/combat-affordability-184`: ordinary merge of actual main `0adcff2e`
  retains both document histories. [PR255](https://github.com/Vovanostm/warwrit/pull/255)
  is MERGED on 2026-10-21 after CI 39588879033 SUCCESS at `9857d0fa`, fresh
  Tier L gates and validator 9/9 PASS; issue #254 is closed/done. Earlier
  pending/failure entries remain dated history. [JOIN readback](docs/engineering/evidence/join-lock-order-254/README.md).
- #184 source `25a432f8` addresses evaluator F1 in renderer `battle-cell-grid.ts`:
  wider separated achromatic hatches preserve clipping and server classification.
  Builder: 21 focused coverage tests, types/lint/format/normal audit PASS and
  65 current captures. Coordinator validator 9/9 PASS before JOIN integration;
  union validation and fresh Tier V gates remain pending. No visual acceptance,
  #184 publication, migration or deployment claimed. Local report:
  `.orca/uix-affordability-bands/report.md`.

### Correct affordability hatch terrain geometry — 2026-10-21, LOCAL

- `codex/combat-affordability-184`: correct independently reproduced short-chord
  escape/reversal and terrain-height mismatch in `battle-cell-grid.ts`. Clip each
  finite strip to the actual fill triangles and lift each fragment by0.013.
  Existing hex-mesh regression covers translated/raised cells and seam centroids.
  Independent source ACCEPT; focused coverage21/21PASS, web types, format, scoped
  lint, normal audit and diff check PASS. Earlier attempts remain in local
  `.orca/affordability184/correction-checks-2026-10-21.log`; browser/visual acceptance
  pending. [Behavior](docs/wiki/battlefield-test-maps.md).

### Correct movement hatch geometry before acceptance — 2026-10-21, LOCAL / REWORK

- `codex/combat-affordability-184`: independent source scan reproduces escaping
  short strokes and height disagreement with the default stepped surface in
  source49548eb4. The author is correcting clipping/terrain conformance without
  changing costs or canonical geometry. Rendered severity NOT_MEASURED; review
  and visual acceptance remain pending. Earlier author checks are not geometry
  acceptance. DB7 owns the runtime window; correction checks wait for release.

### Deliver canonical pickup targets — 2026-10-21, MERGED

- `codex/representative-hunt-recovery`, [PR251](https://github.com/Vovanostm/warwrit/pull/251)
  merged7b9a1dca; reviewed/tested/main contents match. CI39515766544 SUCCESS:
  937unitPASS/50SKIP,10000stress,17realPG/auth,migrations,coverage/audit.
  Independent source and recovered-save runtime ACCEPT; no impossible targets
  offered, original failed DB6 preserved. Separate DB7 payment/restart follows;
  broader174/177 remain partial. [Record](docs/engineering/evidence/persistent-hud/main-readback.md).

### Distinguish movement affordability — 2026-10-21, LOCAL

- `codex/combat-affordability-184`: solid move+attack and hatched movement-only
  cells use supplied server booleans; incomplete legacy rows use one generic
  band. Legend shows present categories; retain187 reach and other marker cues.
  Initial fixture/hatch test failures corrected; hatch geometry extracted after
  the first audit found introduced complexity. Final focused coverage20/20,
  web typecheck, format, scoped TS/TSX lint and `check:changes` pass. Independent
  gameplay/visual review and publication remain pending.
  [Owning behavior](docs/wiki/battlefield-test-maps.md#movement-affordability-bands--2026-10-21-local).

### Publish persistent bow successor — 2026-10-21, PUBLISHED

- `codex/bow-three-ap-249`, [PR259](https://github.com/Vovanostm/warwrit/pull/259):
  retain fresh source/playable Tier L ACCEPT for `63ce897e`, small day/night
  JPEGs and full reports. Main merge `16cedf56` changes no accepted game source;
  evidence-only `9134029e` and coordinator records preserve the gate boundary.
  Integrated validator 9/9 PASS, 671 PASS / 52 SKIP, scope 239; PR scope SUCCESS.
  Final hosted clean-checkout CI remains pending; merge NOT_RUN.
- #184 integrated main as `74ea6cc3`, status-only conflicts preserved. Two merge
  audits failed because staged incoming-main coverage omitted retained branch
  code; 21 focused tests PASS. Normal incoming-main audit against branch parent
  PASS; normal main-based slice validator is running, with no weakened hook.
  Fresh Tier V proof remains pending. [Current checkpoint](docs/engineering/CURRENT_PLAN.md).
  No migration, deployment, balance measurement or full-M1 claim.

### Accept persistent bow journey and integrate pipeline main — 2026-10-21, LOCAL

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  independent source and playable Tier L ACCEPT at `63ce897e`. Real rendered
  day/night 4 → 3 → 0 AP, 16-stamina shot, atomic 2 AP refusal, V5 process
  restart/retry, genuine old-active V4 continuation and supported terminal
  settlement/proof/idempotency pass. Finite evaluator checks: 61 PASS; earlier
  failures and synthetic pre-admission fixture limits remain recorded.
- Integrate actual main `46fe0c33` as `16cedf56`; only CHANGELOG conflicted,
  both histories retained, accepted game source/tests unchanged. Integrated
  coordinator validator exit 0, 9/9 PASS, 671 PASS / 52 SKIP; source scope 239.
  Normal merge audit PASS. [Proof](docs/engineering/evidence/core-bow-three-ap/README.md)
  is being retained with review/evaluation and small day/night JPEGs.
- Publish one PR for #249 next; hosted full clean-checkout gate and merge are
  pending. #184 remains validating after evidence/process delegation; fresh
  Tier V gates required. No migration, deployment, new rule, balance measurement
  or full-M1 claim. [Current checkpoint](docs/engineering/CURRENT_PLAN.md).

### Self-driving Orca backlog — 2026-10-21, PUBLISHED

- `claude/orca-self-driving`: owner request «Продолжай. Обнови задачи, настрой
  автоматизацию - необходимо чтобы проект разрабатывался и улучшался,
  оптимизировался!».
- warwrit-orca: lane refill from epic #217, sprint #161 and P-labelled issues;
  large issues split into child issues; owner delegation for evidence/process
  questions and a `needs-owner` recheck; daily metrics with a `pipeline` issue
  on a two-day regression; daily scout (`prompts/scout.md`) that plays main and
  files at most three findings.
- `orca-pipeline-tick.sh --loop` restarts on a newer script and polls every 10
  minutes; the digest includes the date so a new day wakes one tick.
- Rationale and sources: [AGENT_TEAM](docs/engineering/AGENT_TEAM_HISTORY.md#pipeline-evidence-review--2026-10-21).
  Checks: `bash -n`, Prettier. Effect on throughput NOT_MEASURED.

### Validate the persistent bow fixture repair — 2026-10-21, PUBLISHED

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  round 2 normally commits the explicit wolf revision read and valid bow-leader
  preparation through the public CreateCompany opening producer (`5d87f0e1`),
  then the report (`482f8daa`). The synthetic sword fixture lacked archery
  aptitude; no production guard, rule or assertion was weakened. Add native
  supported-terminal completion/proof/exact-retry assertions. Earlier failures
  remain recorded in the slice report and logs.
- Author isolated PostgreSQL regression 1 PASS / 23 filtered SKIP, related
  current-source coverage 689 PASS / 34 SKIP and normal commit audit PASS.
  Coordinator validator at clean `482f8daa`: exit 0, 9/9 PASS, 671 PASS / 52 SKIP;
  scope 239 source lines. Coordinator PG NOT_RUN; fresh independent evaluator
  owns its disposable database and complete persistent rendered/refusal/terminal
  acceptance. Source reviewer and evaluator round 2 are live; no ACCEPT yet.
- Update [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) and local dispatch
  checkpoint; publish retained commits and records. No new source change in this
  records commit. Full integrated gate/hosted CI/PR/merge remain pending;
  no migration, deployment, balance or full-M1 claim. #184/#231 remain gated.

### Recover persistent bow terminal proof — 2026-10-21, PUBLISHED

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  round 1 worker failed; preserve staged explicit wolf GET/success test fix and
  report. Both JOINs now succeed; two isolated-PG runs reach move/shot/replay/retry,
  then fail at `apps/server/src/encounters/terminal-evidence.ts:149`. Fixture
  versus production cause remains unestablished; supported terminal proof is open.
- Author server typecheck/lint PASS; normal commit refused after refreshed
  coverage (93 audit findings / 5 clone groups). Earlier audit PASS does not
  supersede this failure. Allocate ordinary round 2 of 2 to root-cause repair
  and legitimate related current-source coverage with isolated PG available to
  the normal hook; no guard, assertion, audit or scope waiver.
- Update [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md); coordinator commits
  only shared records, leaving both staged worker files for the sole successor.
  Scoped formatting/diff/readback checks; coordinator game checks NOT_RUN.
  Fresh validate/Tier L/CI/PR/merge remain pending; no new rule or deployment.

### Consolidate persistent bow gate rework — 2026-10-21, PUBLISHED

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  evaluator eval-1 REWORK at `cd487a8e` confirms source review's wrong-contract
  revision read (real PG 1 FAIL / 23 filtered SKIP). Both findings share one
  bounded rework round; a single builder task fixes explicit wolf GET/success
  checks and reruns the finite regression without changing production guards.
- Preserve evaluator's native V5 move/shot, restart/retry, genuine old V4
  continuation and seven replay baseline evidence with their limits. Supported
  terminal effects/proof/retry, native 2 AP refusal and complete day/night
  rendered move journeys remain unproven; fresh Tier L gates must finish them.
  Evaluator cleaned its isolated runtime/DB; settlement recorded and released.
- Update [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) and local dispatch
  checkpoint for the one-tick continuation. Documentation-only commit; scoped
  formatting/diff/readback checked, game checks NOT_RUN by coordinator.
  No source change, acceptance waiver, migration, merge or deployment.

### Record persistent bow test rework — 2026-10-21, LOCAL

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  fresh source review REWORK at `759546e9`; the new encounter PG regression
  reads the default raider revision before a wolf JOIN. Evaluator's isolated
  migrated-PG run fails with 409 / STALE_REVISION (1 FAIL / 23 SKIP), before
  admission. No production defect or persistent acceptance is established.
- Queue the bounded test fix: GET the explicit wolf contract for each actor and
  assert success before JOIN, preserving all revision guards and later checks.
  Evaluator remains live; collect its verdict before dispatching round 1 rework.
  No source changed or rework budget spent. Earlier validator 9/9 PASS remains
  historical; no game checks rerun by this coordinator tick.
- Update [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) with the exact failure,
  ownership and pending gates. Source, persistent restart/old-active/terminal
  proof, PR/CI/merge remain unaccepted; no new rule, migration or deployment.

### Validate persistent bow source and prepare independent gates — 2026-10-21, LOCAL

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  company projection 5, strict binding/save/receipt consumers and new wolf
  admission use already delivered bridge-v5. Normal main integration preserves
  legacy active rules/replays and JOIN lock order; no new migration or rule.
- Source `0a38a99b` is committed and clean, scope 239 lines. Coordinator
  validator exit 0, 9/9 PASS; related tests 671 PASS / 52 SKIP, audit PASS.
  Builder's native lab step/shot is author proof only. Actual PG attempt failed
  before admission because the disposable DB lacked its existing schema;
  persistent restart/old-active/terminal proof remains NOT_RUN.
- Fresh independent Tier L gates are next, including isolated test-schema setup
  with existing migrations only. Hosted CI/publication/merge remain pending;
  no #249/#218 closure, deployment, balance or full-M1 claim.
  [Current checkpoint](docs/engineering/CURRENT_PLAN.md); owning builder report
  is tracked at `.orca/core-bow-three-ap/report.md`.

### Start persistent bow successor integration — 2026-10-21, LOCAL

- `codex/bow-three-ap-249`, [#249](https://github.com/Vovanostm/warwrit/issues/249):
  consume the fresh five-section contract after merged #256/PR257. Remaining
  company/binding and persistent adapter scope measures 190 source lines before
  integration; final scope, audit and persistent acceptance remain NOT_RUN.
- Begin ordinary integration of main `d8a04196`, preserving retained `e68025b9`.
  Coordinator reconciles both shared-record histories; the sole core builder
  owns outstanding source conflicts and must preserve delivered #256 replay,
  runtime and lab regressions. No reset, rebase, source waiver or new rule.
- Builder task `task_73dc0817b72c` owns normal audited commits and finite persistent
  admission/move/shot/save/restart proof. Coordinator validation, fresh Tier L
  gates, publication and merge remain pending. Documentation readback/diff and
  formatting are the only coordinator checks this tick; game checks NOT_RUN.
  [Current checkpoint](docs/engineering/CURRENT_PLAN.md). No migration/deployment.

### Deliver bow lab and prepare persistent successor — 2026-10-21, PUBLISHED

- `codex/bow-three-ap-249`: record actual merged predecessor
  [PR257](https://github.com/Vovanostm/warwrit/pull/257), merge `d8a04196`;
  final-head CI `39602921979` SUCCESS, integrated validator 9/9 PASS and fresh
  Tier L source/playable ACCEPT for unchanged code `1105189d`. #256 closed/done;
  clean finished worktree removed after local evidence retention.
- This branch retains WIP source `e68025b9`; only coordinator records change here.
  Fresh #249 contract must inspect current main before company/binding and
  persistent admission/save/restart work; that acceptance remains NOT_RUN.
  Earlier WIP audit remains NOT_RUN; no new game test executed for these records.
- [Current checkpoint](docs/engineering/CURRENT_PLAN.md) records #184 needs-owner
  and its existing evidence-only recovery question. No additional attempt,
  migration, deployment or full-M1 claim.

### Integrate bow lab with current pipeline main — 2026-10-21, PUBLISHED

- `Vovanostm/core-bow-lab-256`, [PR257](https://github.com/Vovanostm/warwrit/pull/257):
  integrate actual main `4e83842a` through normal merge `a0dd20c0`; preserve
  both CHANGELOG histories. No game source conflict or new rule. Integrated
  coordinator validator 9/9 PASS; source scope 118 lines, Tier L ACCEPT retained
  for unchanged code `1105189d`. Earlier published-head CI `39598354029` SUCCESS;
  final integrated-head CI and expected-head merge remain pending.
- Correct [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) to the actual #184
  needs-owner state and existing B1 evidence question after rework 2/2; no new
  attempt or acceptance waiver. #249 waits for #256, #231 for #184.
  [Bow proof and limits](docs/engineering/evidence/core-bow-lab/README.md).
  No migration/deployment; persistent activation remains #249, NOT_RUN here.

### Independent bow lab acceptance and publication — 2026-10-21, PUBLISHED

- `Vovanostm/core-bow-lab-256`, issue #256: preserve fresh Tier L source and
  playable ACCEPT plus small day/night JPEG proof. Code `1105189d` is unchanged;
  the later `81328bc` commit changes only CHANGELOG/CURRENT_PLAN. Real editor
  journeys establish AP 4 → 3 → 0, unchanged 16-stamina shot and same activation;
  seven released replay baselines and completed mill replay independently match.
- Existing coordinator validator 9/9 PASS and builder coverage 812 PASS / 51 SKIP
  remain actual executed results; no test rerun for this evidence/docs update.
  [PR257](https://github.com/Vovanostm/warwrit/pull/257) is open; hosted CI
  and merge remain pending. Persistent acceptance remains #249; balance NOT_MEASURED. No migration or deployment.
  [Proof and limits](docs/engineering/evidence/core-bow-lab/README.md).

### Compatible bow core/lab and refreshed gates — 2026-10-21, LOCAL

- `Vovanostm/core-bow-lab-256`, [#256](https://github.com/Vovanostm/warwrit/issues/256)
  split from #249: sprite v4 / bridge v5 ordinary bow costs 3 AP; new lab battles
  select v4. Preserve 16 stamina, range/damage/special actions, released replay
  bytes and existing persistent selectors. Affects combat core, lab projection
  contract/routes, protocol and web view validation. No migration or new rule.
- Builder's real day/night editor → 1 AP step → 3 AP shot has native resource
  and replay readback; focused coverage 812 PASS / 51 SKIP, normal commit audit
  PASS. Coordinator validator 9/9 PASS on `1105189d`; scope 118 source lines.
  Independent Tier L reviewer/evaluator are live; hosted CI, PR and merge are
  NOT_RUN. Persistent activation/restart remains successor #249; balance is
  NOT_MEASURED. [Owning behavior](apps/server/src/combat-lab/README.md#sprite-v4-ordinary-bow--2026-10-21).
- #184 evaluator ACCEPT at `06479a47` does not override visual REWORK:
  rendering-language score 1 and missing tight height-step crowd evidence.
  Second bounded rework is live; fresh gates required. Existing reports and
  earlier failures retained. [Current checkpoint](docs/engineering/CURRENT_PLAN.md).

### Split the bow delivery and checkpoint the tick — 2026-10-21, LOCAL

- `Vovanostm/core-bow-lab-256`: fallback step 3 splits retained #249 WIP
  (305 changed source lines) into [#256](https://github.com/Vovanostm/warwrit/issues/256)
  compatible combat/lab support, then #249 company/binding/persistent adapters.
  Each keeps its own issue/PR and worktree; no scope waiver or source reset.
  The local slice overrides and issue comments own ordering/ownership. Contract
  writer only is active for #256; implementation, replay and playable proof are
  NOT_RUN here. Existing 3 AP owner decision is unchanged.
- [PR255](https://github.com/Vovanostm/warwrit/pull/255) is MERGED as `0adcff2e`
  after exact-head CI 39588879033 SUCCESS, validator 9/9 and fresh Tier L ACCEPT;
  #254 closed/done, finished worktree removed after evidence retention. Earlier
  pending entries remain history. No new runtime test is claimed by this record.
- #184 pushed head `06479a47` integrates actual main with status-only conflicts
  resolved retaining both histories; union validator 9/9 PASS. Fresh evaluator
  and absolute visual critic are live; visual acceptance and CI remain pending.
  [Current checkpoint](docs/engineering/CURRENT_PLAN.md). No migration/deployment.

### Evidence-based Orca pipeline fixes — 2026-10-21, PUBLISHED

- `claude/orca-pipeline-evidence` (stacked on PR252): owner request to improve
  the pipeline by best agentic practice with proof. Baseline, failure causes,
  sources and expected effects are in
  [AGENT_TEAM § Pipeline evidence review](docs/engineering/AGENT_TEAM_HISTORY.md#pipeline-evidence-review--2026-10-21).
- Event-driven coordinator: `scripts/orca-state-digest.sh` + tick skip when the
  state is unchanged (3-hour heartbeat); the mailbox probe recreates a terminal
  that lost its stable pane.
- `scripts/orca-play.sh` starts, health-checks and stops the combat lab and
  kills orphaned servers on the worktree ports; gates report `BLOCKED_ENV`
  outside the rework budget; evaluators take missing proof themselves.
- The pre-commit hook refreshes focused coverage before the audit (local
  `core.hooksPath` reset to the relative `scripts/git-hooks`, so each worktree
  runs its own hook instead of the primary checkout's);
  `scripts/orca-metrics.sh` feeds the daily digest.
- Checks: `orca-play.sh` start/status/stop with ports freed; digest stable on
  two runs; metrics on 4 days of logs; `bash -n`/`sh -n`; Prettier. Effects on
  the next wave NOT_MEASURED.

### Refresh JOIN delivery gates after hosted audit failure — 2026-10-21, LOCAL

- `codex/join-lock-order-254`, [PR255](https://github.com/Vovanostm/warwrit/pull/255):
  separate the exact ownership reread from account locking and cover it without
  PostgreSQL so the hosted audit can measure that rule. Affects
  `apps/server/src/contracts/routes.ts` and its existing encounter integration
  tests; no migration, lock-order, authorization, retry or game-rule change.
- Gated head `cd77d1d6`: normal commit audit and coordinator validator 9/9 PASS;
  builder real-PG related coverage 64 PASS / 15 SKIP. Fresh reviewer and actual
  persistent JOIN evaluator ACCEPT; evaluator real-PG 7 PASS / 16 filtered SKIP,
  four UI commands 200, one admission/two accounts, replay/reload readbacks PASS.
  Old hosted and narrow-coverage audit failures remain recorded. Corrected-head
  hosted CI, publication and merge pending; no deployment or full-M1 claim.
  [Evidence and limits](docs/engineering/evidence/join-lock-order-254/README.md).

### Correct participating-account lock order — 2026-10-21, LOCAL

- `codex/join-lock-order-254`, [issue254](https://github.com/Vovanostm/warwrit/issues/254):
  DB7 helper JOIN deadlocked against an account-before-company transaction.
  Lock the complete discovered account set before company rows and revalidate
  ownership; preserve admission rules, receipts and sorted company locking.
  Old source reproduced500/40P01; corrected real-PG coverage1PASS/16filteredSKIP.
  Independent source ACCEPT; server types/lint/normal audit PASS. Clean integrated
  validator8/8 with realPG58PASS/15SKIP; first PG-omitted audit failure retained.
  Hosted gate pending. No migration/deployment.
  [Evidence](docs/engineering/evidence/join-lock-order-254/README.md).

### One coordinator, one issue per PR — 2026-10-21, PUBLISHED

- `claude/orchestration-governance`, [PR252](https://github.com/Vovanostm/warwrit/pull/252): owner request «Fix issues. Implement» after
  the 2026-10-20 audit. The audit found two coordinators on one queue (a Codex
  desktop mission took the Orca lock on 2026-10-19 while the loop stopped),
  stale `agent:*` labels on #217, merged PRs of 700–3700 lines against the
  300-line slice rule, and contradictory merge rules across AGENTS.md,
  AGENT_TEAM and warwrit-delivery.
- New [AGENTS.md § Orchestration](AGENTS.md#orchestration) and hard rule 8: one
  lease holder, mission scope quoted verbatim, the coordinator owns issue
  state, handover before stopping, a 40-line `CURRENT_PLAN` status block. Hard
  rule 1 no longer accepts an agent's own status entry as permission.
- New [`scripts/check-pr-scope.sh`](scripts/check-pr-scope.sh) and the `PR scope`
  workflow (≤ 300 source lines without tests, one `Closes #N`; owner label
  `scope:owner-approved` for exceptions); `orca-validate.sh` runs it.
- `orca-pipeline-tick.sh` honours a foreign lease and reclaims only a dead
  tick's lock; before, it ran beside the other coordinator after 90 minutes.
  `pnpm agent:status` prints the lease owner.
- warwrit-orca reconcile now closes merged-but-open issues, fixes orphan
  `agent:pr`/`agent:review`, keeps abandoned staged work, removes finished
  worktrees and closes superseded PRs. warwrit-delivery and warwrit-context
  follow the new merge rule and read or write Airtable/Empirical only for rule
  or milestone work.
- The art and lore owner policy moved verbatim to
  [ART_LORE_POLICY](docs/engineering/ART_LORE_POLICY.md) with a pointer in
  AGENTS.md.
- Not done here: rewriting `CURRENT_PLAN` into the status block (the active
  mission owns that file) and relabelling #217 issues (its coordinator's duty).
  Checks: scope script on PR247's range FAIL (3641 lines) as expected; body and
  lease cases tested by hand; `bash -n` and Prettier on changed files.

### Integrate pickup correction with merged range — 2026-10-21, LOCAL

- `codex/representative-hunt-recovery`: c5acd803 combines actual range main
  b0eeb8e8 with unchanged accepted pickup sourcef439db7. Both document histories
  retained; normal auditPASS, clean union validator8/8PASS,41relatedPASS/31SKIP.
  Hosted pickup gate/merge and separate payment journey remain pending.
  [Evidence](docs/engineering/evidence/persistent-hud/main-readback.md).

### Deliver the separate reach boundary — 2026-10-21, MERGED

- `codex/combat-range-187`, [PR250](https://github.com/Vovanostm/warwrit/pull/250)
  merged b0eeb8e8; reviewed/tested/main contents match. Source/playable/absolute
  visual ACCEPT and CI39512315650 attempt2 SUCCESS:937unitPASS/49SKIP,
  10000stress,16PG/auth,migrations,coverage/audit. The first coverage timeout
  in unchanged world movement passed isolated and one unchanged-head retry;
  no test or gate weakened. #184 consumer follows with server-owned bands.
  [Evidence](docs/engineering/evidence/range-187/README.md).

### Separate movement fill and reach boundary — 2026-10-20, LOCAL

- `codex/combat-range-187`, [issue187](https://github.com/Vovanostm/warwrit/issues/187):
  replace weapon/combined fills with the exterior contour of supplied cells.
  Selected skills require current actor/activation/revision/skill geometry;
  absent or stale data never falls back to weapon reach. Remove combined legend;
  keep server legality, costs and replay unchanged.
- Independent source review ACCEPT after mesh-bounds and borderless-fill fixes.
  Initial audit failures led to a cohesive contour lifecycle module and reuse
  of existing grid tests; current focused coverage24PASS. Stale package outputs
  were rebuilt without encounter source changes. Final web types, scoped TS/TSX
  lint and source formatting PASS. Normal audit and parent validator8/8PASS (51related tests); independent browser
  ACCEPT, including actual aimed-shot selection and passive0POST. Absolute visual
  ACCEPT on2026-10-21: all applicable criteria2, motion N/A,62images inspected.
  Hosted CI and merge remain pending. [Current evidence](docs/engineering/evidence/range-187/README.md).
  [Behavior and check history](docs/wiki/battlefield-test-maps.md#range-boundary-consumer--2026-10-20).

### Accept the pickup projection on the recovered save — 2026-10-21, LOCAL

- `codex/representative-hunt-recovery`, issue248: independent source and live
  recovered-DB6 evaluation ACCEPT on f439db7. Both accounts have no impossible
  pickup target/control,0POST,11canonical collections unchanged. Focused real-PG
  coverage2PASS/14filteredSKIP, normal auditPASS, clean validator8/8PASS.
  DB6 stays overloaded; payment/restart and separate DB7 remain unproven.
  Preserve earlier failed checks and captures in the
  [owning record](docs/engineering/evidence/persistent-hud/main-readback.md).

### Preserve retained hunt recovery evidence — 2026-10-20, LOCAL

- `codex/representative-hunt-recovery`: recover DB6 into an isolated durable
  clone after the disposable container disappeared. Native saved identities,
  encounter40, companies, receipts and proof match; original volume untouched.
  Pickup/payment/browser continuation remains pending. Retain the exact food
  regression failure and unresolved terminal settlement in the
  [owning record](docs/engineering/evidence/persistent-hud/main-readback.md).

### Align trophy pickup offers with canonical admission — 2026-10-20, LOCAL

- `codex/representative-hunt-recovery`, [issue248](https://github.com/Vovanostm/warwrit/issues/248):
  a real UI pickup rejected CAPACITY because its offered container had room but
  the party was already overloaded. Reuse existing pure pickup admission for
  the target projection; no carrying-rule or migration change. Frozen source/test
  independent review ACCEPT; final real-PG focused coverage2PASS/14filteredSKIP
  on2026-10-21. Exact fractional food/retry assertions retain unchanged ration
  quantity and one terminal receipt. Normal audit and clean validator8/8PASS (41relatedPASS/31SKIP);
  independent runtime delivery remains pending. Preserve failed DB6 and receipt; a separate valid-load
  fixture must prove its own journey. [Evidence](docs/engineering/evidence/persistent-hud/main-readback.md).

### Deliver the persistent commander and continue the hunt — 2026-10-20

- `codex/persistent-hud-166`, MERGED [PR247](https://github.com/Vovanostm/warwrit/pull/247)
  as7a7f1f18 after current source/playable/absolute visual ACCEPT. Final hosted
  CI39446960412 SUCCESS:932unitPASS/49SKIP,10000stress,16PG/auth,migrations,
  coverage/audit; exact reviewed/tested/merged contents match. #166 CLOSED.
  [Delivery and limits](docs/engineering/evidence/persistent-hud/main-readback.md).
- `codex/representative-hunt-recovery`, LOCAL: activate only the approved
  representative wolf-trophy→payment→restart check for #174/#177 using retained
  DB6. Fixture provenance and broader recovery/content/owner-test gaps remain
  explicit; no full-M1 or deployment claim. Session renewal preserved canonical
  game state; ordinary trophy pickup rejected409/CAPACITY despite the offered
  destination. No partial mutation; payment/restart remain NOT_RUN. Read-only
  diagnosis is active, and main CI39449025408 is now SUCCESS.

### Align persistent HUD integration expectations — 2026-10-20, LOCAL / REWORK

- `codex/persistent-hud-166`, [PR247](https://github.com/Vovanostm/warwrit/pull/247):
  CI39444350305 reaches real PostgreSQL checks after932unitPASS/49SKIP and
  combat stress, then finds two obsolete exact public-shape assertions.
  Correct only the finite approved room/unit expectations in the existing
  integration tests; preserve private-field rejection and durable replay checks.
  Independent actual-diff review ACCEPT; isolated PG17 regression2PASS/13filteredSKIP
  after reproduced failures. Scoped types/format PASS. No production rule
  change or migration. [Evidence](docs/engineering/evidence/persistent-hud/README.md).

### Finish legacy art cleanup after hosted verification — 2026-10-20, PUBLISHED / REWORK

- `codex/persistent-hud-166`, [PR247](https://github.com/Vovanostm/warwrit/pull/247):
  first CI39442491652 fails on unused BATTLE_ART/unitSprite after the legacy
  renderer removal. Remove only their unreachable block/imports in renderer/art.ts;
  preserve live map art and shared sprite presentation. Independent source trace
  confirms consumer boundaries; actual-diff review ACCEPT. Scoped format/web types
  and corrected global dead-code EXIT0; integrated/hosted correction checks and
  merge pending. No gate bypass.
  [Evidence](docs/engineering/evidence/persistent-hud/README.md).

### Connect persistent combat to the shared presentation — 2026-10-20, LOCAL

- `codex/persistent-hud-166`: add finite public rendering fields/readers and a
  web-local adapter for the shared commander scene. Preserve private AP/quotes,
  unknown limits, actual ownership and the separate lab controller.
- Real browser admission exposed a strict-reader rejection of `weaponId`;
  correction12focused tests/types/format PASS. First corrected render exists,
  but fullscreen, readability and turn-label defects remain; no accepted player
  action or independent visual ACCEPT yet. Preserve both failed test journeys.
  Frozen review also identifies realtime reach-list validation, lost weapon
  identity and known-cap tooltip regression. Corrected candidate:51focused
  tests/types/format PASS and independent source review ACCEPT; third-fixture
  runtime proved attack7 with updated UI/native evidence, then status text
  blocked overview. Correct notice/AFK layout and replace the invisible fists
  placeholder with a source-linked W01 derivative; final acceptance remains pending.
  Fourth-fixture move7/attack11 accepted before interrupted harness/AFK loss120.
  Subsequent display-only review confirms compact grid/body-lock corrections;
  Actor HP/armor and a target scroll cue now appear in refreshed display-only
  frames. The unreachable legacy renderer is removed with its consumed-cap
  regression retained in the shared view. Final affected source review ACCEPT
  and normal audit PASS after bounded corrections; retained coverage78PASS,
  author final80PASS report lacks its raw log. No bypass, final gameplay
  acceptance or publication is claimed. Normal source commit1c73d845 completed;
  current lab29-frame and adjacent-crowd capture passes have0combatPOST.
  DB5 defeat117/native replay confirms owner manual/reload/inspection behavior;
  helper/right-click proof remains open after a recorded driver failure.
  Lab absolute visual ACCEPT; final playable review remains pending. Integrated
  validation250PASS/49SKIP and7/8steps PASS; ten format failures corrected by
  the repository formatter without behavior changes. Corrected clean validator
  onb4689ed6 EXIT0/8of8,250PASS/49SKIP. DB6 victory40 confirms both accounts'
  right-click attacks, owner manual end,29accepted commands, exact replay and1proof.
  Final independent playable/absolute visual ACCEPT; publication/CI/merge pending.
  [Evidence and remaining gates](docs/engineering/evidence/persistent-hud/README.md).

### Deliver the bridge and start the persistent commander interface — 2026-10-20

- `codex/tactical-bridge-165`, MERGED [PR246](https://github.com/Vovanostm/warwrit/pull/246)
  as1f37cb6a. Exact-head CI39405429269 SUCCESS:911PASS/49SKIP,10000stress,
  16realDB/auth,migrations,coverage/audit. Independent source/recovery ACCEPT;
  actual-main retained46 replay and both persisted roots match. #165 CLOSED.
  [Readback and limits](docs/engineering/evidence/core-tactical-bridge/main-readback.md).
- Follow-up readback: main CI39406551033 SUCCESS; canonical supporting M1
  Notes now include the dated bridge delivery, with exact native readback and
  existing Purpose/status preserved. This documentation update is local on
  `codex/persistent-hud-166`.
- `codex/persistent-hud-166`, local: activate the approved shared commander
  presentation on that actual main. One coupled writer; parent owns records
  and final gates. Implementation/playable/visual acceptance pending; no new
  combat rules, continuous autoplay, payment or full-M1 claim.

### Accept the integrated persistent bridge — 2026-10-20, LOCAL

- `codex/tactical-bridge-165`, integrated5221ebe3: coordinator validator8/8,
  793PASS/49SKIP and normal audit PASS. Independent source/test and actual
  retained-terminal recovery ACCEPT; PostgreSQL17 regression1PASS/14filteredSKIP.
  Current actor main is retained. Publication, hosted CI and merge pending;
  no full-HUD, payment or full-M1 claim.
  [Evidence](docs/engineering/evidence/core-tactical-bridge/README.md).

### Integrate the accepted bridge correction with current main — 2026-10-20

- `codex/tactical-bridge-165`, local: combine correctiond82d0eb and actor
  main6b5b1b03, preserving additive changelog/plan/wiki histories. No production
  conflict or migration; normal correction audit PASS, independent source/test
  and retained-terminal recovery ACCEPT. Final integrated checks pending.
  [Current plan](docs/engineering/CURRENT_PLAN.md).

### Recover valid terminal effects without a lifecycle increment — 2026-10-20

- `codex/tactical-bridge-165`, local: the company repository accepts an equal
  lifecycle revision while preserving identity, evidence, whole-root locking and
  receipt guards. Independent recovery of retained victory61 saves both exact
  prepared roots, releases/completes both companies and issues one proof.
  Early/terminal retries and another process restart preserve roots/counts.
  Helper1→1 includes five practice facts; no-op/zero-practice wording is corrected.
  Permanent PostgreSQL17 regression1PASS/14filteredSKIP, server types and
  scoped lint/format PASS; final delivery gates pending.
  [Evidence and limits](docs/engineering/evidence/core-tactical-bridge/README.md).

### Persistent recovery finding and actor delivery — 2026-10-20

- `codex/tactical-bridge-165`, local REWORK: independent victory53 proves real
  terminal crash recovery, once-only effects/proof and settled restart. Separate
  victory61 exposes a strict lifecycle-revision guard rejecting valid helper1→1
  settlement. Correct the repository boundary and retain evidence/atomic guards;
  publication/merge pending. [Bridge evidence](docs/engineering/evidence/core-tactical-bridge/README.md).
- `codex/actor-integration-186`, MERGED PR245/6b5b1b03: played/visual ACCEPT,
  CI39399738137 SUCCESS (899PASS/48SKIP,10000stress,15realDB/auth). Actual-main
  marker/inspection/turn/day-night smoke PASS; reload observer failure retained.
  [Readback](docs/engineering/evidence/uix-actor-foundation/main-readback.md).
  Enemy frames remain190; no deployment/full-M1 claim.

### Reaction correction independently reviewed — 2026-10-20, LOCAL

- Branch `codex/tactical-bridge-165`: normal correction `d618b3a9` receives
  independent source ACCEPT. Retained evaluator42 replay and both READY company
  roots, terminal pools, one completion and exact finalize retry verified at the
  pure boundary. Author199PASS/1existingSKIP and normal audit remain attributed.
  Fresh persisted recovery, integrated validation and publication/merge pending.
  [Evidence and limits](docs/engineering/evidence/core-tactical-bridge/README.md).

### Bounded bridge audit and integrated checks — 2026-10-20, LOCAL

- Normal source commit743ae5d closes the four introduced audit findings. Current
  focused coverage197PASS/1existingSKIP; types/lint/format/normal audit PASS.
  Coordinator validation on that clean commit EXIT0/8of8,791PASS/48SKIP.
  Read-only replay of the retained46-command journey matches both final company
  roots. Independent source review REWORK743ae5d reproduced stale reaction skill
  coefficients blocking supported terminal settlement, and rejected implicit
  reaction starts in the full-journal consumer. Independent real wolf victory42
  with5reactions also stays bound/pending after restart, proof0. Its sanitized
  rows are retained; exact runtime cause remains to isolate. Correction,
  publication, CI and merge remain pending. Earlier failed checks retain their history.
  Owner decisions are settled; no new skills, custody, rescue or6v6 rules.
  Branch `codex/tactical-bridge-165`; local.
  [Current record](docs/engineering/CURRENT_PLAN.md).

### Connect the bounded persistent wolf hunt to tactical combat

- 2026-10-20, branch `codex/tactical-bridge-165`, local: implement explicit
  bridge-v4/projection4 across core setup/replay/AI, company profiles/binding/
  consequences, authenticated encounter executor/private protocol and minimal
  persistent consumer. Preserve old versions, fists and condition restrictions;
  unavailable unmapped skills and unsupported disposition stay explicit.
  [Behavior and limitations](docs/wiki/combat.md#persistent-tactical-wolf-hunt--2026-10-20).
- Author real two-company6v3 journey reached victory46, exact retries, active
  process restart12 and once-only effects/one proof. 196focusedPASS/1SKIP;
  normal audit findings are being corrected, no bypass. Independent evaluation,
  integrated gate, publication/merge, payment and final HUD remain pending.
  No migration, dependency or authored world-content change.

### Start the approved persistent tactical bridge after profile delivery

- 2026-10-20, branch `codex/tactical-bridge-165`, local: activate #165 on
  actual merged profile main137faf88, with the owner's bounded wolf-hunt scope.
  One core writer owns the coupled bridge/protocol/executor consumers; actor
  lab-scene work stays separate. Implementation and acceptance pending.
- Delivery readback: [PR241](https://github.com/Vovanostm/warwrit/pull/241)
  merged137faf88 after source ACCEPT,validator8/8 and CI39383402818 SUCCESS:
  893PASS/48SKIP,10000stress,15realDB/auth,coverage/audit. Merged tree matches
  the checked candidate. Main CI39384644400 SUCCESS; real PostgreSQL mixed
  JOIN/retry/reload smoke1PASS/13filteredSKIP; #164 CLOSED. Rescue/transport excluded,
  payment/terminal-browser journey remains downstream.

### Actor backdrop correction and integrated checks — 2026-10-20, LOCAL

- Normal source commit6eb5263 fixes the reproduced ruined-mill/name draw-order
  collision. Current source-reloaded native100/125 day/night Home/close captures
  show the full projected name; diagnostic raised crowd remains separately
  attributed. Coordinator validation EXIT0/8of8,47relatedPASS and auditPASS.
  Prior independent input/geometry ACCEPT47178752 remains attributable to its
  unchanged boundaries; absolute visual ACCEPT6eb5263, all applicable criteria2.
  [Proof and limits](docs/engineering/evidence/uix-actor-foundation/README.md). The builder
  reported a scheduling breach: its passing commit hook ran while the check
  window was WAIT. This is retained as a failed worker obligation, not erased by
  passing checks. Parent subsequently ran integrated validation alone.
  Refs186 only; enemy intermediate-frame agreement remains190. No PR/merge yet.
  Branch `codex/actor-integration-186`; local.
  [Current record](docs/engineering/CURRENT_PLAN.md).

### Record the reproduced backdrop overlap before actor delivery

- 2026-10-20, branch `codex/actor-integration-186`, local REWORK: integrated
  validation8/8 and47related tests pass, but author and fresh independent
  native125 Home images both show the mill obscuring actor name text. Preserve
  the failure and its source ordering lead for a bounded correction; complete
  reference-sheet framing is repaired. [Current plan](docs/engineering/CURRENT_PLAN.md).
  No visual ACCEPT, publication or merge is claimed.

### Integrate the corrected actor marker with the merged company profile

- 2026-10-20, branch `codex/actor-integration-186`, local: preserve actor
  correction bba8d24b while merging actual main137faf88; only additive shared
  records conflicted. Corrected containment has47relatedPASS and author native
  100/125 longer-name proof; independent affected play/absolute visual gates
  remain pending. [Current plan](docs/engineering/CURRENT_PLAN.md).
- PR241 is merged with successful PR/main CI and actual-main mixed-company
  PostgreSQL JOIN/retry/reload smoke (1PASS/13filteredSKIP); rescue/transport
  and downstream payment/browser journey remain unresolved. No deployment.

### Correct the remaining actor placement boundary

- 2026-10-20, branch `codex/actor-integration-186`, local: independent play
  reached final-AP transition, casualty/threat and terminal176/restart; long-name
  actor and representative input proof remain incomplete. Parent's reproduced
  clamp/collision counterexample returns to the original builder. Prior source
  and runtime evidence retained; no live regression, visual ACCEPT or merge
  claimed. [Current scope](docs/engineering/CURRENT_PLAN.md).

### Retain the actor placement review finding

- 2026-10-20, branch `codex/actor-integration-186`, local: source review found
  that final viewport clamping can restore a badge/reservation overlap. The
  public-helper counterexample reproduced; parent live manifestation NOT_RUN.
  Correction and independent affected-play/absolute-visual acceptance remain
  pending. Existing actor checks stay historical evidence, not approval of this
  defect. [Current delivery boundary](docs/engineering/CURRENT_PLAN.md).

### Validate the integrated actor foundation

- 2026-10-20, branch `codex/actor-integration-186`, local source `b38e08b5`:
  the activation-owned ring/name now uses current HUD/vitals/letter reservations
  and full badge bounds in overview/actor fit. Author 21 focused/46 related tests,
  types/lint/format/normal audit PASS; parent validator EXIT0, 8/8 PASS. Native
  100/125 day/night smoke, passive 0 POST and actual final-AP transition passed.
  [Behavior and limits](docs/wiki/battlefield-test-maps.md#маркер-действующего-бойца--2026-10-20).
  Independent played/absolute visual acceptance and publication remain pending;
  Refs186, #190 still owns enemy/frame agreement. No rules or migrations changed.
- Delivery correction: overview main CI39378757951 SUCCESS after PR244 merge;
  [actual-main readback](docs/engineering/evidence/uix-overview-zoom/main-readback.md).

### Integrate the acting-fighter cue with the delivered overview

- 2026-10-20, branch `codex/actor-integration-186`, local: activate preserved
  Refs186 foundation on accepted overview mainfe3bcdb4. One web writer owns
  actor scene/marker/geometry and focused regressions; preserve full-field fit,
  ground-linked letters and bounded HUD while correcting current reservations
  and complete badge bounds. Implementation/integrated acceptance pending;
  #190 still owns enemy/frame agreement. Parent updates CURRENT_PLAN and the
  existing battlefield wiki at result closeout; no game-rule or migration change.
- Delivery correction: [PR244](https://github.com/Vovanostm/warwrit/pull/244)
  mergedfe3bcdb4, #227 CLOSED/agent:done, exact-head CI39377607667 SUCCESS.
  Candidate/merged trees match; normal human6v5 end-turn/reload and actual-main
  reload retained full state/revision3 with0passivePOST and11targets.
  [Evidence and limits](docs/engineering/evidence/uix-overview-zoom/main-readback.md).
  Main CI pending; no full UI/M1, campaign-payment or deployment acceptance.

### Accept the approved company profile on current main

- 2026-10-20, branch `codex/company-profile-164`, local: independent policy
  readback ACCEPTbc4d88e; combined validator EXIT0/8of8,781PASS/48SKIP on
  a9207d76. Profile production is unchanged from the previously reviewed draft;
  current overview main is integrated. [Evidence and retained limits](docs/engineering/evidence/core-company-profile/README.md).
  Publication/fresh CI/merge pending; no new payment or terminal-browser claim.

### Resolve the company-profile policy and bounded bridge scope

- 2026-10-20, branch `codex/company-profile-164`, local: record the owner's
  critical-bleed decision (attack/defence allowed, movement/retreat denied) and
  bounded #165 wolf-hunt scope. Existing projection3 matches the policy; no
  rule-code or migration change. Rescue, skill mapping and unsupported custody
  remain explicit limits. [Source amendment](docs/content/CONTRACTS_M1_DERIVATIVE.md#owner-decision--critical-bleeding-and-first-tactical-bridge-2026-10-20)
  and [wounds wiki](docs/wiki/mechanics/wounds.md) updated. Combined validation,
  independent readback, current CI and PR241 merge remain pending.

### Keep the profile draft compatible with merged overview

- 2026-10-20, branch `codex/company-profile-164`, local: integrate mainfe3bcdb4
  after PR244, preserving both additive documentation histories. Profile source
  and its pending critical-bleed policy are unchanged; no production conflicts,
  migrations or rescue/transport rule. Earlier reviewed profile tests/CI remain
  attributed to their heads; new combined runtime/CI NOT_RUN. Normal integration
  audit PASS after 25 existing initiative-related tests. Initial audit lacked
  current imported HUD coverage; Istanbul combines fresh results with prior
  unchanged-source coverage and discards changed-source entries. No threshold
  or hook bypass. [Current plan](docs/engineering/CURRENT_PLAN.md).
- Overview delivery is merged: PR244/fe3bcdb4, #227 CLOSED, PR39377607667 and
  main39378757951 CI SUCCESS; actual-main6v5 state/revision3 survives reload.
  [Readback and limits](docs/engineering/evidence/uix-overview-zoom/main-readback.md).

### Accept the profile integration test correction

- 2026-10-20, branch `codex/company-profile-164`, local: independent correction
  review ACCEPT0fa34ed after the named real-DB FAIL-before/PASS-after proof;
  preserve both integration reports and executed limits in the
  [profile evidence](docs/engineering/evidence/core-company-profile/README.md).
  Normal audit/server types/lint PASS; existing draft PR241 awaits refreshed CI
  and owner critical-bleed policy. No production rule or migration change.

### Preserve public-field privacy in the merged profile database proof

- 2026-10-20, branch `codex/company-profile-164`, local: independent review of
  mergefbe225a found the second obsolete six-field assertion in the mixed real
  JOIN/reload database regression. The isolated PostgreSQL test failed before
  correction and passed afterward (1 PASS/13 filtered SKIP). Check the exact
  seven public fields including canonical maximumHealth; retain capability and
  foreign-account exclusion, JOIN retry and durable replay proof. No production
  change. Integrated parent validator onfbe225a passed8/8 (784 PASS/48 SKIP);
  correction readback is pending, and critical-bleed policy still blocks merge.
  [Current plan](docs/engineering/CURRENT_PLAN.md).

### Integrate current main into the pending company-profile draft

- 2026-10-20, branch `codex/company-profile-164`, local: integrate main3c934c16
  with HP242 and picker243; production auto-merges, additive plan/changelog
  histories are retained. No policy change: critical-bleed attack/defence still
  awaits the owner, rescue/transport is excluded. Combined validation/review
  pending; the published PR241 head is unchanged at this entry.
  Initial merge audit failed with stale coverage; refreshed related tests found
  one obsolete six-field privacy assertion (783 PASS/48 SKIP). Correct it to the
  exact seven-field public allowlist including accepted maximumHealth, retaining
  capability privacy. Production code is unchanged. Corrected combined related coverage:784 PASS/48 SKIP;
  focused corrected privacy test and lint PASS. Normal audit/commit pending.
- Delivery correction: [PR243](https://github.com/Vovanostm/warwrit/pull/243)
  merged3c934c16; #228 CLOSED, corrected PR/main CI SUCCESS. Actual-main normal
  load/start/end-turn/reload retains the same6v5 session/revision3 with no alerts.
  [Readback and instrumentation limits](docs/engineering/evidence/uix-preset-picker/main-readback.md).
  Earlier CI failure/probe limitations remain; no full-scene or M1 acceptance.

### Preserve the profile reviews and played evidence for publication

- 2026-10-20, branch `codex/company-profile-164`, local: retain bounded source
  reviews, both persistent-play reports and two browser captures in the
  [profile evidence](docs/engineering/evidence/core-company-profile/README.md).
  Reports keep failed attempts and policy/UI/payment limits. No new execution,
  code change, full acceptance or merge is claimed by copying this evidence.

### Recover continuous profile proof and successful local validation

- 2026-10-20, branch `codex/company-profile-164`, local: record recovered
  evaluator3 ACCEPT for the same encounter's 10 fists / 13 armed attacks, terminal
  wounds/practice, exact retries and unchanged persisted rows after restart.
  Post-reboot isolated 41/41 and coordinator validator 8/8 (775 PASS/48 SKIP,
  audit PASS) supersede earlier incomplete proof/timeouts on unchanged source.
  Updated combat/weapons wiki and [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md)
  with payment/terminal-UI NOT_RUN, pending critical-bleed policy and unresolved
  rescue/transport; no source, rule or migration changed. #164 remains open.
  Record independent UI/UX findings for the existing overview rework; no full
  scene, balance or M1 acceptance is inferred. Hosted branch CI remains NOT_RUN.

### Record persistent profile evaluation and remaining acceptance

- 2026-10-20, branch `codex/company-profile-164`, local: record source ACCEPT
  and normal commit `d3975cf`, real mixed admission/attacks/restriction rejection,
  active restart and a separate no-attack terminal/restart. Evaluator2 REWORK
  retains the missing same-journey practice/terminal/combat-retry proof and
  pending critical-bleed policy. The first terminal failure came from the
  fixture's ineligible STATIC food container; a fresh PARTY_SUPPLY fixture
  completed. No game source or rule changed, no failed gate was waived.
  [Exact checks and limits](docs/engineering/CURRENT_PLAN.md).

### Preserve leadership evidence from real unarmed attacks

- 2026-10-20, branch `codex/company-profile-164`, local: fix the confirmed
  fists/leadership coupling in the practice profile and both receipt/effects
  consumers. Retain verified opposing attack evidence independently of weapon
  credit; keep all existing source/time/membership checks and exclude fists
  from weapon XP and weapon start snapshots. One real mixed-subordinate
  regression failed before and passed after the fix, including exact retry.
  28 practice tests, core typecheck and scoped lint/format/diff PASS. Broader
  focused coverage: 133 PASS, one existing mill-label timeout; final source
  audit PASS. Independent review, normal commit and whole-profile playable
  acceptance pending; no gate failure was waived.
  [Owning behavior and remaining limits](docs/wiki/combat.md#company-profile-implementation--2026-10-20).

### Record the fists and leadership evidence defect before delivery

- 2026-10-20, branch `codex/company-profile-164`, local REWORK:
  independent review found fists excluded from leadership evidence along with
  weapon XP, contrary to the existing separate command-cycle admission rule.
  Assign one cohesive correction across profile/receipt/effects in
  `company/combat-practice.ts` and the existing public practice specs. The
  earlier helper extraction passed 133 focused tests but is not acceptance of
  this defect. Source repair, normal commit and playable proof remain pending.
  [Current delivery status](docs/engineering/CURRENT_PLAN.md).

### Separate leadership-cycle calculation from practice profile construction

- 2026-10-20, branch `codex/company-profile-164`, local: combined coverage
  exposed a new complexity finding in `deriveCombatPracticeProfile` after the
  fists restriction. Move the existing sorting/pairing into a private helper,
  preserving qualification, chronology and returned data. Ten relevant test
  files: 117 PASS; game-core typecheck and scoped lint/format PASS. Independent
  source review and normal commit audit pending. No new practice rule.
  [Profile behavior and acceptance limits](docs/wiki/combat.md#company-profile-implementation--2026-10-20).

### Integrate the merged human preset with corrected company profiles

- 2026-10-20, branch `codex/company-profile-164`, local: integrate main
  `eb98dd2` after correction `ba9b146`; preserve both additive documentation
  histories. The five-path compatibility correction matches independent
  review-2 ACCEPT and normal commit audit PASS. Profile integrated/playable
  acceptance remains pending; prior failures and owner-rule gaps stay explicit.
  [Current delivery status](docs/engineering/CURRENT_PLAN.md).
  Integrated related coverage: 771 PASS, 48 SKIP, three timeouts; gate FAIL.
  Initial merge audit failed on imported preset coverage; combined coverage
  refreshed without threshold changes or hook bypass. Final acceptance pending.
- [PR240](https://github.com/Vovanostm/warwrit/pull/240) is MERGED at
  `eb98dd2`, with PR CI39334291071 and main CI39335721903 SUCCESS.
  This corrects older pending receipts; #228 remains OPEN for its picker.

### Keep company capability rules isolated from historical combat

- 2026-10-20, branch `codex/company-profile-164`, local correction: integrated
  validation reproduced a legacy preview crash from an unrelated capabilities
  field and an insufficient schema-1 bridge-v3 setup guard. Restrict capability
  execution/assertion to bridge-v3 and reject bridge rulesets in the old setup
  entrypoint. Existing privacy/setup tests now cover these boundaries, including
  legacy false capabilities that must not alter actions. No approved rule changed.
  Focused 34 tests, core typecheck and scoped lint PASS after removing the unused wage-rule import. Four prior timeout cases
  rerun sequentially: three PASS, unchanged world navigation still times out at
  5 seconds. After browser cleanup, broader checks: 183 PASS, two timeouts
  (world navigation and legacy fixture run); leader-death now PASS. Independent
  staged source delta ACCEPT; whole #164 remains unaccepted. Full integrated gate remains FAIL (766 PASS, six failures initially;
  audit then lacked coverage). No check threshold was increased.
  [Profile behavior and remaining proof](docs/wiki/combat.md#company-profile-implementation--2026-10-20).

### Implement versioned company combat profiles

- 2026-10-20, branch `codex/company-profile-164`, local source9eee0ce:
  implement owner-approved fists and co-located immobile party admission through
  game-core projection/setup/legality/binding/readers/physical/practice, server
  contract and encounter adapters, and private web controls. Fists create no
  gear or weapon XP; malformed equipped loadouts still reject. New nested v3
  dispatch preserves historical rules; no migration/dependency change.
  [Owning behavior and limits](docs/wiki/combat.md#company-profile-implementation--2026-10-20).
  Author152focused tests, affected typechecks, lint/format/audit PASS. Real mixed
  JOIN/reload passed before final corrections; final DB/old terminal reruns,
  independent review, browser and process-restart proof pending. Earlier
  concurrent timeouts remain inconclusive. Critical-bleed attack/defence
  classification and rescue/transport remain explicit gaps; #164 not closed.
  CURRENT_PLAN, m1-spec and local playtest updated with this local status.

### Retain accepted overview proof and current delivery readback

- 2026-10-20, branch `codex/battle-overview-227`, local: retain played eval5 and
  full absolute visual6 ACCEPTff40f304, eleven controlled layer pairs, earlier
  REWORK and runtime-coordination correction in the
  [evidence packet](docs/engineering/evidence/uix-overview-zoom/README.md).
  Main3c934c16 integrated throughbbbc91d without overview source changes;
  parent validator8/8,33relatedPASS,auditPASS; combined223PASS/47SKIP.
  Owning battlefield wiki/CURRENT_PLAN updated; publication/CI/merge pending.
- Delivery correction: picker PR243 merged3c934c16, #228 CLOSED, PR/main CI
  SUCCESS and bounded actual-main6v5/reload smoke passed with explicit probe
  limits. Profile PR241 draft9f18c548 has integration correction ACCEPT and
  CI39374767374 SUCCESS (888/48SKIP,10000stress,15DB/auth,audit); owner policy
  remains pending. No profile merge, full-M1 or deployment acceptance claimed.

### Accept the full-field overview and retained inspection

- 2026-10-20, branch `codex/battle-overview-227`, local: played eval5 and full
  absolute visual6 ACCEPTff40f304. Complete field, grounded letter/queue linkage
  and a bounded scrolling casualty card preserve ten actual survivor selections
  during a real threat; normal battle reached victory149 and retained reload.
  Eleven controlled ground-overlay pairs close the prior missing archer/height
  evidence; no opaque-body crossing was reproduced. Scores2; remaining polish
  and diagnostic/performance limits are retained in the evidence packet.
  Integrate main3c934c16 with additive document reconciliation only; overview
  source is unchanged. Combined validator/hosted CI/publication/merge pending.
  Parent owns shared records and preserves earlier REWORK/interrupted attempts.

### Retain the continuous-play overview blocker before correction

- 2026-10-20, branch `codex/battle-overview-227`, local: evaluator4 reproduced
  #227 wrong-target selection when a retained casualty inspection collapses the
  native125 overview. Source5124298c remains REWORK; log-open checks alone do
  not accept it. Opening12 pointer/keyboard targets, manual move/attack and
  actual victory/reload at revision138 passed in the bounded journey.
  The correction bounds inspection to a scrollable200px right card and keeps
  name/HP/status in its sticky heading, including keyboard access. No rules or
  art change. Author type/lint checks and first continuous casualty-state
  readback pass; independent affected-state and absolute review remain pending.
  Visual3 was stopped without verdict, and fresh affected-state plus absolute
  review remain required. Local reports `.orca/uix-overview-zoom/eval-4.md`
  and eval4-shots retain the failed state. #163 proceeds independently in its
  reserved checkout; #164 owner policy remains pending. No merge claimed.

### Keep overview identities, threats and commands visible together

- 2026-10-20, branch `codex/battle-overview-227`, local `5124298c`: replace
  displaced portrait cards with stable lettered foot markers shared with
  initiative; measure the threat/initiative band, reserve a scrolling log column,
  and constrain forecasts above the dock. Confirmed banner obstruction and
  native125 marker collisions motivated the changes. No art, rules, dependencies
  or migrations changed. Author 33 focused tests, types/lint/format and normal
  audit PASS; four ordinary browser fit/hit samples and manual/passive commands
  recorded. Fresh independent gameplay/absolute visual gates remain pending.
  [Owning behavior and limits](docs/wiki/battlefield-test-maps.md#обзор-и-разделение-пульта--2026-10-20).
- Delivery readback: profile [PR241](https://github.com/Vovanostm/warwrit/pull/241)
  is a published draft at795c842; CI39351771449 PASS (880/48 skipped,10000 stress,
  15 DB,audit). Its policy decision still blocks merge; #164 is needs-owner.

### Make full-field overview inspectable and separate crowded controls

- 2026-10-20, branch `codex/battle-overview-227`, local: source `94c723c2`
  adds existing-art overview portraits tied to unchanged feet, click-to-focus,
  scale-aware resource detail and separate utility/command/skill lanes. This
  addresses #227 evaluator/visual findings after full-field fit alone failed.
  Changes are in combat-lab framing, vitals, scene and controls. Author 33
  focused tests, web types, scoped lint/format and normal audit passed.
  Initial evidence used cache-busting source interception; ordinary-runtime
  independent evaluation and absolute visual acceptance remain pending.
  [Owning behavior and limits](docs/wiki/battlefield-test-maps.md#обзор-и-разделение-пульта--2026-10-20).
- Delivery correction: [PR240](https://github.com/Vovanostm/warwrit/pull/240)
  is merged as `eb98dd2`; PR CI39334291071 and main CI39335721903 succeeded.
  #228 remains open for its picker. Earlier pending receipts are historical.

### Resume the playable fix sequence with field overview

- 2026-10-19, branch `codex/battle-overview-227`, local: owner requested
  implementation, review and merge of the assessed fix sequence. Start #227
  full-field overview before the preserved actor/desk/outcome integration to
  remove an acceptance prerequisite; one web writer, existing work retained.
  Updated [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) with mission scope
  and PR239's verified merge into `b568ee2` (main CI39296247123 successful).
  Camera code, gameplay and new visual acceptance remain NOT_RUN at this entry.

### Accept the picker clean-build correction

- 2026-10-20, branch `codex/preset-picker-228`, published PR243 with local
  correction38c57915: independent correction review ACCEPT; production journey
  acceptance retained, validator8/8 and5tests PASS, no server/core files in web
  compilation inputs. [Review](docs/engineering/evidence/uix-preset-picker/review-ci-1.md).
  CI39369463852 remains FAILED; correction publication/new CI and merge pending.

### Remove the picker test dependency on server implementation

- 2026-10-20, branch `codex/preset-picker-228`, local correction to PR243:
  CI39369463852 failed the clean parallel build because BattleEditor.test
  imported the server catalog and its undeclared game-core dependency into web.
  Use an independent two-fighter DTO fixture for replacement/cloning/guard tests;
  actual six-versus-five catalog behavior remains covered by the accepted browser
  journey. Production code, package dependencies and build gates are unchanged.
  Five focused tests, web types, scoped lint/format/diff PASS; independent
  correction review and integrated validator are pending at this entry.

### Accept the human preset picker and record merged canonical HP

- 2026-10-20, branch `codex/preset-picker-228`, local: independent Tier U ACCEPT
  for049b6cb6; normal catalog loading, saved drafts, native125 and two real human
  battles demonstrate2/1surrenders and an actual withdrawal reaction. Integrate
  main434d4a1a through403193f, preserving both document histories and unchanged
  editor code. Parent validator8/8,5relatedPASS,normal auditPASS. Publication/CI/
  merge pending. [Evidence](docs/engineering/evidence/uix-preset-picker/README.md).
  Update owning battlefield wiki/CURRENT_PLAN; no rules, migrations or dependencies.
- Delivery correction: [PR242](https://github.com/Vovanostm/warwrit/pull/242)
  is merged434d4a1a; #163 CLOSED, PR/main CI SUCCESS. Actual clean-main HP smoke
  ACCEPT/EXIT0; damaged53/60 and38/60 survive fresh/reloaded views with HTTP/bar
  agreement. [Readback](docs/engineering/evidence/core-pools/main-readback.md).
  Earlier FAIL13 is retained. Overview visual5 still needs layer proof; profile
  policy and #165 scope remain pending. No full-M1 or deployment claim.

### Expose the existing human battle preset in the editor

- 2026-10-20, branch `codex/preset-picker-228`, local: #228 now has an explicit
  catalog preset selector/load action in BattleEditor. It validates and clones
  the unsaved draft; mill reset, saved drafts and the normal launch remain.
  No CSS, catalog content, rules, dependencies or migrations changed. Producer
  PR240 is merged at eb98dd2. Five component tests, web types, scoped lint/format
  and diff PASS; initial test-selector/lint failures were corrected. Normal
  commit audit and independent browser acceptance remain pending at this entry.
  [Behavior and proof limits](docs/wiki/battlefield-test-maps.md#пресет-боя-с-людьми--2026-10-20).

### Accept canonical persistent HP through reconnect and restart

- 2026-10-20, branch `codex/health-cap-163`, local source74b22f8:
  independent source and playable reviews ACCEPT #163. Real company38/60 and
  ally53/60 retain matching HTTP/room values and consumed bars across existing,
  fresh, reloaded, reconnected and application-reopened views at revision35.
  Parent validator8/8 PASS,208 tests PASS/47 SKIP,audit PASS. Final evaluator
  assertions passed before deadline; its runner later exited13 during obsolete
  SDK cleanup, retained as FAIL. Hosted CI/publication/merge pending.
  [Evidence, compatibility and limits](docs/engineering/evidence/core-pools/README.md).
  Updated the existing battlefield wiki/CURRENT_PLAN; no migrations, rules,
  replay or dependencies changed. New reader/producer rollout must be coordinated.

### Make the health-cap transport proof observe the real AI worker

- 2026-10-20, branch `codex/health-cap-163`, local: independent review R1
  found a race in the new DB regression, not a production HP defect. The test
  now observes the app worker and chooses a damaged human-turn checkpoint
  without a due AI wake; all comparisons finish before its normal deadline.
  A rejected WebSocket close code caused the first run to fail; the pinned
  reconnect code fixes it. Final isolated PostgreSQL/SDK test PASS (1 test,
  12 unrelated skipped): revision8, raider67/70, two clients, HTTP, actual
  reconnect, app/DB reopen and replay. Earlier failures remain recorded.
  Original source be263a3 passed normal audit/commit and33 focused tests/types;
  corrected test commit/re-review and browser acceptance remain pending.
  Producer/new-reader rollout must be coordinated: old strict HTTP readers
  reject the extra field. No deployment or merge claimed.

### Preserve canonical health ratios when joining an ongoing encounter

- 2026-10-20, branch `codex/health-cap-163`, local: #163 fixes the renderer's
  client-history denominator. Protocol/HTTP/Colyseus carry only canonical
  maximumHealth; absent/invalid caps remain unknown. The persistent bar and
  health text consume the same snapshot. Projection/room/connection/scene
  regressions pass:33 focused tests, protocol/server/web types, scoped lint/format
  and diff. Old-renderer negative control fails as expected; the corrected
  renderer passes. One lint import-style error was fixed. Normal audit/commit
  and real DB/reconnect/browser/independent gates remain pending (runtime
  NOT_RUN). Rules,
  replay history, migrations and combat-lab are unchanged. No merge claimed.
  [Owning behavior and limits](docs/wiki/battlefield-test-maps.md#максимум-здоровья-в-постоянном-бою--2026-10-20).

### Add the human-opponent preset producer and playable evidence

- 2026-10-20, branch `codex/human-battle-228`, local: implement #228 catalog
  presets in server `custom-battle.ts` and optional protocol metadata. The new
  human band demonstrates existing morale/surrender/withdrawal behavior;
  defaults, rules, AI and replay formats remain unchanged. Independent source
  review and played evaluation ACCEPT9534bf7;17focused tests and prior
  coordinator validate8/8PASS. Two UI seeds surrendered2/1 opponents, manual
  withdrawal reaction and3downloaded replay checks passed; default reset and
  restoration passed. [Evidence and remaining picker](docs/engineering/evidence/core-preset-deserters/README.md).
  Integrated validator 8/8 PASS at ce45df4 (179 tests passed, 47 skipped); hosted CI pending; no whole#228/scene acceptance.
  Updated battlefield wiki and CURRENT_PLAN; no migrations or dependencies.
- Dated correction: documentation PR178 is MERGED at1b1e088; PR CI39324349645
  and main CI39326177324 SUCCESS. Earlier pending receipts remain historical.
  #227 visual/playable REWORK and #164 classifier/rescue limits stay explicit.

### Record the approved bounded profile policy

- 2026-10-20, branch `codex/combat-wiki-checkpoint-20261017`, local:
  record the direct owner answer for #164 in CURRENT_PLAN/M1_PRODUCTION_PLAN:
  provisional fists range1/damage6/2AP/8stamina, no penetration or weapon XP;
  immobile members cannot independently move/retreat, assisted transport unresolved.
  [Decision](https://github.com/Vovanostm/warwrit/issues/164#issuecomment-6277245952)
  was published and read back exactly. Implementation remains pending.
  Prior documentation head `95069eb` independently ACCEPTED; validate5/5,
  scoped format/diff and53new links/anchors PASS. PR178 exact-head CI pending.

### Reconcile the M1 queue with delivered combat changes

- 2026-10-19, branch `codex/combat-wiki-checkpoint-20261017`, local correction
  for [PR178](https://github.com/Vovanostm/warwrit/pull/178): owner authorized
  implementation, review and merge of the assessed fix sequence. Preserve the
  original task queue and dated receipts while correcting PR160/PR239 delivery
  and the closed #162 gate in CURRENT_PLAN, M1_PRODUCTION_PLAN and wiki navigation.
  The remaining persistent-combat and recovery work is not declared delivered.
  [Queue amendment](docs/engineering/M1_PRODUCTION_PLAN.md#current-amendment--2026-10-19).
  Scoped formatting/diff checks PASS; new relative targets PASS. Five inherited
  absolute evidence links are unavailable and unchanged. Merge hook initially
  failed on missing coverage; one inherited zero-AP route test ran with coverage
  (1 PASS, 15 SKIP) to satisfy that hook. Independent review pending; full gate
  and browser NOT_RUN. No code, migrations or deployment.

### Prepare accepted unarmed and immobile company combat

- 2026-10-20, branch `codex/company-profile-164`, local: owner authorized
  implementation/review/merge and approved provisional fists plus independent
  mobility restrictions. Append source amendment to CONTRACTS_M1_DERIVATIVE and
  link it from combat/weapons wiki; reserve the cohesive #164 implementation in
  CURRENT_PLAN. [Accepted source](docs/content/CONTRACTS_M1_DERIVATIVE.md#owner-decision--provisional-fists-and-independent-retreat-2026-10-20).
  Condition-to-incapacitated mapping still pending; rescue/transport unresolved.
  Source/docs only at this checkpoint; code/tests/browser/acceptance NOT_RUN.

### Prepare a human-opponent battle preset

- 2026-10-19, branch `codex/human-battle-228`, local: owner requested
  implementation, review and merge of the playable fix sequence. The #228
  contract reuses current human profiles and S4 morale/escape/reaction rules,
  preserves the mill default and adds compatible server catalog presets before
  the sequential editor picker. Implementation and gameplay checks NOT_RUN.
  Parent coordinates shared records; no rule or lore change is authorized here.

### Stage names producer merge and retain actor-foundation REWORK

- 2026-10-19, originating branch `Vovanostm/uix-w1-names`, published
  [PR239](https://github.com/Vovanostm/warwrit/pull/239), merge stage:
  head `902d2e8` has successful clean-checkout CI39290710765; branch contains
  current main `073a02b`, no integration needed. Tier L reviewer/evaluator
  ACCEPT for gated `f5803e5` and coordinator validate8/8 remain applicable:
  later commits contain evidence and these shared records only. No blocking
  labels or unresolved review threads observed. This record needs exact-head
  CI before expected-head merge; it does not claim that merge has happened.
  #207 stays OPEN for visible captions, terminal cards and inherited layout
  limits; [producer proof](docs/engineering/evidence/uix-w1-names/README.md).
  #186 visual1 now settled REWORK/BLOCKED on `c60fd5e`: missing native125,
  loaded layering/input, marker comparison and contrast proof, plus inherited
  overview scene-integration score1. Combined proof rework1 is next; inherited
  readability/safe-area/terminal/tooltip allocations remain unaccepted and
  cannot be waived by the foundation split. Updated CURRENT_PLAN; no mechanics,
  setup or wiki behavior change. New local full gate/playtest/deploy NOT_RUN;
  performance/balance NOT_MEASURED.

### Publish stable fighter-label and replay-presentation producer proof

- 2026-10-19, originating branch `Vovanostm/uix-w1-names`, published producer
  `796fa52` in [PR239](https://github.com/Vovanostm/warwrit/pull/239), CI/merge
  pending, refs #207. Server/protocol retain detached
  full-roster duplicate labels and optional replay presentation metadata; canonical
  replay/history/RNG/rules and authorization unchanged. Tier L reviewer1 and
  played evaluator1 ACCEPT for `f5803e5`; coordinator validate8/8 PASS,
  178PASS/47SKIP,auditPASS. Evaluator36 focusedPASS,72 matched before/after
  captures across three desktop sizes and genuine125%, day/night; real manual
  first death then autobattle to R10/rev171 and downloaded-only reconstruction
  match live/baseline canonical results. Evidence-only commit `a40d901` retains
  reports and28 small JPEGs. [Proof and limits](docs/engineering/evidence/uix-w1-names/README.md).
  #207 remains OPEN: field captions, terminal inspection and inherited HUD/log
  clipping belong to sequenced consumer/layout owners. Actor foundation #186
  evaluator1 REWORK: missing native125/matched crowd, full layering/input,
  contrast and manual/AP0/reconstruction proof; no new source defect established.
  Combined rework waits for its live visual critic; no concurrent source writer.
  Updated CURRENT_PLAN; mechanics/setup/wiki contracts unchanged by this producer
  receipt. Hosted full gate pending; new local full suite/deploy NOT_RUN,
  numeric contrast/performance/balance/capacity NOT_MEASURED.

### Advance names and actor foundation to independent tier gates

- 2026-10-19, originating branch `Vovanostm/uix-w1-names`, local
  coordinator receipt for names producer `796fa52` and scene foundation
  `c60fd5e` on `Vovanostm/uix-w1-scene`, refs #207/#186 without closure.
  After exact scene worker settlement, coordinator validators ran sequentially:
  names EXIT 0 / 8 of 8 (178 relatedPASS/47SKIP), scene EXIT 0 / 8 of 8 (35PASS);
  both audits PASS and tracked trees clean. This supersedes the interrupted
  names validation status below; worker smoke is not independent acceptance.
  Names advances to Tier L reviewer/evaluator; scene to Tier V evaluator/visual
  critic. Full desktop/native125, contrast and applicable layered-scene proof
  remain gate work, not a waived requirement. Captions/terminal naming and
  inherited scene/tooltip findings retain their existing owners and sequencing.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records the gate handoff;
  no PR/publication/merge/deployment or full-issue acceptance in this receipt.
  Local contracts/reports remain under each slice's ignored `.orca/` directory;
  wiki behavior is unchanged pending delivery. Today three merged playable
  producers (#229/#237/#238); this tick zero merges.

### Route names consumer gaps without claiming full issue acceptance

- 2026-10-19, originating branch `Vovanostm/uix-w1-names`, local source
  `796fa52`, refs [#207](https://github.com/Vovanostm/warwrit/issues/207):
  server-owned duplicate labels and optional replay presentation metadata are
  committed; full-contract builder outcome is FAILED, not acceptance.
  Builder reports focused36PASS, related178PASS/47SKIP and validator 8/8;
  these are worker claims, not coordinator gates. Builder played the default
  mill to R11/rev177 and reconstructed the downloaded replay with all12 labels.
  Visible field captions and terminal fighter inspection are sequenced into
  `uix-w1-name-consumers` (Tier V, after names/range-outline/outcome) in local
  `.orca/pipeline/slices-local.json`; producer PR must use Refs, never Closes.
  Native125% and the complete baseline matrix still need independent proof.
  Coordinator validation was interrupted after six checks to respect the scene
  worker's existing serial reservation; related-tests/audit did not complete,
  so no validation pass is claimed. Fresh validate and Tier L review/evaluation
  wait for scene settlement. No PR, merge, deployment or full-issue acceptance.
  Updated [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md); wiki behavior is
  unchanged pending delivery. Local report: `.orca/uix-w1-names/report.md`.

### Record PR238 merge and release single-issue successors

- 2026-10-19, originating branch `Vovanostm/uix-w1-names`, local receipt of
  merged [PR238](https://github.com/Vovanostm/warwrit/pull/238): expected
  head `3377996`, merge/main `073a02b`, exact-head CI39271231939 SUCCESS.
  Tier L reviewer1 and played evaluator1 ACCEPT for `3ea21b0`; coordinator
  validate8/8,732PASS/47SKIP,auditPASS; later evidence/shared-record paths PASS.
  #187 remains OPEN for its rendered contour. Names #207 may plan on merged
  main; the former scene #186/#187 scope is split before its next start under
  workflow v3, preserving its old plan and all assigned integration findings.
  [Existing proof](docs/engineering/evidence/uix-w1-skill-reach/README.md) is
  reused; new main playtest/game gates/deployment NOT_RUN.

### Supply current learned-skill geometry for the scene consumer

- 2026-10-19, originating branch `Vovanostm/uix-w1-skill-reach`, published
  producer implementation `3ea21b0`, refs #187; PR/CI pending.
  Pure core query shares existing spatial admission checks; optional protocol,
  server projection and web validation carry all learned skill shapes with
  current actor/activation/revision. Legacy omission/empty geometry supported;
  rules, costs, RNG, replay schemas and visual source preserved.
  Fresh Tier L reviewer and played evaluator ACCEPT; coordinator validate EXIT0,
  8/8,732PASS/47SKIP,auditPASS; evaluator69 focusedPASS and actual baseline/candidate
  mill victory/replay checks. Fresh15 baseline-saved streams match canonical
  state, complete events and accepted counts across schemas1/2 and five rulesets.
  [Evidence and limits](docs/engineering/evidence/uix-w1-skill-reach/README.md).
  Updated CURRENT_PLAN; wiki mechanics unchanged. #187 remains open for rendered
  outline/legend/CVD and integrated scene findings. Hosted full gate pending;
  no merge/deploy or performance/balance measurement claimed.

### Merge the affordability producer and start skillReach planning

- 2026-10-19, originating branch `Vovanostm/uix-w1-skill-reach`, local receipt
  of merged [PR237](https://github.com/Vovanostm/warwrit/pull/237): merge/main
  `0c4b98d`, expected head `ca28ebd`, exact-head CI39257227488 SUCCESS.
  Tier L reviewer/evaluator ACCEPT on `c055e9a`, integrated validate8/8 PASS;
  later source unchanged, merged-tree diff empty, no blocking labels/threads.
  #184 remains open for scene bands/legend/CVD/legacy rendering. Starts only
  the dependent #187 skillReach producer contract; scene/names remain sequenced.
  [Proof](docs/engineering/evidence/uix-w1-affordability/README.md).
  New game checks/main playtest NOT_RUN; no deployment. Local reports retained
  before removing the completed worktree with archive hooks.

### Reconcile PR237 with the latest slice plan before merge

- 2026-10-19, originating branch `Vovanostm/uix-w1-affordability`, published
  producer PR [237](https://github.com/Vovanostm/warwrit/pull/237), merge pending.
  Prior head `7c05b14` passed CI39253806343. Normal main integration
  `1b364d3` includes `06b32bb` (PR236 slice plan); the only conflict was
  additive CHANGELOG entries, both retained. Gated apps/packages are unchanged
  from `c055e9a`; Tier L reviewer1 and played evaluator1 ACCEPT remain applicable.
  Fresh coordinator validator on `1b364d3`: EXIT0,8/8,709PASS/47SKIP,auditPASS.
  Evidence-only and shared-record path checks PASS. New-head hosted CI must pass
  before expected-head merge; no deployment or new playtest claimed.
  #184 stays open for the downstream bands/legend/CVD/legacy scene consumer.
  [Proof and limits](docs/engineering/evidence/uix-w1-affordability/README.md).

### Restore the post-movement attack affordability producer

- 2026-10-19, originating branch `Vovanostm/uix-w1-affordability`, published
  implementation, refs #184 (producer subset only).
  Core derives optional `movementPreview[].attackAffordableAfter` through shared
  admission/resource policy; protocol/server expose it and the web validates its
  shape, including legacy omission. Six owned source/test paths; no command,
  rules/RNG/replay/migration or visual changes. Independent reviewer1 and
  evaluator1 ACCEPT on `c055e9a`; evaluator62 focusedPASS,29 live boundaryPASS,
  96 matched before/after captures with native125%, real move/end-turn and
  UI-autobattle victory R10/rev182 (93 accepted orders; terminal0 extra).
  Main `f365f60` integrated by normal merge `59af0ab`; only additive shared-doc
  conflicts resolved, both histories retained, gated apps/packages unchanged.
  Coordinator integrated validate EXIT 0 / 8 of 8,709PASS/47SKIP,auditPASS.
  Fifteen baseline-saved replay streams on schemas1/2 and five rulesets produce
  identical canonical states, complete events and accepted-command counts.
  Paired 10,000-battle stress matches every deterministic output (duration excluded);
  20 deterministic reruns/100 replay checks PASS. Final hosted clean-checkout CI
  pending before merge.
  #184 stays open for bands/legend/CVD/rendered legacy fallback in uix-w2-scene;
  baseline-only zoom-readback anomaly retained in evaluator provenance.
  [Independent proof](docs/engineering/evidence/uix-w1-affordability/README.md).
  No deployment; performance/balance/capacity NOT_MEASURED.

### Record PR229 merge and start the affordability producer contract

- 2026-10-19, originating branch `Vovanostm/uix-w1-affordability`, local
  receipt of merged [PR229](https://github.com/Vovanostm/warwrit/pull/229)
  from `Vovanostm/uix-w1-projection`: expected head `2508eb6`, merge/main
  `1665527`, owner `agent:merge-approved` present, exact-head
  [CI39243122114](https://github.com/Vovanostm/warwrit/actions/runs/39243122114)
  SUCCESS, no blocking review threads; ordinary merged-tree diff empty.
  #180 is CLOSED / `agent:done`; evaluator4 ACCEPT and existing played proof
  are reused, not rerun. No new game checks or main playtest: NOT_RUN.
  Pipeline tick starts only the #184 producer contract on this branch;
  bands/legend/visual acceptance and issue closure remain with uix-w2-scene.
  Updated CURRENT_PLAN, owning wiki and
  [proof receipt](docs/engineering/evidence/uix-w1-projection/README.md).
  Projection worktree removed with archive hooks after preserving local reports;
  desk/outcome REWORK and successor dependencies remain. No deployment.

### Slices for playtest findings and QA hooks

- 2026-10-19, branch `claude/slices-227-228-235`, studio director: added
  one-issue slices to the Orca plan — #228 as producer `core-preset-deserters`
  (core, Refs) and consumer `uix-preset-picker` (web, closes it), #227
  `uix-overview-zoom` (web, tier V) and #235 `qa-game-hooks` (web) — each
  sequenced with `after` behind every slice that owns the same files (reviewer
  REWORK fixed); `core-melee-connect` tier L; `uix-w4-bow` lane corrected to core.

### Orca workflow v3: contract first, one issue per PR, merge on gates

- 2026-10-19, branch `claude/orca-workflow-v3`, published: owner removed the
  per-PR owner merge gate («На это есть тесты и агент — ревьюер»), asked for one
  issue per PR and a shared contract before parallel work. `warwrit-orca` now
  merges on CI + validate + tier gates (D/L/U/V; art-grade visual critique only
  for art and scene), splits multi-issue slices, starts new epics with an epic
  contract PR ([prompt](.agents/skills/warwrit-orca/prompts/epic-contract.md)),
  reports state changes plus a daily digest; tick prompt updated. Diagnosis of
  v2 and sources in [AGENT_TEAM](docs/engineering/AGENT_TEAM_HISTORY.md#workflow-v3--contract-first-one-issue-per-pr-merge-on-gates--2026-10-19).

### Integrate current main before the approved PR229 merge

- 2026-10-19, originating branch `Vovanostm/uix-w1-projection`, local
  integration for [PR229](https://github.com/Vovanostm/warwrit/pull/229).
  The live `agent:merge-approved` label enables the merge stage. Integrated
  main `6f1fbae` with a normal merge to preserve published commits and avoid
  force-push; resolved only additive CHANGELOG/CURRENT_PLAN conflicts,
  retaining both histories. Main changes are documentation/plan/skill only;
  game source remains the evaluator4-accepted candidate. Prior CI39196517767
  SUCCESS applies to `35c117e`. Fresh coordinator validate on integration
  `128fcb0` PASS8/8 (702 tests PASS/47 SKIP, audit PASS); scoped
  format/diff/added-link checks PASS. Publication and exact-head CI pending.
  No game rule, replay, migration or renderer change; merge NOT_RUN.
  [Current proof](docs/engineering/evidence/uix-w1-projection/README.md).

### Repair the web validator fixture after PR229 CI failure

- 2026-10-19, originating branch `Vovanostm/uix-w1-projection`, published
  correction for [PR229](https://github.com/Vovanostm/warwrit/pull/229):
  CI39192938216 exposed server imports in the web validator regression fixture.
  Commit `9c92995` replaces them with protocol-shaped synthetic data in
  `apps/web/src/combat-lab/view-validation.test.ts`, preserving all eight
  regression bodies and the separate real server integration tests. Production
  code is unchanged from accepted `fa7f516`. Coordinator validation8/8,
  702PASS/47SKIP and normal45-file audit PASS; fresh evaluator4 ACCEPT,
  25 focused tests, web typecheck/input-boundary and day/night smoke PASS.
  The initial audit with validator-only coverage failed; focused server
  coverage restored the normal audit. Historical bootstrap/matrix/replay proof
  remains attributed below; new-head hosted CI and owner-approved merge pending.
  [Proof and limits](docs/engineering/evidence/uix-w1-projection/README.md).

### Publish ordinary attack refusal projection for UIX-01a

- 2026-10-19, originating branch `Vovanostm/uix-w1-projection`, published in
  [PR229](https://github.com/Vovanostm/warwrit/pull/229): #180 and owner D1 require one optional server-owned
  refusal or preview per active public enemy. Core admission is shared by
  execution and projection; protocol/server publish sanitized refusal facts,
  and the web boundary rejects malformed previews before overlap traversal.
  Paths: `packages/game-core/src/combat/`, `packages/protocol/src/combat-lab.ts`,
  `apps/server/src/combat-lab/`, `apps/web/src/combat-lab/view-validation{,.test}.ts`.
  #184 was extracted by normal revert for reuse in its own slice; #187/#207
  remain downstream. No rules/RNG/replay/migration change. Independent eval3
  ACCEPT, validator 8/8 and clean bootstrap PASS (833PASS/47SKIP,10kstress,
  14DB); paired stress and15 saved replay streams equal. Native125% and all
  three day/night source pairs captured. CI/merge pending; privacy is limited
  to the all-visible lab. [Proof and limits](docs/engineering/evidence/uix-w1-projection/README.md).

### Studio operating model, mechanics reconciled with S4, art lane, melee slice

- 2026-10-19, branch `claude/studio-operating-model`, published (PR pending
  owner merge label): owner «продолжай работать автономно, ты — директор
  студии и отвечаешь за качество продукта». Added the
  [studio operating model](docs/engineering/AGENT_TEAM_HISTORY.md#studio-operating-model--2026-10-19)
  (decision rights, cells/lanes, daily digest, quality bar, retro, order of
  work). Director's audit found the mechanics wiki behind the code: zone of
  control, morale/flight/surrender, telegraphed intent and height/mud/fire are
  already in sprite S4 (PR157) — pages and the index now say so with source
  links; melee-always-connects (owner 2026-10-07) is still not implemented.
  Added the [warwrit-art](.agents/skills/warwrit-art/SKILL.md) skill with
  `scripts/composite.py` (crop/paste/diff; smoke PASS). Opened issue #225 and
  slice `core-melee-connect` (lane core, after `uix-w1-names`;
  `uix-w4-bow` now after it). Director playtest of the combat lab (main
  `8486177`, 1440×900): no battlefield overview at max zoom-out (#227);
  default scenario has only beasts/creatures, so morale/flight/surrender never
  show — human «deserter band» preset requested (#228); autobattle 8 rounds,
  5:0, deterministic seed (noted on #173). Docs/plan only; no game code changed.

### Switch the Orca pipeline to game-development workflow v2

- 2026-10-19, originating branch `claude/orca-workflow-v2`, local/PR pending:
  owner asked to prepare the agent team and a working development workflow
  after the first pipeline day produced no commit or PR. The `warwrit-orca`
  skill now defines roles (coordinator, contract writer, lane builder,
  evaluator, visual critic), replaces plan + plan review with a short contract,
  caps writers to one per lane (`web`, `core`), requires builds to end in
  commits, has a fresh evaluator play the changed journey in `pnpm dev:combat`
  plus a VISUAL_CRITIQUE-scored critic for visual diffs, and adds a fallback
  ladder (restructure, split a one-issue finding, split oversized slices)
  before `needs-owner`. Slice plan: `lanes`, `lane` per slice, #207 split into
  `uix-w1-names`, `uix-w4-text` now waits for `uix-w2-log`. PR223 (audit before
  commit, wall-clock loop) MERGED bf0ce5b 2026-10-19. Paths:
  `.agents/skills/warwrit-orca/`, `docs/engineering/AGENT_TEAM.md`,
  `docs/engineering/CURRENT_PLAN.md`. Checks: prettier; skill/prompt readback;
  live tick under v2 NOT_RUN until merge.

### Run the commit audit before workers commit

- 2026-10-18, originating branch `claude/orca-audit-early`, local/PR pending:
  owner review of the running pipeline. `uix-w1-desk` and `uix-w1-outcome`
  exhausted both recoveries because workers first met the pre-commit
  `pnpm check:changes` audit (cyclomatic/cognitive complexity, CRAP) when the
  commit was rejected. Worker plan/implement briefs now require shaping code for
  that audit and running it before each commit; `scripts/orca-validate.sh` runs
  the same audit. The skill records the owner's one-extra-recovery allowance for
  audit-only blockers and how a `needs-owner` slice resumes from its existing
  worktree after an owner decision on #217; decisions are #217 comments headed
  `## Owner decision`, because owner and coordinator share one GitHub account.
  The `--loop` mode of `scripts/orca-pipeline-tick.sh` now holds `caffeinate -i`,
  counts its interval in wall-clock time (macOS `sleep` stalled the loop from
  16:02 to 22:23 while the Mac slept) and ticks early when a worker reports.
  Paths: `.agents/skills/warwrit-orca/` (SKILL.md, prompts),
  `scripts/orca-validate.sh`, `scripts/orca-pipeline-tick.sh`.

### Let the pipeline coordinator resolve slice ownership

- 2026-10-18, originating branch `claude/orca-ownership-rules`, local/PR pending:
  the second coordinator tick stopped `uix-w1-outcome` and `uix-w1-log` with
  `needs-owner` because the slice plan omitted tests, gave `CombatLab.tsx` to two
  slices and lacked historical morale facts for #204. Slices now own their
  tests; outcome owns the autoplay/terminal part of `CombatLab.tsx`; the log
  slice moves to wave 2 after projection/outcome/desk and owns additive morale
  event facts. The coordinator extends ownership itself when no active slice
  owns a file and sequences otherwise. Merged PR221 recorded (585af1f).

### Make the Orca pipeline run headless Codex workers

- 2026-10-18, originating branch `claude/orca-headless-workers`, local/PR pending:
  owner asked to make agent auto-execution work under the organization Codex
  policy. Workers and the coordinator run `codex exec --approve-for-me` from
  plain Orca terminals with non-injected Dispatches (`orca-start-worker.sh`,
  `orca-codex-worker.sh`, result schema); `orca-pipeline-tick.sh` runs one
  coordinator tick or a visible loop; `slices/epic-217.json` covers all 39
  issues; skill and prompts rewritten for headless reporting. Merged as
  [PR221](https://github.com/Vovanostm/warwrit/pull/221) (585af1f). Smoke: setup,
  sandboxed commit, worker_done, orca/gh/git-push probe PASS; first full tick
  NOT_RUN at commit time.
  [AGENT_TEAM](docs/engineering/AGENT_TEAM_HISTORY.md#issue-pipeline-in-orca--2026-10-18).

### Run issues through an Orca pipeline

- 2026-10-18, originating branch `claude/orca-issue-pipeline`, local/PR pending:
  owner decision to implement issues only through Orca orchestration with Codex
  workers. `warwrit-orca` now defines the plan → plan review → implement →
  validate → review → PR/CI → owner-approved merge → docs state machine with
  GitHub `agent:*` labels; worker prompt templates; deterministic
  `scripts/orca-validate.sh` and `scripts/orca-issue-state.sh`. First wave
  launch failures and prerequisites recorded in
  [AGENT_TEAM](docs/engineering/AGENT_TEAM_HISTORY.md#issue-pipeline-in-orca--2026-10-18).
  Validate gate PASS on its own branch; end-to-end run NOT_RUN.
  Merged 2026-10-18 with owner approval: [PR220](https://github.com/Vovanostm/warwrit/pull/220),
  merge `e001c25`, CI PASS.

### Configure Orca for parallel agent worktrees

- 2026-10-18, originating branch `claude/orca-parallel-setup`, local/PR pending:
  owner asked to configure Orca for maximum safe agent parallelism. Added
  `orca.yaml` (setup/archive hooks, wait-for-setup, Agent/Shell tabs, issue
  command), `.worktreeinclude`, `scripts/orca-setup.sh` (frozen install, package
  builds, private combat-lab ports) and `scripts/orca-archive.sh`;
  `pnpm dev:combat` reads `.worktree-ports`; new `warwrit-orca` coordinator skill.
  Research and limits in [AGENT_TEAM](docs/engineering/AGENT_TEAM_HISTORY.md#orca-parallel-worktrees--2026-10-18).
  Setup, dual-port combat lab and archive cleanup PASS on a fresh worktree;
  Orca hook execution and a supervised run NOT_RUN until merged.
  Merged 2026-10-18 with owner approval: [PR219](https://github.com/Vovanostm/warwrit/pull/219),
  merge `0763bc4`, CI Verify clean checkout PASS.

- 2026-10-17, originating branch `codex/combat-readability` → `main`, merged:
  owner-authorized [PR160](https://github.com/Vovanostm/warwrit/pull/160),
  reviewed1bb92aa/merge94bfe2558ec7ad48a2b3e2b596796131c0caacae,
  ordinary reviewed-to-merge tree diff empty. Deliver whole sharp portraits/
  figures, vitals below portraits/feet, larger shared cells and readable ink
  terrain/banks for edited/generated battles, preserving rules and navigation.
  Full independent visual ACCEPT, source reviews DONE; cleanCI39051364869
  SUCCESS820unit/47SKIP/10kstress/20determinism/100replay/14DB/coverage/66fileaudit
  (8inherited excluded). Actual main5336/3036 day-night/navigation/geometry/
  move/endturn/autobattleR9rev163/terminal/restart PASS. Primary dirty WIP and
  other stand preserved. This receipt changes only Markdown; game tests NOT_RUN
  for it. Retain failures/history, nonblocking rut/fire polish and finite limits.
  [Merged result and provenance](docs/wiki/battlefield-test-maps.md#поставка-pr160-в-main--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local follow-up after
  73a4d40 CI39048861412 FAIL at boundaryCRAP30: build the common emphasized-ID
  list once per marker refresh and reuse it in per-unit outline application.
  Same source membership/visibility/colors; independent source readback confirms
  freshness and equivalence, types/lint/markers4/browser day-night-day PASS.
  Fresh local coverage820PASS/47SKIP and pinned-main66-file audit PASS
  (8inherited excluded); first upstream-only1fileaudit was repeated with main.
  No gate/test limits or visual changes. Current visual ACCEPT retained;
  new-head CI/merge pending. [Owning result](docs/wiki/battlefield-test-maps.md#авторские-материалы-и-узкий-связный-уступ--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local correction after published
  ee3103a CI39046615446 FAIL: factor the same active/night/emphasis condition
  in `sprite-battle-scene.ts` to remove a fresh-coverage cyclomatic6/CRAP42
  regression. Independent source readback confirms all8 boolean states;
  types/lint/markers4 PASS. No visual/command behavior change or gate suppression.
  Record full ee3103a absolute visual ACCEPT (21images+2references, game all2,
  close3/3/2/2/2/2/2), normal66-file audit PASS, clean reload and remaining polish
  in the existing wiki/index/log/current plan. New-head CI/merge pending.
  [Result and CI boundary](docs/wiki/battlefield-test-maps.md#авторские-материалы-и-узкий-связный-уступ--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local technique correction
  after d185b71 full visual REJECT: replace fine uniform earth with original
  ink-yard-earth, classify authored plate stone/soil masses into fixed-scale
  materials, attach real-field UV to physical slopes, narrow connected banks
  around deterministic0.78–0.88radius plateaus, and show inked exposed earth.
  Add original alpha ruined-yard fringe/provenance outside canonical field and
  as art for existing blocked cells; no new obstacles or rules. Preserve centres,
  shared corners/grid/picks/feet, spacing/height, sprites/bars/night and camera.
  Affects combat-lab terrain/scenery, shared renderer surface/test and assets.
  Independent source review DONE; types/lint/content114/geometry5 and fresh
  all-profile/generated-map/day-night/desktop/geometry/navigation/combat/terminal/
  restart browser checks PASS. Full absolute visual review PENDING; no current
  publication/CI/merge claimed. [Owning result](docs/wiki/battlefield-test-maps.md#авторские-материалы-и-узкий-связный-уступ--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local documentation update at
  owner request: record completed d185b71 full visual REJECT (all21images and
  both references; game2/2/1/2/2/2/1, close3/3/1/2/2/2/1) in the existing
  battlefield wiki, index, log and CURRENT_PLAN. Night improves to2; ground
  composition/material language and visible elevations remain blockers requiring
  a technique change. Separate disputed target-occlusion observation from
  confirmed findings. Record normal61-file audit PASS, live draft PR160 head
  793ebd3/maina934355 and unexecuted current-head CI/publication/merge.
  Documentation-only diff/format/local-link readback; game tests NOT_RUN for
  this edit. Earlier results retained.
  [Current result](docs/wiki/battlefield-test-maps.md#цельный-рисунок-поля-и-светотень-высот--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local correction after full
  793ebd3 visual REJECT (game2/2/1/1/2/2/1,close3/3/1/1/2/2/1) despite clean
  CI39034184313 SUCCESS. Add an original full-field ground plate/provenance,
  fixed-world-size paving/soil and a finite yard/path blend (direct plate
  stretching rejected in previews), actual surface-normal relief lighting,
  brighter night key forms/neutral
  silhouette edges and varied existing fire scales/placements. Preserve
  connected geometry, spacing/height, camera bounds, picking/feet and rules.
  Explicit0/1/2-unit captures/bar geometry PASS on published version; relief
  writer scoped types/lint/format PASS. Fix confirmed steep-bank normal gating
  and shared outline texture disposal; independent source readback DONE.
  Fresh maps/desktop/day-night/bars/picks/layers/navigation/extremes/explicit
  height captures/scoped types/lint/content112/real combat/terminal/restart/
  shared-outline cache lifecycle and clean reload PASS. Focused16 PASS after
  isolated repeat of an initial concurrent browser-load timeout; limits
  unchanged. Full visual review was running at this commit (completed REJECT
  in the dated correction above); CI/publication/merge pending. Refresh owner-requested wiki/index/log/current plan with
  actual CI and scored rejection; preserve earlier failures and asset limits.
  [Result and technique](docs/wiki/battlefield-test-maps.md#цельный-рисунок-поля-и-светотень-высот--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local courtyard correction and
  owner-requested wiki refresh: quiet fine earth replaces recognizable rut
  repeats; a finite authored courtyard connects the extracted mill scenery,
  with detailed cobbles at close zoom. New assets/prompts/provenance and
  combat terrain/shader/scene/manifest updated; canonical geometry/rules and
  camera bounds unchanged. Independent source review DONE; fresh maps/desktop/
  day-night/layers/geometry/navigation/extremes/real move/all3pools/terminal/
  restart/clean console PASS; types/lint/content110/format PASS. Full visual
  review pending; current CI/merge/main journey NOT_RUN.
  Preserve prior visual REJECT and historical CI outcomes. Wiki/index/current
  plan and wiki log distinguish the local stand from published1b47872/PR160
  and actual main. Mandatory main-based56-file commit audit PASS,8 inherited
  findings excluded; no audit bypass.
  [Current result and asset limits](docs/wiki/battlefield-test-maps.md#композиция-двора-и-мелкий-грунт--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local correction after full
  1b47872 visual REJECT despite successfulCI39024500756: extract true-alpha
  mill scenery with source/provenance, remove rectangular authored-floor sampling
  and zoomfade, register field/apron textures to one projected ground plane,
  use hashed source/phase ink patches and explicit texture gradients. Actual
  terrain geometry/picking/feet/rules unchanged. Source/types/lint/content108
  PASS; fresh GPU geometry/maps/layers/navigation/extremes/actual combat and
  clean-browser launch/reload PASS. Full critique REJECT game rendering/integration1,
  closeall2; nextsite-wide composition/currentCI pending. Original assets
  preserved; no migrations/deployment.
  [Owning correction](docs/wiki/battlefield-test-maps.md#scenery-cutout-and-shared-projected-ground--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local terrain correction:
  add a dedicated seamless3-source ink-earth shader,2original ground variants
  with prompts/provenance and a zoom-dependent authored-yard blend; restore
  ordinary world sampler behavior. Normalize optional ground sampling once,
  removing2new complexity findings without changing thresholds. Addresses
  published16c2811 visual REJECT and CI audit FAIL. Affects combat-lab terrain,
  scene/material wiring and asset manifest; rules/picking/foot geometry retained.
  Source review/types/lint/content107 and actual maps/desktop/layers/geometry/
  movement/pools/terminal/restart PASS. Full visual/currentCI/merge pending.
  [Result and limits](docs/wiki/battlefield-test-maps.md#layered-ink-earth-correction--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local documentation update at
  owner request: refresh wiki landing/index and current plan for published game
  candidate16c2811/PR160; replace stale leading PR157 status with current behavior,
  actual checks, previous visual rejection and remaining acceptance/CI/merge.
  Preserve dated delivery history and distinguish candidate stand from main.
  Markdown format/local-path/anchor/diff checks PASS; game tests NOT_RUN
  for the documentation edit. Record full16c2811 visual REJECT and CI audit FAIL,
  plus local normalization of authored-ground inputs that removes the two new
  complexity findings; types/lint/strict45-file audit PASS, newCI pending.
  Document the local3-source ink-earth/zoom fade correction separately:
  source readback/types/lint/content107/audit PASS. First browser attempt
  NOT_RUN (closed session); reopened shader/maps/desktop/day-night/bars/picks/
  extreme bounds and actual move/pools/terminal/restart PASS. Full critic/CI
  pending. Local stand differs from published head.
  [Current wiki](docs/wiki/battlefield-test-maps.md#текущее-состояние--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local visual technique revision:
  full b5a193c/08c2800 critique REJECT(2/2/1/1/2/2/1) exposed a rectangular
  mill edge, low-detail ground and mismatched night lighting. Add irregular
  backdrop alpha, registered authored-yard sampling on the shared cell surface,
  an original rutted earth asset/provenance with preserved directional ink, and
  coordinated near/far night values. Canonical terrain/picking/rules unchanged.
  Types/lint/content105/main-based audit and fresh shader/browser captures PASS;
  current full critic/CI/merge pending. [Owning result](docs/wiki/battlefield-test-maps.md#authored-ground-composition--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local final bound correction:
  source review confirmed projected physical bounds could exceed the finite
  camera-facing apron at extreme pan. Clamp to its reference-image rectangle;
  generated15×11 edge cells remain reachable. Four extreme drag corners/
  full-viewport apron/0POST and23camera/types PASS. Previous b5a193c cleanCI SUCCESS
  (820/47SKIP,10kstress,14DB,41-file audit); new-head verification pending.
  [Owning result](docs/wiki/battlefield-test-maps.md#combined-perspective-and-readability--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local integration of main
  a934355/PR159 into PR160: retain perspective/bounds and connected surfaces;
  share2.6spacing/.28height across grid/picking/feet; derive field strips in
  perspective screen pixels. Replace discrete banks and hex-edged surface
  patches with connected geometry and irregular material blending; keep quiet
  terrain extension behind the bounded painting. Preserve both branches' history.
  820coverage/47SKIPPED,27camera/geometry/types and main-based52audit PASS before
  final shader delta; actual12bar32×16/4px and0ground-pick errors PASS.
  Initial import/shader/audit failures corrected, recorded in the
  [owning result](docs/wiki/battlefield-test-maps.md#combined-perspective-and-readability--2026-10-17).
  Fresh absolute critique/currentCI/merge pending.

### Combat readability and reusable terrain

- 2026-10-17, branch `codex/combat-readability`, local correction to
  [PR160](https://github.com/Vovanostm/warwrit/pull/160): frame deployed forces
  instead of empty map margins; retain fixed authored mill scale; use near/far
  unit sampling and night presentation; add two original fire variants with
  provenance. Addresses c50ba37 absolute visual REJECT while retaining its
  accepted native sprite detail. Source readback DONE; framing5/content104/
  types/lint/main-based44-file audit PASS. Full visual/current-head CI/merge
  pending. [Owning result](docs/wiki/battlefield-test-maps.md#forces-overview-and-distance-sampling--2026-10-17).

- 2026-10-17, branch `codex/combat-readability`, local correction to
  [PR160](https://github.com/Vovanostm/warwrit/pull/160): full-resolution unit
  sampling, clearer night values and a nonpickable feathered terrain margin
  address absolute visual REJECT on6a63481 despite its green cleanCI. Vary fire
  footprint placement without mirroring. Fix reviewed margin winding;2geometry/
  types/lint/main-based40-file audit PASS. New reference sheet uses actual
  native close/game GPU captures, correcting the earlier enlarged gamecrop.
  Full repeat visual/currentCI/merge pending; owning wiki retains prior results.

- 2026-10-17, branch `codex/combat-readability`, published draft
  [PR160](https://github.com/Vovanostm/warwrit/pull/160), local correction:
  backdrop-off GPU probe exposed culled bank faces; fix Babylon winding and
  upward lip normals. Blend two continuous world texture scales to reduce
  motifs without stretching ink. Initial cleanCI bootstrap PASS but coverage
  timed out on512outline; optimize exact boundary stamping, retain5s limit and
  add independent pixel oracle. Current full815coverage/47SKIP/types/lint PASS,
  source review DONE. Previous visual timebox BLOCKED; current full absolute
  review/newCI/merge pending. Owning wiki preserves failures and evidence.

- 2026-10-17, branches `codex/combat-terrain-banks` → `codex/combat-readability`,
  local: integrate deterministic segmented earth banks and narrow soil lips
  under raised hexes, preserving canonical tops/grid/picking; new ink earth
  asset/provenance and cell-wide charred fire footprint replace rejected
  materials. Root fixes reviewed bank UV seams and inward-corner sign with
  signed regression. Focused30/types/lint, content102assets and strict38-file
  audit PASS before final lip correction; final geometry check PASS. Full
  visual re-review/CI/merge pending; owning wiki records initial check failures.

- 2026-10-17, branch `codex/combat-readability`, local visual correction active:
  full independent78e80c6 visual REJECT on box-shaped heights, grainy ground
  and undersized fire footprint; portraits/field bars/dense focus intact.
  Change technique to natural banks, ink ground and cell-wide fire; current
  source78e80c6/pool/move/terminal/delayed-focus checks recorded in the owning
  wiki. Final re-review, CI and merge pending.

- 2026-10-17, branch `codex/combat-readability`, local integration correction:
  physical presentation spacing2.6 replaces1.4 after two independent dense
  reviews found foreground beasts hiding rear foot strips. Preserve figure
  size, canonical coordinates/occupancy/range/AP/LOS/replay. Start focused on the
  actor at zoom4.8; portrait/log selection focuses a unit, Home returns the
  overview, and new activations follow the actor. Resize uses the HUD opening;
  deliberate pan/zoom is retained. Source review exposed Home focus, inactive
  selection and an async focus race; fixes retain pending intent and handle Home across
  non-editable battle controls without moving keyboard focus. Bar32×16 and portrait inset integrated. Strict main-based34-file audit
  PASS after correcting a failed key-handler complexity check, without gate
  suppression. Source readback DONE; navigation/keyboard0POST and29focused/
  types/lint/format PASS; combined visual/clean CI/merge pending.
  [Current integration](docs/wiki/battlefield-test-maps.md#shared-spacing-and-action-camera--2026-10-17).

- 2026-10-17, branch `codex/compact-foot-bars`, local: owner rejects connector
  arms and requires narrow tracks directly under battlefield figures. Preserve
  width32 and fixed4px foot gap; raise the three-row strip from12 to16px with
  clearer fill contrast after independent critic found weak overview/night row
  separation. No callouts, horizontal shifts, rule changes or input targets.
  Web types/scoped lint and27 existing focused tests PASS; full813unit/47SKIP
  coverage PASS before the bounded observer cleanup. Current DPR1/2 geometry
  captures cover1280/1440/1920 and maxzoom2.2. Real pools/texture, heights,
  terminal and restart probes PASS. Source reviewer found
  no defect in the frozen module diff. Dense large-creature occlusion remains
  a shared-scene integration blocker; no final visual ACCEPT or merge claimed.
  Manual main-based audit FAIL only in unchanged inherited road/terrain
  functions (`createRoadMaterial`, `setNight`); no bar-module finding remains.
  Initial local checkpoint used the work-branch exception (normal hook
  NOT_RUN); superseding isolated audit with `FALLOW_AUDIT_BASE=aa71d46`
  PASS for the two changed files. The final local checkpoint runs the normal
  commit hook against that same slice base. Common PR integration still requires
  strict main-based audit; inherited findings must be fixed before publication.
  No gate/config suppression is introduced. Second absolute visual review REJECT
  on dense-creature occlusion (scene integration1; remaining criteria2, motionN/A);
  the common owner must validate the larger shared spacing before acceptance.
  [Owner correction and shared delivery](docs/wiki/battlefield-test-maps.md#owner-correction-compact-foot-strips-no-callouts).

- 2026-10-17, branches `codex/combat-portrait-fit` → `codex/combat-readability`,
  local integration: give every portrait a4CSSpx art inset while preserving
  the full measured silhouette/aspect and 130px cards. All20 profiles across
  3desktop sizes passed72bounds checks (minimum5px including frame); actor,
  forecast, inspection and actualDPR2 also passed with0actionPOST. Independent
  narrow source/visual review ACCEPT. Also ignore modifier shortcuts when
  preserving user camera navigation; full integrated critique/CI/merge pending.

- 2026-10-17, branch `codex/combat-readability`, local: integrate the owner's
  explicit rejection of callout arms; compact32×12 foot-sorted tracks remain
  directly4px under sprites. Record isolated bar/portrait ownership and the
  superseded placement experiment. Correct camera resize after click jitter:
  a deliberate pan uses the same5px threshold as the camera, zero wheel delta
  does not suppress reframing. Actual click-jitter/resize and pan/resize with
  0actionPOST,17focused tests, web types/lint PASS. Final integration acceptance,
  clean CI and merge pending; [owning result](docs/wiki/battlefield-test-maps.md#общая-интеграция--2026-10-17-local--acceptance-pending).

- 2026-10-16, branch `codex/combat-readability`, local implementation under review:
  measured 20-profile portrait bounds/B037 pivot; selective high-resolution
  outlines; larger shared hex layout; common pool rows in queue and field;
  reusable canonical-cell terrain with the world's natural sampler. Primary
  research and first source/visual REJECT recorded in the owning wiki. Camera,
  rubble order/UV, footer and dense-field placement defects are being corrected.
  Focused37 checks/types/lint and809-unit coverage PASS; first complexity audit
  FAIL, strict visual acceptance/publication/merge pending. No rule/schema change.

- 2026-10-16, branch `codex/combat-readability`, local activation: owner rejects
  current softness/terrain ambiguity/cramped hexes/cropped portraits and asks
  for health/armor/morale bars below queue icons and field figures, reusable
  map rendering, stronger research and independent critique. Existing owning
  wiki amended; primary WIP preserved, HUD writer isolated. Implementation and
  current acceptance NOT_RUN; previous scoped ACCEPT does not accept this cycle.

### Publish evidence-backed autonomous M1 tasks

- 2026-10-17, branch `codex/combat-wiki-checkpoint-20261017`, local docs / published tasks:
  owner requested a fresh implementation/gap/quality audit and GitHub tasks.
  [Epic161](https://github.com/Vovanostm/warwrit/issues/161) plus16issues162–177
  now own finite scopes, pinned evidence, dependencies, DoD and mandatory wiki
  closeout; issue payloads read back exactly. Existing #8/#6 and PR134/160/129
  are reconciled without duplicating work or treating historical gates as current.
  Wiki M1/index/log, CURRENT_PLAN and M1_PRODUCTION_PLAN updated; stale absolute
  c06 readiness link replaced with tracked local document. Source links/DoD/DAG,
  Markdown/diff and local-link checks PASS. Game code/runtime/player DB unchanged;
  new game/full-gate/visual checks NOT_RUN, FPS/enjoyment NOT_MEASURED.
  [Owning queue](docs/engineering/M1_PRODUCTION_PLAN.md#current-github-execution-queue--2026-10-17).

### Reconcile combat wiki with verified delivery

- 2026-10-17, branch `codex/combat-wiki-checkpoint-20261017`, local:
  owner requested memory/wiki update after review and main readback.
  Existing battlefield page, wiki index/log and CURRENT_PLAN now distinguish
  merged PR157/158/159 from draft PR160 at16c2811 (CI39019195821 FAILURE,
  current visual acceptance pending). Verified clean local/remote main a934355;
  no game code, migrations or other writers' WIP changed. Scoped Markdown
  formatting, relative-link/readback and diff checks PASS; gameplay/full gate/
  new visual critique NOT_RUN for this documentation-only amendment.
  [Owning dated checkpoint](docs/wiki/battlefield-test-maps.md#сверка-поставки--2026-10-17).

### Match battle grid and figures to painted perspective

- 2026-10-17, originating branch `codex/battle-camera-bounds`, merged:
  [PR159](https://github.com/Vovanostm/warwrit/pull/159), reviewed6533ae7 →
  main2285c85 with identical tree. Perspective field/figures, full-viewport map
  bounds and connected height surface delivered. Full independent visual ACCEPT
  (all7game/close2/2). CleanCI39006743444 SUCCESS:810unit/47SKIPPED,
  10kstress/20determinism/100replay,14disposableDB,coverage/strict15-file audit.
  Actual main5344:12figures/day-night/keys-drag-wheel/no void/ratio1.421176/
  stablepositions/0navigationPOST; real defence200/1POST/nextactor PASS.
  No canonical rules/protocol/migrations/deploy change; this closeout Markdown only.
  [Merged result](docs/wiki/battlefield-test-maps.md#поставка-перспективы-и-границ-камеры-в-main--2026-10-17).

- 2026-10-17, branch `codex/battle-camera-bounds`, local connected terrain:
  full5b88278 visual review rejected separate hex plinths (integration1).
  Shared-corner slopes now join canonical cell centres; ground/fill/grid/picking
  share one surface. Removed obsolete walls/banks/level-plane seam picker.
  Focused26/types/lint/format PASS;810coverage+47SKIPPED before seam-helper
  extraction. Real editor0/1/2/crowded/day-night/4widths/165picks/hover-pin/0POST
  PASS. Initial matrix/winding/audit failures fixed; strict15-file audit PASS.
  Full same-critic absolute visual ACCEPT(all7game/close2/2); new CI/merge pending.
  [Owning result](docs/wiki/battlefield-test-maps.md#связная-поверхность-вместо-отдельных-тумб--2026-10-17).

- 2026-10-17, branch `codex/battle-camera-bounds`, local height correction:
  top UV now lifts its ground footprint; continuous earth-side UV/vertex shade
  replaces repeated dark strips. Shared display height0.28 keeps tops, figures,
  grid and picking aligned; canonical height/rules unchanged. Focused27/types/
  lint/format/coverage811+47SKIPPED/audit14files PASS. Real editor0/1/2 archers,
  165ground hits/body hover-pin/0POST PASS. Earlier numeric expectation failed,
  corrected. Full current visual/new-head CI/merge pending; prior874dc2f CI SUCCESS.
  [Owning result](docs/wiki/battlefield-test-maps.md#читаемая-высота-и-непрерывная-земля--2026-10-17).

- 2026-10-17, branch `codex/battle-camera-bounds`, local technique correction:
  repeat visual integration1 rejected the wire lip. Real non-pickable earth
  banks now show exposed height volume; original canonical top/vertical pick
  faces retained. Hex-mesh geometry regression covers default/banked variants.
  Prior close comparison accidentally upscaled a game crop; replaced by native
  minZoom229px crop/reference-downscale evidence.22focused/types/lint/
  coverage811+47SKIPPED/audit PASS. Same-critic full repeat/new-head CI/merge
  pending; CI38997076787 SUCCESS covers intermediate132156b, not this geometry.

- 2026-10-17, branch `codex/battle-camera-bounds`, local review correction:
  CI38991283029 SUCCESS on1907d8c; full visual REJECT exposed weak height
  boundary/oversized hard contact ovals. Actual height transform confirmed;
  exposed upper-lip ink/stronger earth sides and compact vertex-alpha contact
  wash improve ground integration. No canonical height/rule/picking changes.
  Web types/lint/coverage811+47SKIPPED/audit PASS; full same-critic repeat and
  new-head clean CI/merge pending. Prior critic timed out/incomplete, not PASS.

- 2026-10-17, branch `codex/battle-camera-bounds`, local: owner reported the
  orthographic grid/figures against a perspective background. Fixed pinhole
  reference plus off-axis pan/zoom now governs field and figures; projected
  raised-ground UV/wheel anchors preserve registration, map bounds retained.
  GitHub Three.js/Babylon/fSpy mechanisms inspected; no dependency added.
  Camera18/web types/lint/coverage811+47SKIPPED/strict audit PASS.
  Actual4sizes/day-night/pan-zoom registration/165ground hits/body inspection
  with0POST PASS; independent visual/current-head clean CI/merge pending.
  Prior PR159 bb55f5b CI SUCCESS covers only the superseded bounds candidate.
  [Owning research/result](docs/wiki/battlefield-test-maps.md#перспектива-сетки-и-фигур--2026-10-17).

### Confine the battle camera to the painted map

- 2026-10-16, branch `codex/battle-camera-bounds`, local: owner requested
  removal of black space beyond the battle map and authorized review/merge.
  Optional shared camera bounds constrain the whole viewport through keys,
  drag, zoom, fit and resize; sprite scene supplies actual projected backdrop
  edges. Other camera consumers retain existing behaviour. Camera15, web
  types/lint, coverage808+47SKIPPED and strict changed-file audit PASS.
  Initial typecheck prerequisite/test typing failures fixed; actual browser
  4desktop sizes/day-night/keys-drag-wheel-resize/0POST/stableunits PASS.
  Author source review no concrete findings; independent visual/clean PR CI/merge
  pending. No domain, protocol or migration changes.
  [Owning result](docs/wiki/battlefield-test-maps.md#ограничение-камеры-областью-карты--2026-10-16).

### Live initiative queue and reduced combat HUD

- 2026-10-16, branch `codex/live-combat-ux`, merged:
  [PR158](https://github.com/Vovanostm/warwrit/pull/158) at main5c0b7eb,
  reviewed source e784608 with identical merge tree. Live canonical queue and
  current-state forecast replace the unknown-order placeholder; edge-aware
  arrows expose the full strip. Decision prices/risks stay visible; duplicate
  actor/neutral copy and obsolete terminal dock are removed. Draft A selected.
  Clean CI38922603699 PASS:806unit/47SKIPPED,10kstress,14disposableDB,
  coverage/audit29files. Independent source review no concrete findings;
  final absolute visual ACCEPT(all7scores2, motionN/A), after correcting
  overflow/terminal findings and replacing a timed-out repeat critic.
  Merged-main browser restart12units/scroll/inspection0POST/day-night/accepted
  defend+canonical queues PASS. Source/game rules/schema remain scoped as
  recorded in the owning wiki; balance/FPS/fullM1 NOT_MEASURED. This dated
  receipt supersedes the activation/local-pending status below.
- 2026-10-16, branch `codex/live-combat-ux`, local implementation: canonical
  core order function now projects the next round through the optional lab DTO.
  Web renders remaining/current portraits and a distinct forecast, removes the
  unknown-order placeholder/duplicate actor and retains decision costs/risks.
  Two raster drafts and exact provenance are tracked; A is selected.
  Core/protocol/server/web types and48focused checks PASS;805unit/47SKIPPED
  coverage PASS. Real4desktop-size/inspection0POST/guard-refresh PASS.
  Source review found no concrete issue. First visual REJECT exposed missing
  scroll affordance and obsolete terminal panels; visible arrows and active-only
  dock correct both, repeat critique pending. Main8f7ad25 includes PR157;
  current48focused/types/audit PASS. Clean PR gate/publication/merge pending.
- 2026-10-16, branch `codex/live-combat-ux`, local: owner authorizes raster
  drafts, implementation with subagents, PR/review and merge to default main.
  Existing [UX research and approved queue behaviour](docs/wiki/battlefield-test-maps.md#проверка-текстов-и-избыточности-ux--2026-10-16)
  retained in the owning wiki. Separate worktree starts from integrated
  e87a379 including sprite-outline repair; primary and other active worktrees
  untouched. Parent owns web/shared docs; separate pure-forecast author and
  image-draft author have disjoint paths/checkouts. Checks and delivery pending
  at activation; no campaign writes, deployment or paid services.

### Resume sprite combat as an isolated, deliverable improvement cycle

- 2026-10-16, branch `codex/combat-cycle-20261016`, local: owner requested
  worktree/subagent development, current wiki, merge and main validation.
  Main-based isolated snapshot integrates the existing sprite combat code,
  editor, art and approved history while preserving primary WIP and excluding
  unrelated SupplyShop/launch edits. A fail-closed V1 projection invariant is
  retained for the sprite-only surrendered status; no historical DTO widening. Existing unit coverage
  755PASS/47SKIPPED; playable5330/API3030 starts. Initial audit missingcoverage
  ERROR then covered FAIL on complexity/duplication; intermediate snapshot
  precommit audit NOT_RUN under AGENTS work-package exception because later
  steps replace failing modules. No bypass permitted on published/main/merge
  heads. Module cleanup, skills editor, current visual/gameplay review and
  full clean delivery gate remain required. CURRENT_PLAN owns sequencing.

### Editable technique ranks and shared combat phases

- 2026-10-16, branch `codex/combat-cycle-20261016`, local: per-unit sandbox
  technique ranks/default/empty presets, metadata from the canonical skill
  catalogue, and warnings preserving incompatible learned ranks. No campaign XP
  or new perk tree. Protocol catalogue, server custom setup, editor and
  SkillLoadout affected. Focused22 checks PASS; initial server typecheck exposed
  missing V1 projection narrowing, now retained as a fail-closed invariant.
- Core move/reaction/fire, warning, panic, wound and AI phases share existing
  admission and damage-preview rules without changing policy/replay/RNG ordering.
  Core93 focused checks, lint/format/typecheck PASS; scoped core complexity and
  clone findings zero. Independent source review of both slices found no material
  findings; it did not run browser/DB checks. Intermediate integration hooks
  NOT_RUN under the existing package exception; whole-union audit/full gate and
  fresh visual acceptance pending. See [current combat page](docs/wiki/battlefield-test-maps.md).

### Battle controls, initiative and missing-session recovery

- 2026-10-16, branch `codex/combat-cycle-20261016`, local: HUD presentation,
  scene lifecycle and projection are cohesive modules; current/acted/waiting
  initiative labels derive from server turnIndex. Controller separates session
  transport, public-view admission, field command confirmation and availability;
  same-ID retry/auth/Escape semantics preserved. Missing temporary session now
  explicitly points to restart/editor instead of claiming a completed battle.
- Worker HUD18 and controller28 focused checks PASS. Integrated web types first
  FAIL on optional test data; corrected, then web types/UI40 PASS. Server types
  and public V1 projection rejection regression PASS. Source-only independent
  review found no material findings; fresh integrated visual/journey and final
  delivery gate pending. Intermediate hooks NOT_RUN, attempted main audits FAIL
  on other owned prototype code; no published/main bypass allowed.
- Historical galleries share immutable metadata without changing approved art or
  layouts. Worker syntax/lint/format/diff PASS; its audit used a relaxed CRAP
  threshold and is not the actual gate. Missing coverage blocked normal commit;
  automatic review rejected bypass. Parent integrated the staged patch for
  ordinary coverage/audit before committing. Browser console acceptance pending.
  Current wiki removes superseded 3D production instructions while retaining
  useful map/XCOM links and dated authority; research/progression boundaries
  are explicit in [the owning page](docs/wiki/battlefield-test-maps.md).

### Integrated sprite renderer and checked delivery candidate

- 2026-10-16, branch `codex/combat-cycle-20261016`, local: padded silhouette
  outline fixes clipped crown/edge while preserving original body/pick mask;
  renderer separates terrain, figures, feedback, marker planning and picking.
  Thirteen finite renderer checks preserve legal-preview/inspection priorities,
  alpha thresholds and bounded geometry. Editor immutable actions/atomic imports
  and controller lifecycle/keyboard/autoplay close initial snapshot audit debt.
- Fixed catalogue completion erasing missing-session notice, denied storage getter
  restoration, disabled editor keyboard mutation and ambiguous skill refusal copy.
  Moved HUD props to remove a real architecture cycle. Actual integrated types,
  lint/architecture/pattern/content and795unitPASS/47SKIPPED; ordinary main-based
  audit PASS with zero new blocking findings. First failed checks retained in
  owning result; advisory styling findings remain. No gate/config weakening.
- Independent source reviewer finding corrected/read back. Independent real UI
  battle manualR1–2 thenauto endedR8/6alliedsurvivors; inspected damage agreed
  with previews, invalid skill refused, no repeated movement destination within
  activation. Strategy comparison/fun NOT_MEASURED. Final absolute visual review
  and clean PR/DB/stress/main journey pending.
  [Owning result](docs/wiki/battlefield-test-maps.md#результат-интеграции-и-игровые-проверки--2026-10-16).

### Keep the combat delivery scoped

- 2026-10-16, branch `codex/combat-cycle-20261016`, local: final diff review
  excludes the separate live-map agent-review/consultation document and its
  checkpoint/history imports. Original primary and prior branch retain that
  work; this combat PR does not publish it. No combat code or evidence changed.
  Markdown format/local references checked; no game retest required.

### Reserve prepared-threat badges before accepted events

- 2026-10-16, branch `codex/combat-cycle-20261016`, local correction to
  published draftPR157: independent visual critic rejected overlapping
  preparation/movement labels (FEEDBACK-02). Scene now creates current threat
  labels before placing events and reserves their bounds alongside figures.
  Added a dense neighbouring-badge spacing regression;8focused/web types/
  lint/format PASS, freshcoverage796PASS/47SKIPPED. Independent source review
  found no material issues. Same-critic absolute visual recheck/newheadCI pending.
  Previous head87c5c6a CI38909754401 PASS includes clean bootstrap,10k stress,
  14 PostgreSQL checks and strict audit; not claimed for this source correction.
  Owning wiki records rejected image/reproduction and scoped outline proof;
  index no longer calls the working sprite sandbox unimplemented.

### Sprite sandbox merged and exercised from main

- 2026-10-16, delivery receipt on `main` for `codex/combat-cycle-20261016`,
  merged through [PR157](https://github.com/Vovanostm/warwrit/pull/157):
  reviewed2c1ac2a -> merge2072a64; whole-tree diff empty. Exact-head
  CI38915129341 SUCCESS:796unit/47skip,10kstress/20determinism/100replay,
  14realPostgreSQL,coverage and strict232-file audit PASS. No bypass on final
  source commit or merge. Initial visual REJECT corrected; first repeat timed
  out without verdict, fresh independent full static packet ACCEPT(all7criteria
  > =2, motionN/A, criticowninputNOT_RUN).
- Clean main stand5330/API3030: editor/default/start, actual right-click1AP
  movement(AP4->3), guard, autobattleR9/rev161 victory5survivors, restart and
  return-to-editor/recreate PASS. New12active/R1/rev4/AP4 left playable.
  Primary WIP preserved; no deployment/migration/campaign XP. Wiki/index/current
  plan reconciled with actual merge and measured limits; doc-only closeout
  does not change reviewed game code. Full gate not rerun for documentation.
  [Owning receipt](docs/wiki/battlefield-test-maps.md#поставка-в-main-и-проверка-после-слияния--2026-10-16).

### Battle camera menu helper

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner-authorized
  camera coordination supplied separate reviewed camera module and scene
  panButtons[0,1] adapter; camera SSOT remains the shared module. Adapter
  author types/lint/format/diff PASS, own browser journey NOT_RUN after context
  loss; camera author13 focused/source-review PASS. Root updated only two existing CombatLab menu
  labels for LMB drag/WASD camera control; buttons/cards/layout unchanged.
  Root scoped lint/format/menu copy/fit PASS; camera author5322 journey
  key/drag/click/combinedwheel/blur/HUD/daynight0POST/revision4 stable PASS.
  Initial runner synchronization/offcanvas failures preserved. Independent
  camera appearance now scoped ACCEPT after supplied missinginputs;7criteria2/3,
  own critic input NOT_RUN. Separate module PR/main delivery completed as
  confirmed in the merge receipt below; sprite integration remains local.
  [Owning helper](docs/wiki/battlefield-test-maps.md#подсказка-управления-камерой--2026-10-13),
  CURRENT_PLAN/web README updated; quick-use text reconciles short LMB
  inspection with held WASD/arrows, LMB/MMB drag and wheel zoom. A follow-up
  documentation correction replaces superseded stacked-border/AP-only-shot
  wording with one coloured grid and passive weaponReach versus legal current
  attackPreview; existing implementation and rules unchanged.
  Separate camera-owner publication verified: draftPR156/head64b49ee3 and
  same-head CI38404171166 success;5camera/test/own-doc files only. First camera
  visual BLOCKED missing inputs superseded by same-critic full ACCEPT. Current
  GitHub PR156 OPEN/READY/head54f7da890/CI38407349732 IN_PROGRESS; old CI
  success was not current-head PASS. Superseding2026-10-13 live receipt:
  PR156 MERGED reviewedhead54f7da890/merge86c1da055; finalCI38407349732
  SUCCESS samehead. Root verified camera worktree main clean,HEAD/main/originmain
  match86c1da055 and finalhead-to-merge ordinarydiffempty. Primarycodexbranch/
  HEADb44f5c1/WIP retained. Only module/test/own-docs merged, not sprite integration.
  This sprite branch/helper remains local; no root commit/publication/merge/deploy.

### One coherent desktop battle-control family

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner rejected
  inconsistent/unpolished controls. Unified command/skill/utility/text sizes,
  frame/state palette and typography in battle-controls.css; removed conflicting
  control styling and editor leakage. Compact console236->179.4 clears default
  lower figures; auto start/stop moves to utility and step to menu. Skill overflow
  and explicit tooltip input mode stabilize selection/focus; rank/shortcut costs
  and public view authority retained. BattleView/CombatLab/test assertion,
  battle-view/combat-lab/combat-icons CSS affected; README/CURRENT_PLAN and
  [owning result](docs/wiki/battlefield-test-maps.md#единый-боевой-интерфейс--2026-10-13)
  updated, wiki top current pointer reconciled without erasing dated rejects.
  Web noEmit/lint/format/UI16 PASS; three desktop layouts/0POST inspection,
  stable aim/overflow/Esc/menu and real auto stop PASS. Follow-up UI17 PASS;
  first HUD critic REJECT (command tooltip covered feet), corrected by anchoring
  above the actual actor card;1366/1440 custom+dense tooltip bounds PASS.
  Terminal stance badges now require active status; resolved next-round hidden.
  Initial brittle class/
  expanded-name probe/hover focus/overlarge console findings corrected.
  Scoped HUD appearance ACCEPT, seven criteria2/3; own critic input NOT_RUN,
  terminal initial exclusion followed by fresh own5321 autoR8/rev151 terminal
  1366/1440 actualUI/HTTP PASS,0inspectionPOST,stable36px/radius6 outcome buttons;
  terminal critic ACCEPT7criteria2/3, own input/runtime NOT_RUN. Captured before
  separate camera integration; camera not accepted by this HUD verdict.
  Failed original metadataSecurityError/mainlaunchquota
  preserved, freshbattle not labelled originalR9. Terrain/height separate, full game/DB gate NOT_RUN,
  general AAA/fun/FPS not claimed. Inherited audit blocks broader closeout,
  no commit bypass/publication/merge/deploy.

### Finite renderer/core readback and prior-fire forecast correction

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: collaborating
  owners corrected field topology/material occlusion and PREVIEW-04 late
  reaction HP cap after prior fire. Final546/444 supersedes588/402; opaque
  projected mill tops supersede rejected dirt top. Author UV/depth/focused21
  (geometry4+UI17)/types/lint/format/diff PASS. Frozen field visual ACCEPT
  scores3/2/2/2/3/2/2,motionN/A; critic input/tests/build NOT_RUN. Fresh integrated
  post-HUD day/night narrow readback PASS by same critic: full field ACCEPT
  retained, no material regression; unchanged renderer. Core43/build/types/read-only/replay PASS by
  author; mainAPI runtime correction PENDING, unchanged3022. Isolated3023/5321
  actualUI/HTTP/readback PASS:10HP/fire5thenreaction5 matchesHUD5, revision31,
  no state injection; initial pan/nativeconfirmation runner timeouts recorded.
  Actual manual summary read: R9/revision149,76orders,5survivors,errors0;
  oldAPI journey does not prove live corrected preview. Owning wiki/preview/
  CURRENT_PLAN updated; wiki top/frontmatter now point to the scoped current
  field/HUD/terminal acceptance with remaining main runtime limits,
  preserving historical PENDING/reject sections; [finite result](docs/wiki/battlefield-test-maps.md#согласованное-поле-и-проверка-прогноза--2026-10-13).
  Full/DB gates NOT_RUN here, balance NOT_MEASURED; inherited audit/WIP open,
  no bypass/commit/publication/merge/deploy.

### Height occlusion reopened after owner review

- 2026-10-13, branch `codex/sprite-combat-stage1`, local documentation:
  parallel owner review reports lower-grid lines showing through +1 terrain.
  Recorded translucent-top/depth hypothesis and bounded opaque tile/continuous
  UV/exposed cliff proposal, not accepted asset production or rule change.
  [Owning defect](docs/wiki/battlefield-test-maps.md#перекрытие-нижней-сетки-высотой--новый-defect-2026-10-13)
  and CURRENT_PLAN updated; renderer author owns repair. Current fix/terrain
  visual PENDING, reproduction and code fix NOT_RUN by this shared-doc writer.
  Historical captures remain history; no broad visual approval inferred.

### One colour grid replaces stacked tactical contours

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner instructed
  one grid with colour states. Parallel renderer/geometry author integrated
  165 stable fills, one tactical-grid, 588 physical edges/402 shared and removed
  legacy/inset contours. Canonical previews/inspection/input and entity outlines
  retained, ground remains below figures. Its HUD intersection legend transferred
  to this shared writer. Renderer/battle-cell-grid/geometry tests/HUD CSS affected;
  [owning result](docs/wiki/battlefield-test-maps.md#единая-цветовая-сетка--2026-10-13),
  web README and CURRENT_PLAN updated. Author reports geometry+UI20/20/noEmit/
  lint/format PASS after corrected initial TS/Float32 checks; root noEmit PASS.
  Private 6v6 stable identities/canonical cells/0POST unchanged revision PASS.
  New grid visual PENDING; previous double/inset ACCEPT remains historical,
  superseded. Full game/DB gate NOT_RUN; inherited audit open, no commit bypass/
  publication/merge/deploy.

### Battle command icons and selected weapon inspection

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner rejected
  homemade command glyphs. Replaced commands/five skills with ten local
  CC BY 3.0 Game Icons, preserving input/tooltips and adding shortcut/rank
  readability plus author/source/adaptation credit. CombatIcon, icon CSS/assets,
  CombatLab/BattleView and combat-lab README affected.
  [Icon result](docs/wiki/battlefield-test-maps.md#иконки-команд-и-приёмов--2026-10-13):
  scoped lint/16 UI tests/browser hover-keyboard-disabled guard PASS;
  web noEmit PASS before/after shared-grid fix; available aim/selected/Esc/rally
  tooltip PASS with unchanged revision. Scoped icon visual ACCEPT (all applicable scores 2/3); critic pointer/revision
  binding NOT_RUN. Initial overlong review stopped without verdict; fresh bounded
  critic completed. Grid/height acceptance remains separate.
- Same date/branch, local integration record for collaborating weapon-reach
  author: pure detached units[].weaponReach, independent inspection and
  attackPreview admission, selected-unit caption/legend. Core/protocol/projection
  and HUD present; 46 focused tests/builds/checks reported PASS on that version;
  actual bow45/halberd18/shield6/LOS/resource refresh/halberd2 attack PASS.
  [Owning result](docs/wiki/battlefield-test-maps.md#дальность-выбранного-оружия--2026-10-13),
  melee/ranged, both README and CURRENT_PLAN updated. Saved visual captures
  ACCEPT >=2; the parallel new grid supersedes current integration acceptance,
  now PENDING. Full game/DB gate NOT_RUN for this narrow closeout; inherited
  branch audit remains open. No commit bypass/publication/merge/deploy.

### Weapon reach remains readable where movement overlaps

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner screenshot
  showed the archer's weak range wash hidden by movement. Strengthened ochre
  fill/ink-backed outer boundary; overlapping cells now use one fill with an
  inner cyan movement cue. Kept full grid/input geometry, server range/attack
  admission, targets and ground-before-figure layers. Scene/README and
  [owning result](docs/wiki/battlefield-test-maps.md#контраст-области-оружия--исправление-2026-10-13),
  CURRENT_PLAN affected. Web noEmit/lint/format and 16 UI tests PASS; actual
  45 canonical cells / 38 overlaps/target forecast/unchanged revision PASS, 6v6
  day/night/close/grid/reference captures. Independent scoped visual ACCEPT (all applicable scores >=2); critic
  browser input/full game/DB gate NOT_RUN. Previous branch audit remains open;
  no commit bypass/publication/merge/deploy or domain/protocol/server changes.

### Occupied cell creature hover

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner reported
  that hovering an uncovered part of an occupied hex did not highlight its
  creature. Unified sprite/ground target resolution with active occupancy and
  opaque-sprite priority; hover/inspection/canonical action targeting now agree.
  Added uniform muted silhouette/ground-ring hover emphasis and empty-cell
  clearing without promoting ground effects over figures. Scene and combat-lab
  README affected; [owning fix/evidence](docs/wiki/battlefield-test-maps.md#наведение-на-занятую-клетку--исправление-2026-10-13),
  CURRENT_PLAN updated. Actual wolf body/cell mismatch reproduced and corrected
  after reload;90occupied-cell points across11figures PASS, hover0POST and
  unchanged actor/revision, day/night/grid captures. Web typecheck/scoped
  lint/format and14BattleView tests PASS; independent scoped visual/source
  critic ACCEPT (all applicable scores>=2, its own input NOT_RUN). No rule/
  protocol/server/migration change; full gate NOT_RUN. Inherited branch audit
  still prevents closeout/commit; no hook bypass/publication/merge/deploy.

### Combat rubble occupies a readable single cell

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner screenshot
  showed rubble overlapping several cells with unclear blocked footprint.
  Uniformly resized the existing art and aligned its measured visible centre
  to the owning hex; added persistent non-pickable ochre/ink ground borders
  and blocked hover/pin explanation. Scene/BattleView/UI regression, README,
  [owning wiki result](docs/wiki/battlefield-test-maps.md#завалы-принадлежат-одному-гексу--2026-10-13)
  and CURRENT_PLAN updated; canonical geometry/rules/replay unchanged.
  Web noEmit/scoped lint/format, UI 14/14 and actual blocked-cell no-order journey
  PASS; 12,575 visible-art samples stayed inside projected hex. Current day/night/
  close/equal-height captures ready; independent absolute visual ACCEPT, all applicable scores >=2
  (owning cell/neighbor/HUD3), critic input
  NOT_RUN. Full game/DB gate NOT_RUN for this visual/HUD fix; prior branch
  audit still blocks commit, no bypass or publication/merge/deploy.

### Combat v3 scene, learned skills and autoplay

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner requested
  subagent implementation of combat rendering/heights, enemy AI, skills and
  autobattles. Integrated semantic ground-before-figure layers, matching stable
  alpha picking/entity order, textured exposed height faces and sparse empty-cell
  height labels; canonical v3 skill ranks/commands/previews, skill-aware tactical
  AI and pure/server/HUD autoplay with visible stop. Five finite skills are
  brace/pressure/reach/aimed/rally, editor ranks0–3, four slots plus overflow.
  Historical v1/v2 replay semantics retained; v3 overkill reports actual HP loss.
  Removed web runtime core dependency via optional server ruleHints/public
  guard percentage; server owns connectivity admission with draft-preserving
  visible rejection. Added public boundary/regression checks, updated combat
  READMEs/ability/opponent pages and CURRENT_PLAN.
  [Owning result and proof limits](docs/wiki/battlefield-test-maps.md#реализация-тз-sprite-v3--2026-10-13).
  UI skills/autoplay/full mill/editor/reload/invalid-import/closed-map retry PASS;
  terrain identity74points and alpha/HUD input PASS. V3 matrix12battles/2085commands
  resolved R8–11 without unlawful commands/cycles/replay divergence. Isolated
  verify PASS737tests/47skipped; baseline stress10000battles/100replay PASS.
  Independent source boundary review passed its finite scope; full absolute
  visual ACCEPT for supplied current scenes, every applicable criterion >=2.
  Actual browser125%/critic pointer execution NOT_RUN; threat caption moved
  above victim/deduplicated and recaptured after full reload, repeat isolated
  verify PASS on affected source. Full Docker/PostgreSQL gate
  NOT_RUN; branch audit FAIL130complexity/17clones after49 inherited exclusions,
  no check weakened or hook bypass. Existing gallery JS/CSS registered as
  legitimate HTML entrypoints/browser globals, no new runtime dependency.
  No campaign progression/twenty unique ability sets/poison or burning status
  engine; general balance/fun/performance NOT_MEASURED. Local WIP, no commit,
  publication, merge or deployment; full DoD closeout not claimed.

### Combat specification and reopened visual acceptance

- 2026-10-13, branch `codex/sprite-combat-stage1`, local: owner rejected
  a selected hex drawn across a character and requested a full specification
  first. Added the [complete combat technical specification](docs/wiki/battlefield-test-maps.md#полное-техническое-тз-пошагового-боя--2026-10-13):
  semantic layers/alpha/depth, hex picking, fullscreen HUD/initiative/statuses,
  ability slots, previews, path/LOS/reactions/AI, battle/map editors, command
  authority/replay and acceptance matrix. Inspected pinned Honeycomb,
  Babylon9.28.0 and Floating UI GitHub sources; retained existing engine/core,
  no dependency installation or source copying. Reopened scene acceptance as
  REJECT: ground-ring group2 after actor group1 violates RENDER-01; fix NOT_RUN.
  Supersedes earlier visual ACCEPT for integration, preserves historical
  gameplay evidence. Added mandatory combat layering scenarios to the visual
  critique rubric so a reproduced overlap forces REJECT. Updated wiki navigation/log, turn semantics and
  CURRENT_PLAN. New numerical UX targets/effects/dependencies remain proposals.
  Documentation-only pass; game tests/full gate NOT_RUN, performance
  NOT_MEASURED. Independent specification review findings resolved for picking
  versus legality and proposed action-catalogue status. Markdown format,
  new-section local links and diff checks PASS. Existing branch audit remains
  open; no commit/publication/merge/deploy.

### Combat v2 improvement cycle

- 2026-10-12, checked 2026-10-13, branch `codex/sprite-combat-stage1`, local:
  owner requested a finished combat prototype through an executed improvement loop.
  Sprite v2 integrates tactical targets/approach, guard/fatigue, finite reactions,
  panic/escape/human-only surrender, one-retarget declared strikes, AP0 scheduling
  and static-map admission, preserving historical rules/replays. Fixed heavy
  reversal, sequential reaction forecasts, false-safe origin escape and false
  control by bow/spent reactions. HUD uses smaller proportional figures,
  foreground active markers, correct defeat text and no command tooltip over
  terminal controls. Core/replay, lab server/protocol, editors/renderer/HUD,
  their READMEs, mechanic pages/wiki index and CURRENT_PLAN affected.
  [Owning loop/parameters/checks](docs/wiki/battlefield-test-maps.md#алгоритм-доведения-боёвки--2026-10-12).
  Actual UI/replay: rush R8/147 victory, safety-fixed hold R14/187 defeat,
  human surrender R5/89 with two surrenders; finite independent source/playable
  ACCEPT. Absolute day/night visual and final hold/surrender readback ACCEPT
  (text/layout 3, inactive readability 2); critic browser input NOT_RUN.
  Fresh mill left playable at web5320; format/scoped links/diff PASS.
  Latest safety 37 focused tests, UI 12, affected typechecks/build/lint PASS;
  failed first fixture typecheck/lint and tooltip probe corrected and rerun.
  Historical stress/disposable PostgreSQL checks PASS; full verify formatting
  FAIL, owned formatting fixed, unrelated WIP preserved, later stages NOT_RUN.
  Existing branch audit blocks commit. Abilities/progression/captive campaign,
  general balance/fun/performance remain outside measured delivery. No commit
  bypass, publication, merge or deployment.

### Reachable battle movement contrast

- 2026-10-11, branch `codex/sprite-combat-stage1`, local: owner reported
  movement cells blending into terrain. Separate slate-teal fill, pale borders
  and ink backing make canonical movement destinations visible; hover/pin remain
  on top, shot-area style unchanged. Updated combat-lab renderer and README.
  [Owning amendment](docs/wiki/battlefield-test-maps.md#контраст-доступной-зоны-движения--исправление-2026-10-11).
  Web typecheck/scoped lint PASS; browser 39 destinations with matching borders,
  day/night/grid on-off, pin-hover and actual 4AP move/AP0 removal PASS.
  Absolute visual ACCEPT, all applicable scores ≥2; critic input NOT_RUN.
  Format/scoped links/diff PASS; game tests/full gate NOT_RUN for this visual fix.
  Existing branch audit blocks commit. No publication/merge/deployment.

### Aligned battle hex grid and overlays

- 2026-10-11, branch `codex/sprite-combat-stage1`, local: owner screenshot
  exposed rotated hex borders/inset fills missed by the previous input checks.
  Shared pointy-top radius/centres and mesh helpers align grid, movement/shot
  zones, hover/selection and hex unit bases. Honeycomb GitHub sources inspected
  at pinned commit; no new dependency, gameplay, protocol or server change.
  [Owning amendment/research](docs/wiki/battlefield-test-maps.md#геометрия-сетки-и-совпадение-маркеров--исправление-2026-10-11).
  11 focused tests/web typecheck/scoped lint PASS; browser165 cells/444 shared
  edges/45shot borders aligned,150edge+180corner probes without dead zones,
  pinned/hover/near-edge rightclick3AP PASS. Source review cleared;
  absolute visual ACCEPT, all applicable scores ≥2; geometry/pinned-hover score3,
  critic browser input NOT_RUN. Format/scoped links/diff PASS.
  Full gate NOT_RUN; existing branch audit blocks
  commit. No publication/merge/deployment.

### Continuous battle hex picking

- 2026-10-11, branch `codex/sprite-combat-stage1`, local: owner reported
  boundary dead zones and missing selected-cell highlight. Sprite ground picks
  cover full hexes; cube-rounded fallback fills internal height seams and rejects
  missing/perimeter cells. Shared inverse in web renderer preserves old scene
  math. Hover and pinned selection have distinct persistent markers.
  [Owning amendment](docs/wiki/battlefield-test-maps.md#непрерывный-выбор-гекса--исправление-2026-10-11).
  Ten scoped tests/web typecheck/lint and 140 edge/180 corner browser points,
  border right-click/persistent selection PASS. Source findings fixed;
  240 height-edge points/perimeter rejection/pan/zoom PASS. Absolute visual
  ACCEPT for inspected day/night/height-test states, all applicable scores≥2;
  critic input execution NOT_RUN, extreme camera framing not accepted.
  Format/scoped links/diff PASS; full gate NOT_RUN. Existing branch audit
  blocks commit; no publication/merge/deployment.

### Approved command desk battle HUD

- 2026-10-11, branch `codex/sprite-combat-stage1`, local: owner approved
  concept 01 Command desk. Live fullscreen HUD implemented in web
  combat lab: portrait initiative, mirrored cards, icon commands, reserved skills,
  canonical previews/states and editor menu. Scene framing and W09 portrait
  crop corrected; hover field takes priority over retained portrait focus.
  Selected movement wins over pinned-target forecast, with pinned inspection
  retained; selecting a unit clears the path. Muted shot grid, AP spend/remaining
  segments, side shapes and upper-left forecast preserve field readability.
  [Owning decision](docs/wiki/battlefield-test-maps.md#пять-концептов-полноэкранного-боя--2026-10-10).
  Web typecheck/scoped lint/nine UI tests and actual shot/AP0/pending/move/
  round/restart/hover/target-path-target/menu/editor journeys PASS, three viewport fills PASS.
  Final absolute integrated visual ACCEPT for inspected 2v2/6v6 day/night
  and three desktop sizes, all applicable scores ≥2 (motion N/A); guarding badge
  checked in real browser. Format/scoped links/diff PASS. Full gate NOT_RUN
  this UI cycle; arbitrary dense formations and broader player acceptance unmeasured.
  Last branch-wide commit audit FAIL: 4 static-gallery entrypoint findings, 99
  complexity findings, 15 clone groups across 159 changed files; not bypassed. No publication, merge or deployment.

### Five fullscreen battle UI proposals and approval gate

- 2026-10-10, branch `codex/sprite-combat-stage1`, local proposals: owner
  requested five desktop-only full-viewport battle overlays and a stop before
  choosing the live UX. Added `assets/art/combat/stage1-2026-10-09/ui-fullscreen-concepts-v2/`:
  native interactive layouts, captures/comparison and owner references.
  Mirrored actor/target cards, icon-only actions with hover/focus tooltips;
  later owner amendment adds Olden Era-like TOP round-separated initiative,
  portrait effects and four demonstration ability slots from skill progression.
  Effects/abilities are proposals, not engine semantics. Gamedev GPT-6.1 Sol
  taxonomy reviewed. [Owning comparison and boundaries](docs/wiki/battlefield-test-maps.md#пять-концептов-полноэкранного-боя--2026-10-10)
  and CURRENT_PLAN updated. Later owner rejection of crude UI led to shared
  component refinement: typography/numeric hierarchy, resource bars, chance
  ring, damage channels, AP infographic, distinct ability icons/states.
  Tooltip layers and forecast occlusion findings corrected. Syntax and
  refreshed five-layout browser journey/three viewport fills PASS, errors[]/
  writes[]; full independent visual re-review PENDING. Corrected prior four-concept final verdict to ACCEPT/history.
  Live UI delegate stopped; isolated work retained without integration.
  Production source/API/rules/AI/replay/dependency/migration unchanged;
  game/full/integrated gates NOT_RUN. Owner choice OPEN; previous prototype
  commit audit NOT_DONE; no publication, merge or deployment.

- 2026-10-11, same branch, local continuation: restored the five-concept web
  viewer and rechecked the final browser journeys. Selected abilities now have
  an explicit pressed state; A/B shot tooltips keep actor values visible.
  Five journeys, selected-skill captures, syntax/format/scoped links/diff PASS.
  First full independent GPT-6.1 Sol visual review ACCEPT (all applicable
  scores ≥2). Follow-up selected-skill state exposed C/E figure occlusion
  (REJECT); stable left inspection placement fixed it. Final absolute
  visual re-score ACCEPT for all five; all four C/E ability-tooltip states
  avoid figures/cards/commands in the browser. Owner selection OPEN;
  live/integrated-game acceptance NOT_RUN. Existing prototype commit audit
  remains NOT_DONE. No publication/merge/deployment.

### Four alternative battle UI concepts

- 2026-10-10, branch `codex/sprite-combat-stage1`, local proposals: owner
  rejected the current screen's overall UI/UX and requested four concepts
  closer to Heroes/Wartales/Battle Brothers. Added native interactive
  `assets/art/combat/stage1-2026-10-09/ui-concepts-2026-10-10/` gallery,
  four 1440×900 day captures/comparison and reference provenance. Compact
  console, floating controls, actor dossier and target inspector share approved
  sprites/mill art and an explicitly illustrative state; no gameplay/API/rules/
  replay/dependency/migration changes. Gamedev GPT-6.1 Sol advised; visual
  GPT-6.1 Sol found C initiative cropping and A night label, corrected.
  Final historical four-concept re-review ACCEPT (all applicable scores ≥2);
  later owner five-fullscreen brief supersedes this choice. [Owning comparison](docs/wiki/battlefield-test-maps.md#четыре-концепта-боевого-интерфейса--2026-10-10)
  and CURRENT_PLAN updated; A recommended, owner selection OPEN. Browser
  four-tab/actions-fit/inspect/mode/grid/day-night/fullscreen checks, syntax,
  format/scoped links/diff PASS. Production game/full/integrated acceptance
  NOT_RUN. Shared prototype commit audit remains NOT_DONE; no publication,
  merge or deployment.

### Combat target contrast and action dock

- 2026-10-10, branch `codex/sprite-combat-stage1`, local: owner's four
  UI requests implemented with gamedev GPT-6.1 Sol. Strengthened canonical
  bow cells/all legal target silhouettes and markers, unit/ground contrast,
  and a below-field actor/AP/action dock with canonical prices/disabled reasons.
  Updated web BattleView/CombatLab/scene/CSS/tests, declared existing public
  game-core workspace dependency with pnpm, added a four-view screenshot
  [UI reference](https://github.com/Vovanostm/warwrit/blob/79a6ba025bba236dfe4be0665aece98d1c8c4353/assets/art/combat/stage1-2026-10-09/ui-reference-v1.html).
  After full mill visual REJECT for overlapping diagonal, server default
  new drafts use two columns/three spaced ranks; accepted/imported setups,
  rules and old replays unchanged. Earlier rush/hold evidence uses former start.
  [Owning result](docs/wiki/battlefield-test-maps.md#читаемость-целей-и-панель-действий--2026-10-10),
  lab README and CURRENT_PLAN updated. Web/server typecheck/scoped ESLint,
  five UI/four custom-battle tests, actual shot/end-turn/target checks and
  four-tab reference PASS. Independent source review found no concrete defect;
  final day/night bow/melee/revised mill visual ACCEPT, applicable scores ≥2,
  motion N/A. Documentation format/scoped links/diff PASS. Full gate NOT_RUN
  after this UI amendment; later dense positions/new deployment balance
  NOT_MEASURED. Existing complexity audit still blocks ordinary commit,
  NOT_DONE. No external dependency/migration/publication/merge/deployment.

### Combat AI effectiveness and user-facing playtest

- 2026-10-10, branch `codex/sprite-combat-stage1`, local: owner requested
  dev restart, actual fights and tactical-depth/routine analysis. Reopened
  the isolated stand; five completed UI battles plus four partial probes
  record state/replay outcomes. Same mill start: rush round9/one death,
  hold round22/five deaths. Sword hit+back preserves80HP/36armor vs38HP/0armor
  without retreat; heavy AI never attacks the kiting actor. Disconnected wall
  repeats120 defends to round60. ID-driven targeting and spear step-to100%
  reproduced. Gamedev and independent gameplay critic GPT-6.1 Sol found
  current depth insufficient. [Owning assessment](docs/wiki/battlefield-test-maps.md#игровая-проверка-ai-и-тактической-глубины--2026-10-10),
  opponents/fatigue wiki and CURRENT_PLAN record priorities and evidence
  boundaries. No gameplay source, rules, dependency or migration changed.
  Documentation format/diff and added local links PASS; whole-document link
  scan FAIL on five unrelated historical absolute paths. New game/full/visual
  gates NOT_RUN; human
  enjoyment/general balance/AI compute NOT_MEASURED. Existing shared commit
  audit blocker remains NOT_DONE. No publication/merge/deployment.

### Archer shot area and overhead damage forecast

- 2026-10-10, branch `codex/sprite-combat-stage1`, local: owner requested
  archer shot-area highlight and damage/miss above hovered targets, implemented
  with gamedev GPT-6.1 Sol. Core provides affordable bow range/LOS cells and
  on-hit health/armor loss ranges using the unchanged execution calculation.
  Additive optional lab projection fields feed rust shot cells and an overhead
  forecast; geometry avoids figures/results and a connector identifies the
  target. No hover RNG, command, dependency, migration or replay change.
  [Owning contract](docs/wiki/battlefield-test-maps.md#рабочий-прототип-и-редакторы--2026-10-09),
  ranged/preview wiki, lab README and CURRENT_PLAN updated. Focused parent
  tests 7 files/44 PASS; build/typechecks/scoped ESLint PASS. Browser forecast
  2–4 health/12–18 armor, miss25%; actual shot3/16; blocked target and AP0
  excluded. Final v3 visual ACCEPT, all seven applicable criteria 2 (motion
  N/A), explicitly checks all three bodies and target connector. Source
  readback has no remaining blocker; full gate NOT_RUN after
  amendment. Existing complexity audit blocks ordinary commit, NOT_DONE.
  No publication/merge/deployment.

### Battle hover preview and right-click controls

- 2026-10-10, branch `codex/sprite-combat-stage1`, local: owner requested
  route/AP preview on hover and right-click movement/attack. Battle scene
  and HUD use canonical previews without commands on hover; left-click
  inspects, middle-button drag pans, wheel zooms. Paths now include the
  actor origin even for one-step moves. Shared field/button dispatch checks
  latest view and retains fire confirmation. Invalid/friendly targets do
  not submit commands; navigation/revision/leave clears old hover and native
  context menus are suppressed. [Owning contract](docs/wiki/battlefield-test-maps.md#рабочий-прототип-и-редакторы--2026-10-09),
  preview wiki, lab README and CURRENT_PLAN updated. Browser command/AP,
  hover-only, fire cancel/accept and navigation checks PASS; web typecheck,
  scoped ESLint and 12 focused tests PASS. Independent GPT-6.1 Sol source
  review has no remaining controls blocker. Initial visual review REJECT
  for thin route contrast; stronger ochre stroke/ink border implemented,
  fresh day/night re-review ACCEPT, all applicable scores 2 (motion N/A).
  Full gate NOT_RUN after this amendment;
  earlier prototype gate remains historical evidence. Existing audit debt
  still blocks ordinary commit, NOT_DONE. No publication/merge/deployment.

### Playable sprite combat and editors

- 2026-10-09, branch `codex/sprite-combat-stage1`, local: owner requested
  implementation with subagents and a working static-sprite prototype.
  Added the isolated `pnpm dev:combat` stand, custom battle/map editors,
  twenty visual profiles, JSON/local drafts, static Babylon scene and battle
  controls. Versioned prototype core adds dual-budget movement, heights,
  mud/fire, bow LOS, trained adjacent melee, fire/death morale and detour AI;
  old M0/M1 replay behavior remains separate. Protocol/server validate custom
  drafts before allocation, advance opponent commands within accepted receipts
  and export capability-protected replay. No campaign database, migration or
  runtime dependency added. [Owning contract](docs/wiki/battlefield-test-maps.md#рабочий-прототип-и-редакторы--2026-10-09)
  records actual verification, scope and remaining preset mechanics;
  CURRENT_PLAN and combat-lab setup docs updated. Integrated core/server/editor
  focused tests: 62 PASS. Browser editor/play/terminal/replay journeys PASS;
  static v10 visual ACCEPT and final GPT-6.1 Sol source review passed within
  its bounded scope. Added authored mill painting/provenance, alpha-aware
  picking, separate actor/night grading, silhouette edges and collision-aware
  overhead text; custom restart preserves accepted setup after reload and
  checks catalog availability before deleting. Action availability uses pure
  command dry-runs, disabling unavailable defense/retreat. Removed unused
  lab exports. Full gate initially stopped on unrelated untracked launch JSON,
  then unused exports and three analyzer false positives in SupplyShop props;
  annotated those directly used props without behavior changes. Final clean
  bootstrap gate PASS: 666 tests (47 skipped), 10,000 stress battles,
  migration smoke and 14 encounter/OIDC checks. Separate change audit FAIL
  on introduced complexity/duplication; ordinary commit blocked, NOT_DONE.
  Owner's 2026-10-10 model amendment restricts
  further delegates to GPT-6.1 Sol / GPT-6 Luna.
  No publication, merge or deployment.

### Combat reuse deeper recheck

- 2026-10-09, branch `codex/sprite-combat-stage1`, local: owner requested
  deeper verification and better reuse choices. [The revised combat contract](docs/wiki/battlefield-test-maps.md#углублённая-перепроверка-и-более-простой-поиск--2026-10-09)
  supersedes mandatory ngraph adaptation with one bounded Dijkstra field
  inspired by Athena Crisis; keeps existing hex/AI/initiative/RNG/replay and
  starts with a linear frontier, TinyQueue only if integration measurements
  justify it. Added independent AP/stamina labels, shared preview preparation,
  canonical-route/versioning boundaries, pinned candidate comparison and probe
  limits; linked [preview requirements](docs/wiki/mechanics/preview.md) and
  updated CURRENT_PLAN. Reproduced ngraph blocked-goal/callback/tie-order cases
  and abstract-astar decrease-key failure. Six new repo queries/13 families;
  three new deep candidates, old ngraph/TinyQueue rechecked. Existing combat
  14/14 and server lab 7/7 tests PASS; isolated prototypes matched independent
  scalar/resource oracles on the recorded corpus. Documentation format,
  scoped tracked links and diff PASS. New game integration/browser journey
  NOT_RUN; production performance/capacity/time savings NOT_MEASURED.
  No foreign source copied into production, package installed, game behavior
  changed, migration, publication, merge or deployment. Earlier research
  remains below as dated history.

### Combat modules and algorithm reuse research

- 2026-10-09, branch `codex/sprite-combat-stage1`, local: owner requested
  ready GitHub modules/algorithms in the combat specification. Added
  [the reuse matrix and adaptation contract](docs/wiki/battlefield-test-maps.md#повторное-использование-готового-кода--2026-10-09),
  linked it into S2–S4 and the mind map, and updated CURRENT_PLAN. Inspected
  pinned ngraph.path, ROT.js and boardgame.io sources/licenses/tests/issues;
  recommends MIT/ISC weighted-search source adaptation with blocked-goal,
  direction, AP/stamina and deterministic-preview checks. Reuses existing
  core/AI/replay; complete framework adoption rejected, MCTS deferred.
  Eight repository queries/18 families; sequential-thinking MCP used.
  Documentation format, scoped tracked links and diff checks PASS.
  Candidate execution/integration/game checks NOT_RUN; performance/time
  savings NOT_MEASURED. No foreign source copied into production, package
  installed, game behavior changed, migration, publication, merge or deployment.

### Sprite-combat specification and visual agreement

- 2026-10-09, branch `codex/sprite-combat-stage1`, local: owner returned combat
  character production to sprites and confirmed Battle Brothers' positioning,
  weapons, fatigue and morale, 6×6, opponent selection and two samples before
  twenty separate asset tasks. Extended [the owning battlefield page](docs/wiki/battlefield-test-maps.md#спрайтовая-боёвка-тз-этапа-1--2026-10-09)
  with a decision matrix, ten selected warrior/ten bestiary profiles, five locations,
  UX, lore mind map, source-pinned GitHub research and a versioned real-lab plan.
  Added the local approval board and generated concepts/prompts under
  `assets/art/combat/stage1-2026-10-09/`; two samples were revised after critique.
  Updated ADR-0006, combat/wiki navigation and CURRENT_PLAN without changing
  Babylon or game rules. Source/format/JavaScript/JSON/links and desktop board
  journeys PASS. Independent concept findings and corrections are recorded in
  the owning page; integrated day/night/gameplay acceptance BLOCKED; motion out of current scope.
  Full game checks NOT_RUN, performance NOT_MEASURED. No production code,
  migration, dependency, publication, merge or deployment; style/remaining
  balance/implementation await the real stand. D1–D12, roster and style are now
  approved: 80 px/15×11, four AP, no ZOC movement lock, human escape/surrender,
  one retarget with new warning/response activation, heights/mud/fire and static
  full figures only. Approved C replaces rejected W01 as foundation. Twenty
  individual asset tasks under `roster/` completed after style agreement; all
  twenty generated PNG/provenance pairs saved. Primary gallery uses nineteen new
  figures plus existing B001 after alpha failures; rejected variants retained.
  B023 benign tethered variant omits source loop, exact generation rejection
  recorded. Linked mechanics/vision/bestiary amendments preserve old proposals.
  Updated matrix/all-image loading and80/220px gallery interactions PASS;
  first static critic found body-scale/B030 silhouette/B037 lore gaps. Corrected
  human body/foot scaling and B030/B037 v2; absolute re-review pending,
  integrated acceptance still BLOCKED.

- 2026-10-09, same branch, local correction: after the repeated absolute static
  review, replaced B030's mound with a fresh upright folded silhouette (`v3`)
  and restored B023's empty loop on a rooted stationary anchor (`v2`). Updated
  the gallery, visible B030 height and owning specification/checkpoint; exact
  prompts, rejected attempts and earlier variants retained. B023's scene
  fixtures still require separation before gameplay. Revised all-image loading,
  80/220 px, backdrop/console, embedded JS, provenance JSON and local HTML links
  PASS. Full static art/lore scores reached ≥2; B023 composition scored 1,
  so two bounded edits separated the creature (`v3`) and stationary tree/loop
  (`fixture.png`). Gallery selects the creature only; runtime tether/occupancy
  remain future requirements. Final absolute static review: all twenty figures
  score ≥2 on six isolated-art criteria; split/complete toes confirmed,
  clear night80 capture inspected. Narrow B023 bottom margin remains a
  preparation risk. Agreed stage 1 scope complete locally; integrated battle
  acceptance remains BLOCKED. No game-source change,
  publication, merge or deployment.

### World review, Porechye close view via Codex, gamedev skills

- 2026-10-09, branch `claude/world-review-porechye-detail`, merged: owner asked
  to analyse the map and world, use Codex for images and find gamedev skills.
  Added the second map/world analysis and an improvement plan to
  [map](docs/wiki/world/map.md#второй-анализ-карты-и-мира--2026-10-09) (lore
  mismatches at close view: stone Karaulny bridge, castle-like Kamenny Brod,
  missing Tikhaya Gat platforms; no visible war, lairs or wilderness).
  Generated a Porechye close-view sheet with Codex built-in `image_gen`
  (`assets/art/world/porechye-v1/`, prompts and provenance). Visual critic:
  pass 1 REJECT, pass 2 REJECT with props/lore 1→2 and layout fidelity 1
  twice; owner chose per-region edits («a») and plain grave posts: v3 built by
  region compositing — pass 3 ACCEPT as a standalone concept (all applicable
  criteria 2); v4 polish (Kamenny Brod matching its visit painting, Tikhaya
  Gat on the south bank, mill wheel in its race) — pass 4 ACCEPT, materials 3;
  v5: antler banner kept, gibbet-like post replaced by a lantern (owner) —
  pass 5 ACCEPT; in-game use BLOCKED, remaining polish listed in map.md.
  Published as PR #155; merged on the owner's «merge». Installed the
  `openai-develop-web-game` skill after code review (Trail of Bits port;
  local Playwright 1.63; smoke test PASS). Added
  [GAMEDEV_SKILLS](docs/engineering/GAMEDEV_SKILLS.md): installed skills,
  how to call Codex imagegen, candidates (none installed). Game views NOT_RUN.

### Mechanics wiki with cross-links

- 2026-10-08, originating branch `codex/world-map`, merged 2026-10-08 (owner «commit, merge»): the owner asked to
  describe everything at once as a full wiki with cross-linked mechanics.
  Added [docs/wiki/mechanics/](docs/wiki/mechanics/index.md): 18 combat pages
  (turn and action points, fatigue, melee, armour, weapons, ranged, preview,
  zone of control, morale, telegraphed intent, retreat, formations,
  displacement, terrain, wounds, opponents, talents, pressure) and 10 world
  pages (world turn, place state, attached places, contracts, relations,
  armies, game master, crisis and season, ambitions, chronicle), each with
  status, rule or proposal, player view, cross-links, reference and mistake.
  Core numbers are quoted from `packages/game-core/src/combat/rules.ts`; new
  rules are candidates without numbers. Linked from benchmarks, DESIGN_COMPASS,
  vision, combat, wiki index and SCHEMA. Local links and anchors PASS;
  implementation NOT_RUN.

### Game benchmarks, mistakes to avoid and world game master

- 2026-10-08, originating branch `codex/world-map`, merged 2026-10-08 (owner «commit, merge»): the owner asked to
  analyse the world map, compare highly rated similar games and save which
  references Warwrit takes and which mistakes it avoids. Added
  [benchmarks](docs/wiki/benchmarks.md) (reviews of ten games, Battle Brothers
  world systems, mistake table, three-layer world proposal, first cycle,
  lore proposals) and linked it from the wiki index, world page and log.
  Recorded owner decisions as REQ-21 (mercenary band that does not command
  armies; duchy armies march and fight parallel battles so the world lives;
  a game master sets the war — direction, design not approved) and
  REQ-22 (test 10–20 players, target 200–1000 bands) and REQ-23 (focus on
  making the current world interesting and on deep, high-quality combat with
  many mechanics; new worlds/regions only after success) in
  [vision](docs/wiki/vision.md). Revision the same day: the report was rewritten
  in detail (world, story and combat per game, mistakes, good/bad examples) and
  a compact agent digest [DESIGN_COMPASS](docs/engineering/DESIGN_COMPASS.md)
  was added to the brief reading list. Owner: some army battles are decided by
  the game master, some by simple rules without tactical battle; REQ-19 and
  brief B9 (second region after M1) are cancelled. The owner then accepted the
  recommendations: first combat mechanics are zone of control, morale with
  flight/surrender and telegraphed creature intent; the game master decides
  battles that change a town's owner or turn the crisis, simple rules decide
  skirmishes, ambushes and small sieges. Documentation only; implementation NOT_RUN,
  server capacity NOT_MEASURED.

### Global world atlas concept

- 2026-10-08, originating branch `codex/world-map`, merged 2026-10-08 (owner «commit, merge»): the owner requested
  a generated world map consistent with Warwrit's lore. Added the standalone
  ink atlas, exact built-in imagegen prompt and provenance in
  `assets/art/world/stozhar-v1/`, plus [the owning design](docs/wiki/world/map.md)
  and wiki links. Existing north/south/west/east duchies, crown domain and
  disputed Porechye are retained; geometry, drainage and roads are proposals.
  First image generated at 1536×1024. Initial critique REJECT (castle-like
  Kamenny Brod and blue Mutnya); corrected still-image pass ACCEPT. Owner then
  rejected the small scale and requested more cities/villages, varied marshes
  and places damaged by war. Expanded design and exact prompt in
  `assets/art/world/stozhar-v2/`: 24 urban nodes, village networks, three river
  basins and ten distinct districts. Expanded generation/review pending;
  renderer integration and gameplay checks NOT_RUN.

- 2026-10-08 follow-up, `codex/world-map`, merged 2026-10-08: owner required tens of hours,
  more than 100 POIs and coherent geography. Added the desktop zoomable
  `assets/art/world/stozhar-v3/atlas.html`, 128 unique proposed places in
  `places.json`, five image iterations with exact prompts/provenance, and
  REQ-20 in [vision](docs/wiki/vision.md). Corrected the crown river loop,
  water-dependent landmarks, crossing/settlement anchors and Vyasov bypass;
  fields, woods, marsh and working/ruined sites follow their terrain. Initial
  v3 critic rejected misplaced city/crossing/waterwork markers; repeated style
  failures led to graphic ink reconstruction with low roof groups. Final
  standalone atlas ACCEPT at overview scale (six applicable scores 2); close
  rendering/materials remain 1 at 3× and require higher-resolution authored
  detail. Catalogue/embedded JSON/JS syntax/local links/diff, desktop atlas
  journeys and change audit PASS. Expanded v2 is complete but failed minor-label
  readability; v3 supersedes it. [Owning result](docs/wiki/world/map.md).
  Game integration/day/night NOT_RUN; play duration NOT_MEASURED.

### Wave 1 agent results: company book, cache investigation, bestiary

- 2026-10-08, branch `claude/wave1-docs` from `main` (`b7ffefc`), published;
  owner «Ok, merge prs, update main». Integrates the accepted, owner-approved
  parts of the wave-1 Codex briefs (documentation only, no code):
  - **B8 company book** (`codex/b8-company-book` at `5b943aa`): Codex variants
    A/B were REJECT after three text-critic rounds; on the owner's decision
    Claude rewrote the book as «Казна» and «Щит»; both ACCEPT in round 3.
    Owner chose «Щит», third person without the chronicler's «мы».
    [Text and rounds](docs/wiki/onboarding-book.md#b8--новая-редакция-казна-и-щит--2026-10-07).
  - **B4 «Кто выдал тайник»** (`codex/b4-story-missions` at `88590bd`): story
    revision 6 (patched-sack clue instead of the tally stick, owner decision)
    text-critic ACCEPT and owner «Одобряю»; runtime contract
    [M1-STORY-MISSIONS](docs/work-packages/M1-STORY-MISSIONS.md). Reward
    decision (40 crowns from Kondrat's existing funds) is recorded on the
    working branch, not yet here.
  - **B7 bestiary and quest decisions** (`codex/b7-content-revision` at
    `ef0008e`): 30 selected creatures, all 60 IDs retained; creature names
    text-critic ACCEPT; 60 quest editorial decisions. The rewritten quest
    drafts (REJECT) are not included.
    Checks: prettier on changed docs. Game, CI-only checks per PR. Code parts
    of B1/B3/B4 remain on their working branches.

### Pending local work published

- 2026-10-07, branch `claude/world-lore-and-briefs` from `main` (`47c60e0`),
  published: on the owner's «Да, всё закоммить» all pending local work on the
  primary checkout was committed in topical commits and opened as a pull
  request — the contract texts and i18n catalogue, world/vision/briefs docs,
  critics and 3D skills, terrain ink materials and the wiki research drafts
  written by earlier sessions. Local evidence (`output/`, `.playwright-cli/`)
  and agent worktrees (`.claude/worktrees/`) are now ignored, not committed.
  Merge is not authorized.
- 2026-10-07 correction: merged on the owner's «Yes» as
  [PR #152](https://github.com/Vovanostm/warwrit/pull/152) (`b7ffefc`).

### Work package: melee always connects (combat ruleset v3) — proposal

- 2026-10-07, originating branch `main` (`47c60e0`), local: the owner asked for
  a full specification with acceptance criteria, self-verification and a
  code-quality test for the accepted melee rule. Added
  [M1-MELEE-CONNECT](docs/work-packages/M1-MELEE-CONNECT.md), linked from
  [combat](docs/wiki/combat.md#урон-в-ближнем-бою--решение-владельца-2026-10-07).
  It specifies:
  - new ruleset `m1-domain-bridge-v3` with melee/ranged weapon kinds and
    `meleeTraining` per unit;
  - a one-roll quality model (precise/solid/glancing, miss only for recruits and
    ranged) with a provable always-damage invariant;
  - an optional `quality` on `attack.resolved`, leaving v1/v2 byte-identical;
  - practice mapping that keeps the SUCCESS rate;
  - a pure `previewAttack` exposed only in the combat lab;
  - seven time-boxed steps, 15 acceptance criteria, a test plan, a
    self-verification pass, a code-quality gate, and open decisions D1–D3.

  Grounded in the current engine, rules, setup-v2, practice, admission and
  protocol code. An independent `warwrit-critic` pass on revision 1 found 7
  confirmed gaps (M0-only combat lab, three v1/v2-only server checks,
  exact-field aggregate validators, the replay digest field, a missing schema 2
  stress runner, the D1 default, preview rejection codes). All are fixed in
  revision 2, together with a public `recentAttacks` battle line for a
  player-visible result. Documentation only; implementation NOT_RUN.

### Contract texts and string catalogue

- 2026-10-07, originating branch `main`, local: owner asked to split the briefs
  into separate files with acceptance criteria and critique. Added
  `docs/engineering/briefs/2026-10-07/` (README, 00-common, B1–B9), the text
  critique rubric [TEXT_CRITIQUE.md](docs/engineering/TEXT_CRITIQUE.md) and the
  `warwrit-text-critic` / `warwrit_text_critic` agents; removed the single
  AGENT_BRIEFS file. The i18n catalogue is split per area
  (`contracts.ru.ts`, `contracts.en.ts`) to avoid shared-file conflicts. Web
  typecheck, `vitest run apps/web/src` 80/80, eslint and prettier PASS.

- 2026-10-07, originating branch `main`, local: on the owner's «Да, перепиши»
  the eight M1 contracts use the rewritten Porechye texts (named issuers,
  briefs, steps, findings, completion facts; hunt briefs shown at the issuer).
  Strings moved to the new `apps/web/src/i18n` module (`ru.ts`, `en.ts`,
  `lookup`/`t`; `?lang=en`), with a type that requires a complete English
  catalogue; no new dependency. Mechanics, steps and rewards unchanged.
  Affected: `ContractBoard.tsx`, `contract-visits.ts`, `FirstHunt.tsx`,
  `ContractBoard.test.tsx` (two expected literals), world docs. Checks: web
  typecheck, `vitest run apps/web/src` 80/80, eslint and prettier PASS; browser
  NOT_RUN (local `.env` database port mismatch, not changed).
- 2026-10-07, originating branch `main`, local: detailed agent briefs B1–B9 for
  the remaining vision decisions in
  [briefs/2026-10-07](docs/engineering/briefs/2026-10-07/README.md) (split later the same day).
  Not dispatched.

### Game direction: Battle Brothers rules, XCOM presentation, melee always damages

- 2026-10-07, originating branch `main` (`47c60e0`), local: the owner answered
  «Да, давай дух Battle Brothers и взял у XCOM только подачу» and set the rule
  «Урон в ближнем бою должен быть всегда (кроме новобранцев или боя с
  призраками) — игра должна быть логичнее xcom в этом плане». Recorded in:
  - [m1-spec §18](docs/wiki/m1-spec.md#18-battle-brothers-направление-и-этапы--2026-10-03);
  - [combat](docs/wiki/combat.md#урон-в-ближнем-бою--решение-владельца-2026-10-07),
    with a proposed reading for confirmation: hit quality instead of miss,
    shield/armor damage counts, recruit threshold, incorporeal exception that
    adds no creature, ranged keeps its miss chance;
  - [battlefield-test-maps](docs/wiki/battlefield-test-maps.md): no cover or
    flanking, melee preview shows strike strength.

  The current core still rolls `hitChance` for every attack. The change needs a
  new combat rules version and a compatibility analysis, and V1 replays stay
  unchanged. Implementation NOT_RUN. The canonical Airtable record was not
  updated (no access in this session): NOT_RUN.
  Same day: the owner confirmed the proposed reading («Да»), which is now
  recorded as accepted in the spec, combat and battlefield pages. Open item: the
  recruit skill threshold.

### Game vision page

- 2026-10-07, originating branch `main`, local: owner confirmed autobattle with
  AI retreat and possible deaths, an order to travel to a settlement and log out
  with auto-resolved battles on the way, and a second region right after M1.
  Vision REQ-18/19, M1-spec §7 and CURRENT_PLAN updated. Documentation only.

- 2026-10-07, originating branch `main`, local: owner decided offline
  behaviour (field camp with slower upkeep, terrain hunting/gathering,
  autobattle when attacked, safer logout in settlements) and crises (duchy war
  with settlement capture first, monster waves next). Vision REQ-12/18 and
  sections, M1-spec §7/§18 and bestiary world-rules amended; the old camp rule
  is superseded. Documentation only.

- 2026-10-07, originating branch `main`, local: owner amendment — no battle
  time budget, contracts of varying length, more repeatable and new contracts,
  combat-free visual-novel and detective missions. Updated vision REQ-09/11,
  added REQ-17 and a proposed mission-format section with three candidates;
  M1-spec tempo answer and CURRENT_PLAN amended. Documentation only.

- 2026-10-07, originating branch `main`, local: owner restated the genre and
  references (Battle Brothers, Wartales, The Witcher, XCOM) and asked whether
  the MMO fits and whether it is recorded. Added
  [docs/wiki/vision.md](docs/wiki/vision.md): owner decision, pillars, what to
  take from each game, MMO-fit table, REQ-01..16 summary with sources, open
  decisions and plan refinements; linked from M1-spec §1, wiki index and
  CURRENT_PLAN. Web sources on Wartales, BB crises, Dofus/Wakfu and Foxhole are
  cited. Documentation only; game code unchanged.

### Battlefield look and test maps — proposal

- 2026-10-07, originating branch `main` (`47c60e0`), local: owner asked that the
  battlefield look like Battle Brothers / Disciples / Wartales and for several
  maps to test combat, character display and animations. Added
  [battlefield-test-maps](docs/wiki/battlefield-test-maps.md), linked from the
  [wiki index](docs/wiki/index.md). It covers:
  - what to take from each reference and what not to copy;
  - shared battlefield acceptance targets (field, grid, camera scale options,
    unit base and bars, occlusion, night/local light, honest rules);
  - six diagnostic maps T0–T5 on existing places, bestiary and weapon profiles;
  - a minimal implementation path (serverless display stand first, combat-lab
    scenarios later);
  - open owner decisions (unit size, field size, elevation/cover).

  Grounded in the current core: hexes plus `blocked` only, spear range 1–2, and
  no line-of-sight rule. Documentation only; implementation NOT_RUN.
  Same day: added an XCOM-quality section covering six presentation pillars,
  the state/visualization split (an XCOM 2 `X2Action`-style client sequencer
  over the existing combat events), animation blending and contact-frame sync,
  and the rule decisions it needs (attack preview function, line of sight,
  ZOC/height/cover).

### World of warring duchies and writing rules

- 2026-10-07, originating branch `main`, local: owner found «Совет опекунов»
  odd and asked for a literary style after Lermontov, Tolkien and others.
  Renamed it to the Boyar Duma; read «Тамань», «Капитанская дочка» ch. II,
  «Бежин луг», part of «Севастополь в декабре месяце» and «Страшная месть»;
  added [literary-style.md](docs/wiki/world/literary-style.md) with borrowed
  devices, narrative voices, name phonology per duchy and five Porechye samples.
  Tolkien, Sapkowski and Glen Cook are summarized from memory, not re-read.
  Samples are review drafts; game text unchanged.

- 2026-10-07, originating branch `main` (`47c60e0`), local: owner decided that
  Warwrit is an MMO with a large world of several duchies at war (Witcher
  analogy). Added [docs/wiki/world/](docs/wiki/world/index.md): realm, four
  duchies and the regency council, the succession war, Seroe Porechye in the war
  with named issuers and rewritten texts for the eight M1 contracts, anti-slop
  [writing rules](docs/wiki/world/writing.md) and a
  [localization design](docs/wiki/world/localization.md); analysis tables in
  `docs/content/world/*.csv`. AGENTS.md lore ban amended for the duchies. Cause:
  the lore review found constraints without history, power or people, and
  bureaucratic player text. Names, dates and texts are review drafts; game code
  and in-game text are unchanged. Checks: CSV column validation and local links;
  game tests NOT_RUN (documentation only).

### Characters 3D: Mixamo scope extended to combat packs

- 2026-10-07, originating branch `main` (`47c60e0`), local: owner answered «Да,
  расширь». Mixamo use for `codex/characters-3d` now covers the free Sword and
  Shield, Great Sword and Longbow packs as the primary combat clip set. The
  cause: the visual rubric REJECT on `1687b19` traced pose and attack defects to
  the UAL clips. Updated the
  [warwrit-characters-3d](.agents/skills/warwrit-characters-3d/SKILL.md) and
  [mixamo-blender](.agents/skills/mixamo-blender/SKILL.md) skills: one pack per
  weapon family, root travel removed before the bake, and no runtime procedural
  position correction. The branch agent recorded the decision in its contract
  and adopted the skills (`def9fd6`); the primary copies remain uncommitted.

### Visual critic with a scored reference rubric

- 2026-10-07, originating branch `main` (`47c60e0`), local: the owner reported
  that `codex/characters-3d` results were still not acceptable after its critic
  passed them. Cause: visual passes used the diff reviewer (`warwrit_reviewer`),
  which re-checked only the author's fixes and had no reference rubric. Added
  [VISUAL_CRITIQUE.md](docs/engineering/VISUAL_CRITIQUE.md) (author inputs,
  first-look test, 8 scored criteria, ACCEPT only when every criterion is ≥ 2,
  a convergence rule that forces a technique change, and a calibration example on
  `1687b19`). Also added the Codex `warwrit_visual_critic` agent (registered in
  `.codex/config.toml`), the Claude `warwrit-visual-critic` agent, an
  [AGENTS.md](AGENTS.md#independent-playable-critique) policy bullet and the
  critique step in the `warwrit-characters-3d` skill. Check: an independent run
  of the rubric on the `1687b19` captures, without the calibration section,
  returned REJECT with the same gaps (pose, rendering language, night value,
  shield material, attack clip) and a convergence note. Prettier and link checks
  PASS; TOML parses. The branch agent copied the files into `codex/characters-3d`
  (`def9fd6`); the primary copies remain uncommitted.

### Skills: 3D character workflow and GLB optimisation

- 2026-10-07, originating branch `main` (`47c60e0`), local: owner reviewed
  Codex thread `01a112ef-4c1f-7591-be7d-0fd49504ebee` (`codex/characters-3d`,
  style gate v2) and approved the character tilt toward the camera and Mixamo for
  clips missing from UAL. Added the
  [warwrit-characters-3d](.agents/skills/warwrit-characters-3d/SKILL.md) skill.
  It covers the skeleton and clip map, the tilt rule, ink-material value matching
  against the reference, lore limits (no emblems), the Mixamo retarget path, an
  evidence workflow, and `scripts/optimize-glb.sh` (glTF-Transform 4.5.1:
  dedup/prune/resize/WebP). Linked the skill from the
  [skills README](.agents/skills/README.md) and
  [mixamo-blender](.agents/skills/mixamo-blender/SKILL.md). Checks: the script
  ran on copies of `ranger.glb` (9.7 → 1.9 MB) and `Shield_Wooden.glb`
  (5.9 → 0.3 MB); both loaded in Babylon 9.28 with textures ready. A live tilt
  probe (−25…−30°) in the branch workshop gave an upright, reference-like figure.
  Corrections on the same day: the camera convention (the workshop views from +z,
  the battle camera from −z), the contact-shadow direction (screen up-right in
  the game camera) and plain-path references to the untracked `combat.md`. At the
  owner's request the review session copied both skills into `codex/characters-3d`
  with the owner decisions and next-cycle brief (commit `3f4fc06`, audit NOT_RUN
  under the branch exception). The primary copies remain uncommitted.

### Agent rules: work-package step discipline

- 2026-10-07, originating branch `main` (`47c60e0`), local: owner asked to
  prevent repeats of the defects found in the review of Codex thread
  `01a112ef-4c1f-7591-be7d-0fd49504ebee` (`codex/characters-3d` step 1:
  worktree and downloads in `/private/tmp`, production build and coverage run
  in parallel for a load-only step, timeouts reported without isolated rerun,
  audit blocker not asked, hand-edited lockfile, link to an untracked
  screenshot). Owner chose: intermediate work-branch commits may use
  `--no-verify` with the audit recorded `NOT_RUN`, passing before the PR.
  Added [AGENTS.md § Work-package steps](AGENTS.md#work-package-steps) and a
  sequential-checks rule under Proportional verification; cross-linked from
  [LOCAL_DEVELOPMENT](docs/engineering/LOCAL_DEVELOPMENT.md). Documentation only;
  game checks not applicable. Not committed/published/merged.

### Characters: real-time 3D plan with swappable equipment — proposal

- 2026-10-06, originating branch `main` (`47c60e0`), local: owner asked for a
  precise agent plan after reviewing the stalled Codex sprite-pipeline thread.
  [M1-CHARACTERS-3D](docs/work-packages/M1-CHARACTERS-3D.md) proposes real-time
  3D characters in Babylon (CC0 Quaternius bodies/outfits/animations, bone
  attachments) in eight time-boxed steps. Step 0 is an owner gate to amend the
  ADR-0006 sprite direction; nothing is activated. Documentation only; code,
  assets and checks NOT_RUN. Not committed/published/merged.

### Progression research and candidate balance correction

- 2026-10-06, originating branch `main` (`47c60e0`), local: owner requested
  continued modern-game/review research and concrete skill balance.
  [20-game overview](docs/wiki/progression-research.md),
  [source editions/limits](docs/wiki/progression-research-sources.md) and
  [B1 profile](docs/wiki/character-balance.md) compare tactics, practice,
  injuries and hybrid tradeoffs. Candidate future XP rates/course pace/physical
  bounds added; earlier whole-turn shot/armor prices corrected, attack reactions
  prepaid and eight hybrids priced. 13 disciplines/52 perks retained.
  Affected: owning progression/ability pages, combat cross-links, wiki index/log
  and CURRENT_PLAN. All new rules remain review-draft; accepted source policies,
  code/contracts/migrations/assets/player state unchanged. Actual documentary
  and arithmetic checks recorded in [owning results](docs/wiki/character-progression.md#исследование-и-поправка-b1--2026-10-06);
  gameplay/UI/simulation/playtest/independent playable critique NOT_RUN,
  actual balance/pace/course economy NOT_MEASURED. Not committed/published/merged.

### Character skills and hybrid abilities — design proposal

- 2026-10-06, originating branch `main` (`47c60e0`), local: owner requested
  skill trees, warrior/archer classes, hybrids and injury-related development.
  [Owning design](docs/wiki/character-progression.md) adds 13 discipline descriptions,
  eight roles and strength/health/pain/courage rules;
  [catalogue](docs/wiki/character-abilities.md) proposes 52 perks/eight hybrids.
  Retain actual-practice/finite-study/discipline-choice policies; damage alone
  does not award XP or increase HP/strength. Five added disciplines and all
  new ability/physical balance remain review-draft. Affected: two owning wiki
  pages, combat cross-links, wiki index/log and CURRENT_PLAN; source/contracts,
  migrations and player state unchanged. Documentation format/local-links/
  choice structure/readback/scoped diff-check PASS, recorded in owning design;
  implementation/game/browser/independent playable critique
  NOT_RUN, learning pace/balance NOT_MEASURED. Not committed/published/merged.

### Living-world merged / local-main synchronization

- 2026-10-05, originating branch `codex/living-world-main`, merged:
  owner requested merge/update main. [PR151](https://github.com/Vovanostm/warwrit/pull/151)
  (`f9d300d`) merged as `47c60e0`; primary/origin/GitHub main match, reviewed
  tree unchanged. Four-biome fauna/reactions, local synthesized ambience,
  bounded place work, lawful observations and known-work notes delivered.
  Web presentation/assets/registry/owning docs affected; no domain/protocol,
  migration or player-data change. Exact-head PR CI attempt2 SUCCESS (643/47,
  10000 stress,14 SQL/auth, coverage/audit); attempt1 navigation coverage
  timeouts retained. Independent critic READY_WITH_LIMITS; local typecheck,
  diff/readiness/native reload PASS. Scoped recovery preserves unrelated drafts,
  company/North Yard/850 crowns and original DB/Dex. Main CI IN_PROGRESS;
  actual new travel NOT_RUN, FPS/RAM/audio quality NOT_MEASURED.
  [Owning results and recovery](docs/wiki/m1-spec.md#слияние-и-обновление-main--2026-10-05).
  This dated closeout is local/uncommitted; no deployment.

### Living-world commit-audit correction

- 2026-10-05, originating branch `codex/living-world-main`, local: the ordinary commit audit rejected eight introduced complexity findings. Extract cohesive habitat/population/animation, sound and background UI functions without changing behavior or any gate. Corrected audit, focused7, typecheck/lint and temporary90-second exact fauna comparison PASS; initial diagnostic path failure retained. Earlier full coverage643/47 and bootstrap remain pre-extraction evidence; final PR CI is pending. [Owning validation](docs/wiki/m1-spec.md#проверка-изолированной-поставки--2026-10-05). No canonical state or migration change.

### Living-world delivery authorized

- 2026-10-05, originating branch `codex/living-world-main`, local: owner requested “merge, update local main”. Isolate the reviewed habitat/reaction/audio/place-activity/lawful-observation slice from unrelated primary drafts. Include its original wildlife assets/provenance and registry; canonical state, migrations and player data unchanged. Prior clean bootstrap PASS and independent capture review retained; exact PR CI and merge pending. [Owning behavior/checks](docs/wiki/m1-spec.md#реализация-живой-среды--2026-10-05).

### Living-world presentation implementation

- 2026-10-05, originating branch `main` (`f3d214c`), local: owner authorized
  implementation of the biome/living-world discussion. Habitat-specific four
  species now use actual flowers/trees and react to the company; opt-in local
  synthesized ambience, bounded day/night settlement work, lawful current map
  observations and company-known completed-work notes are integrated. Affected:
  web renderer/game presentation; owning [implementation and checks](docs/wiki/m1-spec.md#реализация-живой-среды--2026-10-05).
  No protocol, canonical state, migration or player-data change. Focused7,
  web typecheck/lint/format/architecture and representative native/component
  desktop/sound checks PASS after documented corrections. Independent affected
  source/capture critique found no remaining material defect after frog/bird
  scale correction; forest flight remains visually unproven. Clean final bootstrap
  PASS:643/47 skipped,10000 stress battles, migration smoke/14 PostgreSQL/auth
  checks; temporary DB removed. Real new journey, FPS and audible sound quality
  unverified.
  Actual moving patrols need unavailable route/observation state; no invented
  traffic, new species, seasons, paid art, publication, merge or deployment.

### Living-world layers beyond fauna — design follow-up

- 2026-10-05, originating branch `main`, local: owner's follow-up asks whether
  fauna is sufficient. [Owning recommendation](docs/wiki/m1-spec.md#достаточно-ли-фауны-для-живого-мира--2026-10-05)
  adds priorities for shared environmental motion, place-specific sound,
  settlement work, local reactions, actual world traffic and fact-bound
  consequences. Existing motion remains acknowledged; moving traders/caravans
  are not activated in M1. Documentation-only review-draft; no code/assets/audio
  or player-state change. Formatting/local links/readback checked; gameplay
  and browser acceptance NOT_RUN, appeal/production cost NOT_MEASURED.

### Biome-specific ambient wildlife proposal

- 2026-10-05, originating branch `main` (`f3d214c`), local: owner requested
  distinct biome fauna instead of hares/butterflies everywhere.
  [Owning matrix and next cycle](docs/wiki/m1-spec.md#20-биомы-и-живая-природа--2026-10-05)
  compare actual geography and four current wildlife forms with live WORLD/lore
  Notes/Purpose and inspected art. Propose habitat-based distribution, quiet
  forest/rock areas, dragonflies/ducks next, and later forest/night/domestic life.
  Real contract wolves/mill beast remain separate from ambient decoration.
  Only wiki/checkpoint/changelog documentation changed; runtime, assets and
  player state unchanged. Initial new-table formatting failure corrected;
  repeated formatting/local-link/readback checks PASS. Implementation, new
  browser journey/game tests/independent playable critique NOT_RUN; density/FPS
  NOT_MEASURED. Review-draft, not committed/published/merged.

### Company opening after reading Russian classics

- 2026-10-05, originating branch `main`, local: owner again rejected the
  compressed origin as non-literary and requested Lermontov, Dostoevsky and
  Tolstoy. Read the opening of Bela, Crime and Punishment I.1 and Caucasian
  Prisoner I–II; [sources and reading limits](docs/wiki/onboarding-references.md#классическая-проза--2026-10-05).
  Replaced the [five-page sample](docs/wiki/onboarding-book.md) with one
  third-person scene: proposal, questions, hesitation, paid hiring and arrival
  next morning. Miron is only a sample name for the player-selected leader.
  [Owning history and checks](docs/wiki/onboarding-lore.md) retains prior
  rejections. This sample covers two companions only; background mapping and
  first-job availability remain unresolved. M1 contracts/supplies/code unchanged.
  New prose is review-draft, not accepted or published; UI/art/playtest NOT_RUN.

### Company opening revised after owner rejection

- 2026-10-05, originating branch `main`, local: supersedes the military-opening
  recommendation below. Owner rejected its prose and fit with Warwrit, authorized
  a new origin, then requested clearer language and believable motives. Earlier
  rank correction and D&D reading remain historical research. The current
  [five-page book](docs/wiki/onboarding-book.md) follows a completed escort job,
  known companions and paid hiring from savings;
  [owning comparison](docs/wiki/onboarding-lore.md) records rejections and scope,
  [references](docs/wiki/onboarding-references.md) retain actual reading limits.
  Existing backgrounds, world contracts and supplies are unchanged. Navigation,
  wiki log and CURRENT_PLAN corrected after the shared writer completed.
  Formatting/local-link/readback checks PASS; UI/art/playtest NOT_RUN.
  New prose remains review-draft, without owner acceptance; not published/merged.

### Place motion merged closeout

- 2026-10-05, originating branch `codex/place-motion-sync`, merged:
  [PR150](https://github.com/Vovanostm/warwrit/pull/150), reviewed2c271ce,
  merged asf3d214c. PR CI37318286511 SUCCESS: bootstrap639/47 skipped,
  10000 stress battles, migrations/14 PostgreSQL checks, coverage and audit.
  Independent source/current-capture review found no material defect. Local
  main updated to the same remote commit; only two shared documents required
  scoped recovery, preserving all other drafts/player data and both histories.
  Integrated typecheck/diff/readiness PASS; existing local5293 runtime restored
  without data reset/migration. Main CI37319767204 IN_PROGRESS, new logged-in
  journey NOT_RUN; no deployment. Supersedes earlier local/pending motion entries.
  [Owning closeout](docs/work-packages/M1-LIVING-PLACES.md#motion-synchronization-merged-closeout--2026-10-05).

### Synchronized place motion

- 2026-10-05, originating branch `codex/place-motion-sync`, local: owner
  authorized merge/local-main update of the timing correction. Reapplied on
  PR149/main `793ce7e`, retaining its mount/draw extraction. `PlaceScene.tsx`,
  `place-scene.css` and `place-depth-scene.ts` drive painting, doors/smoke and
  outer layers from the same smoothed look, including startup/pointer leave,
  with no second active CSS transition. Assets/depth/amplitudes, fallback,
  reduced motion and player data retained. Earlier focused/browser review is
  historical; fresh typecheck/projection2/coverage639/47 skipped/audit and
  desktop360-frame/input/reduced-motion/fallback PASS, source review clear;
  fresh capture review/PR CI/merge pending. No migration/deployment.
  [Owning behavior, checks and limits](docs/work-packages/M1-LIVING-PLACES.md#motion-synchronization-delivery--2026-10-05).

### Location depth isolated validation

- 2026-10-05, originating branch `codex/place-depth-main`, local: final
  navigation-base candidate passes coverage639/47skipped, focused projection2/2,
  web typecheck, scoped lint/format and ordinary audit. Initial CRAP findings
  were corrected by cohesive mount/render/interpolation extraction with the
  same behavior and unchanged gate. Fresh isolated desktop native entrance,
  Escape/focus, movement, remount and12 actual extreme/fallback/reduced-motion
  states pass. Failed automation attempts and current evidence are retained in
  [owning verification](docs/work-packages/M1-LIVING-PLACES.md#isolated-candidate-verification--2026-10-05).
  Source scope and desktop policy above remain; PR CI/merge pending, FPS/memory
  NOT_MEASURED, full mill journey NOT_RUN.

### Location depth delivery authorized

- 2026-10-05, originating branch `codex/place-depth-main`, local: owner
  approved publication, merge and local-main update of the existing depth slice.
  Isolated branch starts at navigation main9ee53d3 and retains the reviewed DPR
  and foreground-edge corrections plus desktop policy. Scope and selected
  current visual evidence in
  [owning delivery record](docs/work-packages/M1-LIVING-PLACES.md#publication-authorized--2026-10-05).
  Local coverage and ordinary audit are recorded there; current-head PR CI,
  publication and merge remain pending. Unrelated primary drafts/player data
  preserved; no new migration or canonical gameplay change.

### Synchronized place motion

- 2026-10-05, originating branch `main`, local: owner-reported place image/
  parallax timing mismatch corrected in `PlaceScene.tsx`, `place-scene.css`
  and `place-depth-scene.ts`. Active outer layers now use the painting's
  smoothed look in the same render frame, including startup and pointer leave;
  remove their independent450ms CSS delay. Existing assets/depth/amplitudes,
  entrances/smoke, reduced motion, fallback and player state retained. Focused
  source checks and360-frame desktop component-browser/input checks PASS;
  independent source/seven-capture critic found no material defect; full
  journey/game/DB gate NOT_RUN.
  Local/uncommitted/unpublished, no migration or deployment.
  [Owning behavior, checks and limits](docs/work-packages/M1-LIVING-PLACES.md#синхронизация-движения-слоёв--2026-10-05).

### PR148 merged and primary main updated

- 2026-10-05, originating branch `codex/map-topology-experiments`, merged
  [PR148](https://github.com/Vovanostm/warwrit/pull/148) as `9ee53d3`; local-main
  closeout on `main` after the owner's explicit merge/update request. PR and main
  CI SUCCESS. Coordinated primary/doc write freezes, scoped six-document recovery
  and safe fast-forward retained all local source, assets, lore/forest/place/wildlife
  histories and player data. HEAD, origin/main and GitHub main match `9ee53d3`.
  Core build, core/web typecheck, diff and5287 proxied readiness PASS; normal
  browser reload restores the rendered map and original stationary850-crown company.
  No new travel or full integrated gameplay gate was run in this update; retained
  starvation limitation remains. Recovery stash retained; unrelated drafts remain
  uncommitted. No migration, deployment or player reset.
  [Owning closeout](docs/wiki/m1-spec.md#слияние-и-обновление-primary-main--2026-10-05).

- 2026-10-05, branch `codex/map-topology-experiments`, published:
  [PR148](https://github.com/Vovanostm/warwrit/pull/148) delivers the owner-selected
  hex default, cached exact route edges and bounded terrain detours. Independent
  source/playable review and focused checks pass; current-head clean CI and the
  explicitly authorized merge remain pending. Primary main is at PR147 with
  concurrent drafts preserved. GitHub owns subsequent CI/merge facts.
  [Owning delivery record](docs/wiki/m1-spec.md#ревью-и-доставка--2026-10-05).

### Company origins and illustrated opening — design proposal

- 2026-10-05, originating branch `main`, local: owner requested lore, MMO
  consistency, literary/Slavic references and a credible illustrated opening.
  [Owning comparison](docs/wiki/onboarding-lore.md),
  [ten-page book and late entry](docs/wiki/onboarding-book.md) and
  [sources/quest motifs](docs/wiki/onboarding-references.md) compare four origins
  and propose one shared military catastrophe with distinct witnesses, followed
  by later arrivals with other histories. Name/appearance precede the book;
  company naming follows it. Dragon, war, biographies and legal procedure remain
  proposals; existing M1 contracts, starting supplies and accepted private-world
  scope are preserved. Documentation fields/local links/formatting checked;
  initial formatting and link-parser issues corrected in owning results.
  Navigation and CURRENT_PLAN updated after parallel writers completed.
  No code/art implementation, publication or merge; gameplay/CI/independent
  playable critique NOT_RUN, reading time/appeal/capacity NOT_MEASURED.

### Ambient map wildlife

- 2026-10-05, originating branch `main`, local: owner-requested hares and
  butterflies animate on the global map. `map-wildlife.ts`, its regression,
  four continuous-map lifecycle additions, original `wildlife-v1` atlas/provenance
  and two asset registrations implement seeded safe habitats, bounds/rest,
  irregular winged flight and night response without targets or canonical NPC
  state. Future parties/traders/enemies remain separate scope. The independent
  integrated critic's butterfly readability finding was corrected and repeated
  desktop capture review found no remaining material defect. Focused checks,
  final primary typecheck/lint/format, architecture and content validation PASS;
  initial clean bootstrap PASS (632/47 skipped, 10,000 stress battles, migrations/
  14 PostgreSQL tests), corrected-source final bootstrap PASS with the same counts
  and temporary infrastructure removed. Pan/zoom and
  day/night motion inspected; retained company stayed stationary with 850 crowns.
  FPS/memory/enjoyment NOT_MEASURED; wildlife travel/STOP/reload NOT_RUN by this chat.
  Not committed/published/merged; no migration, player reset or deployment.
  [Owning results and limits](docs/work-packages/M1-FREE-MOVEMENT.md#ambient-map-wildlife--2026-10-05).

### Forest main/runtime closeout

- 2026-10-05, originating branch `codex/forest-diversity-main`, merged PR147
  `548837c`; local runtime/integration closeout on `main`: owner requested normal
  sign-in, verification, writer coordination and working primary main. Both active
  primary authors paused writes; safe fast-forward retained all drafts and both
  histories, with recovery stash kept. Restored5287/API3187/realtime3188 and matched
  PUBLIC_ORIGIN/OIDC callback without changing the other author's .env/services
  or retained player DB. Wildlife consumes the merged polygon-edge helper; its
  source/atlas remain the other local slice. Scope: forest integration/runtime,
  `M1-FREE-MOVEMENT`, `CURRENT_PLAN` and this entry. PR/main CI SUCCESS, integrated
  web typecheck/diff/readiness PASS; actual normal-UI opening, movement/S/reroute,
  reload/arrival, purchase and pan/zoom/day/night proof in separate test DB.
  Final independent forest critic PASS, including fully rendered settled reload
  at1365×900; old-company starvation recovery remains outside
  accepted rules. No deployment, player reset, new migration or full-M1 claim.
  [Actual result and limits](docs/work-packages/M1-FREE-MOVEMENT.md#primary-main-integration-and-actual-journey--2026-10-05).

### Tree diversity on current main

- 2026-10-05, branch `codex/forest-diversity-main`, local: owner requested the
  working 14-form forest in main. Continue PR146's composed curved crowns and
  original atlas style, with age/species silhouettes and deterministic natural
  pockets/clearings; preserve relief, input, routes and gameplay. Scope: web tree
  forms/geometry/placement/geography/mount and owning docs. Prior whole-sprite
  attempt and primary unrelated drafts/player data remain preserved. Four focused
  geometry/placement checks, typecheck/build/lint/content pass;
  independent source and day/night art critic READY_WITH_LIMITS. Full local
  coverage FAILED two unchanged navigation timeouts (629 pass/47 skip); normal
  PR CI/merge pending, authenticated journey NOT_RUN after automatic login
  rejection. Shared picking decoder/terrain validation and site-assembly extraction retain
  projection, material, alpha and input guards; final unchanged audit passes
  with current focused coverage.
  Active primary location-depth writer prevents overlapping shared-file writes;
  no deployment or new migration.
  [Owning scope/results](docs/work-packages/M1-FREE-MOVEMENT.md#tree-diversity-on-current-main--2026-10-05).

### Desktop target

- 2026-10-05, originating branch `main`, local: owner specified desktop as
  the supported game version, with landscape-only mobile viewing of the same
  interface at a smaller scale. [AGENTS.md](AGENTS.md#desktop-viewport-and-mobile-orientation)
  records the shared layout/acceptance target and excludes a separate mobile
  or portrait UX. Existing adaptations are retained; this changes instructions,
  not the UI. Current place work follows the updated scope. Documentation
  readback, formatting and scoped diff/link checks completed at closeout;
  no game tests needed for this policy-only change. Not published or merged.

### Location depth implementation

- 2026-10-05, originating branch `main`, local (not committed or published):
  owner requested optimal method selection, implementation, review and testing.
  Five offline Depth Anything V2 Small maps drive an original Babylon.js
  perspective shader; doors and smoke share the depth projection. Existing
  paintings, distant/foreground layers and game actions are preserved. Scope:
  `PlaceScene`, place layout/CSS, new `place-depth-*` renderer modules/tests,
  `prepare-place-depth.py`, `places/depth-v1`, additive asset registry and
  [owning result](docs/work-packages/M1-LIVING-PLACES.md#location-depth-implementation--2026-10-05).
  Focused projection tests, web build/typecheck, architecture and content97
  PASS. Independent repeated source/visual critique found no open material
  defect in five scenes/day/night/extremes; corrected the reproduced GPU-fallback
  edge strip by retaining the original static parallax range and resetting look.
  Final clean bootstrap at `548837c` plus this slice PASS:633/47skipped,
  10000-battle stress, migrations/14 PostgreSQL checks. Native entrance/Escape,
  remote-access and reduced-motion/fallback/lifecycle assertions PASS; harness
  and motion-frame proof limits are recorded in the owning document. Earlier
  final-source attempt was interrupted during build, not counted as a pass.
  Unrelated dirty work and retained player data preserved. No migration,
  publication of this slice, merge, deployment or paid provisioning. Forest PR147
  was integrated separately by its authorized writer with this dirty slice retained.

- 2026-10-05, originating branch `main`, local sharpness correction: native
  final view exposed a half-size canvas after a DPR2→1 transition. Removed the
  place renderer's manual hardware scaling override; shared Babylon adaptive
  scaling now retains full DPR resolution. Fresh DPR1/DPR2 mounts and repeated
  viewport/DPR changes PASS; new neutral/extreme/motion captures and affected
  independent critic show no material defect. Corrected clean bootstrap on
  `548837c` plus this slice PASS:633/47skipped,10000 battles,migrations/14PG.
  Prior cancelled stale-copy attempt is not counted. Updated source and
  [correction/evidence](docs/work-packages/M1-LIVING-PLACES.md#исправление-чёткости--2026-10-05);
  other authors' forest closeout preserved. FPS NOT_MEASURED; remains uncommitted.

- 2026-10-05, originating branch `main`, local gate-edge correction: owner
  reported clipped foreground edges at mouse extremes, missed by the previous
  visual pass. Active CSS foreground overscan increased to1.13 to cover the
  full42/21px travel; fallback/reduced-motion behavior retained. Native32-corner
  checks across four settlements/minimum desktop/fallback/reduced motion and
  scoped CSS format/diff PASS; affected critic DONE, no material finding. Full game/DB gate
  NOT_RUN for this CSS-only followup, FPS NOT_MEASURED. Scope: place CSS and
  [owning correction](docs/work-packages/M1-LIVING-PLACES.md#края-переднего-плана--2026-10-05);
  retained data/other writers untouched; uncommitted/unpublished.

### Location depth research

- 2026-10-05, originating branch `main`, local (not committed or published):
  owner requested modern simple methods and ready workflows for perspective
  inside location paintings. [Owning comparison](docs/work-packages/M1-LIVING-PLACES.md#location-depth-methods--2026-10-05)
  records source-checked tools, model/license/device limits and a proposed
  depth-shader-first prototype with selective occlusion repair. Updated only
  `M1-LIVING-PLACES`, `CURRENT_PLAN` and this entry; existing dirty work retained.
  Documentation readback, formatting, scoped diff and local links checked.
  No game/asset change; tool execution, integration and playable critique
  NOT_RUN, quality/performance NOT_MEASURED. No publication/merge/deployment.

### Terrain implementation

- 2026-10-04, branch `main`, local (not committed or published): owner requested
  implementation of [terrain-art](docs/wiki/terrain-art.md#13-реализация--2026-10-04)
  with subagents. First five original ink terrain/road PNGs and exact provenance
  use existing material slots; asset registry preserves historical resources.
  Removed the legacy 38% flat meadow tint so authored earth/grass washes survive.
  Scope: `assets/art/m1/terrain-ink-v1`, `assets/manifest.json`, renderer `art.ts`
  and `terrain-material.ts`; unrelated dirty route/docs preserved. Focused web
  typecheck, content validation, production build and lint/format passed. Independent
  source/raster critic found no established defect, but current integrated views
  and movement remain NOT_RUN after expired login and rejected test sign-in.
  Explicit sign-in/trip approval pending. Remaining five materials, full visual
  acceptance and candidate performance NOT_RUN/NOT_MEASURED; no merge/deployment.

### Added

- 2026-10-05, branch `codex/map-topology-experiments`, local (started 2026-10-04): owner-requested
  implemented comparison of square and six-neighbor hex navigation over the same
  exact geometry, roads and speed policy. Static road-edge costs and surface
  priority preparation are retained per field. At this stage, production kept
  square search and hex was opt-in; the later owner decision under Changed
  supersedes that default. Persisted V2/V3 plans remain unchanged.
  101 cases × 3 interleaved repeats: optimized square keeps 297/297 successful
  paths/durations, p95 175.96→100.09ms; hex p95 90.96ms but mean/worst travel
  duration +1.32%/+9.32%. Adds the finite reproduction script and measured case
  evidence; extends existing road-detour/thin-bridge specifications.
  [Owning results and limits](docs/wiki/m1-spec.md#эксперимент-и-реализация--2026-10-04).
  Final bootstrap PASS (verify 631/47 skipped, stress 10000, migrations/auth 14);
  separate movement PostgreSQL 11 and domain 20 PASS. Move/STOP/reload/reroute
  inspected independently from captures/response evidence; no confirmed new
  navigation defect. Historical failed attempts/limits remain in the owning page.
  Adds `experiment:navigation` in package.json. No migrations, deployment or
  merge; local uncommitted isolated checkout only, primary writers preserved.

- 2026-10-04, originating branch `main` at `bcc30f5`, local: owner-requested
  [global-map topology research and proposal](docs/wiki/m1-spec.md#19-гексы-устройство-глобальной-карты-и-генерация--2026-10-04)
  compares hex authoring, exact movement, terrain blending, current weighted
  search and future generation using current source and primary references.
  Recommends keeping continuous movement/exact roads and measuring search before
  changing topology; updates `CURRENT_PLAN` and wiki log. 100-goal source probe:
  98 paths/2 blocked goals / 0 errors, p95 1014.78ms under concurrent local builds;
  isolated performance/hex benefit NOT_MEASURED, game tests/browser/critic NOT_RUN.
  Documentation readback, local links and scoped diff checked. Changes are only
  in an isolated documentation checkout due to primary shared-file writers;
  NOT_INTEGRATED, uncommitted/unpublished. No game or save changes.

- 2026-10-04, originating branch `main`, local: owner-requested
  [terrain art specification](docs/wiki/terrain-art.md) for fields, marshes and
  roads coherent with existing ink town/village art. Defines shared inspected
  references, ten target materials, transitions, road-direction constraints,
  staged production and integrated visual/gameplay acceptance. Preserves the
  owner's example under `docs/wiki/references/`; updates wiki navigation/log and
  `CURRENT_PLAN`. Production details and numerical targets remain proposals.
  Documentation readback, links, formatting and scoped diff checked; new textures,
  game/runtime acceptance NOT_RUN, performance NOT_MEASURED. No publication/merge.

- 2026-09-29, #125: fallow (`pnpm check:dead-code` in `pnpm verify`,
  `pnpm check:changes` on pull requests, `pnpm report:quality`) and ast-grep
  code-shape rules with rule tests (`pnpm check:patterns`).
- 2026-09-29, #128: `pnpm test:coverage` (v8, no threshold) as evidence for
  `fallow health --coverage`; specifications for encounter HTTP authorization,
  the encounter command guard and duty-change learning settlement.

- 2026-09-29: `pnpm agent:status` prints live main, CI, open pull requests,
  active unmerged branches with their paths and the next migration number from
  git and gh, replacing hand-written status readback.
- 2026-09-30, #133: Git `pre-commit` and `pre-merge-commit` hooks run
  `pnpm check:changes` for every agent and terminal, not only Claude; Markdown-only
  commits skip. `pnpm install` (or `pnpm run prepare` in an existing clone) sets
  `core.hooksPath`, and `pnpm agent:preflight` reports it. Codex rules prompt on
  `git commit --no-verify`.

### Fixed

- 2026-10-05, originating branch `codex/component-forest-integration`, merged:
  [PR146](https://github.com/Vovanostm/warwrit/pull/146), reviewed `2ed5f08`,
  merged as `917644a`; supersedes pending entries below. Dark map art, composed
  trees, grounded contacts, alpha picking and labels retain main roads/supplies/
  unmasked routes. PR CI37234733636 SUCCESS: bootstrap628/47 skipped,10000 battles,
  migrations/14 PostgreSQL checks, coverage and unchanged audit. Primary main
  updated; both histories and five local terrain-ink slots preserved, restore
  conflicts resolved and recovery retained. Main push CI37235532971 IN_PROGRESS.
  Bounded critic approval; combined-route recapture/post-merge browser refresh
  NOT_RUN after URL-policy rejection. Local drafts remain outside PR art acceptance.
  [Owning result/limits](docs/work-packages/M1-FREE-MOVEMENT.md#component-forest-merged-closeout--2026-10-05).
  Primary typecheck/content92/format/diff PASS; Airtable checkpoint read back.
  Empirical event FAILED (storage limit), recorded in owning closeout.
  No migration, player-data reset, deployment or full-M1/performance claim.

- 2026-10-05, branch `codex/component-forest-integration`, published PR146:
  integrated newer main `4a82c36` (merged PR145) after concurrent route delivery.
  Preserved full unmasked route/goal annotations and both dated documentation
  histories; resolved only the React import and changelog insertion conflict.
  Final PR-head CI remains required. Browser refresh/capture via the in-app tool
  was blocked by its URL policy; no alternate browser workaround attempted.

- 2026-10-04, branch `codex/component-forest-integration`, local: owner-requested
  dark-fantasy map correction ports approved original terrain/settlement art and
  composed trunk/crown trees onto current main relief. Entrance/root pivots,
  alpha-aware targets and measured labels preserve a shared isometry and natural
  contacts. Scope: web map renderer/labels, original map-dark assets/provenance
  and manifest; roads, supplies, visits and canonical movement retain current main.
  [Owning integration](docs/work-packages/M1-FREE-MOVEMENT.md#component-forest-integration--2026-10-04)
  records actual checks and limits; exact-head PR CI/merge pending.

  Independent source/playable critique and native journey/input pass; original
  audit regressions corrected by bounded assembly/projection/measurement helpers
  and shared deterministic hash/obstacle primitives. One meaningful assembled-tree
  geometry regression added; final coverage628/47skip and audit pass. Exact-head
  PR CI/merge pending; primary concurrent drafts/writers preserved.

- 2026-10-05, originating branch `codex/route-visibility-fix`, merged:
  main push CI37233985843 completed SUCCESS at `4a82c36`, superseding the
  in-progress status below. Live remote main, origin/main and primary main match;
  route files have no local diff. Dev5293 restored the retained company (800
  crowns); readiness and documentation format/diff checks passed. Unrelated
  local terrain/art/wiki/skill work remains preserved. No deployment.

- 2026-10-04, branch `codex/route-visibility-fix`, merged:
  [PR145](https://github.com/Vovanostm/warwrit/pull/145), reviewed head `988eea2`,
  merged as `4a82c36`. PR CI37233180326 passed full bootstrap627/47 skipped,
  10000-battle stress, migration smoke/14 PostgreSQL checks, coverage and audit.
  This supersedes the local/pending entries below. Primary main updated to
  origin/main; scoped documentation restore retained both histories and all
  unrelated terrain/art/wiki/skill work. Main push CI37233985843 is in progress;
  dev5293 and player data retained. Actual merge/results are recorded in
  [the owning closeout](docs/work-packages/M1-FREE-MOVEMENT.md#route-visibility-merged-closeout--2026-10-04).

- 2026-10-04, branch `codex/route-visibility-fix`, local: owner authorized
  publication and merge of the reviewed route visibility correction. Isolated
  delivery includes only the three map files and owning movement/checkpoint/
  changelog records, preserving unrelated terrain/art/docs and retained player
  data. Clean PR CI/publication/merge pending; scoped source and playable results
  are recorded in [the owning contract](docs/work-packages/M1-FREE-MOVEMENT.md#route-visibility-delivery--2026-10-04).

- 2026-10-04, branch `main`, local: owner-authorized normal-UI testing now
  supersedes the permission-pending route correction status below. Town/village
  paths and complete site/ground diamonds were inspected at day/night and
  close/overview scales; S and arrival clear annotations, and reload restores
  the moving route with map art loaded. Independent moving-capture critique found
  no material defect, including the corrected settled-reload capture. Final return
  arrived in Kamenny Brod with overlay cleared; retained company has 800 crowns.
  Existing focused source checks apply to unchanged code; full gate NOT_RUN.
  [Actual journey and limits](docs/work-packages/M1-FREE-MOVEMENT.md#playable-verification-after-owner-authorization--2026-10-04).

- 2026-10-04, branch `main`, local (not committed or published): owner screenshots
  exposed cropped destination markers and missing route sections near settlements.
  Removed SVG clipping by full settlement sprite rectangles, including transparent
  margins; route annotations stay above the map while terrain-draped geometry,
  party junction, label avoidance and input remain unchanged. Affected paths:
  `ContinuousMapCanvas.tsx`, `renderer/route-overlay.ts`,
  `renderer/continuous-map-scene.ts`. Web typecheck, scoped ESLint/Prettier and
  diff checks passed. Live DOM has no route masks and retains `pointer-events: none`.
  Moving visual acceptance is pending permission to move the retained company;
  independent source critique confirmed the fix's cause/scope; no current moving
  visual verdict, new full gate, publication or merge. See
  [route visibility correction](docs/work-packages/M1-FREE-MOVEMENT.md#settlement-route-visibility-correction--2026-10-04).

- 2026-10-04, `codex/supplies-delivery`, merged: [PR144](https://github.com/Vovanostm/warwrit/pull/144)
  merged as `bcc30f5`; this supersedes the published status below. Final-head
  CI passed bootstrap, stress, migrations, coverage and changed-code gates.
  Primary main updated; main push CI37213517376 also passed. Unrelated owner
  drafts/skills and player data retained.

- 2026-10-04, branch `codex/supplies-delivery`, published (not yet merged):
  supplies can be bought through the local bazaar/granary with finite merchant
  stock, exact cash and retained retry receipts; future companies start with
  thirty rations and 800–850 crowns after hiring. Opening forms survive definitive
  rejection and refresh expired options before new requests. The proportionate
  party sprite, terrain-grounded ring and draped route share their foot junction.
  Independent review corrected legacy first-POST initialization, remote-cash
  quotes, carried ration ownership, malformed pending purchases, incomplete
  receipts and GAME_OVER purchase controls. A new ordered 0014 migration retains
  shop state and refuses destructive rollback. Scope: company core/protocol/server,
  web opening/shop/map and party art; owner request and actual checks/limits are in
  [M1-SUPPLIES](docs/work-packages/M1-SUPPLIES.md#delivery-amendment--2026-10-04).
  Local verify627/47 skipped, coverage/audit and sequential PostgreSQL17 checks
  passed; independent source/visual critique found no remaining material defect
  in inspected evidence. Final PR CI/merge pending; expired-form browser creation
  remains NOT_RUN. Existing saves and unrelated drafts are retained.

- 2026-09-29, #128: combat initiative ties, AI targets and canonical replay order
  no longer depend on the host locale (`compareCodeUnits`); stress digest
  unchanged for existing ids.
- 2026-09-29, #128: CI now runs the encounter and OIDC PostgreSQL specifications
  in `pnpm test:migrations`; they were skipped because only `DATABASE_URL` was set.

### Changed

- 2026-10-05, branch `codex/map-topology-experiments`, local committed:
  integrated main `548837c` (PR147) with current trees and route visibility,
  preserving both histories in three documentation conflicts. Navigation source
  remains reviewed. Combined build/typecheck and normal desktop fixture
  move/STOP/reload/reroute/arrival PASS with exact retained points; current-head
  full PR CI and merge remain pending. No migrations, deployment or player-data reset.
  [Owning integration results and limits](docs/wiki/m1-spec.md#ревью-и-доставка--2026-10-05).

- 2026-10-05, branch `codex/map-topology-experiments`, local: final review fixes
  changed-code audit blockers by separating grid preparation and bounded exact
  shortcut selection and sharing the identical legacy span-duration rule in
  `continuous-movement.ts`. Independent revision review found no defect;
  202 exact route/outcome/duration comparisons, 22 focused coverage tests and
  unchanged audit PASS. Earlier loaded-host timeouts remain documented failures;
  PR-head CI and integrated browser acceptance are pending.
  [Owning delivery record](docs/wiki/m1-spec.md#ревью-и-доставка--2026-10-05).

- 2026-10-05, branch `codex/map-topology-experiments`, local: owner authorized
  review, publication, merge and local-main update for the measured hex default
  and routing optimization. Preserve current main's renderer improvements and
  concurrent primary drafts; final review/PR CI/merge remain pending.
  [Delivery checkpoint](docs/engineering/CURRENT_PLAN.md).

- 2026-10-05, branch `codex/map-topology-experiments`, local: owner chose hex
  search speed after disclosure of measured ≤7.2% longer trips. New polygon-v1
  orders default to hex; legacy grids and frozen accepted V2/V3 plans remain.
  Compile sorted neighbors/exact costs once and check ≤16 exact terrain-detour
  candidates before accepting direct smoothing. Eleven of 99 hex routes improve,
  none regress against previous hex; case 51 saves 22.85s. Matched 101×3 typical
  search 29.61→27.24ms, p95 essentially unchanged 219.85→217.97ms under variable host
  load. Updates existing movement specs to public exact-surface queries and adds
  a two-topology terrain regression. Core/tests/experiment and owning docs only;
  no migrations, publication, merge or deployment. JSON spec 3.5.1 records the
  owner decision with historical topology retained. Final bootstrap: 633 tests,
  47 skipped, 10,000 stress battles and migrations/14 DB checks PASS; normal STOP/reload/reroute/arrival
  and independent supplied-evidence critique pass within inspected scope.
  [Results, checks and limits](docs/wiki/m1-spec.md#почему-гексы-и-оптимизация-маршрутов--2026-10-05).

- 2026-10-04, branch `codex/supplies-playtest`, local (not committed or merged):
  [AGENTS.md](AGENTS.md#required-changelog-and-change-awareness) requires agents
  to record substantive changes and their reasons in this changelog before
  closeout/commit/publication, and read incoming entries with `CURRENT_PLAN`
  after resuming, changing branches or integrating changes. Owner requested
  this to prevent agents from confusing branch-specific work and missing new
  decisions. Entries identify affected paths, delivery status and source links;
  integration preserves both branches' history. This entry covers only the
  instruction change and changelog format clarification. Verification: scoped
  diff, readback and local link check; game tests `NOT_RUN` (documentation only).
- 2026-09-29: local containers run on colima; see
  [LOCAL_DEVELOPMENT.md](docs/engineering/LOCAL_DEVELOPMENT.md#container-runtime-colima).
- 2026-09-29, #125: seven internal-only game-core exports removed; `ajv` and
  `fast-check` declared by testkit, which imports them.
- 2026-09-29, #128: encounter routes authenticate in one encapsulated Fastify
  hook; `protocol` owns the encounter id format.

### Accept session/editor contract without starting another builder — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`: coordinator accepts the complete
  five-section [#268](https://github.com/Vovanostm/warwrit/issues/268) contract
  in dedicated `qa-hooks-session-editor/.orca/qa-hooks-session-editor/contract.md`.
  Native task/dispatch/sender/worktree and structured result matched; source
  clean at merged main `c62ad2d0`. Settlement recorded before acknowledgement;
  settled dispatch released with no owned resource. No product question.
- #268 remains planning until #214 releases the sole web build slot; setup,
  implementation and its checks/runtime NOT_RUN. Original Tier U/scope 300 and
  final #269 AND #262 component 20/15 remain. #272 evaluator stays source-only
  until #214 runtime cleanup; #274/#280 unresolved REWORK still blocks merge.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) updates current continuation.
  Exactly one tick: 0 merged PRs, 0 merged with playable proof; daily work already
  complete. Documentation-only normal commit; no game checks required or run.
  No setup/API/wiki/rule/protocol/replay/migration change; performance NOT_MEASURED.

### Merge selection extraction and prepare session contract — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`: closeout for [PR #286](https://github.com/Vovanostm/warwrit/pull/286),
  #267, merged at expected `eb6e57b2` as `c62ad2d0`. Final-head CI and PR scope
  SUCCESS; fresh Tier U ACCEPT at `de77fa3d`, coordinator validate 9/9 PASS,
  scope 159/300, only evidence/records after gating. Native PR/main/closed issue
  readback PASS; label done. 1 merged PR with playable proof this tick.
  [Merged contract/verdict/day-night captures](https://github.com/Vovanostm/warwrit/blob/c62ad2d021c836563da9bef5827003387c29a273/docs/engineering/evidence/qa-hooks-selection-autoplay/README.md).
  Local native proof retained before Orca removed the clean, fully-pushed tree;
  final component 20/15 and remaining #269/#262/#263/#231 acceptance stay open.
- #272 fresh source/evidence reviewer ACCEPT at `72b6e4eb`; exact native
  settlement and complete verdict/result recorded before acknowledgement and
  release. Reviewer tests/runtime NOT_RUN; Tier L evaluator remains live and
  waits #214 cleanup/settlement for runtime permission. Later #272 commits only
  coordinator records; ordinary integration of merged main and revalidation
  remain after the live gate. No #272 PR/merge or independent runtime pass claimed.
- #268 ready → planning in its own checkout from merged main `c62ad2d0`:
  read-only contract `task_a862f659e76e` / `ctx_5c8ffeb5121c`. Coordinator defers
  setup until #214 releases the exclusive checks/runtime slot; no second builder
  or acceptance waiver. [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) is the
  continuation; existing setup/API/wiki contracts unchanged. Docs-only normal
  commit; full local suites/build NOT_RUN, performance NOT_MEASURED.

### Validate fresh OIDC proof and allocate independent gates — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`, [#272](https://github.com/Vovanostm/warwrit/issues/272):
  retain original test source `37f35c6b` at integrated `c8b6c308`. Fresh wrong-issuer
  account and owned-account session mutations each fail the intended count
  equality and restore; five ordinary parallel eight-file PostgreSQL runs each
  PASS 60/60, zero skips. Native cleanup reports no owned containers, volumes or
  networks; tracked source clean. Earlier failed proof remains dated history.
- Coordinator validation exit 0, all 9 gates PASS. Related-test skips without DB
  URLs do not replace author real-DB acceptance. Fresh independent Tier L reviewer
  `task_eb9a0c4c1d9e` and evaluator `task_76a6f1551b25` are live; no verdict yet.
  Evaluator reads evidence first; runtime waits #214 positive cleanup/settlement.
  #214 receives its task-specific checks/runtime permit after #272 cleanup and
  validation; sole web source writer, full Tier V unchanged. Its advisory source
  review is not visual acceptance. #267 PR #286 remains on final-head CI;
  #274/#280 retain REWORK; 0 merged PRs with playable proof this tick.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records exact continuation.
  Local contract/report/scripts/native logs stay under `.orca/core-oidc-count-isolation/`
  in the dedicated #272 checkout. Only coordinator records change in this commit;
  Markdown hook skips code audit by its existing rule. No production/auth/schema/
  released migration/dependency/setup/API/wiki contract change. Full local suites,
  build and performance remain NOT_RUN / NOT_MEASURED.

### Integrate rollback prerequisite before OIDC proof resume — 2026-10-22, LOCAL

- `Vovanostm/codex-oidc-count-isolation-272`, #272: ordinary integration of
  merged #282/main `00117aa1`; only coordinator CHANGELOG/CURRENT_PLAN conflicts,
  both histories retained. OIDC source `37f35c6b` unchanged, original scoped
  account/session assertions and default parallelism retained. Required fresh
  mutations, five real parallel runs, normal audit and independent Tier L
  remain NOT_RUN in this continuation; no proof waiver or budget reset.
- #267 PR #286 has independent Tier U ACCEPT and published day/night proof;
  final-head hosted CI pending, 0 merged PRs with playable proof this tick.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records next allocation;
  #214 keeps full Tier V and #269 AND #262 keep final component 20/15.
  Full local verify/stress/migrations/build NOT_RUN; performance NOT_MEASURED.
  No production/auth/schema/released migration/setup/API/wiki change.

### Merge rollback isolation and queue independent workflow review — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`: coordinator closeout after
  [PR #284](https://github.com/Vovanostm/warwrit/pull/284), #282, MERGED as
  `00117aa1` at expected `6e4dcf61`. Fresh Tier D ACCEPT for `d553215b`,
  integrated validator exit 0 (9/9), final CI and PR scope SUCCESS; native
  PR/main/closed issue readback PASS, issue relabelled done. Only the world-route
  integration test changed; no player-feature delivery: 1 merge, 0 played merges.
- [Merged contract, report and independent review](https://github.com/Vovanostm/warwrit/blob/00117aa12aebac83f2f9888dd2b8faf9e1c98589/docs/engineering/evidence/core-world-rollback-isolation/README.md)
  preserve proof boundaries: author five real parallel passes (60/60 each),
  reviewer runtime NOT_RUN, validator related tests 3 PASS/11 SKIP without DB.
  Raw evidence copied to coordinator retention before clean, fully-pushed
  slice removal; dedicated unpushed proof checkout retained.
- #272 source `37f35c6b` stays published and ready; prerequisite #282 is merged.
  Main integration preview found only record conflicts and was aborted before
  checks; no new source delivery. Fresh mutations, five passes and Tier L remain
  after #267 releases the exclusive checks/DB slot. No waiver or budget reset.
- #214 local contract/write set now reuses the existing BattleView five-skill
  public-component test and owns readable skill-local label/slot/overflow CSS;
  no duplicate suite, general HUD change or second web writer. Implementation,
  tests and runtime NOT_RUN; queued behind #267 with Tier V unchanged.
- [PR #280](https://github.com/Vovanostm/warwrit/pull/280): fresh Tier D reviewer
  REWORK at `33c663e6`: changed-lines producer/brief conflicts with required
  full-screen player text; metrics also omit text verdicts (nonblocking). Later
  `e4780547` integrates main without changing the affected prompts. Exact native
  settlement/report verified before ack and worker release; tests/runtime NOT_RUN.
  Author fix, coordinator validate and fresh ACCEPT remain; no merge or Tier T activation.
  [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records exact continuation.
  Documentation-only closeout: no new game tests; full suites/build NOT_RUN,
  performance NOT_MEASURED. Existing API/setup/wiki contracts unaffected.

### Preserve OIDC fix, isolate rollback blocker and advance editor proof — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`, [#272](https://github.com/Vovanostm/warwrit/issues/272):
  normal commit `37f35c6b` changes only the OIDC integration test (18 additions,
  16 removals). One issuer-scoped query includes the rejected /wrong issuer
  and account-owned sessions; original rejection/login/logout/expiry assertions
  and ordinary parallel workers remain. This fixes the global-count race;
  full acceptance and Tier L gates remain pending.
- Wrong-issuer account and separate session mutations each fail the intended
  count assertion, then restore: PASS. Server typecheck, changed-file format
  and ordinary commit audit PASS. Two fresh private PostgreSQL eight-file
  parallel-suite attempts each fail the existing world-route rollback case
  with deadlock detected (59 PASS / 1 FAIL); five consecutive passes unmet.
  Full logs/report remain local at codex-oidc-count-isolation-272/.orca/core-oidc-count-isolation/.
- Engineering fallback under existing delegation: separate [#282](https://github.com/Vovanostm/warwrit/issues/282)
  gets a dedicated read-only contract; #272 waits it without resetting scope or
  weakening proof. Preserve rollback serialization/receipt/clock assertions,
  default parallelism and OIDC's ordinary concurrent identity writers.
  Native failed worker settlement recorded before acknowledgment/release;
  private Compose containers/volumes/network directly confirmed absent.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) records #271's exclusive
  runtime permit for independent Tier U after that cleanup; source review has
  no confirmed defect, complete browser verdict pending. External supervision
  status is attributed context only; one coordinator and existing scope/gates
  remain. #267 staged WIP/budgets and original aggregate acceptance retained.
  Daily work already complete. This tick: 0 merged PRs with playable proof.
- Source and records published for continuation; no PR/merge or completed
  player feature claimed. Full verify/stress/migration suites/build NOT_RUN;
  performance NOT_MEASURED. No production auth, schema, migration, rule,
  protocol, replay, renderer, dependency, setup or API change; wiki unchanged.

### Assign isolated OIDC core work alongside editor source work — 2026-10-22, PUBLISHED

- `Vovanostm/codex-oidc-count-isolation-272`: accepted the existing five-section
  [#272](https://github.com/Vovanostm/warwrit/issues/272) contract and assigned
  the sole core builder while #271 retains its own web writer. Main 857b0491
  fast-forward integration PASS; the owned auth test is unchanged by integration.
  Source editing is disjoint; checks, DB lifecycle and ordinary commit await
  an explicit coordinator permit after #271 settlement and runtime cleanup.
- [CURRENT_PLAN](docs/engineering/CURRENT_PLAN.md) distinguishes direct one-tick
  authority from the attributed product-scope relay, retains #267 WIP/budgets
  and original #269/#262/#263/#231 acceptance. No new milestone or merge authority.
  Builder must preserve wrong-issuer/session mutation detection and prove five
  parallel real-PostgreSQL suite passes. Tests, source commit, validate and Tier L
  reviewer/evaluator NOT_RUN at handoff; implementation is not acceptance.
- Documentation-only coordinator change: scoped diff/format/link readback;
  full verify/stress/migrations/build NOT_RUN, performance NOT_MEASURED. Daily
  work already complete; 0 merged PRs with playable proof this tick. No schema,
  migration, rule, replay, protocol, dependency, API or wiki contract change.
