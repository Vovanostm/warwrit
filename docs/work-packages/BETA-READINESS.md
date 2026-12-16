# Warwrit closed beta readiness

**2026-12-16 · Planning complete · Candidate unaccepted · Invitations on hold**

Can a new player lead the same
company through two contracts, explain what changed and want to come back
tomorrow without a developer talking them through it?

Plan for a small, invitation-only desktop test of persistent M1. This is a
proposed test format. The owner chooses the cohort, hosting, support window
and save policy before invitations. This assignment covers the plan and local
instructions only. Publication, merges, deployment, paid resources and contact
with testers require separate authority.

**Start here.** Reconcile the painted campaign in stage 1. Play the route in
stage 2 before cutting code or assets. Fix the first broken player action in
its owning feature. Keep the rest of the company and its history intact.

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

Stages 1–2 establish a playable baseline. Stages 3–4 close specific architecture
and cleanup work against it. Stage 5 can proceed on unaffected features after
stage 2. Run stages 6–7 on the assembled build before the stage 8 decision.
A broken save, unauthorized action or duplicate settlement takes priority at
any stage.

## 1. Assemble one candidate

- [ ] **Reconcile the branches.** Recheck ancestry and changes against local
      main. Use #455 as the starting point for comparison. Its stack is
      #452 → #451 → #453 → #455, with #454 integrated. Review #451's changed
      base. The three commits unique to #452 at this snapshot touch only
      WLC-08. Compare their Defense and payout records with evidence already
      in #455 and preserve missing details once. Avoid replaying integrated PRs.
- [ ] **Protect both histories.** Compare #450 by quest ID, consequence and
      consumer before porting gaps. Preserve the December removals. Reconcile
      shared edits in the changelog and battlefield wiki. Check that the
      combined asset catalogue resolves and no retired export is required.
- [ ] **Launch from scratch.** Follow the candidate's [local setup](../engineering/LOCAL_DEVELOPMENT.md)
      using pinned Node and pnpm, isolated PostgreSQL, Dex and ports.
      `pnpm local:play` belongs to the candidate. Record the selected commit,
      schema, world, content and replay versions. Sign in normally, create a
      company, restart and reopen it. Keep a second isolated world for losses.

**Exit** — Another developer can reproduce the launch and resume their own
company without editing a database or enabling Playground.

## 2. Prove a reason to return

[Player review · 16 December](../engineering/PLAYER_REVIEW_2026-12-16.md)
records two local builds, four companies and 30 proposed acceptance checks.
Both hunts paid. The candidate also retained a rescue and a spared pack.
Next, preserve battle feedback during integration and retest the first route
with a new player. Separate saves and accelerated legs leave this stage open.

- [ ] **First departure.** From ordinary login, name a company, identify
      companions, equip them, buy provisions and find «Волчья тропа» in
      Березняк. Try an incomplete loadout and an unexplored destination.
      The player can tell how to prepare, scout and resume.
- [ ] **First settlement.** Travel, renew readiness if needed, join, give an
      owned order and finish the hunt. Pick up the proof, visit the issuer and
      compare purse, inventory and journal before and after payment. Reload and
      retry the original request. One proof changes hands and the agreed amount
      is paid once.
- [ ] **Second departure.** Treat a genuinely eligible wound with a capable
      provider, check the cost and supplies, rest and settle due wages.
      If treatment is unavailable, verify the explanation and use another
      naturally eligible company for that check. Complete «Пропавший разведчик»
      from Каменный Брод through return and handover. Restart mid-quest and
      after payment. Compare people, custody, location, balance and next action.
- [ ] **A bad outcome.** Withdraw through a legal exit or lose a fight in a
      separate world. Preserve casualties and equipment, deny unearned proof,
      then verify the lawful retry, succession or terminal state. Keep the
      failed world. Record normal time separately from authorized QA advances.

**Exit** — [Journey evidence](../engineering/WLC_08_ACCEPTANCE.md) shows one
continuous company through both settlements and re-entry, plus an honest loss
or withdrawal. Stop a failing run at the first unexplained transition and
repair that path before repeating it.

## 3. Finish the architecture around that route

Keep the [modular monolith](../architecture/0001-modular-monolith.md),
[technology baseline](../architecture/0003-m0-m1-technology-baseline.md) and
[Babylon renderer](../architecture/0006-m1-renderer-babylon.md). The server
authenticates and loads trusted facts. Pure game-core prepares the decision.
PostgreSQL commits all effects and the receipt atomically. Protocol exposes
authorized views to web and Colyseus after commit. Keep replay versions intact.

The candidate checker reports three runtime imports, four test files with
forbidden dependencies and nine source cycle paths. Several cycles involve
type-only imports. The diagnostics alone establish no runtime crash.

