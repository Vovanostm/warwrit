# Closed beta acceptance traces

Use the [eight-stage checklist](../work-packages/BETA-READINESS.md) for task
status and the [16 December review](PLAYER_REVIEW_2026-12-16.md#acceptance-scorecard)
for the original question and the full 5/5 test for each row.
The review scored checkout A (`bbe34af5`, 49/150)
and campaign B (`ecd85e7b`, 77/150) on separate saves. The
[integrated run](../work-packages/BETA-READINESS.md#candidate-f1e951fd--20-december-2026)
records partial retests. Unlisted checks remain `NOT_RUN`.
Baseline filenames refer to the original
local `output/review/` captures, with `.jpg` omitted. Source-only and
unobserved cases are marked explicitly. The tracked review preserves the
findings when captures are unavailable.

## From finding to retest

The first task in each row owns the result. Supporting tasks cover integration,
failure or observation. The final column specifies the evidence that would
change the assessment. Record failures as well as improvements.

| #   | Baseline A/B | Task               | Starting evidence              | Retest and retain                                                                                                                                            |
| --- | ------------ | ------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | 1/1          | 5.1, 8.2           | entry, dex                     | Follow a valid invitation and an expired one through recovery. Record where access comes from and the first screen a user without credentials can reach.     |
| 2   | 3/3          | 5.1, 6.4           | retry, resume                  | Fail, cancel, retry and switch identities. Verify the same owner resumes and a different owner sees no prior company.                                        |
| 3   | 2/4          | 5.2, 2.1           | base-new, new                  | Compare one hire with two. Check the predicted role, cash and days fed against the opened company.                                                           |
| 4   | 1/2          | 5.2, 8.3           | map                            | Observe one guided and one skipped start. Record the first useful action, help required and ability to continue after reload.                                |
| 5   | 2/3          | 5.2, 2.1           | gear, hunt-equipped            | Try incomplete and complete kits. Show the difference between carried, worn and usable after reconnect.                                                      |
| 6   | 1/1          | 5.2, 5.13          | gear-reject, road2             | Try to equip on the move, then at a legal stop. Capture unchanged gear, actionable explanation and successful retry with no obsolete warning.                |
| 7   | 2/3          | 5.3, 5.10          | place, bag-terms               | Open the second lead on a crowded board. Verify the intended issuer, terms and correct accepted job.                                                         |
| 8   | 2/3          | 5.3, 2.3           | bag-steps, afterC              | Resume mid-delivery. Track one objective through custody, a branch and handover. Verify the completed branch cannot be paid twice.                           |
| 9   | 0/1          | 5.10, 5.3          | story, again                   | Compare before rescue, after delivery, eligible time and a late observer. Check the locked explanation and persistence of both story outcomes.               |
| 10  | 2/4          | 5.10, 5.11         | choice, scout-paid, wolf-saved | Record playable results for 14 ordinary quests, five hunts and one story. Pair the four dilemmas on separate saves and compare later effects.                |
| 11  | 3/3          | 5.4, 4.1           | scout-path, bridge-open        | Repeat the scout crossing from startup fog. Record first legal waypoint, rejected orders by reason, help and actual arrival.                                 |
| 12  | 3/4          | 5.4, 6.2           | stop, resume                   | Divert mid-leg, stop and reconnect. Compare position, current destination, elapsed time and costs at both zoom levels.                                       |
| 13  | 1/1          | 5.14, 5.7          | road, late                     | Compare quiet, avoidance and intervention trips on the same road. Keep elapsed time, idle stretches, decisions and stated reasons for detours.               |
| 14  | 0/0          | 5.9, 5.8           | No roadside decision observed  | Capture two approved situations outside towns. Compare ignoring one with intervening in another and revisiting the site.                                     |
| 15  | 2/2          | 5.8, 5.7           | local-threats, boardB          | Separate sighting from contact. Compare approach, escape, lost sight and a blocked crossing using two observers.                                             |
| 16  | 0/0          | Deferred beyond M1 | No convoy observed             | M1 keeps traders stationary. If scope changes, specify origin, cargo, escort, loss and arrival before testing a supply change.                               |
| 17  | 1/1          | 5.9                | Ambient wildlife in source     | Distinguish decoration from an actual tracked animal. Show what the player can infer, choose and observe under approved rules. Leave undefined rewards open. |
| 18  | 1/1          | 5.9, 5.10          | Mill beast in source           | Contrast the same site by day and night. Show the clue, preparation, real encounter, lawful proof and aftermath independently of the rescue.                 |
| 19  | 1/3          | 6.1, 5.7           | wolf-terms, mill               | Accept or decline help in two clients. Compare public completion, private clues and control of each party after disconnect.                                  |
| 20  | 4/4          | 2.2, 6.2           | rewardA, rewardB, bag-paid     | Trace proof pickup through one handover. Race two claimants and retry after a lost reply. Reconcile every payer and receiver.                                |
| 21  | 2/4          | 5.12, 2.3          | buy, payday, settled           | Reconcile stock, whole and open rations, debt and cash. Try a remote wallet, local settlement, shortage and recovery.                                        |
| 22  | 1/4          | 5.12               | training1, training3           | Compare stopping and completing a course, fee and skill after reload, then demonstrate the learned benefit in play.                                          |
| 23  | 3/3          | 5.5, 3.1           | wolf-square, fightB            | Change equipment after readiness. Recover through the board and identify the first owned turn and a legal order.                                             |
| 24  | 2/3          | 5.5, 7.1           | fightA, fightB2                | Capture opening, enemy turn, return and exits at both viewports. Verify selection and legibility of all six actors without moving the camera.                |
| 25  | 3/3          | 5.5, 2.4           | manualA, fightB2               | Complete a manual fight. Compare two strategies and a legal withdrawal, with costs, positions, survivors and proof eligibility.                              |
| 26  | 1/4          | 5.6, 3.4           | hitA, hit                      | Match wind-up, contact, reaction and result to one committed action. Include each legal hit type, lethal outcome and reduced motion.                         |
| 27  | 1/3          | 5.6, 3.4           | hit, reverse                   | Record six directions for both sides, a target switch and movement. Keep contact frames and recovery poses.                                                  |
| 28  | 0/3          | 5.6, 6.1           | manualA, fightB3               | Reconcile visible events with armor, health and casualties through reconnect. Record any missing, duplicated or private entry.                               |
| 29  | 2/3          | 2.4, 5.6, 5.12     | loss, aftermath, rested        | Follow a casualty, proof and equipment through release. Verify eligible care, refusal and safe continuation or an explained terminal outcome.                |
| 30  | 2/3          | 8.3, 8.4           | restartB, scout-save           | Observe next-day re-entry without prompting the next action. Record recalled consequences, next job, voluntary returns and reasons for stopping.             |

## Run the journeys

### One company, two payments

Keep the same company, world and build through these checkpoints. Use normal
login and player controls. Keep the company free to choose its route. Run
assisted cases separately, including QA time, co-op and intentional failures.

| Checkpoint | Player action                                                             | Saved facts to compare before and after                                                                              |
| ---------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Start      | Recruit, equip, shop and leave Северный Двор                              | Company, roster, kit custody, stock, purses, rations, debt, destination and game time                                |
| Hunt       | At Березняк accept «Волчья тропа», ready, fight and collect               | Actor authority, legal orders, outcome, survivors, practice and single proof source. Collection alone earns no cash. |
| Pay        | Present proof, then reload                                                | Quoted reward, payer debit, recipient credit, consumed claim and closed board entry                                  |
| Recover    | Locate wallet, treat eligible wounds, rest, pay due wages                 | Health scale, time, available supplies, obligations due versus accrued, reserve and actual wallet transfers          |
| Rescue     | Accept «Пропавший разведчик», scout the crossing, find Ивашка and restart | Route knowledge, current location, custody of the wounded scout and next action restored without a second pickup     |
| Return     | Deliver to Гордей, restart and choose the next job                        | Scout released once, lawful payment once, people and balances retained, next viable offer                            |

Calculate closing treasury from opening treasury plus actual credits less actual
debits. Track company cash, personal wallets and outstanding obligations
separately. A reservation is not a second payment. The observed 80-crown
bounties and 19.92 payroll are examples. Use the actual fixed terms and clock
of the run. For an exact retry compare the original receipt and unchanged
economic effects, allowing legitimate elapsed-time accrual.

### Road and visibility

Use two isolated browser profiles in the same world. Start one company near
the crossing and the other outside sight. Observe selected heading, movement,
sighting, last-known position and release from any encounter. Compare visible
map, authorized HTTP view and realtime changes for each company. Hidden groups
must be absent from the recipient's data. An old sighting must not silently
follow the target. Closing one tab must leave the other world running.

For a quiet road distinguish no eligible traffic, legitimate concealment and a
missing visible update using isolated server evidence. Compare ordinary trips
on equivalent starts with the same route, time of day and party condition.
Record decisions per leg and the longest interval with nothing useful to do.
Exclude deliberate pauses and report skipped observations. Preserve negatives.

### Combat sequence

For each of six neighboring hex directions, place the attacker on each side in
turn. Record attacker, target, their committed cells, displayed orientation at
contact, impact location, target response and recovery. Compare the direction
on screen after camera projection. Include both a nearby and a reach attack,
movement before striking and switching targets. Cover legal miss, mitigation,
lethal hit and any supported counter without inventing combat outcomes.

Use reproducible renderer fixtures to cover rare poses. Separately capture an
ordinary manual hunt and a reconnect. Align input, accepted revision, public
event, visible frame, health and log entry. One strike must have one visible
result. A late snapshot may restore the outcome without replaying a duplicate
hit. Store a short clip with frame offsets for each mismatch. Verify reduced
motion preserves direction, target and result. A lab pass covers only its pose.

### Failure and release evidence

| Tasks   | Evidence to compare                                                                                             | Stop or reopen when                                                              |
| ------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1.1–1.3 | Base and candidate revisions, selected tree, schema, content and replay versions, first login and restart       | Missing migration, lost quest or incompatible retained save                      |
| 3.1–3.4 | Dependency diagnostics by file, retained assertions, old replay and same public action before and after         | Forbidden dependency remains, changed rules or a lost motion cue                 |
| 4.1–4.4 | Last consumer, removal revision, cold load, first use, fallback and shipped asset requests                      | Missing scene, broken editor, lost compatibility or an unexplained regression    |
| 6.1–6.2 | Two profiles, original and repeated receipt, snapshots before interruption and after reconnect                  | Unauthorized action, private detail disclosed, partial commit or double effect   |
| 6.3–6.4 | Restored copy versus frozen source, first command after restart, dependency outage and production access checks | Restore mismatch, unavailable recovery path or development access in production  |
| 7.1–7.3 | Same release build, device frame intervals, active cohort, resource use, recovery duration and named operator   | Device budget missed, capacity exceeded or no rehearsed way to pause and recover |
| 8.1–8.4 | Owner decision, allowed cohort, actual starts, completions, assistance and voluntary returns                    | Critical failure during the pilot or a change beyond the authorized scope        |

## Record a run

Keep the durable summary in the owning work package or
[WLC-08](WLC_08_ACCEPTANCE.md). Put raw local evidence under
`output/beta/<revision>/<run>/`. Use existing browser captures, focused test
output and sanitized server records. Retain the minimum evidence needed to
reproduce the result. Exclude credentials, cookies, personal data and saves.

```text
Task / scorecard rows / owner / observed date
Build SHA and tree / schema / content / replay / device and viewport
Run alias / company alias / start condition / normal or QA time / assistance
Action → expected → observed → state after reload or restart
Observed revision / receipt alias / frame offset / before and after values
Source / SQL / runtime / visual / human evidence and relative paths
PASS, FAIL or NOT_RUN per check / NOT_MEASURED per missing metric
Affected player / shortest reproduction / next fix and retest / decision
```

Record a new score only for rows with new comparable evidence. Keep A and B
unchanged. For partial runs give the covered rows and denominator. Leave
deferred work visible. The previously suggested 120/150 is advisory.
A total cannot clear data loss, a broken journey or missing release evidence.
Record the owner's authorization or hold in
[stage 8](../work-packages/BETA-READINESS.md#8-decide-and-run-the-closed-test).
