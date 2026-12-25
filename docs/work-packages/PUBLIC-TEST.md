# Public test plan

**24 December 2026 · Branch `codex/beta-readiness-plan` · Invitations on hold until [sandbox depth](SANDBOX-DEPTH.md) is playable**

This page owns the order of work until the first outside players. It replaces
the ordering in the [release plan](../engineering/NEXT_SESSION_HANDOFF.md) and
the [beta checklist](BETA-READINESS.md), which keep their recorded evidence.

**Goal.** Six invited strangers can each found a company, earn two payments,
lose something, come back on another day and still have a reason to continue.
Nobody helps them.

**Not in this test.** Open signup, PvP, a second region, caravans, the war and
levels 25 to 60. The scope stays the [approved private world](../wiki/m1-spec.md#18-battle-brothers-направление-и-этапы--2026-10-03).

## 1. Pass marks

Set before invitations. With six starters, count people and never quote a rate.

| Step reached without help             | Pass |
| ------------------------------------- | ---: |
| First payment                         |    5 |
| Second job accepted                   |    4 |
| Unprompted return within 72 hours     |    3 |
| Player explains one loss in own words |    4 |

The second job matters most. In the games compared, the large loss comes
[after the first loop](../wiki/genre-pacing.md#4-why-players-stay-and-why-they-quit).

**Stop admission at once** on lost data, duplicated money or items, leaked
private knowledge, a failed restore, a company with no legal next action, or
fewer open jobs than active companies.

## 2. What is ready

| Area                         | State on this branch                                                                                            | Evidence                                                                                                                                 | Open                      |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Two payments, two restarts   | Verified in natural time, scripted input                                                                        | [Candidate `f1e951fd`](BETA-READINESS.md#candidate-f1e951fd--20-december-2026)                                                           | A person without a script |
| Return after days away       | Hunger settles, walking to a town and buying food work                                                          | [Recovery after hunger](M1-SUPPLIES.md#recovery-after-hunger--23-december-2026)                                                          | A person's opinion        |
| After a wipe                 | The account founds another company                                                                              | [ADR 0004 amendment](../architecture/0004-company-identity-succession-boundary.md#amendment-2026-12-23-a-new-company-after-the-run-ends) | A person's opinion        |
| Wages, guard service, armour | Wages arrive anywhere, the guard accepts newcomers, repair kits are sold                                        | [Repair kits](M1-SUPPLIES.md#repair-kits-for-sale--23-december-2026), [changelog](../../CHANGELOG.md)                                    | Guard service in Chrome   |
| Shared battles               | One damaged battle no longer stops other payouts. Each battle has its own enemy step                            | [Changelog](../../CHANGELOG.md)                                                                                                          | Live load                 |
| Growth                       | Fourth place at Leadership 5, doubled combat experience, weapon orders at level 5, two known orders per fighter | [Skill tree](../wiki/skill-tree.md)                                                                                                      | A person's opinion        |
| Work to do                   | 29 one-off jobs and 12 bounties. Lost, abandoned and returned jobs open again                                   | [Watch bounties](M1-WATCH-BOUNTIES.md)                                                                                                   | Work after day 13         |
| Hosting                      | Images, backup and restore scripts, invitations, limits and a report button                                     | [Runbook](../engineering/PUBLIC_TEST_RUNBOOK.md)                                                                                         | A real host and identity  |

## 3. Rules adopted for the test

On 23 December the owner asked for full autonomy outside the main mechanics and
answered [eight questions about those](SANDBOX-DEPTH.md#owner-decisions-23-december-2026).
Slow company growth is confirmed there. The other rules below were chosen by the
agent under that autonomy. The owner has not reviewed them one by one and can
reverse any of them.

| Rule                                                                                                   | Why                                                                                                                                |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Hungry time gives no recovery. It causes no death, debt or morale loss, and wages keep accruing        | Cash could not end the old lock. A penalty can be added once people show whether they exploit hunger                               |
| Exhausted people still arrive                                                                          | Refusing the trip would strand a tired, starving company                                                                           |
| After a wipe the account starts again with nothing carried over                                        | 57.2% of Battle Brothers players have lost a campaign                                                                              |
| Fourth place at Leadership 5, double experience for attacks, guards and command cycles                 | At the old rate it took about 149 fights, and the world has nine. A realistic fourth fighter raises simulated wins from 60% to 81% |
| Weapon orders at level 5, two known orders per fighter, 24 weak options retired for new picks          | Weapon choices were small numbers, and stamina options had no measurable effect                                                    |
| Twelve one-off watch bounties for 560 crowns, three per settlement                                     | Four companies finish every authored job in one or two evenings                                                                    |
| A beaten company can leave a hunt, a finished company gives up its place, returned cargo reopens a job | One lost fight removed a job from the world for good                                                                               |
| A trophy appears when the last foes surrender                                                          | One surrendered foe left the hunt won, unpaid and closed to everyone                                                               |
| A foe that fled regains its morale before a rematch and keeps its wounds                               | It fled again every time. After 42% of six-fighter wins over Whose wolves the job never ended                                      |
| Repair kits at 2 crowns, 240 on the shelf and 120 more a day                                           | Armour could only wear out. With ten a day two fighting companies bought all 280 of 17 days                                        |
| Rest in camp restores 25 morale a day, was 10                                                          | After a lost fight a company waited about one real day per battle. At 25 a night's rest is enough                                  |
| After a hire, the same place offers a new person, one per three campaign days at most                  | A world had six open recruits for all players. By day 20 nobody was left, and a company of two could not rebuild                   |
| «Whose wolves», the raider standard, the river camp and the raid camp advise two companies             | Three starting fighters win 1% to 26% of these in simulation                                                                       |

Needed from the owner before a date can be set, because they cost money or bind players:

| Decision                               | Recommendation                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------ |
| Identity provider and account recovery | One hosted OpenID provider with email recovery. The server never stores passwords or email |
| Domain and host                        | The planned 2-core, 4 GB VM. Build the image elsewhere                                     |
| Save policy                            | Progress lasts for the test. At most one reset, announced two weeks ahead                  |
| Merge to `main`                        | After the pull request is reviewed. Push and the pull request need no question             |
| Release of an idle hunt                | 3,000 ticks, 18 real hours, after the first round                                          |

## 4. Work before invitations

In order. One owner per item, and a page that owns its details.

1. **Hosting.** Built: images, proxy, backup and restore scripts, invitations,
   limits, reports. `scripts/ops/rehearse.sh` passed on 23 December at `5d875d35`:
   36 migrations, a refused and an admitted player, a report, a backup and a
   restore with equal rows in 57 tables. On the same images a signed-in player
   founded a company over HTTPS, won a battle over the secure WebSocket and was
   paid. A server restart kept the company, money and skills. The server used
   235 MB. Done when a fresh host does the same from the runbook.
2. **Work that lasts.** Built: bounties, leaving lost jobs, returned cargo and new
   recruits. Not met: a company founded on day 20 earned nothing in the replay.
   Endless work is decided and being built as [living threats](SANDBOX-DEPTH.md#1-living-threats-and-the-renewing-board).
   Until a replay confirms it, a round needs a new world and a common start.
3. **Choices that change a turn.** Done on 23 December in Chrome. A spearman
   learned the long thrust and the rally, used both in one battle, the page was
   reloaded, and the job paid 55 crowns. The shield brace and the armour strike
   worked too: the strike took 34 armour against 15 to 21 for a plain blow.
4. **Four companies replayed.** Done on 23 December, twice, 30 campaign days
   each. Every company always had a legal order. Two or three ended nearly or
   fully broke once work ran out. Three faults it found are fixed. See section 6.
5. **Honest contract card.** Built: danger, advised number of people, night only,
   pay. Section 5 has the figures.
6. **A first fight without a road.** Built: the first bounty at Северный Двор is
   two wolves in daylight, open from the start. Before this the first fight came
   8 minutes 18 seconds after leaving, 7 of them walking, and the local sheepfold
   was four wolves at night.
7. **Remind players that time passes without them.** Done in the roster: it
   names Гордей's service, which covers food, lodging and wages during absence.
   Next, offer the same service in the other three settlements.
8. **Chrome journey.** Done on 23 December on a local stand, see below. Open:
   the packaged site in Chrome, which needs a host with a trusted certificate.
9. **Sandbox depth** and a third replay, then the owner decisions of section 3
   and invitations.

**Chrome check, 23 December.** One person's script, local sign-in, accelerated
clock, 1440×900. The map and a place also fit at 1280×720 and 844×390, and the
job board at 1280×720. Battles were not opened at the two smaller sizes.

| Step                                      | Result                                                       |
| ----------------------------------------- | ------------------------------------------------------------ |
| Sign-in to first pay                      | About 2.5 minutes, one fight of 3 rounds                     |
| Second job                                | Wolves at Березняк, reload in mid-battle, paid               |
| Ten days away                             | Return report opens, food bought, 260 crowns of wages paid   |
| Repair                                    | One order used two kits                                      |
| Retreat from four wolves, give up the job | Three people left alive, the job went back on the board      |
| Everyone killed                           | Same account founded a new company about a minute later      |
| New company after a wipe                  | One click put on eight items, the lost job was open to it    |
| Two armoured raiders                      | All four orders used, won in 5 rounds, 55 crowns, loot taken |

It found and fixed: a crash on opening the map, an outfit button that stopped
after one item, a wage warning shown to everyone, an absence report on every
refresh, the opening fight listed last, raw coordinates on retreat cells and raw
numbers on loot. Unit tests and lint had passed with the crash in place.

Between rounds: a decision on each long road, public traces of other companies,
one chosen ambition. The [comparison](../wiki/genre-pacing.md#5-top-eight-changes)
gives the reasons.

## 5. How hard the fights are

Automated play on both sides, 200 battles per cell, opening equipment, real maps
and enemies, commit `25358c5d`. These are not human win rates (`NOT_MEASURED`).

| No  | Job             | Enemies   | 2 people | 3 people | Two companies of 3 |
| --- | --------------- | --------- | -------: | -------: | -----------------: |
| 05  | Mill beast      | 1 beast   |     100% |     100% |               100% |
| 17  | Torn ear        | 3 wolves  |      91% |  98–100% |               100% |
| 16  | Wolf trail      | 3 wolves  |      56% |     100% |               100% |
| 21  | Toll post       | 2 raiders |      72% |  95–100% |               100% |
| 23  | Sheepfold       | 4 wolves  |      11% |   57–62% |               100% |
| 26  | Raid camp       | 3 raiders |       3% |   24–26% |               100% |
| 03  | Whose wolves    | 6 wolves  |       0% |   10–19% |               100% |
| 09  | Raider standard | 3 raiders |       0% |   13–16% |            99–100% |
| 22  | River camp      | 4 raiders |       0% |     1–2% |            99–100% |

A captain alone won none of 1,800 battles. [Earlier trained runs](M1-QUESTS.md)
at the river camp with six fighters won 5 and 11 of 24, against 82–100% here.
Equipment and rule editions differ. Recheck before changing any price.

A trained fourth fighter raises wins to 97% at the sheepfold, 92% at the raid
camp, 64% at the raider standard, 59% against Whose wolves and 21% at the river
camp. Every battle job names the smallest party that won at least 80%:
[`hunt-advice.ts`](../../apps/web/src/game/hunt-advice.ts).

**The advice counts on whole armour.** In the third replay parties of exactly the
advised size won only 23 of 35 fights. With at most one coat worn down to a quarter
they won 16 of 19, with two or more 7 of 16. The simulator agrees: 200 automated
battles per cell, opening gear, the first people in line without armour.

| Broken coats | Three fighters, five lairs advised for three | Four fighters, seven lairs advised for four |
| -----------: | -------------------------------------------: | ------------------------------------------: |
|            0 |                                      83–100% |                                      84–99% |
|            1 |                                       35–91% |                                      55–98% |
|            2 |                                        5–72% |                                       9–95% |
|            3 |                                        2–36% |                                       4–83% |

So the game now names the people without whole armour before a departure and on the
battle card, and says that the number of fighters is meant for whole armour.

## 6. Accelerated playthroughs

Four scripted companies share one accelerated world and play through the
public HTTP interface. They find dead ends and money problems. They say
nothing about fun or comprehension.

**First replay: build `6c2e515a`, before bounties, the new skill tree and the
last fixes.** Each company played 30 campaign days once, so a difference in
fights can be chance. Cells read old build → new build.

| 30 campaign days              | Cautious    | Hunters   | Traders   | Late starter |
| ----------------------------- | ----------- | --------- | --------- | ------------ |
| Last day with something to do | 6 → 10      | 8 → 18    | 1 → 1     | none → none  |
| Crowns at the end             | 1013 → 1136 | 798 → 15  | 387 → 383 | 850 → 412    |
| Fights won                    | 0/1 → 0/1   | 2/4 → 6/9 | none      | none         |
| Days blocked by hunger        | 0 → 0       | 0 → 0     | 0 → 0     | 12.9 → 0     |
| Refusals with no way forward  | 0 → 0       | 1 → 0     | 0 → 0     | 12 → 0       |

Hunger, wages, guard service, exhausted travel and repairs worked in play. What
it found, and what followed:

| Finding                                                                                | Answer                                                      |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Paid work ends by day 10, and a late company gets none                                 | Bounties and returned jobs. Recheck in the next replay      |
| A surrendered raider made the job unpayable                                            | Fixed: the trophy appears once nobody is left to fight      |
| Hunters rested 19.5 of 20.2 days, mostly for morale                                    | Camp restores 25 morale a day, was 10                       |
| Two companies bought 109 of the world's 120 repair kits                                | The shop gains ten kits a day                               |
| Hunters earned 423 crowns and spent 1,308: wages 591, hiring 350, repair 206, food 116 | Open. Bounties add income. Recheck before changing a price  |
| Commands slowed from 34 to 378 ms as the hunters' save reached 10.4 MB                 | Battle evidence is now a digest. Recheck in the next replay |
| Nine fights took 105 repair orders                                                     | Fixed: one order can use several kits                       |

**Second replay: build `f152eaf9`, with the bounties and the new skill tree,
before the last three fixes.** The table is the first of two runs.

| 30 campaign days           | Cautious  | Hunters   | Traders    | Late starter, day 20 |
| -------------------------- | --------- | --------- | ---------- | -------------------- |
| Last payment, campaign day | 12.5      | 12.7      | 3.3        | none                 |
| Fights won                 | 6 of 7    | 10 of 11  | no fights  | no fights            |
| People lost                | 1         | 4         | 0          | 0                    |
| Crowns, start → last pay   | 800 → 554 | 800 → 779 | 800 → 1160 | 850                  |
| Crowns on the last day     | 2         | 164       | 348        | 412                  |
| Days spent recovering      | 4.3       | 3.5       | 0          | 0                    |

- **One world gives about three real days of work.** Day 13 is 76 real hours.
  Two fighting companies took all twelve bounties by then. Traders ran out after
  20 hours. Wages then drain every company.
- **Income covers a fighting company while there is work.** Hunters were 21
  crowns down at their last payment, and 636 down after 17 more days without
  work. Over 30 days of the first replay they lost 783.
- **Saves halved.** The hunters' save reached 4.9 MB, was 10.4. The median order
  took 68 ms in the first five days and up to 305 ms later. Other heavy jobs ran
  on the same machine, so the slowest orders are not a server measurement.
- **Fixed: a lesson blocked payment.** Trophies, contracts and the wages of the
  dead were refused while someone was learning.
- **Fixed: nobody left to hire.** New people now arrive. This alone gives a late
  starter no work: in the repeat run it hired a third person and still earned
  nothing, because no job was left in the world.
- **Fixed: naming an heir could fail with a server error.** It happened once in a
  practice run, when the choice met the settlement of the same battle.
- **The repeat run agrees.** The last bounty was paid on day 11.9, was 12.7. The
  cautious company won 7 of 7 fights and the hunters 12 of 13. The hunters were
  wiped out on day 1.5, founded a new company and played on.
- **A broke company is stuck in practice.** Once it owes wages it cannot pay, the
  guard house refuses it. The cautious company ended with 2 and 1 crowns. Camp and
  part payment stay legal, but nothing earns money when the jobs are gone.

**Third replay: two builds side by side, 17 campaign days each.** `859c6326` has lairs
and orders that never run out, `ea37a5c6` adds the bands on the roads and a second shop
for dressings. Both are older than the double pay, the raids and the situations.

| 17 campaign days, before → after | Cautious      | Hunters       | Traders     |
| -------------------------------- | ------------- | ------------- | ----------- |
| Days with paid work              | 14 → 14       | 15 → 14       | 17 → 17     |
| Crowns an hour after costs       | 0.7 → 1.1     | −5.1 → −5.7   | 12.6 → 16.7 |
| Crowns left over per fight       | −30.7 → −8.0  | −21.2 → −26.9 | no fights   |
| Fights won                       | 23/27 → 22/25 | 27/31 → 27/31 | no fights   |
| People lost                      | 7 → 5         | 10 → 15       | 0 → 0       |

| Finding                                                              | Answer                                                                         |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Work no longer runs out                                              | The first replay's main fault is closed                                        |
| A fight costs 8 to 31 crowns more than it pays, mostly for gear      | Pay for lairs and heavy orders doubled. Recheck in the next replay             |
| The advised number of fighters wins 66%, not 80%                     | Broken armour, see [section 5](#5-how-hard-the-fights-are). The game warns now |
| Grown lairs for two companies block the boards from day 3 on         | They raid and leave. Recheck in the next replay                                |
| Weapon skill grows from 5 to about 19 in 25 fights, defence does not | Now a dodged blow teaches it too. Recheck in the next replay                   |
| A company founded after a defeat starts with 800 crowns again        | Accepted: it loses people, gear and renown                                     |
| Nobody fought the new bands or used the chapel without a healer      | `NOT_MEASURED`                                                                 |

**Fourth replay: build `32e8a87f` with double pay, raids and goals, 17 campaign days.** It
is older than the changes to defence, saves, pictures, map tiles and old companies.

| 17 campaign days, third → fourth | Cautious      | Hunters       | Traders      |
| -------------------------------- | ------------- | ------------- | ------------ |
| Crowns an hour after costs       | 1.1 → 5.6     | −5.7 → 4.4    | 16.7 → 25.0  |
| Crowns left over per fight       | −8.0 → 13.4   | −26.9 → 12.3  | no fights    |
| Fights won                       | 22/25 → 19/20 | 27/31 → 32/35 | no fights    |
| People lost                      | 5 → 2         | 14 → 9        | 0 → 0        |
| Visits to a board without work   | 17/37 → 17/37 | 49/64 → 44/70 | 14/70 → 3/70 |
| Renown on day 17                 | 60 → 90       | 19 → 28       | 78 → 120     |

| Finding                                                                                 | Answer                                                                                 |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| A fight now leaves 12 to 13 crowns, but carrying goods earns five times as much an hour | Open: a question for the owner                                                         |
| Fighters stood in camp 14 of 17 days, mostly until morale was 40 again                  | Open: a question for the owner. A won fight costs a survivor 8 morale and returns none |
| An heir kept the dead captain's party limit: 21 of 35 empty boards had a job for four   | Fixed: the heir's own Leadership counts                                                |
| The world ran out of repair kits, all 280 sold                                          | 240 on the shelf and 120 a day                                                         |
| 12 lairs raided, 8 robbed a settlement; relief ended each robbery within 0.3 days       | Raids work and are barely felt. The traders delivered all 12 relief orders             |
| At the advised number: 10 of 12 won with at most one broken coat, 2 of 3 with more      | Over three worlds 26 of 31 against 9 of 19. The warning stays                          |
| Picking up a trophy took up to 11.7 seconds in an old company                           | Fixed, not measured in play since                                                      |
| Each company reached one or two goals and then stuck                                    | The programs never change a goal, a person can                                         |

One run is one sample. In 7 of the 16 fights with broken coats the programs remembered an
empty shelf that had kits again. No server errors; every purse equals its ledger.

**Sixth replay, still running on 2026-12-25: build `6f94fbc6`, two worlds.** Its first findings:

| Finding                                                                                | Answer                                                                                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Nobody could walk to a lair at the old mill: seven orders to set out were refused      | Fixed: an accepted lair opens the road, as the authored jobs there do                                                     |
| After a death the others were too loaded to pick up the proof and were paid a day late | Open: a question for the owner. A company carries 30 kg for each living member, worn gear included, and no screen says so |
| Ruined armour had no buyer and filled the wagon                                        | Нил pays one crown for the metal of any ruined better piece                                                               |
| The report on return told again of fights that were closed                             | Fixed                                                                                                                     |

The full reports, the driver and the evidence index are on the local branch
`claude/accelerated-playtest-e7a6a6`, in `docs/engineering/PLAYTEST_2026-12-23.md` and
`docs/engineering/PLAYTEST_2026-12-24.md`.

## 7. Stories to add next

Each closes a thread the current jobs leave open and pays all or nothing, as
the contract engine does. Names and facts still need the text and lore pass.

| Follow-up             | After             | Paid choice                      | Unpaid choice           | What changes                          |
| --------------------- | ----------------- | -------------------------------- | ----------------------- | ------------------------------------- |
| Старый брод           | No 12             | Tell Евсей where the ford is, 30 | Carry a sack across     | The camp under the bridge             |
| Бляха с отбитым краем | Nos 13 and 21     | Return the badge to Гордей, 40   | Leave it with Тихон     | What the Березняк board says of taxes |
| Ефим держит слово     | No 03, spared     | Haul the fish waste, 35          | Refuse and warn the inn | Whether wolves return to the bank     |
| Долг Пелагеи          | No 02             | Carry Кондрат's terms, 25        | Speak for her           | Where Пелагея is found                |
| Последние люди Обуха  | Nos 09, 21 and 22 | Escort one to Гордей, 45         | Let them leave          | Ends the raider bounties              |

## 8. Running the test

1. **Rounds of six fresh players.** Fix what stops one or two of them, then
   invite another six. Include a co-op pair, a newcomer to the genre and a
   Battle Brothers veteran.
2. **A new world for every round, 3–5 companies.** Work renews by itself: in the third
   replay every plan had work on 14 to 17 of 17 days. Late guests may join, but a
   company founded on day 20 has been replayed only on an old build.
3. **Two fixed windows a day** so that strangers can meet. The world stays open.
4. **Count from saved receipts:** sign-in, company, equipped, first order, first
   fight, first payment, second job, first return. Add refusals by code and the
   last action before leaving. Use anonymous numbers.
5. **Ask after each session,** first what the player was about to do when they
   stopped. Six to eight questions in total.
6. **State the save policy in the invitation.**
7. **Keep a person on call** for the first evening, with the runbook open.

## 9. Known limits to tell testers or fix

- A company with no money, unpaid wages and no job left cannot recover. It can
  only move, camp and pay in part. Guard service refuses it until wages are paid.
- A company escorting rescued people cannot set out without food for the trip.
- Older fixed roads still refuse a party that runs out of food on the way.
- When rations run short during an absence, one person can eat the last of them
  while another goes hungry. It changes only the hunger shown.
- A trader has money only from supplies sold there, so the first loot in a new
  world may find no buyer.
- About 1,000 ticks of walking without rest, six real hours, exhausts people. The screens
  before a road and a battle name everybody who has less than 40 points of stamina left.
- An ended company has no page. Its record stays in the database.
- A company's save grows with every receipt it keeps. After 15 game days of the
  fourth replay the three saves held 4.3, 5.7 and 7.5 MB. The same saves without
  repeated looks at the company and full copies of evidence hold 1.5, 2.3 and
  3.4 MB, 100 to 230 KB per game day. A three-day round, twelve game days, then
  reaches 1.2 to 2.7 MB. An open battle doubles the save while it lasts, because it
  keeps the company as it was at the start. Trim old receipts before a longer test
  or more than ten companies.
- A first session downloads about 10 MB instead of 40: 3 MB for the map, 1.5 to
  3 MB for a settlement and 5 MB once a battle opens. The inn is `NOT_MEASURED`
  again. Walking into unknown land adds 0.3 MB per step instead of 2.4 MB. The
  turn timer still runs while battle art loads, so a player on a slow line can
  lose the first turn.
- Load with 10 to 20 players and human battle length are `NOT_MEASURED`.
