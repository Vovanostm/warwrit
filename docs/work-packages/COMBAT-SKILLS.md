# Combat orders and fighter development

Owner request, 2026-12-17. Make the next action clear when a player inspects a
fighter, chooses a specialization, returns to combat or configures a test map.
The [player guide](../wiki/combat-guide.md) maps screens, controls and limits.
The [candidate tree](../wiki/character-abilities.md) remains a design draft.

## Contract and acceptance

1. Open a fighter in Отряд. CompanyPanel currently separates a flat skill list,
   last battle practice and a choice below the roster. Show observed levels and
   practice together, including practice without a level change. Distinguish an
   absent report from zero. Show the first Клинки fork and the known selection.
   Only server perkChoices enables a jump to that fighter's existing choice.
   Check two fighters, missing observations, fallen members and a historical save.
2. While stopped in Каменный Брод, open the existing Караульня visit directly
   from the skill card. Elsewhere give directions. Never teleport, spend money,
   select a student or issue a command by opening a view. Check unavailable and
   travelling states. Keep CoursePanel, PerkSelectionPanel and RetrainingPanel
   as sole command owners, including pending, refusal, retry and refresh. Read
   back saved effects from the company. Never invent XP, a level 60 offer or
   a new command. No changes to timing, costs, RNG, persistence or replay.
3. In live combat replace the empty technique strip with an accessible command
   reference. Keep inspection separate from orders. Opening help issues no
   action and does not stop time. Close by button or Escape, restore focus.
   Preserve skill slots when supplied and label preview-only controls honestly.
4. Playground deliberately sends an empty skills catalogue and refuses ranks.
   Do not suggest reloading or selecting a rank there. Retain recovery for
   imported ranks. The map editor receives the full catalogue. Show shared
   glyphs, targets, costs, ranges and incompatible gear there, without implying
   transfer to campaign. Check default, cleared and incompatible ranks.

Focus on these web surfaces and the guide. Server routes, observed company DTOs
and scenario validation own eligibility. Test with component fixtures, browser
inspection, lint and web build. Record evidence and remaining gaps below.

## Local result · 2026-12-17

- [x] CompanyPanel → FighterSkills → PerkSelectionPanel. The level is the
      last observation. A missing report, practice without growth and rising
      levels stay distinct. The choice link focuses the matching fighter. Only
      the existing command button submits a choice. Server scope is
      `apps/server/src/company/routes.ts`, blades at 25 only.
- [x] GameShell → existing local watch visit → CoursePanel. The course is
      company-wide. Explicitly check the offered learner there. Retraining uses
      the same specialization names. No campaign, replay or protocol change.
- [x] BattleView → BattleHelp. Moved secondary campaign actions beside the
      main commands. The old layout clipped the retreat row at 915 × 412.
      Checked button positions and hit targets at 844 × 390, 915 × 412,
      1280 × 720, 1440 × 900 and 1920 × 1080 with two retreat cells.
- [x] BattleEditor → SkillLoadout. Shared the five technique masks with
      BattleSkills. The map catalogue comes from server combat-lab/custom-battle.
      Playground scenario.ts intentionally supplies an empty list. A draft can
      clear imported ranks. The empty inspector no longer recommends a reload.

551 tests in 74 files passed across web game, combat-lab, encounter,
playground and map-editor. Focused ESLint, web build including TypeScript
and content validation passed. Vite still warns about large chunks.
Chrome rendered real React components with test observations, a captured
battlefield and stubbed course responses. Checked dialog Escape and focus
return without orders, two candidates, the course view and changing,
clearing and resetting ranks. The isolated route used a callback for
the visit. GameShell wiring was inspected separately. The offline edition
at `output/playwright/combat-guide/index.html` has seven sections and ten
captures. Checked links and narrow layout. The wiki includes eight captures.

A full live campaign through level 25 and a restart were NOT_RUN. New player
comprehension and time to first order are NOT_MEASURED. Next, play through
the milestone with an eligible test company and compare retained choices
after restart before extending the proposed tree.

## Character development screen · design review, 2026-12-17

