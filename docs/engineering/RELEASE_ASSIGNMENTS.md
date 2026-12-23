# Warwrit specialist assignments

20 December 2026 · [Release plan A–I](NEXT_SESSION_HANDOFF.md) · Base `eca72aff`
on `codex/beta-readiness-plan` · [Candidate and progress](NEXT_SESSION_HANDOFF.md).

## Team and handoff

The owner selected **GPT-6.2 Sol** for this decomposition. Four specialists
reviewed the plan read-only. Reuse these sessions for related questions when
available. The model choice here is scoped to this request. Follow the
[agent contract](../../AGENTS.md#orchestration) for subsequent work.

| Session            | Reasoning   | Responsibility                                                                                             |
| ------------------ | ----------- | ---------------------------------------------------------------------------------------------------------- |
| `sol_tactics`      | High        | Deployment, legal orders, encounter admission, tactical roles and AI                                       |
| `sol_campaign`     | High        | Quest gates, alternate outcomes, survivor identity and sustainable work                                    |
| `sol_presentation` | Medium      | Readable controls, field art, animation and frame measurements                                             |
| `sol_durability`   | High        | Access boundaries, exactly-once settlement, saves, recovery and capacity                                   |
| Parent             | Integration | Candidate, normal browser journey, shared files, verification schedule, commits and release recommendation |

For an edit, the parent names a delegated editor, exact paths, isolated
worktree and resources under [team guidance](AGENT_TEAM.md#assignment-and-scheduling).
Source names below identify where to start reading. Shared protocol,
exports, migrations, `App.tsx`, `GameShell.tsx` and status documents remain
with the parent unless explicitly assigned. One writer per path, at most
two active writing worktrees including the parent.

## First dispatch

A1 and A2 closed on `f1e951fd`. Preserve the archived losses and the
[two-payment save](../work-packages/BETA-READINESS.md#candidate-f1e951fd--20-december-2026).
Use a copy for further jobs. D1 is blocked on the offline recovery rule.
Continue C1 and the live D2 co-op checks independently.

| ID · lead         | Start after             | Deliverable and stopping check                                                                                                                                                                                                                                                                                                                              |
| ----------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 · tactics      | Pending diff identified | Review [repeat slots](../../packages/game-core/src/world/hunts.ts), [fixture](../../packages/game-core/src/world/hunt-terrain.test.ts) and [admission](../../apps/server/src/encounters/admission.ts). Finish the 1–3 allies × 3–4 wolves matrix. Account for all nine slots, first attempts and both old replays. Flag any opening with no legal response. |
| A2 · parent       | A1                      | Own the disposable loss copy and night browser. [Replay the rematch through the contract](../work-packages/M1-CAMPAIGN-BATTLE.md#leave-room-to-act-at-the-sheepfold), brace when legal, try to withdraw, reload and inspect consequences. Give presentation the capture. Resolve or isolate the change, then freeze SHA, tree, schema, content and ruleset. |
| B1 · durability   | A2                      | With separate browser identities check [sign-in](ID01-IDENTITY.md), cancelled or expired access, recovery and switching companies. Hand off a verified owner session through the normal UI. Report any missing external provider decision separately.                                                                                                       |
| B2 · parent       | A2 and working local B1 | Own the [two-payment run](BETA-TRACES.md#one-company-two-payments). Use a fresh world and natural time. Give campaign the two job results and durability the custody, payment and restart checkpoints. Check refusal, defeat and succession or terminal loss on a separate save.                                                                            |
| C1 · campaign     | A2                      | Take the four remaining job groups below in dependency order. Begin with the mill and the wolf fork. Keep each alternate ending isolated. Stop the affected branch at its first unexplained transition.                                                                                                                                                     |
| C2 · presentation | A2, then B2 captures    | Reuse the night rematch and open hunt. Check `EncounterPanel.tsx`, `BattleView.tsx` and `EncounterCommandDesk.tsx` against [combat traces](BETA-TRACES.md#combat-sequence). Fill only missing directions, reduced motion and viewport cases. Report any hidden control or incorrect target with a frame.                                                    |
| C3 · tactics      | B2 crossing             | Use two observers on a separate crossing. Verify fog, stop, divert, loss of sight, expiry and restart against `world/road-sightings.ts` and `FreeMovementPanel.tsx`. Hand unresolved contact behavior to F1.                                                                                                                                                |

## One owner for each of the 29 jobs

Numbers below are [current catalogue numbers](../wiki/economy-quests/available.md),
distinct from acceptance trace IDs. Record issuer, prerequisite, action,
payment or refusal, saved change after return and next offer in
[M1 quests](../work-packages/M1-QUESTS.md). Use a second account for private
knowledge and separate worlds for mutually exclusive outcomes.

| Owner · group                     | Job numbers                        | Decisive check                                                                                                                                                                                                                                                              |
| --------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parent B2 · first return          | 16, 08                             | Present the wolf proof, pay and care for survivors, restore Ивашка in custody, deliver once and restart. Reuse the [scout case](../../apps/server/src/contracts/ordinary.lost-scout.integration.test.ts).                                                                   |
| Campaign C1a · mill and story     | 04, 05, 06, 09, 10, 11             | Open 05 during 04. Require both rescue clues and the dead beast before release. Deliver Сенька, cross dawn, then compare accusation and late-visitor outcomes. Check 11 scenes. Separate 09 victory for 10 from redemption for 11. Try both descents.                       |
| Campaign C1b · decisions          | 02, 03, 12, 18, 19, 20, 26         | Compare both endings of 02, 03, 12 and 19. Check 18 before 19 and accept 20 before exile on the affected branch. On 03 compare the private guide with payment. Cross 7,000 ticks after redemption and restart. Expect one public raid unlocking 26 only on the paid branch. |
| Campaign C1c · investigations     | 01, 07, 13, 14, 15                 | Check 01 expiry and both generated variants of 14 and 15. Distinguish the two trail reports by observer, issuer and destination.                                                                                                                                            |
| Campaign C1d · combat and freight | 17, 21, 22, 23, 24, 25, 27, 28, 29 | Check 21→27, 22→28 and 23→29 only after trophy redemption. Reuse A2 for 23 where applicable. Verify 17 separately. Carry 24 outbound and 25 back with independent payments.                                                                                                 |

## Safety, pilot and release

| ID · lead         | Start after                | Exclusive resource and acceptance                                                                                                                                                                                                      |
| ----------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 · durability   | A2 and working B route     | An immutable populated 0025 backup and two disposable databases. Upgrade, restore and compare before time advances. Issue a normal command and restart. Verify retained V6 and current V7 replays, recovery time and safe repair.      |
| D2 · durability   | B2                         | A separate co-op world and two browser profiles. Reconnect during a new V7 hunt, reject foreign and stale orders, drop a successful reply and race claims. Require one settlement and private knowledge intact.                        |
| D3 · presentation | B2                         | Dedicated production MacBook Chrome session. Measure active atlas, place, night battle, result and re-entry. Run 36 figures separately against the 60 FPS target. Keep editor evidence separate.                                       |
| D4 · durability   | D1–D2                      | Isolated 2-core/4 GB equivalent target and external load generator. Verify production isolation, readiness recovery and cohort load. Report measured safe concurrency and the first bottleneck.                                        |
| E · parent        | B, named C scope and D1–D4 | Present [hold or pilot](../work-packages/BETA-READINESS.md#8-decide-and-run-the-closed-test) to the owner. After authorization observe 3–5 invitees including a co-op pair, with a second session. Record stops and voluntary returns. |

## Follow-up assignments

Use [the campaign source map](../work-packages/CAMPAIGN-DEPTH.md#implementation-handoff)
and the [release criteria](NEXT_SESSION_HANDOFF.md). Pick the earliest weak
decision observed in play. These are design and implementation assignments
for later dispatch. No new game rule is approved here.

| ID · lead     | Dependency                            | Return to parent                                                                                                                                                                                                       |
| ------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1 · tactics  | C3                                    | Compare quiet travel, avoidance and intervention. Resolve pursuit, escape, durable group identity, offline exposure and simultaneous arrivals before enabling contact. Prove one admission and the right resume point. |
| F2 · tactics  | B2 and C2                             | Compare four weapons on open and narrow fields. Give a useful turn and counterexample for each. Decide eligibility, exclusivity and old-save treatment before prototyping a second technique.                          |
| F3 · tactics  | F1 and F2                             | Campaign supplies the clue and objective. Tactics owns the response. Presentation verifies the tell, impact and log. Keep the change only if it alters preparation or play.                                            |
| F4 · campaign | B2                                    | Follow a witnessed deed through injury, care, wages and succession. Show a costly decision on return and what a second company can actually know.                                                                      |
| F5 · campaign | B2 plus second observer               | Exhaust local work, trace a funded replacement job and demonstrate that a late arrival can earn money without reusing a claim.                                                                                         |
| G · campaign  | F4 and F5                             | Compare service and hunting on days 30, 60 and 100. Include failed companies and separate simulated survival from real returns.                                                                                        |
| H · campaign  | G and approved crisis rules           | Exercise war between duchies, alternate settlements, disrupted work and rebuilding. Durability checks one lawful change of control across restart, including absent and late companies.                                |
| I · parent    | Full M1, accepted follow-ups, G and H | Recheck affected journeys on the final candidate and rehearse 10–20 simultaneous invitees. Report remaining risks, comparison evidence and a recommendation for the owner's decision.                                  |

## Dispatch format

Send one row at a time to the relevant specialist. Reuse prior results on
unchanged inputs. Run heavy checks serially. Give each check one owner and
keep logs in `output/beta/<revision>/<run>/`.

```text
Task and acceptance row / checkout / expected HEAD and base / pending changes
Read-only or delegated editor / exact paths / isolated resources / time limit
Player action and expected saved result / existing fixture or functional check
Stop at acceptance or first blocker. Return diff if assigned, evidence, gap and next owner.
```

The parent records the [result once](BETA-TRACES.md#record-a-run). Mark missing
runs and measurements explicitly. No external contact, deployment, paid
provisioning or automation is authorized by this queue.
