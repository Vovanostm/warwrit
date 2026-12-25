# M1 supplies purchase — 2026-10-04

## Feeding rescued travellers

20 December 2026. In the [second job](M1-QUESTS.md#from-the-granary-to-the-rescue)
the plan priced three mouths, the saved state fed two. The server
increased the stock forecast but dropped the multiplier from the food
evidence. The core correctly reconstructed only the base member demand.

- Use the accepted continuous route's passenger count only. For each
  covered moving interval assign the surcharge once to the same travelling
  member as the forecast. One to eight guests, one ration per person per
  campaign day. No added time, service, wage, recovery, item or membership.
  Leave provider meals, non-moving catch-up and older routes alone.
- Add optional `travelGuestsV1` to trusted stock evidence and its saved
  food entry. Absence preserves every old calculation. Validate bounds,
  channel and coverage. Include the same multiplier in stock settlement
  and rehydration, carrying fractions into the existing opened ration.
  Reject invalid inputs or shortages atomically. Keep movement receipts,
  command and combat replay formats unchanged.
- Land a compatible reader before enabling the writer. Once a new entry
  exists that reader is the rollback floor. Older builds reject the new
  food history. Never strip the count, charge earlier trips retroactively,
  or edit past receipts. This changes JSON evidence within the existing
  company snapshot, with no table or SQL schema change.
- Check a short leg, a whole-ration boundary, stop and retry, departure
  without guests, malformed history, saved reload and the original save.
  Compare actual consumed fractions and remaining stock against time.
  In Chrome use a copy of the fork at the ford. Keep the paid run intact.

The reader over `56a4b2cf` accepts the old half-used ration and a
versioned half-day shared by two people with one whole ration spent.
It rejects mismatched remainders, shortfall and invalid guest counts.
Core build, 18 travel food checks, scoped lint and formatting passed.
No new records are emitted at this step.

The writer uses the validated moving party when selecting the member
and charges the same interval on stop, diversion and arrival. **Rollback
floor for these saves is `a487c0d2`.** There is no retroactive debit.

Chrome 159, local Dex and PostgreSQL on a copy of the fork before
committing to either rescue. The paid run stayed in its original database.
Крайний дозор took both Лука and Настя on stretchers. Two fighters
already had two rations open. The table totals used fractions of those
rations in thousandths. Each moving tick cost four, each stationary tick
two. No extra whole ration was opened on either short trip.

| Saved tick | Used | Action                                                                                 |
| ---------- | ---: | -------------------------------------------------------------------------------------- |
| 168        |  336 | [Left the ford](../engineering/evidence/second-job-20261220/food-start.jpg)            |
| 169        |  340 | [Stopped and restarted](../engineering/evidence/second-job-20261220/food-restored.jpg) |
| 173        |  348 | Chose to turn back after four stationary ticks                                         |
| 174        |  352 | Arrived at the ford                                                                    |
| 188        |  380 | Set out again after fourteen stationary ticks                                          |
| 189        |  384 | Diverted while moving                                                                  |
| 190        |  388 | Arrived back at the ford after reloading mid-leg                                       |

The screen clock can run ahead of the last saved interval. Each
moving interval had exactly one passenger entry for two. The SQL test
also opens stock and checks consumed portions against both remainders.
Replaying the stop leaves the entire saved snapshot unchanged.

### Planning food at the next stop

The [return to the ford](../engineering/evidence/second-job-20261220/food-return.jpg)
gave two fighters and two passengers a departure estimate of 14.8 days.
That is the party's stationary reserve. Travelling continuously would
use it in about 7.4 days. Label the base estimate by headcount and give
the travelling estimate on «Путь» before departure and in «Отряд».

- Share the two existing charged rescue profiles between the server's
  route planner and private ordinary journal. Project optional
  `yourTravelFoodPersons` only for the viewer's passengers on those jobs.
  Sum across the journal, including a separate return after settlement.
  Clear on failed or uncertain reads. No passenger identities added.
- In motion only use the confirmed movement plan. Before departure use
  the private journal, even with hints hidden. With no passenger data
  show only the labelled party estimate. No new saved fields or commands.
  The order still checks actual stock and access atomically.
- Estimate continuous travel days from the existing unrounded party
  reserve × party size / total mouths. Include opened food. Round only
  for display. Use the same estimate for carried food and additional
  days at the shop. Price, quantity and retry rules stay unchanged.
  Check one and two passengers, another company, handover,
  re-entry, missing readings, and narrow landscape.
- On re-entry the report sums only whole stock units opened since the
  previous baseline. Say what the number counts. A zero is compatible
  with eating from open rations. Preserve delayed settlement notices.

On the same copy at Каменный Брод, Chrome showed 28 whole rations,
14.8 days for the two fighters and 7.4 travelling with both passengers.
With hints hidden at 844 × 390, [departure](../engineering/evidence/second-job-20261220/food-narrow.jpg)
and [the roster](../engineering/evidence/second-job-20261220/food-reconnect.jpg)
agreed. Restarting the development server briefly interrupted requests
with proxy 500s. The passenger estimate cleared while disconnected
and returned automatically. [Ten rations](../engineering/evidence/second-job-20261220/food-quote-small.jpg)
cost 40 crowns for 5 days at rest or 2.5 on the road. Enter bought
them once. The seller's stock went from 300 to 290 and the company
from 875 to 835 crowns. [After reload](../engineering/evidence/second-job-20261220/food-saved.jpg)
the company had 38 whole rations, 19.8 days at rest and 9.9 on the road.
The [return report](../engineering/evidence/second-job-20261220/food-report.jpg)
showed zero newly opened. At tick 229, 466 thousandths had been used,
up 78 from tick 190 for two fighters at rest. The two passengers were
still with the company. No second payment or full-length return attempted
in this copy. No player preference measured.

Local checks passed on the writer over `a487c0d2`. The 64 food and
physical checks, 328 web game checks and 38 ordinary contract and
movement checks include real PostgreSQL in an isolated database.
An initial test omitted stretcher modes and assumed no whole ration
would open on a short trip. The corrected test counts both stock and
unused portions. After simplifying the movement lookup and relabelling
the report, 42 affected checks passed again. Builds, types, scoped
lint, format and copy checks passed. The large web bundle warning
remains. Full suite and uncoached pilot NOT_RUN.

## Original purchasing scope

Owner request: make buying supplies understandable and functional; a new company
must start with gold and food for at least ten Campaign Days. The first playable
outcome is Company → Buy supplies → local Bazaar → choose quantity → buy → retained
cash and carried ration readback after reload.

Canonical inventory/care and provisional catalogue Notes/Purpose were read from
Airtable records recCY2DY1MUMKSUtB and reci8qK8KmIhPzasI. This dated owner amendment
changes future startup provisioning. Old `m1-company-start` evidence and receipts
retain six rations; new `m1-company-start-ten-days` gives thirty shared rations.
The issued origin supplies 900 crowns before 50 crowns per selected companion,
leaving 850/800 crowns for two/three people. Ten days of companion wages require
100/200 crowns. Existing companies are not reset or credited by a read.

The bounded playtest shop has 300 initial rations per inhabited settlement,
4 crowns per ration, 500g weight, one person-day per ration. The farm sells through
its existing granary; the other three inhabited scenes sell through their bazaar. Price and initial
stock are provisional tuning, not approval of the economy/quests draft. Stock
is finite and shared per world/site; no free replenishment or sell-back exists.
Old Mill has no shop. No new character, faction or lore is introduced.

| Boundary     | Preconditions                                                                                             | Delta                                                 | Rejection                                            | Player observation                    |
| ------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------- | ------------------------------------- |
| New opening  | Server-issued profile; 1–2 companions                                                                     | Existing origin cash/signing; 30 carried rations      | Existing opening guards                              | Net starting gold and food days       |
| Buy supplies | Authenticated owner; stationary local party; fresh company/shop; exact quantity; free cash/carry capacity | Cash company → merchant; stock → company ration stack | Atomic rejection on funds, access, stock or capacity | Price, stock, weight, gold, food days |
| Retry        | Same command ID and exact body                                                                            | Return committed receipt without another transfer     | Changed-body conflict                                | Repeat the same uncertain purchase    |

Elapsed food/payroll is settled before purchase; bought stock never funds the
past. An already starved legacy company can reject this purchase until a separately
approved recovery policy exists. This cycle does not introduce starvation recovery.

### Returning after the last ration · 20 December 2026

On the restored 0025 company the clock reached day 169. The roster showed
37 whole rations plus opened food. Equipping a coat, buying more food
and starting a short trip all failed. The roster suggested trying the
same item again. Tell the owner why that cannot help.

- Use the confirmed company refusal for equipment, rest and camp. Explain
  that carried food did not cover elapsed time and the order did not
  take effect. Distinguish this from stale equipment and an unknown reply.
  Keep an uncertain command available for exact retry. A repair can also
  lack materials, so do not ascribe every item refusal to food.
- After a rejected supply purchase explain why buying now cannot feed
  the company retroactively. A movement shortage can include the
  proposed leg or the interval before departure. Describe both without
  claiming which interval failed.
- Daylight can hide a threat. If the server refuses a camp without
  giving a reason, say the company cannot camp here now. Do not reveal
  an unseen enemy or assume a food shortage.
- On the fresh journey the successful repair stayed on screen for
  17 minutes, even in the guardhouse. Dismiss successful confirmations
  after a short interval. Leave refusals, failed refreshes and pending
  retries visible.
- Before an order, the owner should see the last counted stock without
  a promise of future coverage if the current observation already failed
  on elapsed food. Pass that exact failure from the stationary observation
  to the private company response as an optional `supplies.elapsedShortfall`
  flag. Keep other readers, other failure reasons and older responses
  unchanged. Do not query another clock, project a debt or save a flag.
  Use the shared reserve label on the road, roster and shop. Suppress new
  purchase quotes while short, keeping an uncertain order available for
  exact retry. A missing flag never authorizes a purchase.
- Check the refusals and advance warning on a copy after restart,
  compare cash, items and position and retain the original company.
  Recovery, clock changes, grants and write-offs require a separate
  product decision.

**Local result.** On a separate UI restore of the 0034 backup, the
company stayed at Северный Двор, revision 13, tick 14, with 760 crowns
and Rell's coat in his bag. After restarting with the change, the road,
roster and granary labelled the 37 rations as last counted. The shop
withheld the new order, and the gear, rest and route refusals explained
the shortage. A refused camp in daylight named no hidden enemy.
The company snapshot, 12 receipts by count and merchant stock matched
the untouched restore. The original November volume stayed offline.
An intermediate launch pointed at the disposable 0025 copy and failed
on the missing `quest_state` column. All 37 table and sequence checks
still matched. The successful restart used the migrated UI database.
See `output/beta/f1e951fd/restore-ui/verified-*` and `shortfall-mobile`.

On a copy of the paid run, Mora's coat went from 5 to 10/40. The
confirmation cleared after six seconds. The [shop retry](BETA-READINESS.md#candidate-f1e951fd--20-december-2026)
recovered a dropped reply. The existing PostgreSQL shop journey now
also checks a long absence. It and 43 focused web cases passed, as
did the protocol build, server and web type checks, scoped lint and
format. This feedback only covers a known failure when an observation
is due or a command was refused. **Progress remains blocked** for the
restored company pending a recovery rule. The rule below replaces it.

### Recovery after hunger · 23 December 2026

**PROVISIONAL, awaiting the owner's approval.** Before this change a company
whose food ran out offline could not buy, rest, camp or move, even with cash.
An accelerated playtest reproduced this twice.

- Past time always settles. People eat the food they can reach, and the rest is
  stored on the meal record as `uncoveredTickUnits`. Then the order runs.
- Hungry time restores no health, stamina or morale. Wages still accrue. There is
  no death, food debt or morale loss.
- `supplies.hungryDays` in the private company response shows how long people have
  gone unfed. It replaces the `elapsedShortfall` flag.
- A new leg still needs food for the whole trip. The exception is a settlement
  with a supply shop, which stays reachable unfed. Rescued guests go hungry
  together with the company (amended 24 December; before, they blocked the trip).
- Exhausted people keep walking at zero stamina. Before this change a party that
  ran out on the road stayed between places for good.
- A finished battle settles even if the food ran out before it ended.
- The older edge routes cannot record hunger in transit. They still refuse an
  unfed departure. The current map does not use them.

**Known limits.** Skipping meals costs only lost recovery. The departure review does not yet warn that
people will arrive exhausted.

**Checks.** PostgreSQL: a shop purchase, travel and payment after a long absence;
a hungry, exhausted walk to a settlement; deceased wages and story payouts.
Unit tests cover partial meals and separate parties. Chrome NOT_RUN.

### Repair kits for sale · 23 December 2026

**Problem.** A company starts with two kits worth five armour points each and
could never get another. In 2,700 simulated hunts 71% of survivors left with a
damaged coat, so armour only wore out.

**Rule (provisional, awaits the owner).** The bazaar at Каменный Брод sells
repair kits for 2 crowns. The shelf holds 240 and gains 120 per campaign day.
It held 120 and gained ten until 24 December 2026: two fighting companies then
bought all 280 of 17 days and began 16 of 55 fights with two or more broken
coats. A kit weighs 250 g and goes into the wagon. An empty padded coat takes eight, 16 crowns
against its 5-crown resale price. Kits are bought like rations and medical
kits, with the same refusals and exact retry.

**One order, several kits.** `RepairItem` takes an optional `kits` count, one by
default. The server quotes the fullest repair the wagon allows, and the roster
offers it beside the one-kit order. An order for more kits than the damage needs
or the wagon holds is refused and uses none.

**Storage.** `settlement_supplies.repair_units_sold` (migration 0035) counts
sales. Stock follows from that count and the world tick, so existing worlds need
no backfill and nothing runs daily. The
rollback refuses to drop recorded sales.

**Checked.** PostgreSQL: purchase, repeat, price, stock and refusal of a good
the town does not sell. Migration up, down and refusal. A two-kit repair and a
refused three-kit one. Chrome NOT_RUN. Human view of the price NOT_MEASURED.

### Supply custody

The consumed opening evidence identifies the unique company field purse and the
exact party carrying it. Purchases at destinations use only that carried purse
or an actually local company wallet; other remote wallets stay inaccessible.
The carried purse retains its last AT location while moving and updates to the
current attested party location at purchase. Member wallets are not moved by this
cycle. This is a bounded opening-purse custody rule, not a general remote banking
permission. Already opened ration coverage is included in displayed food days.

Merchant and company writes plus company receipt/audit share one SQL transaction.
A new ordered 0014 migration owns merchant stock/cash; released migrations remain
unchanged. Client retains uncertain request identity in sessionStorage before send.

Scope: game-core company supply exchange/profile, protocol DTOs, server company
adapter/holdings/0014, web opening/company/bazaar UI, focused transactional tests.
Parent is sole writer on `codex/supplies-playtest`. Preserve unrelated dirty wiki,
AGENTS and CURRENT_PLAN amendments. Implementation authorized; merge/deployment
not authorized for this new cycle. Independent playable critique required.

Verification result — 2026-10-04:

- Clean disposable checkout at base `06b85550913dda93b445656a48ed7dab6eb11452`
  with the scoped supply delta: bootstrap `pnpm verify` passed (614 tests, 47
  skipped); stress passed (10,000 battles). Initial migration stage failed because
  its expected migration list stopped at 0013. The migration smoke was updated for
  0014; rerun of `pnpm test:migrations` passed on a fresh disposable database
  (smoke up/down/data-loss guard plus 14 PostgreSQL encounter/identity checks).
  The new migration refuses rollback when retained shop balances/stock exist.
  No released migration was edited. Health readiness now checks the shop table.
- Real PostgreSQL supply spec passed on the final source: startup 800 crowns /
  30 rations / 3 people / 10 days; first POST before shop GET; cash and ration
  conservation; exact retry; changed-body conflict; remote/capacity rejection;
  full transaction rollback; concurrent requests; real route departure/arrival
  followed by destination purchase. The original company routes also passed.
- Final affected server/web typechecks, scoped lint and formatting passed.
  After the full gate, the bounded readiness and opened-ration projection changes
  received focused checks; the full suite was not repeated for them.
- Normal browser OIDC journey on localhost:5293, same source and retained database:
  separate `supply-check` company created with three people, 800 crowns and thirty
  rations; Company → Buy supplies → Granary → Buy ten for forty crowns → reload.
  Persisted cash is 760; merchant stock is 290. Three original rations opened to
  cover the elapsed partial day, so thirty-seven remain carried and displayed
  coverage is 13.3 days. Screenshots are local `output/playwright/supplies-*.jpg`.
- Independent read-only critic inspected the final source and five current
  screenshots; no material defect in this new-company playable journey. Critic
  did not independently operate browser/DB. Its earlier destination cash and
  first-POST findings were fixed and verified. Historical limitation, superseded by the delivery amendment below: a world
  from before 0014 needs the shop GET to initialize its stock before a direct
  purchase POST; the actual player UI performs that GET. Existing starvation
  recovery, stock production/restocking and final economic balance are outside
  this cycle. Broader M1 acceptance is not claimed.
- Personal `playtest-owner` account restored at localhost:5293 on new-company
  creation, two companions selected, names left for the owner. This host isolates
  cookies from other active 127.0.0.1 preview sessions. The existing 5287 preview
  and other players remain retained. Dev session 56115 serves localhost:5293;
  session 84102 serves 5287; PostgreSQL55147 and Dex5587 retained.

Branch `codex/supplies-playtest`; changes are local and NOT_MERGED, not deployed.
No new merge authorization exists. Next step is the owner's local playtest and,
if requested, scoped publication/merge. Preserve unrelated dirty project/wiki work.

Opening-expiry correction — 2026-10-04:

The owner's opening attempt at 12:21 UTC returned 409. Its unused server option
was issued at 11:33 and expired at 11:48 (15-minute validity). The web rejection
handler refreshed the whole journey before reporting the error, unmounting the
form and losing names, companion selection and the error itself.

A new create attempt now obtains current server opening options first. It renews
IDs only when the displayed origin, leader defaults, assets and chosen companion
templates/names/sex still agree. An uncertain POST retains its exact request for
retry. Definitive command rejection clears the pending request without resetting
the form. If another tab already created a company, opening-options 409 restores
that company's journey. The server expiry and authorization checks are unchanged.

The new renewal/change-rejection regression and existing exact-request retry
test passed (2 tests); web typecheck, scoped lint and formatting passed. The
independent read-only critic found no material source defect. The owner account
was restored on the current localhost:5293 creation form; no personal company
was created. Lost names cannot be recovered from the old component. A final
expired-form browser creation is NOT_RUN: separate fixture sign-in failed and
the running Dex fixture configuration could not be updated; no acceptance is
claimed for that path. Full gate was not repeated for this bounded web fix.

Delivery amendment — 2026-10-04:

The owner's “Fix issues, pr, review, merge, update local main” authorizes this
bounded delivery on `codex/supplies-delivery`, integrated with main `efda41f`.
This supersedes the earlier NOT_MERGED/no-authorization checkpoint once the PR
is actually merged. Existing company saves and unrelated design drafts stay retained.

Independent source review found and corrected the legacy first-POST gap: a missing
merchant row is a virtual initial stock until an accepted purchase writes it in
the same locked transaction. Rejected commands do not seed stock. Direct POST
before shop GET is now covered by the real PostgreSQL regression; the historical
legacy-edge limitation above no longer applies. Displayed food includes only
company-owned carried rations. The shop quotes only accessible unreserved money,
including the exact opening-attested party purse, rather than remote company cash.
Malformed stored purchases are ignored; incomplete server receipts retain the
exact uncertain request for retry. Full receipts must identify command and revision.

Final local verification: `pnpm verify` passed (627 tests, 47 skipped), measured
unit coverage and changed-code audit passed their enforced gates (existing warnings
remain). Real PostgreSQL world checks passed 14 and supply/company checks passed 3
when run sequentially on the disposable database. A combined parallel run failed
because the world rollback test correctly refuses to remove concurrent retained
merchant rows; no player database was involved. Final web/server typechecks and
receipt regression passed after the bounded review follow-ups. The earlier clean
bootstrap/stress/migration proof is historical; final-head CI remains a separate gate.

The integrated localhost:5293 journey restores the retained company, opens its
local bazaar with accessible cash and finite stock, travels to a field, stops,
reroutes and returns on the new terrain relief. Fresh screenshots are local in
`output/playwright/supplies-integrated-*.jpg`; shop is `supplies-delivery-shop.jpg`.
The independent source reviewer found no remaining material source defect;
playable critique and PR CI are recorded at delivery closeout below.
Expired-form creation via browser, starvation recovery, restocking and final
balance remain NOT_RUN/outside this bounded slice. No broader M1 completion or
deployment is claimed.

The final review also closed GAME_OVER purchase controls: new purchases require
an ACTIVE company in both the company shortcut and the directly visited shop.
A retained uncertain request can still be retried to recover its prior receipt.
The quote regression verifies both cases.

Independent playable critique closeout: DONE_WITH_CONCERNS, no material defect in
inspected current day/night, field/route/STOP and shop captures. Small/dark figures
at the mobile overview are optional contrast polish; ring/cue preserve location.
Critic inspected source and supplied captures, did not operate browser/DB. Source
review also found no remaining material defect after the final fixes. Evidence
predates the commit but matches the captured source; separate final-head CI and
main runtime readback are still required before delivery closeout.

Merged delivery closeout — 2026-10-04:

[PR144](https://github.com/Vovanostm/warwrit/pull/144) merged at
`bcc30f5eed48240149cb711ec27a1a096e5c1279`, expected reviewed head
`c395145a4fe39c73181b27f4aa5c5e5d1786a111`, base `efda41f`.
[Final-head CI37212941490](https://github.com/Vovanostm/warwrit/actions/runs/37212941490)
completed SUCCESS: clean bootstrap627/47 skipped,10,000 combat battles, migration
smoke plus14 encounter/identity SQL checks, measured coverage and changed-code gate.
Live unresolved review threads were empty. Merged source has no diff from the
reviewed candidate. This supersedes earlier local/published/NOT_MERGED statuses
for this slice only. No deployment or broader M1 acceptance.

Primary checkout is on `main`, identical to `origin/main` at the merge SHA for
all game/source/assets. Unrelated owner instructions, skills and combat/economy
wiki drafts are restored as local changes. Checkpoint/wiki insertion conflicts
retain both histories. Original tracked/untracked work remains recoverable in
stash `supplies-playtest preserved before authorized main update` and the local
backup `/private/tmp/warwrit-primary-before-main`; old source was not reapplied
onto merged main. The current quality report in main includes the older report,
whose original is also retained in the backup. Disposable verification DB removed;
retained player PostgreSQL/Dex volumes untouched. Dev runs from primary main at
localhost:5293; readiness returned200. Final browser readback is recorded below.

Final primary-main UI readback: retained company restores at its town with800
crowns; Company → Buy supplies opens the local bazaar, showing300 stock,
4 crowns/ration, ten rations for40 crowns and current carried food coverage.
No personal purchase was submitted. Fresh main shop screenshot:
`output/playwright/supplies-main-shop.jpg`. The game is left on its map for the owner.

Main push [CI37213517376](https://github.com/Vovanostm/warwrit/actions/runs/37213517376)
completed SUCCESS at merge `bcc30f5`: clean bootstrap627/47 skipped,10,000
combat battles and migration smoke/14 SQL checks. Main's pipeline omits PR-only
coverage/audit, which passed on the unchanged reviewed PR tree. Dev session44449
serves primary main at5293/API3193/realtime3194; retained PostgreSQL55147 and Dex5587
remain. Final map screenshot: `output/playwright/supplies-main-map.jpg`.