The owner asked for a visual comparison and a proposed repair. Scope is
a local interactive design study using existing Warwrit illustrations and
example data. It issues no commands. The shipped UI, economy, character
rules and save format stay unchanged. Compare one person before choosing,
at the first offer and after choosing. Make identity, opportunity cost and
the way back visible at each step. See the [review and implementation plan](../wiki/character-screen-review.md).

The proposal keeps a selected fighter while exploring disciplines and
visiting a trainer. Opening or highlighting an option never spends money or
selects a perk. A future live version must continue to use company observations,
the server offer and the existing command and recovery paths. Only show
observed levels. Never manufacture XP, disclose unseen gear or offer an
inactive level 60 branch. Check that viewing the second of two eligible
fighters and changing the option cannot submit a choice for the first.

The local review board is at `output/character-review/index.html`, with
`study.html` for the interactive sketch. The wiki keeps the two Warwrit
design captures and original links. Third-party screenshots stay local.
Verified option switching, confirmation in memory, switching people and
training terms at four viewport sizes in Chrome. Validated local links.
Production implementation, live server checks and player testing are NOT_RUN.
Next address learner identity and explicit confirmation before integrating
the visual design. The existing campaign rules and milestone remain unchanged.

## Skill order and Russian descriptions · 2026-12-17

A player comparing recruits and veterans should find the same weapon in the
same group and understand what advances it. The sketch mixed weapon skills
with defense and leadership. The roster followed incoming order. Both used
internal terms such as a completed cycle without explaining whose attacks count.

- Group observed skills by ID in FighterSkills. Keep blades, polearms, heavy
  and archery together, then defense and leadership, then medicine and
  scholarship. Use the same order in CompanyPanel reports and recruitment.
  Keep unknown rows last and never create missing observations or mutate DTOs.
- Let the player open each description without sending an order. Explain the
  actual action, who gets experience and when a chosen bonus applies. Keep
  unimplemented book study out of the action list. Align the local sketch,
  combat guide, specialization and course text. Keep existing server offers,
  immediate choice, recovery, costs, saved effects and re-entry unchanged.
- Verify shuffled and incomplete lists, a missing report, unchanged level,
  a fighter without a blade, the choice and training screens. Check the
  Russian copy against practice and perk rules and inspect Chrome captures.
  Measure comprehension separately with players.

### Local evidence

