# Warwrit beta implementation handoff

**17 December 2026 · Local implementation branch · Continue stage 2.**
The [roadmap](ROADMAP.md) leads to the [plan and definitions of done](../work-packages/BETA-READINESS.md).
Use that checklist for live status. Use [acceptance traces](BETA-TRACES.md)
for retests and the [player review](PLAYER_REVIEW_2026-12-16.md) for prior evidence.

## Start the next session

Copy this request into the implementation session when ready. It scopes the
Sol 6.2 selection to this assignment. The file itself grants no permission.

> Continue stage 2 of docs/work-packages/BETA-READINESS.md locally.
> Follow docs/engineering/NEXT_SESSION_HANDOFF.md. Use gpt-6.2-sol subagents
> for independent work on this assignment, overriding the usual Luna setting.
> Start at 2.3 with Соколы and the latest WLC-08 beta hunt evidence.
> Keep the same company through two payments. Preserve saves and
> cleanup. Keep GitHub writes, merges, deployment, automation and tester
> contact outside this request. Return the result, proof and next open task.

## Current checkout

On `codex/beta-readiness-plan` the local assembly is `7d3c102d`. The readiness
and equipment corrections are in `5cb8031a`. Check the current branch, HEAD,
tree and dirty state before editing. [Stage 1](../work-packages/BETA-READINESS.md#local-assembly--17-december)
records the source decisions. Reuse those findings unless an input changes.
Do not reapply the candidate. A direct replacement from its tree brings back
91 retired files and removes the beta plan.

Read [the hunt record](WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026).
Keep each Compose project and its volume isolated. A clean checkout's
`pnpm local:play` creates a separate world. The primary checkout has a custom
`.env`. Preserve it. Use [local setup](LOCAL_DEVELOPMENT.md) with separate
ports for any additional world.

The paid save lives in local Compose project `warwrit-beta-7d3c102d-c`.
All three projects were stopped with volumes retained. From the original
checkout, check ports 58440–58444 and the launcher settings, then run
`bash output/beta/7d3c102d/play3.sh` (local only). Use ordinary Dex, fixture
account one. Verify Соколы at Березняк, 840 crowns and «Волчья тропа»
complete before proceeding. Account one in another project is another save.
Keep the original volumes and the primary checkout's `.env` intact.

## Sol 6.2 assignments

For this assignment use [warwrit_beta_assets](../../.codex/agents/warwrit_beta_assets.toml)
for retired paths, [warwrit_beta_quests](../../.codex/agents/warwrit_beta_quests.toml)
for quest parity and [warwrit_beta_persistence](../../.codex/agents/warwrit_beta_persistence.toml)
for migrations and replay. All three are read-only. If the host loaded roles
before registration, use `agent_type="default"` and tell the reader to apply
its profile. For edits use `"worker"`. Supply `model="gpt-6.2-sol"`,
`fork_turns="none"`, explicit `reasoning_effort` and a self-contained brief
when using the generic roles. If Sol is unavailable,
continue locally and report the limitation. These effort choices are starting
recommendations. No latency or quality comparison has been measured.

| Effort            | Delegate                                                                   | Return                                                                                 |
| ----------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Medium            | A bounded comparison, reproduction or existing test run                    | Exact revision, observation, evidence path and gap                                     |
| High by default   | One playable fix, cross-package trace or independent review                | Scoped diff or counterexample, focused checks, next affected action                    |
| Xhigh selectively | An unresolved migration, ownership, receipt, replay or visibility conflict | Competing explanations, smallest discriminating test, safe recovery and remaining risk |

Use one editor at a time alongside the parent, in separate writing worktrees.
Parallelize independent reads. Keep one writer per path and one validation
owner per revision. The parent owns shared exports, schema, lockfile, status
and changelog unless explicitly reassigned. Run heavy checks serially.
See [assignment guidance](AGENT_TEAM.md#assignment-and-scheduling).

### Example delegated edit after the integrated baseline

> Checkout `<absolute worktree>`, expected HEAD `<sha>`, base `<sha>`. Verify cwd,
> branch, dirty state and applicable instructions first. Task 3.1, trace 23.
> Delegated editor, Sol 6.2 high. Own only apps/web/src/App.tsx, FirstHunt.tsx,
> first-hunt-attempt.ts and first-hunt-attempt.test.ts under that same directory.
> Remove the runtime game-core imports using the existing public contract.
> Keep old retry keys and server ownership of eligibility and rewards.
> If a public field is missing, return the exact gap to the parent.
> Run `pnpm exec vitest run apps/web/src/first-hunt-attempt.test.ts`
> and `pnpm --filter @warwrit/web typecheck` in your checkout. No shared DB,
> service launch, commit, further delegation or publication. Preserve others'
> work. Return the diff, changed paths, results and first unverified action.

Before dispatch, substitute actual paths and revisions and confirm ownership.
For later tasks use the same brief with the relevant player action, trace,
write set, resources and stopping condition. Reissue those details on follow-up.

## Integration owner's readback

Use [the continuous journey](BETA-TRACES.md#one-company-two-payments) for
recovery, wages and «Пропавший разведчик». The paid company had no treatable
wound. Record that refusal and use a separate eligible company for treatment
if needed. Stop a failed run at the first unexplained transition,
preserve the save and assign the smallest fix. Keep the two original builds'
scores separate from this result.

For task 3.1, the parent runs `pnpm check:architecture` and compares remaining
violations with the baseline. Repeat trace 23 by changing gear after readiness,
recovering at the board and giving a legal order. Check account switching,
a lost reply and «Чьи волки». Reuse unchanged focused tests.
Record the [run](BETA-TRACES.md#record-a-run), remaining blocker and next task
in the plan. A local commit closes only the demonstrated scope.

For earlier restart observations see the [dated handoff](https://github.com/Vovanostm/warwrit/blob/4a9c3af93a21170bda32556398e6c8ebbf02bde7/docs/engineering/NEXT_SESSION_HANDOFF.md)
and [M1 acceptance](WLC_08_ACCEPTANCE.md).
