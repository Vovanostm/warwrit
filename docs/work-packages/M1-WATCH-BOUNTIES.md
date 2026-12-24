# Watch bounties and jobs that open again

Status: **PROVISIONAL**, 23 December 2026. Awaiting owner approval of the prices,
the opening fight, the reopening rules and the trophy rule marked below.

> **Replaced on 24 December 2026.** [Living threats](SANDBOX-DEPTH.md#1-living-threats-and-the-renewing-board)
> now renew the work. Only the first bounty in Северный Двор still opens. Bounties
> that an older world already opened stay valid, and no other bounty opens by the
> clock. The rules for abandoned and returned jobs below still apply.

## Player goal

A company that starts late, or has finished the authored jobs, always finds paid
work. A new company can fight at once, in the yard where it was founded.

An accelerated playtest founded a company on day 20 and found no offer in any
town. The jobs were paid, held by beaten companies or held by companies that no
longer existed.

## Twelve bounties, 560 crowns

| Site and payer        | Foes and field                      | Pay        | Opens at tick    |
| --------------------- | ----------------------------------- | ---------- | ---------------- |
| Северный Двор, Ерёма  | 2 wolves by day, then 3 at night ×2 | 35, 45, 45 | 0, 6000, 9000    |
| Березняк, Тихон       | 2 wolves on the wolf-trail field    | 35 each    | 3000, 6000, 9000 |
| Тихая Гать, Фрол      | 2 axemen on the raid-camp field     | 55 each    | 3000, 6000, 9000 |
| Каменный Брод, Гордей | axeman and archer on the toll field | 55 each    | 3000, 6000, 9000 |

- Гордей's fights take place in Березняк. All others are at the payer's site.
- The first bounty in Северный Двор has no clock gate and no earlier job. It is
  the opening fight.
- Every other bounty appears when the clock has reached its tick and the
  previous trophy at that site is paid for. 1,000 ticks are one campaign day,
  or six real hours.
- Foes and pay depend on the site and generation only, never on company level.
- Each bounty is a static `HuntProfile` with its own foes, trophy, wallet and
  terms. The wallet holds exactly one payment. No new money rule exists.
- A reader creates a due bounty. There is no background job. Creation is
  idempotent under the campaign clock lock.
- `/contracts/hunts` finds stored bounties with two short queries and reads in
  full only the open ones and those in the company's own record.
- The offer names the number and kind of foes and the smallest party that won at
  least 80% of simulated battles with any choice of companions.

## Jobs that open again

- **Leaving.** The owner or helper of a hunt may leave once its last battle is
  settled. The helper becomes the owner if the owner leaves. Wounds of surviving
  foes and an unclaimed trophy stay. Help can be offered after a lost battle.
  Jobs 04, 10 and 11 also allow withdrawal after their linked battle, unpaid.
- **Finished companies.** A company whose run is over and which is in no battle
  holds nothing. Its seat, parcel, rescued person or unpaid trophy opens for
  others when they read or accept the job. An unpaid trophy returns to the
  battlefield and leaves the old inventory in the same transaction. The choice
  follows `runStatus`, so an account that founded a new company is covered.
- **Returned cargo.** Returning a parcel to its sender reopens the job. Saved
  jobs already closed the old way stay closed and readable.
- **Surrender, needs owner approval.** A trophy now appears when every foe is
  dead or has surrendered. Before, one surrendered foe left the hunt won, unpaid
  and closed to everyone. This follows the owner decision that a surrendering
  enemy leaves the field. Foes that fled still give no trophy.
- **Fled foes find their nerve, needs owner approval.** A foe that fled starts the
  rematch with its starting morale. Its wounds and worn armour stay. Before, it
  kept broken morale and fled every rematch, so the job could stay open for ever.
  In automated play that followed 42% of six-fighter wins in No 03. All 84 of
  those hunts stayed open after ten rematches. With morale restored all 84 ended
  after one.
- **Finished flag.** `company_snapshots.run_over` (migration 0036) is derived by
  PostgreSQL from the save. Reading it takes 0.2 ms, against 14 ms for five real
  saves of 14 MB in total, and every open job board asks every 15 seconds.

## Limits

- Living bounty foes make their site unsafe for a field camp, like any other
  hunt. Березняк, Тихая Гать and Северный Двор become unsafe again each time a
  new bounty opens.
- Job 01 still ends unpaid when its sack is returned: the sack goes to the payer.
- Jobs 01 and 25 still close for everyone when their deadline passes.
- A living company that withdrew but keeps the parcel or person still blocks
  that job until it returns it.
- Hunts already closed by a surrender in an older world are not repaired.
- After twelve paid bounties the supply ends. Couriers and a funded loop are
  outside this package.

## Saved battle proofs

A long battle could fail to settle and leave the company stuck. Leadership
practice stores every counted blow as one text, and the save reader refused text
over 4,096 characters, about 16 blows. The reader now accepts that field at any
length. The limit stays for all other text.

## Checks

Automated play on both sides, 200 battles per party, opening equipment and real
fields. Two fighters are the captain and any one companion. These are not human
win rates (`NOT_MEASURED`).

| Bounty               | 1 fighter | 2 fighters | 3 fighters |
| -------------------- | --------: | ---------: | ---------: |
| Северный Двор, first |     38.5% |   94.5–98% |       100% |
| Северный Двор, later |      0.5% |   39–56.5% | 95.5–99.5% |
| Березняк             |     38.5% |  96.5–100% |       100% |
| Тихая Гать           |        0% | 76.5–87.5% |       100% |
| Каменный Брод        |        0% |     27–65% |  96.5–100% |

The opening fight passed its 90% bar with two ordinary wolves. In 200 wins by
six fighters at the river camp, 67 ended with a surrendered foe.

Run on 23 December 2026 in the working tree:

- Contracts folder on PostgreSQL 17: 12 files, 27 tests passed. Four of them are
  new, in `reopened-jobs.integration.test.ts`: No 09 lost, left and won by
  another company; the job and trophy of a finished company; the returned parcel;
  the opening fight, one payment under two claimants, the clock gate and a
  restart. That file passed six runs in a row.
- After the fled-foe rule and migration 0036: encounters 41 of 41, company and
  world database tests 204 passed, up and down migration smoke passed.
- Unit tests for the packages and web: 1,755 passed.
- Types, ESLint, Prettier and the Russian text checker: clean.
- `NOT_RUN`: a person playing the offers and fights in a browser, a check on a
  copy of an existing world, a load test of the job list.
