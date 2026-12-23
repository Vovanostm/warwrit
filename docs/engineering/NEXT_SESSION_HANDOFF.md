# Warwrit release plan and implementation handoff

20 December 2026 · Candidate `f1e951fd` · Local alpha · Invitations on hold

> **Start from the [public test plan](../work-packages/PUBLIC-TEST.md).** Since
> 23 December it owns the order of work, the pass marks and the decisions
> waiting for the owner. The steps below keep their scope and evidence.

**The outcome.** A captain returns to protect a veteran, takes a different
route because the world changed and can still earn a living after the
authored jobs run out. Another company can discover the consequences.

The [approved scope](../wiki/m1-spec.md#18-battle-brothers-направление-и-этапы--2026-10-03)
is a private persistent world for 10–20 concurrent invitees. Keep the
authored map, shared time, up to six field fighters per company, practice
and training, and one war between duchies with recoverable settlements.
M1 is an intermediate milestone. Public signup, PvP, a second region and
a procedural world are outside this plan.

**How to use this plan.** Work in the order below. Use the linked
[beta checklist](../work-packages/BETA-READINESS.md) for access, safety
and pilot status and the [campaign plan](../work-packages/CAMPAIGN-DEPTH.md)
for design decisions. Record results there once. The checkboxes below
are decisions about advancing to the next milestone.

The [specialist assignments](RELEASE_ASSIGNMENTS.md) split the work by owner,
dependency and acceptance check. A1 and A2 are complete. The [natural-time
run](../work-packages/BETA-READINESS.md#candidate-f1e951fd--20-december-2026)
reached both payments. [Recovery from hunger](../work-packages/M1-SUPPLIES.md#recovery-after-hunger--23-december-2026)
is built and awaits the owner's approval.

## P0 · Make one build safe to put in front of players

### A. Resolve the known opening and identify the candidate

**Owner** combat and integration. **Traces** 23–29.

- [x] [Night rematch](../work-packages/M1-CAMPAIGN-BATTLE.md#leave-room-to-act-at-the-sheepfold)
      through the contract on two isolated copies. Brace, walk and retreat
      on the first owned turn. Confirm the saved consequences after reload.
- [x] Compare one to three allies against three or four wolves. Check
      first deployments and reproduce both archived losses and the new exit.
- [x] Freeze candidate `f1e951fd0826009df22bddeaa615615368b30c8f`,
      tree `8ced05e49ac1d8a99227d4d453de287c125f0961`, schema 0034,
      content tree `f919f855f1ad14f19526d14647b8f5436ac0482b`,
      `world.porechye.atlas-v1`, combat `m1-domain-bridge-v7`.
      Preserve the two archived losses. Use a separate fresh world for B.
      Repeat affected journeys on product changes.

For historical diagnosis only, the [earlier paid hunt](WLC_08_ACCEPTANCE.md#beta-hunt--17-december-2026)
used local Compose project `warwrit-beta-7d3c102d-c`. Preserve its volume.
Verify Соколы at Березняк with 840 crowns and «Волчья тропа» complete
before using a copy. Keep that evidence separate from the fresh run.

### B. Prove a new captain can earn a second payment

**Owner** identity and campaign. **Depends on** A. **Traces** 1–12, 19–25, 29–30.

- [ ] Test a valid invitation, expiry, cancellation, recovery, logout
      and account switch. Confirm the right company returns and another
      account sees none of its private data. Use local identity for internal
      work while provider and recovery decisions remain open.
- [x] Follow [one company through two payments](BETA-TRACES.md#one-company-two-payments).
      Create the captain, compare one hire with two, equip, buy food and
      leave Северный Двор. Complete «Волчья тропа» manually. Present the
      proof, check the payment, treat eligible wounds and pay due wages.
      Rescue Ивашка in «Пропавший разведчик». Restart during custody,
      deliver to Гордей, restart again and choose the next viable job.
      No wages were due and the two light wounds needed only rest. Both
      restarts used the same local build. Browser input was scripted.
- [x] Capture actual elapsed time, longest idle stretch, first order,
      food, damage, repair costs, wages, purse changes and net income.
      Compare an ordinary job with the 20–30 minute pacing aim. Keep battle
      length flexible. Separate accelerated or assisted evidence.
      The scout took 20:32. The 15:58 approach to the issuer had no required
      input. Human engagement during the crossing is still unmeasured.
- [ ] **Exit.** Both payments reconcile exactly once on this build.
      The same captain can resume unaided by the developer's tools.
      Verify refusal, defeat, succession or terminal loss on a separate run.
      Human comprehension is measured in E.

### C. Accept the playable M1 content and presentation

**Owner** quests, combat and UI. **Depends on** A. Use B to prioritize fixes.
**Traces** 3–15, 17–19, 21–29.

- [ ] Reconcile the [original twenty and nine additions](../wiki/economy-quests/available.md).
      For each, follow the issuer, prerequisite, action, payment or refusal,
      saved consequence and next offer. Cover the 11 narrative scenes,
      a false accusation and a late visitor. Compare both outcomes of
      «Чьи волки», «Четыре мешка ржи», «Грязный колодец» and
      «Девочка в синем платке» in separate worlds.
- [ ] On the same crossing, stop, divert and reconnect. Verify fog,
      sightings and expiry from two companies. Distinguish a patrol, bandits,
      animal signs and the night threat. Keep contact decisions open until
      demonstrated. Trace 16, moving caravans, is deferred beyond M1.
- [ ] Compare two tactics and a withdrawal on open ground and at a
      choke point. Check six facing directions, target changes, attack impact,
      forecast versus logged damage, turn ownership and visible exits.
      Inspect equipment, skills, result, journal and return by day and night
      at 1280×720, 1440×900 and scaled 844×390. Check reduced motion.
      Resolve misleading terrain, clipped controls and obsolete portraits
      against the [battle art criteria](../work-packages/BATTLE-LANDSCAPE.md).
- [ ] **Exit.** Each in-scope route has a recorded outcome or an explicit
      gap. Full M1 acceptance requires every applicable criterion to pass.
      A narrower pilot may exercise a named subset agreed with the owner.
      Keep excluded content visibly open.

### D. Rehearse failure and recovery

**Owner** server, persistence and operations. **Depends on** A and a working
route from B. **Traces** 1–2, 12, 19–21, 23–24, 28–30 and beta stages 6–7.

- [ ] Interrupt a shared battle, restore the right controller and reject
      stale or foreign orders. Drop a successful reply and race proof claims.
      Check one lawful effect and no private information leaks.
- [ ] Upgrade a retained 0025 copy. Restore a candidate backup into a
      second database, compare before time advances, issue a real command
      and restart. Record recovery time, last recoverable action, replay
      compatibility and a safe rollback or forward repair.
- [ ] Rehearse production access with debug routes and QA time disabled.
      Check readiness through dependency failure. Measure active frame
      intervals on MacBook Chrome against the 60 FPS target through movement,
      night, re-entry and battles up to 36 figures. Rehearse cohort load
      on equivalent 2-core/4 GB resources with an external load generator.
- [ ] **Exit.** Read [the release checks](../work-packages/BETA-READINESS.md#6-protect-progress-under-failure)
      against the exact build. Hold for data loss, duplicate value, leaked
      knowledge, failed restore, blocked progress, inaccessible critical
      controls or unmet device requirements. Limit invitations to demonstrated
      capacity. Agree on access, save policy, support and how to stop admission.

### E. Decide whether to expand beyond a private pilot

**Owner** release owner and observer. **Depends on** B, scoped C, D and
explicit approval for participation. **Traces** all 30, with exclusions shown.

- [ ] Proposed pilot of 3–5 invitees including a co-op pair, a newcomer
      and a Battle Brothers veteran. Give a goal without a walkthrough.
      Observe guided and skipped starts, then a return on another day.
      Separate a scheduled return from someone choosing to play again.
- [ ] Count starters reaching first order, first pay, second departure,
      second pay and return. Keep dropouts in the denominator. Record the
      first request for help, the decision remembered and why each player stopped.
- [ ] **Exit.** Stop immediately for an integrity failure. Fix the earliest
      repeated player block and retry with a fresh player. Decide to hold,
      repeat or expand with reasons. A pilot cannot establish long-term retention.

## P1 · Make repeated play worth choosing

Begin with the weakest observed decision from B–E. F1 and F2 can run
independently. Use their cues and counters in F3. F4 needs a saved
outcome from B. F5 needs a verified payment and a second observer. These experiments can
run internally while access decisions are pending. Keep each change only
when it changes a player's choice and preserves a credible alternative.

| Order and owner                | Playable change                                                                                                                                                                                       | Evidence to advance                                                                                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1 · World and encounter       | Compare a quiet crossing, avoiding a known threat and approaching it. Define pursuit, escape, offline behavior and competing joins before enabling contact.                                           | The captain changes route for a reason, pays a visible time or supply cost and resumes in the correct place. Two approaches to one threat produce one lawful encounter. |
| F2 · Combat and progression    | Try shield, spear, bow and heavy weapon on both fields. Compare the current one-of-five choice with a proposed second compatible technique earned through practice. Keep earned choices on old saves. | Demonstrate a turn helped by each role and a counterexample. Record training time, fee, AP, stamina and losses. Reject a combination that is always best.               |
| F3 · Creatures, quests and art | Give an existing opponent a readable tell, a counter and a site-specific objective. Connect witness testimony or tracks to preparation and a field-guide entry.                                       | A player changes kit or tactics because of the clue. The cue, animation, hit, log and later account agree. A reskin alone earns no new role.                            |
| F4 · Company and narrative     | Carry a witnessed deed, wound or loss into a veteran's identity, care, wages and succession. Show only what each company could know.                                                                  | On return the player recognizes a fighter and makes a costly choice about keeping, treating or replacing them. Another company sees the public consequence only.        |
| F5 · Economy and content       | Trace a shortage through price, supply, work and recovery. Prototype funded repeatable work when one-off jobs are exhausted.                                                                          | A late arrival has viable work. Repeating an old claim pays nothing. A genuinely new job has a new source, budget and outcome.                                          |

Use [the implementation map](../work-packages/CAMPAIGN-DEPTH.md#implementation-handoff)
for file ownership. Resolve new product rules in their owning specifications
before implementing them. Keep one writer per path and one check owner.
Prioritize product code, reuse [fixtures](LOCAL_DEVELOPMENT.md#focused-checks)
and run the smallest functional or end-to-end check that exposes the risk.

## P2 · Finish the private sandbox

- [ ] **G. A company can survive a long campaign.** After F4–F5, compare
      independent hunting with paid service. At campaign days 30, 60 and 100,
      record income, changing roster, setbacks, ambitions and a viable late
      start. Include companies lost along the way. A simulated clock measures
      world state. Observe actual return behavior separately.
- [ ] **H. The war has a lasting, recoverable outcome.** After ordinary work
      sustains the region, specify the [war between duchies](../wiki/mechanics/crisis-season.md).
      Decide triggers, deadlines, authority, interrupted jobs and rebuilding costs.
      Exercise different settlements and outcomes. Two companies contribute,
      an absent company returns and a newcomer arrives. Verify one change of
      control, persistent losses, a public record and recovery through play.
- [ ] **I. Release decision.** Repeat B–D for affected paths on the final
      candidate. Close M1 gaps, demonstrate G–H and rehearse the intended
      10–20 concurrent invitees. Review unresolved risks and support ownership.
      Release requires a separate owner decision. This plan authorizes no
      outreach, publication, automation or deployment.

## How to judge progress

Use the [30 traces](BETA-TRACES.md) and [original 0–5 rubric](PLAYER_REVIEW_2026-12-16.md#acceptance-scorecard).
Record build, action, observed outcome after return, evidence type and
next failure [once per run](BETA-TRACES.md#record-a-run). Mark missing
checks `NOT_RUN`, missing measurements `NOT_MEASURED` and excluded work
`DEFERRED`. Show the assessed denominator. Never present a partial total
as a score out of 150. The old 49/150 and 77/150 describe other builds.

For [comparative playtests](../work-packages/CAMPAIGN-DEPTH.md#10-comparison-and-beta-decision),
alternate play order and give equal active time. Compare hiring, equipment,
a paid route, a costly fight and spending the reward against Battle Brothers
and Wartales. Use XCOM for combat feedback and The Witcher for investigation
clarity. Record which game players choose to continue and why, including
ties, dropouts and experience. Report shared-world consequences separately.
