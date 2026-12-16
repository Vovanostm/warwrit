# Warwrit beta implementation handoff

**16 December 2026 · Local planning branch · Start with task 1.1.**
The [roadmap](ROADMAP.md) leads to the [plan and definitions of done](../work-packages/BETA-READINESS.md).
Use that checklist for live status. Use [acceptance traces](BETA-TRACES.md)
for retests and the [player review](PLAYER_REVIEW_2026-12-16.md) for prior evidence.

## Start the next session

Copy this request into the implementation session when ready. It scopes the
Sol 6.2 selection to this assignment. The file itself grants no permission.

> Work through stage 1 of docs/work-packages/BETA-READINESS.md locally.
> Follow docs/engineering/NEXT_SESSION_HANDOFF.md. Use gpt-6.2-sol subagents
> for independent work on this assignment, overriding the usual Luna setting.
> Start at 1.1. Reuse verified comparisons. Record the integration decision
> and run the first hunt on the assembled build if available. Preserve saves and
> cleanup. Keep GitHub writes, merges, deployment, automation and tester
> contact outside this request. Return the result, proof and next open task.

## First implementation session

The handoff was prepared on `codex/beta-readiness-plan` after `2e5e57aa`.
Check the actual revision before assigning paths. Keep unrelated work intact.
The local reference points are main `7fe4f808`, painted candidate `ecd85e7b`
and quest comparison `ea14f388`. Recompute if any ref has moved.

```sh
git status --short --branch
git rev-parse --show-toplevel HEAD 'HEAD^{tree}' main \
  codex/painted-release-candidate-20261130 \
  codex/playable-campaign-integration-20261130 \
  codex/m1-quest-reconciliation-20261130
git worktree list
git merge-base --all main codex/painted-release-candidate-20261130
git merge-base --all HEAD codex/painted-release-candidate-20261130
```

Both comparisons returned `0890cb63` here. Inspect the three deltas in
[stage 1](../work-packages/BETA-READINESS.md#1-assemble-one-candidate).
The candidate tip alone contains only the latest evidence change. A direct
tree replacement would undo December cleanup and remove the beta documents.

1. **Parent** owns integration, shared files, worktree allocation, service
   ports, databases, combined checks and local commits. Recheck writer state
   with `pnpm agent:status` when starting integration. Prepare the decision on
   shared files while the two readers work. Give each reader the checkout,
   verified revisions and a read-only assignment. Neither needs a running game.
2. **Sol reader, medium** checks which of the 91 retired paths the candidate
   still references. Distinguish runtime, packer, editor, test and historical
   references. Return the exact consumer and proposed disposition for each
   hit. The #452 evidence comparison is already recorded in stage 1.
3. **Sol reader, high** compares #450 and #455 against the
   [selected twenty](../work-packages/M1-QUESTS.md#selected-twenty--owner-decision-2026-11-13).
   For each discrepancy show quest ID, reachable entry, state owner, public
   result, saved consequence and a direct test. Account for all 20 IDs and
   the four dilemmas. Distinguish missing behavior from missing evidence.
4. **Parent** records each discrepancy in stage 1 with the source revisions,
   keep/port/defer decision, reason, affected consumer and verification result.
   Check migration order, replay compatibility and assets before choosing the build.
   An isolated candidate launch can proceed while integration is unresolved.
   A candidate-only pass leaves integrated acceptance open.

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

After the first assembled launch, play tasks 2.1–2.2 through ordinary sign-in,
equipment, «Волчья тропа», one owned order, proof, payment and reload. Compare
the credited amount with the accepted terms. Capture motion and the public log.
Then use [the continuous journey](BETA-TRACES.md#one-company-two-payments) for
recovery and the scout. Stop a failed run at the first unexplained transition,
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