- [ ] **Hunt identifiers.** Remove web → game-core imports from `App.tsx`,
      `FirstHunt.tsx` and `first-hunt-attempt.ts`. Use existing public contract
      IDs from the response or a protocol identifier where a stable default is
      necessary. Keep eligibility and payment on the server. Check first hunt,
      «Чьи волки», account switching and lost-reply recovery with old request keys.
- [ ] **Tests.** Keep client checks on public DTOs. Move cross-package checks
      from `generate-battlefield`, `first-hunt-attempt`, `fighter-frame-coverage`
      and core's `economy-state.compatibility` tests to an allowed consumer
      where necessary. Preserve fixture compatibility and the original assertions.
- [ ] **Server dependencies.** Separate shared hunt state types from gear
      validation. Remove the guard service's dependency on company routes for
      its options. Keep route registration outside command execution. Verify
      ordinary hunt settlement, guard admission and deceased wage retry against
      PostgreSQL with one debit and no effect on refusal.
- [ ] **Battle presentation.** Give shared motion and event DTOs a single
      protocol owner. Separate shared unit, skin and sprite types from the
      loadout, art and presentation consumers. Verify campaign and Lab rendering,
      old replay playback and reconnect with the correct fighter appearance.

**Exit** — Run `pnpm check:architecture`, the affected package typechecks and
focused tests. Resolve these dependency violations without weakening the
checker. Compare the affected actions with stage 2. Keep the current process
and package boundaries unless a measured problem warrants a new ADR.

## 4. Remove waste safely

- [ ] **Map variants.** Trace `GameShell.tsx` selection through painted,
      continuous, legacy travel and WebGL fallback paths. Try a current world,
      an older in-flight route and unavailable WebGL. Keep every reachable
      compatibility path. Remove an alternative only after its last supported
      consumer is gone.
- [ ] **Production payload.** Inspect what ships on first login. The candidate
      records a roughly 7.84 MB minified main chunk, 1.79 MB gzip. Measure cold
      load to usable map, transferred bytes and first battle entry. Defer costly
      optional assets only where the trace shows a benefit. Compare the same
      route and device, including first use after deferral.
- [ ] **Code and assets.** Investigate findings from `pnpm check:dead-code`. Check dynamic
      paths, packers, manifests, editors, licenses, tests, saved versions and
      replay consumers. Delete confirmed orphans in reversible groups. Run
      `pnpm validate:content`, build and open affected scenes. Preserve selected
      art references, migrations, recovery refs, owner saves and evidence.
- [ ] **Workflow.** Keep one ordinary launch instruction, protected tool
      instructions and one owning page per feature. Replace contradictory active
      directions with links. Leave dated evidence in place. Record what was
      removed, why, and any measured change in shipped size or startup time.

**Exit** — No unexplained missing assets, broken saves or lost tool entry points.
Stop when remaining candidates have consumers or no demonstrated benefit.

## 5. Finish content and polish the player journey

- [ ] **Content.** In [M1 quests](M1-QUESTS.md), reconcile 14 ordinary contracts,
      five hunts and [one story mission](M1-STORY-MISSIONS.md). For each record
      entry venue, prerequisites, completion, payment or refusal, saved outcome
      and next action. Check the 11 narrative scenes, including false accusation
      and a late observer. A registered ID alone leaves the row open.
- [ ] **Choices.** Compare both endings in separate worlds for «Чьи волки»,
      «Обход, которого не было», «Грязный колодец» and «Девочка в синем платке».
      Start with the unverified native wolves bounty and delayed raid. Compare
      the spared route's actual guide time. Check delayed camp, healer, travel
      and recruitment effects after reload and from a second company's view.
- [ ] **Company.** Exercise hiring and field assignment, earned loot, transfer
      and sale, reserved wages versus overdue debt, guard entry and exit, kin
      payment and [succession](../architecture/0004-company-identity-succession-boundary.md).
      Check course interruption and completion, specialization, retraining and
      earned nickname consent or refusal. Confirm each consequence after return.
- [ ] **Clarity.** At 1280×720 and on the target Mac, follow sign-in → atlas →
      place → battle → result → journal by day and night. Check camera during
      enemy turns, return to control, visible exits, pending and refused actions,
      issuer names, wallet access and recovery instructions. Test reduced motion
      and scaled landscape. Capture affected views before and after a fix.
- [ ] **Balance.** Record elapsed time, losses, food, pay and net crowns over
      both contracts. Ask what choice felt meaningful and where the player
      stalled. Separate confusing feedback from rule or price changes. Keep
      speculative art expansion and new systems outside this pass.

**Exit** — The owner or an agreed new player can explain the goal, an order,
a consequence and their next decision without coaching. Record remaining
polish separately from defects that prevent completion.

## 6. Protect progress under failure