The [Russian comparison](../wiki/character-screen-review.md#как-звучат-подсказки)
links to Wartales screenshots, Wesnoth translations, Blizzard and Riot.
The web UI and local study now use the same eight descriptions. Only the
study uses example levels for all fighters. Combat practice counts attacks
from two distinct subordinates, independent of round boundaries. A guarding
target can gain experience even if the enemy misses. A blade specialization
remains selected but only applies with a matching weapon. Checked against
game-core company/combat-practice.ts, company/perk-effects.ts and combat/rules.ts.

197 game tests passed across 37 files. Focused ESLint, web build and content
validation passed. Vite still warns about large chunks. The writing checker
found no dictionary issues in skills.ts. Chrome exercised the React panels
with test characters, a keyboard disclosure, all eight skill rows, the second
fighter's choice and stubbed course views at desktop size. Rechecked row
interaction at 844 × 390 and 915 × 412. Verified all eight rows fit the
study at those sizes, 1280 × 720 and 1360 × 780, including the archer's
inactive blade bonus. Refreshed six captures and checked the offline guide.
The full sheet and separate confirmation remain a prototype. Live campaign
and restart NOT_RUN. Player comprehension NOT_MEASURED.

## Leadership and skill tree review · 2026-12-17

[Analysis, calculations and beta checks](../wiki/skill-tree-review.md).
Compared the eight current disciplines, exposed choices, succession and the
eight proposed hybrids. No game rules or UI changed. Replayed progression
arithmetic in isolation. At hunt difficulty 3, 445 qualifying attack pairs
take the current leader from level 3 to 25. The fight counts are scenarios.
The local interactive comparison is in `output/character-review/pace.html`.
Chrome checked the two-member stall, three-member estimates and narrow width.
115 focused tests passed across nine files. Isolated calls reproduced a
missing first practice row and a missing skill rejection at course input
capture. Fixed on 2026-12-24: a lesson starts an untried skill from nothing. Next verify these two cases in an ordinary saved company and compare
succession previews with settled survivors. Live retest NOT_RUN. Player pace
and comprehension NOT_MEASURED. Earlier milestone proposals are unapproved.

## Progression references · 2026-12-18

[Five-game comparison and four candidate choices](../wiki/skill-tree-references.md).
The Battle Brothers developer diary explains the change to a shared grid.
Compare the same-rank shield fighter and sergeant in the local gallery
`output/skill-tree-20261218/index.html`. The adjacent `study.html` explores
personal practice, equipment and succession. The [capture](../engineering/evidence/skill-tree-20261218/study.png)
shows a non-commanding shield fighter. Third-party images stay outside the
game and Git. The wiki records source and image links.

Chrome loaded all 13 originals, the comparison, three fighters and eight
disciplines. Checked alternative choices, weapon changes, transfer of command,
return navigation and landscape at 915 × 412. These are sample characters.
Campaign, replay and balance changes are outside this review. Gameplay tests
NOT_RUN. Comprehension and campaign pace NOT_MEASURED. Next compare the
first shield and spear choices at a crossing and in open ground before
committing to thresholds or extending the catalogue.

## Campaign specialization grid · 2026-12-18

The owner wants enough paths to build different fighters and a sheet comparable
to Battle Brothers. Its [perk guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2001196860)
and the [saved examples](../wiki/skill-tree-references.md) show 50 perks in
seven rows (9/8/8/12/5/4/4). Our campaign offered only two blade options.
Count unique decisions separately from ranks. Visual parity and fun require
player tests. The earlier active techniques remain proposals.

- [x] In Отряд open development for a known living fighter. Keep their gear,
      observed levels, all five weapon/defence rows, leadership, selected and
      future pairs visible. Switch people without losing the comparison. A
      missing observation is unknown. Show one requirement and both effects
      before committing. Escape and close return to the roster. Keep desktop
      proportions on landscape screens.
- [x] Add independent pairs at skill levels 5, 10 and 15 for blades, polearms,
      heavy weapons, archery and defense. First choose a basic strength, then
      specialize in fighting with intact or damaged/missing body armour, then choose a steady
      advantage or a larger one when entering combat at 40 stamina or less.
      Evaluate conditions once when preparing battle. Weapons still need a
      compatible loadout. Same-skill choices at 25 and 60 stay unchanged.
      Leadership's existing pairs remain at 25 and 60. Keep medicine and
      scholarship in the practice list until paid discounts and books have
      usable campaign paths. No new active commands, cross-skill payments,
      pooled XP, automatic grants, or changes to initiative order rules.
- [x] Game-core definitions and perk evaluation own the additive v2 entries.
      Distinguish new stored IDs by version. Retain all v1 IDs, receipts,
      frozen inputs, practice catalogue version and replay rules. Roll back
      offers independently of the reader, keep support for saved IDs. Protocol
      carries the public finite grid and optional observer-specific offers.
      Server routes project only observed unlocked, unused pairs for current
      living members. Existing ChoosePerk checks actual membership, mastery,
      command revision and slot. Costs zero, no time or item change. Only the
      25 blade slot can be retrained by the existing course.
- [x] Reuse PerkSelectionPanel for confirmation, refusals, refresh and exact
      retry after disconnect. Old summaries without a grid retain their
      supplied choices. Test below/at threshold, incompatible weapon, gear
      change, fatigue boundary, both tiers, private observations, re-entry,
      duplicate submission, unchanged old saves and landscape overflow.

### Local verification

- [Current guide and capture](../wiki/combat-guide.md#как-выбрать-специализацию).
  The grid contains 50 weapon/defense variants and four leadership variants.
  Thirty early choices are new. Twenty-two of the existing choices are newly
  exposed. The remaining two were already offered. They are passive effects,
  including repeated stat upgrades. This does not establish parity with 50
  Battle Brothers perks. Active commands and the 13-discipline draft remain
  separate. The armour check uses full body item condition at entry because
  the roster has no explicit unequip action. A damaged or missing coat gives
  the other option a use. A helmet alone does not count.
- V2 IDs extend the retained registry. The campaign stores choices on the
  same character and freezes modifiers before combat. No SQL or combat
  command format change. Deploy the new reader with the client. A binary
  from before this change cannot read newly learned IDs. Keep this reader
  if reverting the UI. No production deployment or rollback performed.
- 265 focused tests passed, including mixed old and new projection, JSON
  reload, 40/41 stamina, armour at 39/40 and 40/40, independent thresholds,
  a rejected duplicate, command replay and retry after losing an early reply.
  Seven PostgreSQL tests passed on an isolated local cluster, including
  routes, recruitment and retraining. A route fixture selected polearms at
  10 before 5, replayed it and read back both the saved ID and open pair at 5.
- Chrome exercised the React panel on fixtures with a stubbed command at
  1360 × 780, 1280 × 720, 915 × 412 and 844 × 390. Checked all 54 distinct
  icons and details in the offline preview at 1360 × 780 and 844 × 390.
  Local preview in `output/advancement/preview/index.html`. Close it to
  change gear condition and fatigue, try every choice or reset. No save I/O.
- Prettier, focused ESLint, protocol and core builds, server typecheck and
  web build passed. Vite warns about large chunks. Full testkit typecheck
  failed at seven uses of the unrelated shop fixture in company-supplies.spec.test.ts,
  missing herbalistMedicalUnits and chapelCashQ. Logs in `output/advancement/`.
  Live player campaign through restart NOT_RUN. Player preferences, pacing,
  balance and UI parity NOT_MEASURED. Next compare the same fighter over
  two successive fights with and without repairs before changing the bonuses.

### Fighter profiles in the specialization switcher

The text-only strip makes players match names to faces from the battle queue.
In **Отряд → Развитие бойцов**, use the same portrait, crop and friendly
facing as the queue for each known company appearance. Keep the name alone
when appearance is absent. Both name and portrait select the same member
and preserve the inspected pair. Keep the active highlight and available
choice diamond visible even with long names. Verify switching without a
command, keyboard access and a crowded strip on desktop and landscape.
Only the web sheet and its styles change. Reopening uses the current company
summary. Existing confirmation, retry and saved choices stay unchanged.

Local checks passed in 119 focused web tests and the web build (existing
chunk size warning). Chrome fixtures showed the three friendly profiles
and preserved the inspected specialization on switch. At 1360 × 780 and
844 × 390, six fighters retained square portraits, short names and choice
markers. Long names truncate with the full name on hover. Tab and Enter
selected the last fighter. Only explicit confirmation sent a stubbed
command. [Updated capture](../engineering/evidence/advancement-20261218/desktop.png).
Live campaign NOT_RUN. Recognition speed NOT_MEASURED.

### First campaign technique · 2026-12-18

The 54 icons cover six effect attributes. Five queue commands already work in
the tactical engine but no campaign fighter learns one. The reference
[perk analysis](../wiki/skill-tree-references.md) suggests comparing what
can be done on a turn. Perceived variety and balance remain hypotheses.

- Open development for a living member. At Defense 3 offer one permanent
  choice among five rank-one techniques. The captain and frontline recruit
  meet this threshold. Check the spearfighter's actual level. Show the cost, weapon, range,
  result and permanence before learning. No payment, equipment change, time
  cost or automatic grant. Keep all existing pairs. Test below threshold,
  duplicate choice, changed gear and learning on a non-leader.
- Use the existing ChoosePerk transaction, exact retry and revision checks.
  Version new saved IDs with v3. Core owns the finite choices. Persist one
  ID, derive one rank only for a compatible loadout in new bridge-v6 player
  projections. Frozen old battles, older bridges, NPCs and V1 replay keep
  their inputs. Reuse existing V2 use-skill commands and combat coefficients.
  Reject unknown or extra ranks. Readers for new IDs must accompany the UI.
- Send only the controlling actor's preview and legal targets in the private
  grant. Inspect a target, check the cost and press the technique beside
  ordinary orders. A refused or stale order spends nothing. Include skill
  and target in the receipt digest. Recovery uses the existing pending
  command and fresh grant. Check shield guarding and weapon practice at
  settlement, a saved fight, and the next activation. No new XP for rally.
- Reuse the five battle icons. Test desktop and landscape, a locked choice,
  confirmation and re-entry. No new combat formula, equipment, rank upgrades,
  general respec, shared point currency or claim of parity.

#### Local result

- [x] Core, protocol, server and web now offer five actions alongside the
      27 passive pairs. A fighter can learn one. The 59 entries include
      repeated effects. The new IDs require a coordinated server and web
      release. Older readers cannot load the new choices. No migration.
- [x] 443 focused tests passed in 61 files. Coverage includes all five
      equipment mappings, an ineligible fighter, a non-leader, duplicate
      learning, retry, V5 exclusion, NPC and rank checks, a private order
      and a single practice start for brace followed by defense. Protocol
      and core builds, server typecheck, web build, focused ESLint and
      Prettier passed. Vite still warns about large chunks. Testkit
      typecheck fails on seven existing calls in company-supplies.spec.test.ts
      whose shop lacks herbalistMedicalUnits and chapelCashQ.
- [x] PostgreSQL 15 passed two company route checks and four V6 hunts.
      The Wolf Trail variant learned aimed shot via ChoosePerk, read it
      back, joined the battle, fired at a legal target, reopened the
      database connection, replayed and retried the command, finished
      the fight and checked archery practice. The other three scenarios
      exercised ordinary orders. See output/techniques/{routes,hunts}.log.
- [x] [Chrome capture](../engineering/evidence/advancement-20261218/desktop.png)
      and local fixtures in output/advancement/ and output/techniques/.
      All 59 icons and details fit at 1360 × 780 and 844 × 390. Checked
      two separate learned choices, incompatible gear, locked alternatives
      and the submitted learning request with a stubbed response. A two-cell
      battle fixture required target inspection before armor pressure and
      sent the selected target ID. Both dock sizes fit.
- [ ] Full browser campaign through server restart and SQL journeys for
      the other four techniques NOT_RUN. Player preferences, pacing,
      balance and parity NOT_MEASURED. Next compare a mobile archer and
      a stationary archer on open ground and behind cover, then test
      whether a second technique creates a useful combination without
      making the first choice automatic.

### Know the cost of the first company

**20 December · over `abc99421`.** New captain in Северный Двор, traces
3–6, 21 and 29. At 1280 × 720 the offer lists each hire's gear but leaves
out the captain's. Neither the quote nor the confirmation mentions wages.
At 844 × 390 the selected form is 783 px high. The hiring terms and action
are below the first screen. Let a player compare one hire with two and
recognise what to equip before leaving for work.

- Use the issued profile behind [opening](../../packages/game-core/src/company/opening.ts)
  for the founder's gear and the rate per paid member. Send these as optional
  `startingAssets.leaderGearIds` and `startingAssets.dailyWageMilli` in the
  opening response. Keep money exact. The founder earns no wage. Only the
  signing fee comes out of the starting treasury. Payroll still owns accrual,
  allocation, payment and due dates.
- CompanyOpening shows the captain's kit, fee, remaining purse, total daily
  wages and provisions for the selection. Explain that each fighter needs to
  put the gear on. Show the shield pair's defence bonus and spear reach
  only for a matching offered kit. Describe the healer's existing training
  without promising a skill roll or a successful treatment.
  Keep the existing origin, family, names and portraits.
  Keep the same form, tab order, selection limit and leadership hint on
  short landscape screens. Show the decision and action together. Allow
  scrolling with larger text, longer translations or a refusal.
- On renewal compare the offered rate and founder's kit as well as the
  existing terms. In Chrome a changed quote with the same option ID
  asked the player to reload and lose both names. Refuse changes before
  issuing a creation command. Replace the offer in place, keep both names,
  clear the prior selection and require a new choice. Never
  invent absent legacy terms, reprice a pending save, send extra command
  fields or change old receipts, combat, RNG or the starting balance.
- A dropped response after a real HTTP 201 showed “Failed to fetch”.
  Tell the player when terms could not be checked before sending, or
  when the save remains unconfirmed after sending. Replay the same
  request only for the same account. Verify a fresh read of the company.
- Exercise one hire, two, deselection, keyboard entry, refreshed terms,
  a pending retry and old responses. Compare the saved gear, purse and
  wage agreements in PostgreSQL. In Chrome try the first equipment action,
  look for a local job and return to the same company after restart.
  Keep developer-guided use separate from an unaided pilot.

**Local check · Chrome 159, Dex and isolated PostgreSQL.** Compared
[one hire](../engineering/evidence/first-job-20261220/hire-one.jpg)
and [two](../engineering/evidence/first-job-20261220/hire-two.jpg).
Keyboard selection, removal and the third-choice limit worked. At 844 ×
390 and [667 × 375](../engineering/evidence/first-job-20261220/hire-mini.jpg)
the button ended at y=360 and 361 respectively. The final hint wraps at 667. No portrait flow. Changing the rate or kit in the renewal response
cleared the choice and kept both names. A malformed rate also sent no
command. Dropped both companies' successful creation replies after commit.
Each [retry](../engineering/evidence/first-job-20261220/hire-retry.jpg)
sent the same bytes and charged each hire once. See [the agreed sums](WP-02.3.md#check-the-agreement-after-hiring).

30 focused tests, three PostgreSQL cases, five mocked Chrome scenarios,
types, scoped lint, format, writing checks and web build passed. Updated
the stale browser fixture to reach the current map and the strict SQL
response assertion for the new rate. The web bundle warning persists.
See [the first job](CAMPAIGN-DEPTH.md#from-the-first-purse-to-the-first-offer)
for restart evidence. Unaided comprehension NOT_MEASURED.

### From first hire to first order

**One companion or two.** Before opening a company, show how the
choice changes the purse, provisions and the captain's battle practice.
With one companion the captain cannot earn leadership through attacks.
With two, both subordinates must attack in the same battle. The captain's
own attacks do not count. Give the smaller company a way forward through
inn recruitment without promising an available hire. Direct new captains
to the [equipment shortcut](CAMPAIGN-DEPTH.md#from-the-first-purse-to-the-first-offer).
Check selection, deselection and a restored attempt against the existing
quote. Keep server names, fees, training, practice and command payloads.
At 1280 × 720 the one-companion quote split 850 from its unit in
the middle of a paragraph. Align the cost, balance and days across
both selections. Keep the advice separate, announce changes politely
and do not quote a fresh selection during a saved creation retry.

**20 December · Chrome 159.** Compare [one hire](../engineering/evidence/first-job-20261220/duo-one-final.jpg)
with [two](../engineering/evidence/first-job-20261220/duo-two-final.jpg).
Toggling the second checkbox changed signing cost 50 → 100, purse
850 → 800 and food 15 → 10 days. Чёрные дрозды started with Данила and
Kest, 28 whole rations and two opened. Речные вороны started with Мирон,
Mora and Kest, 27 whole and three opened. The inn at Каменный Брод offered
unarmed hires at 50 plus 10 per day. No additional hire was made.
The mounted opening check covers deselection and a pending retry. The
leadership explanation was checked against the practice rule. Learning
from this copy without help remains NOT_MEASURED.

On a fresh local campaign all three starting members had names but no
portraits or figures in development. The battle queue can already identify
them. The earlier six-person fixture used named hires with explicit skins.
Switching from Mora to Rell before touching any icon also left him looking
at a spear order that he could not use with his shield.

- [x] At creation show each offered companion's battle portrait and the
      captain's founder portrait with the existing names, terms and kit.
      Compare one and two companions. Check a full selection, deselection,
      required fields, keyboard, small landscape and submit. Keep the
      server's opening options, retry and save path. Do not invent personal
      histories or change issued names, items, hiring fees or origin.
- [x] Share the existing battle identity rule across CompanyOpening,
      CompanyPanel, DevelopmentSheet and the encounter. An explicit known
      appearance wins. Otherwise use the known sex, original founder and
      stable ID with the existing ordered pools. Preserve the founder after
      succession. Without enough information retain text. Keep owner-only
      knowledge, the friendly crop, equipment-specific figure and one
      selection target per fighter. Check reload and compare with combat.
- [x] On first open and before deliberate inspection, suggest an offered
      technique usable with this fighter's kit. After an explicit inspection
      keep the same node across fighters for comparison. Explain permanent
      technique availability in the roster when the server offers one.
      Preserve passive forks, legacy blade choices, unknown equipment,
      refusal and exact retry. Switching or inspecting spends nothing.
      Confirm one technique and attempt its order in a real hunt.

The server owns observed choices and combat
orders. Re-read its summary after reconnect. Test unmarked starting fighters,
named recruits and missing observations in components, then check the
ordinary creation, equipment, development and hunt path in Chrome.

At entry explain the first and returning visits before leaving for sign-in.
Only the configured identity provider handles access. Avoid promising
self-registration or an endless session. Use the same portraits on the
departure review. A new offer after expiry may have different IDs. If a
selected face or kit changed, display the renewed choices before submitting,
retain the names and let the captain confirm again. Replays of pending
creation must keep their exact original body.

**Correction after live creation review.** On the second account Rell
and Kest both had the W05 archer face. Distinct random IDs can select
the same portrait. Neither had a bow. Extend the web-only plan for new
companies. The server issues candidate IDs scoped to the random company
ID and a versioned template key, using the existing recruit ID algorithm.
Derive a cosmetic appearance from those IDs for the opening and observed
members only. Use W01S for the shield bearer, W04F for the spearfighter
and W15 for the medic with a raider weapon. Each has all six loadouts.
The founder stays W01. IDs never grant membership or authorize an order.
Keep the issued evidence, expiry and retry checks. The protocol adds
an optional appearance. No new query, stored field, RNG or combat rule.
Old IDs retain their battle faces, even where an old pair shares a face.
Check identity across companies, old and pending offers, owner readback,
two simultaneous candidates, inventory changes and server restart.

On desktop the captain's original canvas left him half as tall as Kest.
Frame the figure with the measured visible bounds, preserving aspect ratio,
boots and weapon tips. Prefer the actual ink drawing for a native kit that
has no separate ready frame. Compare the three starting roles and founder.

**Local result, 2026-12-19, over f7a3cad6.** Chrome 159 with a fresh
Dex account in an isolated database. At 1440 × 900 the keyboard selection
changed from one companion (850 crowns, 15 days) to two (800, 10 days).
The third checkbox was disabled until one was cleared. Checked opening
at 740 × 360 and development at 844 × 390. No horizontal opening overflow.
[Борис hired Rell and Kest](../engineering/evidence/first-company-20261219/duo.jpg).
The company had 800 crowns, 27 whole rations and three opened ones.
The first test run found that three native kits had no separate ready
frame. The shared resolver now uses their ink drawings.

[Learned order](../engineering/evidence/first-company-20261219/new-chosen.jpg)
and [Rell's first turn](../engineering/evidence/first-company-20261219/sally-5-before.jpg)
show the same face and shield. At «Волки у овчарни» the queue and field
used W01, W01S and W15. After seven orders all three withdrew. One wolf
hit Борис for 4 health and 18 armor. Kest and Борис spent 8 stamina each.
Rell spent 12 on «Упор щитом» and 8 moving, returned with 80 stamina
and gained defense practice. No payout. This run used the new IDs.
The earlier Каменные лисы run exposed the original blank figures.

149 focused tests in nine suites, seven PostgreSQL cases (creation,
recruitment, sign-in), web and server types, scoped lint and web build
passed. The main bundle still triggers a size warning. Local logs and
captures in `output/vitals/`. Full suite NOT_RUN. Unaided understanding
and balance NOT_MEASURED. Old saves can share a face.

**Rest after withdrawal.** Assigned Борис to rest at 96 health, restarted
the API and web server, reopened «Отряд» after the return report and
observed 98 health with the assignment still active. At 100 health and
100 stamina «Вернуть в строй» returned him to duty. Kest and Rell stayed
at 92 and 80 stamina. No bandage or physician was needed. Captures
`rest-start`, `rest-restart`, `rest-finished` and `rest-return`.

### Replacing a fallen companion

At Каменный Брод after the second wolf fight, Василиса had a portrait
but Ратко did not. The price was repeated above the offers and the
physician's button was below the visible panel. At the tavern or camp,
show the same face during recruitment, in reserve and after joining.
Project the viewed recruit's existing sex alongside their ID and optional
art. Reuse CompanyPortrait with the same fallback as battle. Keep older
offers with no known identity text-only. Preserve explicit profiles and
every previously issued ID. No new portraits, changes to cost, rights,
commands, inventory, saves or world supply of recruits.

Show actual per-person terms once and explain that equipment comes
separately. After acceptance name the control for joining. Hiring, joining
and equipping stay separate. Check a physician and a named spearfighter,
the pending hire after a lost reply, one charge, roster and departure
view. A closed offer must never issue an additional hire on retry.

The location refresh after hiring Ратко removed the confirmation. Derive
the next step from the owner's refreshed roster. List only available
local reserves the server allows to join now. Remove the hint on joining,
when full or out of contact. An uncertain command takes priority. Keep
an empty camp hidden when there is no action. Recheck after remount.

Local Chrome, 19–20 Dec on top of `953cbaec`. After the two family
payments, Соловьи hired [Ратко and Василиса](../engineering/evidence/first-company-20261219/tavern-new.jpg)
in turn. The purse went from 799.18 to 749.18 to 699.18 crowns.
The [last offer](../engineering/evidence/first-company-20261219/vasilisa-hired.jpg)
disappeared and the [roster](../engineering/evidence/first-company-20261219/vasilisa-reserve.jpg)
still offered the separate join. On joining, the hint cleared and the two
appeared unarmed before departure. The current fallback gives Ратко the
same W01S portrait as the fallen Rell. Names remain necessary. The buyer
at the bazaar offers no replacement weapons. Check salvage on return.
83 focused checks, four PostgreSQL cases, scoped lint, types and builds
passed. The lost hire reply used a simulated network failure.

## Recognise the survivor before learning a technique

**20 December · over `4a66e007`.** After earning «Живучая», Mora lost
the nickname on opening development. Her spear also made her figure
about 155 pixels high beside the captain's 264 at 1280 × 720. The sheet
fit the longest dimension of each drawing to its column. There was no
health or wound count to connect this decision to the fight.

- In the existing company sheet show the selected fighter's known
  nickname, health and conditions beside the gear and stamina. Use only
  that character's observation and the shared condition count. Never
  translate missing health into zero. Keep the compact portrait button,
  with the full roster name available on hover, to assistive technology
  and in pending feedback.
- Size standing art by measured body height. Fit the full stance and
  weapon inside the frame without distortion. Reserve the same ground
  line when switching people. Preserve the battle portrait and owned art.
- Check switching between sword and spear, injured and healthy, absent
  information and a return after reload. Inspect a choice, learn it
  explicitly in the QA campaign, then check it on re-entry. Keep eligibility,
  prices, character ID, retry and all progression rules unchanged.

**Chrome result.** Switched between [Мирон](../engineering/evidence/footbridge-20261220/crew-0.jpg),
Rell and [Mora](../engineering/evidence/footbridge-20261220/crew-return.jpg)
at 1280 × 720. The three SVGs ended at the same y coordinate (393 px).
The measured body height target is 14% of sheet width, subject to fitting
the entire weapon. The card and spear fit at 844 × 390 in landscape.
After confirming «Дальний укол» and reloading, Mora retained the check
mark, nickname, 54/100 and both wounds. The second character did not
inherit them. The tester then learned the same order **before** the hunt
on a different copy and [used it against the leader](M1-CAMPAIGN-BATTLE.md#what-changed-for-the-player).
The five selection tests include empty observations, restrictions,
conditional bonuses and retry. A physical phone and every equipment
combination are NOT_RUN.
