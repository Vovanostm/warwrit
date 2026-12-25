# M1 story missions — B4, 2026-10-07

## Authority and current boundary

Contract: [B4](../engineering/briefs/2026-10-07/B4-story-missions.md),
[00-common](../engineering/briefs/2026-10-07/00-common.md) and AGENTS.md.
Owner decision, 2026-10-07, verbatim **«Одобряю»**: revision 6 of
[«Кто выдал тайник»](../wiki/world/porechye.md#кто-выдал-тайник--2026-10-07)
at `874b8fc` is approved. The October 8 decision sets the proven E01
reward at 40 crowns. See [funding and earlier journeys](#d1--proven-payment).
The painted campaign retains the later false-accusation and late-visitor changes.

## First playable result

After Senka is delivered and the following night ends, a company standing
at Severny Dvor opens Kondrat's story offer from the existing place view.
It questions the three people, recognises the patched sack, compares
Senka's timing with Ulita's explanation, obtains her confession and confirms
an accusation. The journal survives reload. A proven answer and a false
accusation produce different endings in separate local test worlds.

Use the approved manuscript as the player-text source; do not rewrite it
to fit an adapter. No new mill visit, combat, herb resolution, services,
actionable follow-up contracts or extra witnesses. Existing M1 contracts,
their rewards, V1 content and B1/B3 modules remain unchanged.

## Finding the mill job from the square

After the [flour return](M1-QUESTS.md#follow-a-specific-lead) in Северный
Двор, «Наводки у Кондрата» looked like an available assignment. A click
revealed a prerequisite but left the player to find the right conversation.

- Give the closed control a short description of the story sequence.
  The story opens at dawn after the mill rescue, whoever delivered Сенька.
  The caption describes the rule. It cannot say that this company must
  have done the rescue, that it has happened, or that the story is open.
  Never show the secret or any witness's answers here.
- GameShell keeps the existing explicit check. StoryPanel may offer a
  visit to the elder on a confirmed missing prerequisite. Take the player
  to the existing mill card if visible, otherwise the venue. Close the
  story before entering so Escape returns to the square. No acceptance
  or story command. The venue still owns availability and refusals.
- In the offer, name the person to bring back alive and the house where
  Kondrat pays. Use the existing localized terms slot. Do not reveal
  findings, the threat or the rescue route in advance. Use the selected
  language for the standard offer headings, price, reward rule, active
  company, refusal and acceptance or assistance controls on that card.
- A network failure, pending answer, damaged request, dawn lock or late
  scene is a different state. Keep its existing controls and retries.
  No new request on page load. No changes to the manuscript, eligibility,
  stored evidence, payment or legacy timing. Check both locales, keyboard,
  844 × 390, reload and a second observer. Test dawn and late results in
  the mounted panel independently.
- During the return run, a panel left open at night still asked the
  rescuers to wait in daylight. Recheck a locked scene once on the
  transition to day and offer an explicit recheck for a missed dawn.
  Only the server can open the conversation. Never replay a command,
  accept a case or interrupt an active conversation as the light changes.
- Keep the square caption true for a late visitor. Inside the story, use
  the captain's wording for opening the accusation, leaving Kondrat's
  question in S07. The old button swallowed line 01 of S01 and S06.
  Keep the question beside the answer after a finding. Group repeat
  questions separately, still available under the same server guards.
  Match findings by scene and choice, since the same command moves to
  Senka and then questions him. For the two inspections without findings
  use only the answers visible in this scene. Check the grey patch, the
  repeated interview, the accusation warning and the late account.
- Returning to Kondrat from a long interview left Chrome showing unrelated
  jobs below the story. Name the witness even before the first question.
  Bring the next conversation, warning or ending into view after sending
  an answer. Keep new replies visible in the same scene. Do not steal
  focus on a clock refresh.
- «Ещё расспросим» sent CHOOSE wait, leaving the company stranded in
  S07. Send the existing RETURN for this button to resume S01 with the
  same journal. Keep the separate back action on a warning. A confirmed
  DEFER should close the offer. Preserve a lost response for exact retry.
  Put the retry beside its status above the dialogue. On receipt, show
  the payment even when the ending was already visible after reload.

**Local result, 20 December 2026.** Chrome on the working tree from
`7de577dc`, isolated PostgreSQL and Dex, QA time for travel and light.
A keyboard visit from the square reached the right offer. Checked the
[helper's terms](../engineering/evidence/mill-20261220/mill-final-ru-helper.jpg)
in landscape at 844 × 390 and the main route at 1440 × 900. English
offer text was checked, full localization remains open. See the
[two-company hunt and delivery](M1-QUESTS.md#from-frol-to-the-old-mill).

The rescuers waited through the next night. After dawn, reopening the
panel distinguished them from Соловьи. The automatic dawn recheck was
tested in a mounted panel. The rescuers obtained F01 and F06–F11.
They backed out of the [warning](../engineering/evidence/mill-20261220/kondrat-final-warning.jpg),
resumed interviews, revisited Улита and repeated the
[patch question](../engineering/evidence/mill-20261220/sack-fixed.jpg).
The journal stayed at seven. Соловьи deferred and returned later.

Chrome discarded the HTTP 200 after the rescuers confirmed E01.
Reload showed 920 crowns and an unresolved answer. A byte-identical
retry confirmed 40 crowns once. After restarting the app server the
[rescuers](../engineering/evidence/mill-20261220/rescuer-restart.jpg)
retained 920 and seven findings. [Соловьи](../engineering/evidence/mill-20261220/late-restart.jpg)
retained 789.18, both public lines and one public note. No testimony,
second reward or new job came from the late account.

181 checks passed in nine web files, including the story, contract,
hunt, locale and battle regressions. Scoped ESLint, Prettier, typecheck
and web build passed. The main bundle still exceeded 8 MB minified.
The final retry placement above the dialogue has mounted coverage only.
E02 and E03 in this run were NOT_RUN. Unaided comprehension was NOT_MEASURED.

## Read the complete false-accusation endings — 2026-11-30

At Северный Двор, investigate «Кто выдал тайник» and confirm an accusation
against Сенька or Кондрат. The final scene continues through their dispute
and Сенька’s departure. Reopen the panel after reload to read the same
ending and find its summary in the journal. Try each accusation in a
separate test world. A failed or interrupted confirmation follows the same
retry path and never creates another ending or payment.

A company that accuses Сенька hears his account of the bread trip and
retains any confession it had already heard. A different company that
visits later hears Кондрат’s public account of the outcome. Its journal
keeps its own earlier findings, and a fresh visitor starts with none of
the finishing company’s evidence. There are no further choices in the
closed mission.

The projection now emits all nine approved dialogue and narration lines for
both endings. E02’s fourth line is the existing F05 grant on confirmation
when the company has not heard the bread-trip testimony. E02’s journal
selects its existing variant by F11. E03 changes no findings. The panel
places each outcome note after the findings in the journal, so the final
action remains the last line of the scene.

The local core and mounted panel checks passed all 23 cases. They cover both
finished scenes, journal separation, the two E02 journal variants, retained
readback, and the public late view with or without its own prior findings.
Game-core and web typechecks, scoped lint and formatting passed.

The E03 browser pilot on `41fb30e8` restored a genuine completed mill
company in a disposable clone migrated through 0032. The earlier 80-crown
mill payment was saved at tick 2211, and the original light-cycle gate
was satisfied. All five ordinary story commands returned HTTP 200. The
acting company saw the warning before confirming its accusation against
Кондрат, then saw all nine E03 lines, including Сенька's voluntary
departure. Reload kept the private F01 finding, the unpaid outcome and
850 crowns. The saved story had no paid receipt, and the issuer's reserve
stayed at 80 crowns.

A separate fresh company in Северный Двор received the public `LATE` E03
projection without private findings or actions. The authenticated response
included the outcome and the first public dialogue line. The browser capture
could not find Кондрат's second approved line on this revision. See the
[late-visitor correction](#hear-both-lines-as-a-late-visitor--2026-11-30).
The native E02 ending was NOT_RUN. The pilot captured no HTTP 5xx and
stopped its browser, app listeners, PostgreSQL and Dex. The local run
record is in `output/playwright/b4-e03-native/`.

## Hear both lines as a late visitor — 2026-11-30

After one company closes the story, visit Северный Двор with another
company and reopen the story panel. Кондрат first recounts the public
outcome and then says what remains to be done. The public note is in the
journal. Previously learned facts stay with the company that learned them.
A new company can read the public outcome without starting an investigation
or taking work from the conversation. Reloading gives the same account.

The approved §L manuscript contains two unconditional public lines for
each of E01–E03. The follow-up about work is spoken dialogue. It grants
no action or finding. Both localized line IDs now project in order
before the separate journal entry.

The focused core and mounted panel checks on `fc7e1ec5` passed all 24 cases. They verify
the exact public line order for all three endings, separate journal,
Kondrat’s attribution and portrait, no available choices and no transfer
of the finisher’s facts. Core and web typechecks, scoped lint and formatting
passed. Native verification of these additional lines was NOT_RUN.

## Write set and integration

- `packages/game-core/src/story/**`, plus public exports: immutable definition,
  model, guards, preparation/reducer, private projection and validator.
- `apps/server/src/story/**`, plus minimal route registration: authenticated
  commands, reads and transactional persistence.
- A new ordered up/down migration and database table typings for story state
  and receipts; never edit a released migration or change company serialization.
- `apps/web/src/game/Story*.tsx`, minimal GameShell/App hook-up and existing
  place context; `apps/web/src/i18n/story.ru.ts` / `story.en.ts`, with one
  registration spread each in ru.ts/en.ts.
- Directly required consumer/test files are authorized by the continuation
  request; list actual paths at implementation closeout.
- This page and the B4 section of Porechye. Parent owns CHANGELOG, CURRENT_PLAN,
  wiki index/log and AGENTS; supply exact additive entries in the handoff.

## Finite data model

One mission, `sm.m1.cache-disclosure.01`, authored definition version 1.
Scene IDs retain S00–S04/S06–S08, ending IDs E01–E03 and late variants L-E01,
L-E02, L-E03. **S05 is intentionally absent.** Choice IDs are stable per
scene; catalogue keys use `story.<mission-id>.<scene-id>.<line-or-choice-id>`.
Definition IDs and version identify data, not runtime balance approval.

The serializable definition owns:

- The immutable truth: Ulita disclosed the cache for Obukh's promise;
  Obukh took the grain, retained Petrus and left the patched sack as mock
  payment; Petrus later escaped wounded. Kondrat's tax lie and Senka's
  bread-trip lie are separate. Truth is author/validator data, never sent
  as a client catalogue, hidden answer or unexplored finding.
- Scenes: place, speaker, ordered line IDs, finite conditional variants,
  choices, required known facts and destination/effect. Guards use explicit
  fact IDs and mission status, not a scripting language or executable prose.
- Findings F01–F11: kind (observation/testimony), source actor or observed
  object/place, producing choice and prerequisites. Their content is the
  approved finding table, not a second editable narrative.
- Outcomes: accused actor, whether proved, categorical consequences and
  payout eligibility. Only proven E01 pays the fixed 40 crowns.

Persisted world state owns the mission revision, definition version,
eligibility source and at most one terminal outcome. A terminal outcome
records E01/E02/E03, accused actor, `proven`, finishing company, command/source
ID and tick, plus approved public consequences. It never contains that
company's testimony or journal. No numeric reputation is added.

Persisted company state is keyed by world, mission and authenticated company:
revision, accepted status, current scene, pending accusation, personally met
actors and learned facts. Each fact retains fact ID, source, scene/choice,
command/source-event ID and learned-at tick. Historical event timing in F06/F09
is distinct from the time the company learned it. First learning is retained;
repeat dialogue neither duplicates a fact nor changes its original attribution.

A projection contains only the requesting company's journal, current visible
dialogue and available choices, plus public mission availability/outcome.
Knowing an actor's name is not meeting them. An immutable definition containing
all answers is not an acceptable substitute for that projection.

## Scenes, knowledge and outcomes

All investigation scenes use `severny-dvor-yard`. Senka's position and Ulita's
threshold are narrative panels there, not new world locations or buildings.

| Scene | Condition / meaningful action                            | Knowledge or transition                                                                                                      |
| ----- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| S00   | Rescue delivered; following night ended; world case open | Rescuer/nonrescuer line from delivery company ID; accept or defer; personally meet Kondrat, not the two people named by him. |
| S01   | Accepted; question Kondrat / ask about sacks             | Learn F01; optional tax claim F02 and receipt comparison F03 after F02.                                                      |
| S02   | Accepted; question Senka                                 | Meet Senka; F04 and optional bread question F05; wages remain a narrative promise, not a finance action.                     |
| S03   | Accepted; question Ulita                                 | Meet Ulita; staged refusal/groan/question gives F06; F01 enables sack observation F07, then her explanation F08.             |
| S04   | F08 known; return to Senka                               | F09: sack already at her door on his return day, before Petrus came home.                                                    |
| S06   | F01 and F06–F09 known                                    | Confront Ulita; F10 (Obukh left sack), then separate question for F11 (disclosure/bargain).                                  |
| S07   | Accepted; company at Kondrat                             | Offer only personally met suspects; select, warn, then separately confirm or return.                                         |
| S08   | Ulita selected without complete proof                    | Conditional argument from strongest known clue; case remains open, with no payout or consequences.                           |

Navigation permits reordered first interviews and repeated questioning under
the same guards. Leaving a panel never closes the case. Facts are awarded by
the acknowledged dialogue/inspection action, not visiting a URL or rendering
a line whose conditions are not satisfied. F02–F05 are optional false trails;
the validator must allow the proven path without them.

E01 requires **F01 + F06–F11**, personally met Ulita and explicit confirmation.
The sack alone, chronology alone or F10 without F11 cannot prove disclosure.
E02 confirms Senka: no payment, public unproved accusation, Kondrat dismisses
him after losing trust with the grain key; Senka admits the bread trip (F05)
to the finishing company if not already known. E03 confirms Kondrat: no
payment; Kondrat refuses Senka's promised wages and Senka voluntarily leaves.
Even a company knowing F11 may choose E02/E03; truth never changes.

E01 leaves Senka at the barn and ends Ulita's grain work; Ulita/Petrus remain
home privately. Public closure reports the accusation and public consequences,
not a globally exposed confession. E02/E03 never label the accused as the
established culprit. Finishing-company journal variants retain private facts.

Late entrants see L-E01/E02/E03 and prose follow-up hooks, not an Accept
button for nonexistent work. A company with an already open panel loses a
concurrent final-confirmation race to the same late entry, without another
payout or repeated dismissal. Its own prior journal stays private and retained;
a fresh company receives none of it, including sack, son or rescue findings.

## Pure preparation and validator

Preparation takes an immutable definition, world state, that company's state,
command and explicit context: company ID, authoritative stationary place,
clock tick/phase, rescue delivery source and expected revisions. No I/O,
implicit time/randomness, server import or runtime dependency in game-core.

Finite commands: accept, navigate/interview choice, select accusation, confirm
and return. Rejected commands return a code with no changed state/effects.
Prepared commands return new states and finite persistence effects, including
payout eligibility only for E01. All guards are rechecked on confirmation;
the client cannot submit facts, a proof flag, reward, truth or consequences.
Repeated identical input yields identical output; no in-place mutation.

The validator checks IDs/references, fact prerequisites, legal scenes/actors,
terminal outcomes and truth/proof consistency. It explores the **actual command
guards and effects** from the initial offered state through acceptance, including met actors,
fact subsets and confirmation, rather than merely walking destination links.
Reject unreachable declared scenes, missing/unreachable E01–E03, a proof path
without F01/F06–F11, and a wrong culprit with proven status or payout.
Seed late-entry checks from each reachable terminal world state. Collapse
repeat-dialogue cycles by finite semantic state; learned timestamps/revision
counters are not additional reachability states. No generic quest framework.

## Server and persistence boundary

The rescue prerequisite is the established SUCCESS delivery of
`ci.m1.mill-worker.01`, including delivery company and tick. Read only the
required eligibility/attribution from existing persistence; do not copy
its private evidence. Derive the end of the following night using the existing
campaign clock, not wall time, browser time or a new duration constant.

Reads and writes authenticate the company owner, world membership and actual
stationary party at Severny Dvor. A remote place preview has no story-command
authority. A request actor string, revision token or receipt ID is not identity.

Use separate story world, company and receipt tables, keyed by world/mission
and company as appropriate. One database transaction locks the authoritative
world row and company records in a consistent order, reads current clock/place,
prepares the command, and persists states/effects with revision checks. A
unique command receipt retains request identity and response. Replay matching
receipts **before stale-revision rejection**; conflicting reuse is rejected.
No failed guard, insufficient funds or failed write leaves facts, closure,
money or consequences partially applied.

Final confirmation serializes on the world mission row. The winner closes it
once; the loser receives the public late state. On E01, lock/check/debit the
approved existing issuer funds and credit the authenticated company in the
same transaction with closure/receipt/audit. The existing
`persistContractRewardPayment` credits the company but **does not debit the
issuer row**; it cannot establish conservation alone. Settle stationary upkeep
through the existing server boundary before deriving the credited company.
No refresh, retry or new company replenishes an issuer wallet.

Persist categorical story consequences with the outcome and derive story/place
presentation from them. Do not mutate the completed rescue or fabricate a
Senka party, wage transfer, destination arrival, reputation number or new
NPC schedule. Ordinary contract/finance consumers are reused only through
their existing public/server boundary, without B1/B3 changes.

## UI and text

Shortest integration: an available story entry beside existing contracts in
the physically accessible place view, opening Story panels over the current
yard art. Shared location, speaker portrait, dialogue, guarded choices,
finding journal and confirmation stay in one desktop layout. Use the existing
portrait treatment; any new portrait first needs visual ACCEPT on one sample.
Do not introduce a new art pipeline or generate a batch before that acceptance.

Server acknowledgement determines learned facts, available choices and the
terminal screen. Refresh after conflicts; failed commands keep an actionable
scene and never show a paid ending. Display the approved fixed amount visibly
before acceptance. Journal source/time are explicit;
catalogues translate line IDs, not authoritative state or invented conclusions.
Reuse the approved RU/EN player order, optional branches, confirmations and
late variants; parameters only, no concatenated sentences.

Day/night use existing place art/light. Preserve map controls, readable targets,
keyboard focus, return/Escape and remote-preview restrictions. Mobile stays
the desktop interface scaled in landscape, with no portrait/reflow scope.

### Portrait integration in the painted campaign — 2026-11-30

The player can recognize a named issuer when opening an ordinary offer in its
settlement, and recognize Kondrat, Senka and Ulita when their lines appear in
the North Yard story. Open the mill-beast offer at Tikhaya Gat to see Frol's
portrait beside his name. Opening the forest or raider hunt shows its named
issuer when the contract identifies that character. Story choices still reveal
the server's available lines and outcomes. Narration and player lines keep
their existing presentation.

In the accepted mill-beast and raider hunts, open the reward instructions to
see the target illustration. After pickup, the hunter sees the drawing beside
the proof custody readout and in the carrier's gear or the supply wagon. The
issuer conversation and proof illustrations follow the visible contract and
holdings on refresh. A failed command leaves the existing retry path and saved
story, proof and payment rules in effect.

Restore the six graphic-novel portraits and two proof drawings from
`1dfa0c96`, with their original prompts and provenance. The faces and unstated
ages are production interpretations. Senka remains sixteen as authored. Owner
visual acceptance is pending for the narrative portraits and proofs. The
accepted painted combat roster has its own art and acceptance record.

LOCAL on `codex/painted-narrative-cast-20261130`, based on `8f58d59c`.
Web typecheck and 23 focused portrait, proof, story, hunt and recovery tests
passed. Content validation passed for 138 assets. All eight PNGs decoded and
matched the source bytes, as did their eight provenance files. The earlier
Frol desktop capture recorded at `1dfa0c96` is historical. Native painted
campaign portrait and trophy captures are NOT_RUN for this slice.

The release candidate later showed Tikhon's restored issuer portrait beside
his name in the ordinary Wolf Trail payout at 1280×720. The night capture is
`07-hunt-reward-880-crowns.png` in the campaign pilot's recorded output.
Native painted shots for the claw and standard are NOT_RUN. Owner acceptance
of the six narrative portraits remains pending.
[Release pilot](../engineering/WLC_08_ACCEPTANCE.md#native-hunt-outcomes)

## D1 — proven payment

The [October 8 decision and November play records](https://github.com/Vovanostm/warwrit/blob/ea14f388cf0c48c26bd2767aa04d9ed8c98b00b2/docs/work-packages/M1-STORY-MISSIONS.md#d1--proven-payment)
are also available with `git show ea14f388:docs/work-packages/M1-STORY-MISSIONS.md`.
Lock Kondrat's actual `wallet.steward.severny-dvor.01` balance in
`ci.m1.mill-worker.01` before paying 40 crowns (`40000000 q`). Debit the issuer,
credit the company and save the outcome and receipt atomically. E02, E03 and
an unproved accusation of Ulita pay nothing.

The November E01 run recorded 846 → 886 crowns for the company, 80 → 40 for
the issuer and one paid receipt. On reload the journal retained ten findings.
In an independent restored world E02 retained one private F05 finding without
F11. The balances remained 850 and 80. The old rescue receipt and QA offset
were retained. Neither run demonstrates the assembled beta build.

## Ordered delivery and acceptance

Results below belong to the November 15–16 T033/T034 work at `ea14f388`.
Repeat the affected paths on the [beta candidate](BETA-READINESS.md#5-finish-content-and-polish-the-player-journey).

| Step               | Done criterion                                                                                         | Current result                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| 1 — story          | Manuscript text ACCEPT and owner AC-1 approval                                                         | PASS; owner «Одобряю» for revision 6 at `874b8fc`.                                     |
| 2 — contract       | Model, guards/choices/outcomes, reducer, persistence, UI and AC recorded; documentation checks; commit | Contract specified. Reward fixed at 40 crowns, funding verified by T033.               |
| 3 — core           | Model/reducer/validator; focused invariant tests; lint/format; commit                                  | Focused tests and types PASS locally.                                                  |
| 4 — server/web     | Authenticated persistent playable scenes, journal and accusation; focused checks; commit               | SQL6, interface tests and native E01 PASS locally.                                     |
| 5 — player journey | Play proven and false endings; verify final text and presentation; focused checks; delivery record     | Native E01 and restored-world E02/reload passed; final portraits checked by day/night. |

| Brief AC | Direct evidence required                                                                                            | Current result                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| AC-1     | Approval quote and approved story revision                                                                          | PASS: «Одобряю», 2026-10-07, revision 6, `874b8fc`.                                    |
| AC-2     | Running-game offer → interviews → confirmation → E01 and a wrong ending, captures                                   | Native E01 and isolated restored-world E02/reload PASS.                                |
| AC-3     | Public-boundary tests: only personally met suspects; incomplete proof never pays; E02/E03 never pay                 | Focused core and real PG checks PASS.                                                  |
| AC-4     | Two authenticated companies: private findings isolated before/after closure and reload; late public projection only | Real PG private journals/concurrent finish PASS. Native second company NOT_RUN.        |
| AC-5     | Validator tests reject unreachable scenes, missing/unreachable endings and inconsistent truth/payment               | Focused validator tests PASS.                                                          |
| AC-6     | Final in-game RU/EN text matches the accepted manuscript, with meaning, logic and flow reviewed                     | RU E01/E02 read in game against the manuscript. EN browser NOT_RUN.                    |
| AC-7     | Integrated panel and portraits are readable by day/night and follow selected references                             | Day interviews/night E01 and E02 final Senka/Kondrat portraits inspected by day/night. |

Additional targeted checks: deterministic rejection/preparation without mutation;
same-command retry once; conflicting retry rejection; concurrent confirmations
one winner; issuer/company conservation and rollback; reload at partial
investigation and pending accusation; rescuer/nonrescuer offer and following-night
eligibility; wrong E02 after F11 retains private confession. No test-count,
coverage target or catalogue snapshots.

## After a refused story action

At «Место» → «Наводки у Кондрата», choose a reply. If the server refuses
without a current scene, the old choices become active while a new read is
in progress. The rejection text can also replace the more specific result
of that read. Remove the stale scene while waiting. Show the authoritative
scene with refusal feedback on success, the mill prerequisite on 404,
or the actual read error and retry if offline. Keep the distinction between
a missing prerequisite and a valid time lock. Prevent a late initial read
from overwriting a retried command. Preserve the exact pending request
through ambiguous results and re-entry. No new choices, story facts,
payment or server rules. Check delayed reads and retry with mounted
StoryPanel tests and open the prerequisite through a real company.

Chrome at 844 × 390 clipped the last line of the prerequisite after opening
the panel. Bring the story heading and reply into view on explicit opening
and restore focus on close. Keep failed or damaged saved-answer feedback
visible once, including after a successful read. Never retry a damaged body.

**Local result over 74b566a1.** A second company in Северный Двор
saw the [mill prerequisite](../engineering/evidence/first-company-20261219/kondrat-fit.jpg).
At 844 × 390 the reply had ended at y=403. After the fix it ended at
y=126 and «Вернуться к наводкам» restored keyboard focus. A different
hunt already attempted by another company was marked unavailable.
The 16 mounted panel checks passed, including a delayed read after a
refusal, offline retry, stale initial read, malformed saved command,
locked state and existing endings. Chrome covered the prerequisite.
Playing through a new accusation on this build was NOT_RUN.