- [ ] **Two companies.** Accept explicit helper terms at the encounter, submit
      an owned V6 order, disconnect a browser and give another legal order after
      control returns. Compare both views. Reject foreign commands, stale grants
      and duplicate claims. Check hidden locations, personal records and private
      outcomes through UI, HTTP and realtime projections.
- [ ] **Lost response and races.** In isolated PostgreSQL, interrupt before and
      after commit, repeat the exact request and race competing proof claims.
      Expect zero partial writes and one lawful effect. Recheck the recorded
      lifecycle-revision failure and duplicate clock fixture separately.
      Trace session and movement 500s and stale atlas tiles during scout travel.
      Distinguish reproduced faults from earlier observations.
- [ ] **Durability.** Upgrade a disposable 0025 save through the selected
      ledger, then restore a fresh candidate backup into a second empty database.
      Compare with the frozen source before time advances. Sign in, issue a real
      command and restart. Verify old replays and offline time. Record restore
      duration and the last recoverable action. Rehearse a compatible rollback
      or forward repair where a downgrade would destroy data.
- [ ] **Production isolation.** Build with production settings. Confirm ordinary
      login and logout, revoked access, denied debug routes and absent QA clocks.
      Check liveness, readiness during dependency failure, recovery and sanitized
      logs. Keep development accounts and local Dex fixtures off the external service.

**Exit** — No unexplained state divergence, unauthorized access or duplicate
reward. The operator can follow the recorded restore procedure on a copy.

## 7. Rehearse the beta build

- [ ] **Device.** Follow the November 16 budget in
      `git show ea14f388:docs/work-packages/m1-next/10-desktop-performance.md`.
      Measure minimum 60 FPS on MacBook and Chrome during active atlas movement,
      settlements and battles up to 36 figures. Include night, sustained input,
      result and re-entry. Log build, viewport, DPR, frame intervals, loading,
      memory and scene teardown. Keep editor traces separate from production
      gameplay. Idle draw counts cannot establish displayed FPS.
- [ ] **Capacity.** Rehearse the proposed concurrent cohort on equivalent
      2-core/4 GB resources with load generated elsewhere. Include login bursts,
      travel, shared combat, reconnect and restart. Record command latency,
      errors, memory and DB waits. Limit invitations to demonstrated capacity.
      Capacity and acceptable recovery times remain open until measured and
      agreed. Avoid a public-scale load campaign.
- [ ] **Operations.** Name the build owner, on-call operator and feedback
      contact. Record version, configuration, backup location, restore steps,
      incident escalation and a tested way to pause admission. Agree who has
      access to reports, how long to keep them and what happens to beta saves.

**Exit** — The owner can review measured limits, rollback options, unresolved
risks and the exact invitation scope. Deployment remains a separate decision.

## 8. Decide and run the closed test

Recommended pilot after approval: three to five invited players within measured
capacity, including a co-op pair. Run one observed first session and one return
session on another day. Expand only after reviewing both.

- [ ] **Go or hold.** Review stages 1–7 on the chosen build. Hold for data loss,
      unauthorized disclosure, duplicate value, failed restore, a repeatable
      progression blocker, missing critical controls or unmet device requirements.
      Assign every lesser defect an owner and retest scenario. Record the owner's
      decision and any explicit scope change. No automatic launch.
- [ ] **Brief.** Provide access, supported device, save policy, known issues and
      a private feedback channel. Give a goal without a walkthrough. Ask for
      consent before recording. Collect build, scene, action, expected and actual
      result, time and optional redacted screenshot. Exclude credentials and saves.
- [ ] **Observe.** Count players reaching each stage from sign-in to first pay,
      second contract and return. Record the denominator, time to first meaningful
      choice, requests for help, voluntary return and why players stopped. Report
      individual failures alongside counts. A small pilot cannot predict retention.
- [ ] **Respond.** On integrity or privacy failure, pause admission, protect
      affected saves and investigate on a copy. Fix the cause and replay the
      failed path before resuming with owner approval. For usability problems,
      prioritize repeated stops and retest with a fresh player. Decide whether
      to repeat, expand or hold, with reasons and the next named fix.

**Exit** — Record the pilot result with the build, participants counted,
observed stops, return sessions, unresolved defects and the next decision.

## Planning check

Local branch `codex/beta-readiness-plan` from `7fe4f808`. The source checker
`node scripts/check-architecture.mjs` passed on the base and failed on the
exported candidate sources at `ecd85e7b` as detailed in stage 3. The first
partial export lacked referenced assets. Including those assets and map scripts
removed the spurious missing-file diagnostics. Gameplay, SQL, builds and CI
for this planning change were NOT_RUN. New performance and capacity results
are NOT_MEASURED. No game code, assets, player data or remote records changed.
