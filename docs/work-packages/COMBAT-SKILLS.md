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
capture. Next verify these two cases in an ordinary saved company and compare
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
