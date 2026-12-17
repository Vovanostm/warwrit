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
