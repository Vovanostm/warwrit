# Pacing and economy against Battle Brothers and its peers

**23 December 2026.** The current work and its status live in the
[public test plan](../work-packages/PUBLIC-TEST.md).

This page compares numbers for pacing, economy and drop-off. Design lessons and
combat are in [benchmarks](benchmarks.md) and [progression research](progression-research.md).
The Warwrit column describes commit `25358c5d`, before the changes of 23 December.

**Labels.** SOURCED means read on the linked page or in a repository file.
SNIPPET means seen only in a search excerpt, because the page could not be opened.
INFERRED is arithmetic or judgement. UNKNOWN means searched and not found.

## 1. Two defects the comparison exposed

Both ended a player's game and both are fixed on `codex/beta-readiness-plan`.

1. A wiped company locked its account out of the world. A finished company's
   account can now [found another](../architecture/0004-company-identity-succession-boundary.md#amendment-2026-12-23-a-new-company-after-the-run-ends).
   In Battle Brothers 57.2% of players have lost a campaign, and the game expects it.
2. A company away for about 60 real hours ran out of food and could not act.
   It can now [recover](../work-packages/M1-SUPPLIES.md#recovery-after-hunger--23-december-2026).

## 2. Benchmark table

BB = Battle Brothers, WT = Wartales, IO = The Iron Oath, UR = Urtuk,
BL = Bannerlord. Bracketed numbers are sources in §7.

| Row                     | Peers                                                                                                                                                                                                                | Warwrit now                                                                                                                                                                                                           | Gap                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Starting party          | BB 3 [1, SNIPPET], 6–8 within days and 8–12 by day 10 [2]. UR 3, max 6 in a fight [3, SNIPPET]. IO max 4 per dungeon [4, SNIPPET]. WT 5 in one blog [5, SNIPPET]. BL about 10 men advised first, cap 20 [6, SNIPPET] | Captain + 1–2 hires. Capacity 3 until Leadership 25, then 4, 5, 6 at 50 and 75 (`definitions.ts`)                                                                                                                     | Starts level with BB, then stays at 3 while BB triples. The fourth place now opens at Leadership 5 |
| Starting purse          | BB 2,000 crowns and 50 provisions on medium [7, SNIPPET]                                                                                                                                                             | 900 before signing, 850 or 800 after. 30 rations                                                                                                                                                                      | Fine relative to prices                                                                            |
| First fight             | BB opens in or beside a battle in one origin [1, SNIPPET]. Minutes UNKNOWN for all peers                                                                                                                             | 8 min 18 s after first departure, of which 7 min 26 s was travel (scripted, natural time)                                                                                                                             | Creation and equipping come on top. Too slow for a cold tester                                     |
| Fights per hour         | BB about 5 while fighting, from one player's 50 fights in about 10 h [8]. UR 5–8, weak [3, INFERRED]. WT, IO, BL UNKNOWN                                                                                             | 1 fight in 47 min 54 s, so about 1.25                                                                                                                                                                                 | About a quarter of BB's fighting-only rate. Map time is missing from the BB figure                 |
| Fight length            | BB 5 to 20+ min [8]                                                                                                                                                                                                  | About 90 s, 6 rounds (scripted)                                                                                                                                                                                       | Human length NOT_MEASURED                                                                          |
| First level-up          | BB level 2 at 200 XP [9, SNIPPET]. Several men level 2 by day 5 [10]. Minutes UNKNOWN                                                                                                                                | Level 3 to 5 needs 90 XP at 20 per weapon attack, about 5 equal-challenge attacks (INFERRED)                                                                                                                          | Good. It lands in fight 1–2. The question is whether the player notices                            |
| Perks by day 10         | BB one per level up to 11 [9]. First perks around days 6–15, men level 1–4 on day 20, so 0–3 each [10]                                                                                                               | Milestones 3, 5, 10, 15, 25, 60. Day 10 is 60 real hours, so days do not compare                                                                                                                                      | Compare by fights. See the [skill tree](skill-tree.md)                                             |
| Payout vs upkeep        | BB early jobs 150–480 crowns [10]. Eight men cost about 90 wages + 40 food a day [11, SNIPPET], so 1–4 days per job (INFERRED). WT bounties 125–250 krowns [12, SNIPPET], wage per man UNKNOWN                       | Median job 65 crowns. Two hires cost 20 wages + 12 food per campaign day, so 2.0 days per job                                                                                                                         | Ratio matches BB. The clock is wrong, see §3                                                       |
| Travel between towns    | BB day about 105 s at normal speed per one modder's test, unit unconfirmed [13, SNIPPET]. Pause and speed-up exist [14, SNIPPET]. Leg length UNKNOWN. Torn, a real-time persistent peer, 20 min to 5 h [15, SNIPPET] | 7 min 26 s to 23 min 28 s per leg. No pause or speed-up is possible in shared time                                                                                                                                    | The longest leg is Березняк to Тихая Гать, 1,408 s computed from the map                           |
| Jobs available at once  | BB removed its old limit of 3 per settlement [16]. Current count and refresh UNKNOWN. Others UNKNOWN                                                                                                                 | 21 open at world start, 8 follow-ups, one instance each for the whole world                                                                                                                                           | Largest structural gap, see §3                                                                     |
| Enemy variety by day 10 | BB logs show brigands, undead, direwolf and graverobbers within days 1–19 [10]                                                                                                                                       | 5 types in 9 combat jobs: wolf, melee, heavy and bow raiders, one mill beast                                                                                                                                          | Enough for a first test                                                                            |
| Death and injury        | BB players who ever lost a man 85.3%, took a permanent injury 81.5%, lost half the company in a fight 65.8%, lost a campaign 57.2% [17]. WT companion death 55.6% [18]                                               | Real deaths, wounds and succession. Provisional both-sides autoplay with 3 fighters wins 100% at Wolf Trail, 19% at «Чьи волки», 62% at the sheepfold, 16% at the standard, 2% at the river camp (200 seeds per hunt) | Loss is normal in the genre. BB lets the loser start again. Warwrit does not                       |
| World during travel     | BB roaming parties, footprints that keep a chase alive, night penalties to speed and sight [14, SNIPPET, early builds]                                                                                               | One patrol and one armed band on the ford road, look only. 15 min 58 s with no required input. Equipping on the road is refused                                                                                       | No decision on the road                                                                            |

## 3. What the numbers mean

**Upkeep punishes absence, not play (INFERRED from repo constants).** Two hires
cost 32 crowns per campaign day. The recorded 48-minute loop of two jobs cost
about 4 crowns of upkeep and paid 160. Sleeping and working for a day costs 128.
In BB and WT, cost moves only when the player lets time pass, so it prices each
detour. WT ties payday to rests [12]. Here it cannot influence a decision made
while playing.

**The world runs out of work (INFERRED).** All 29 jobs pay 1,845 crowns in total,
1,300 of it in the 21 open ones. Best case, that covers upkeep for:

| Companies of three | Jobs each, once ever | Real days of upkeep covered |
| -----------------: | -------------------: | --------------------------: |
|                  5 |                  5.8 |                         2.9 |
|                 10 |                  2.9 |                         1.4 |
|                 20 |                  1.5 |                         0.7 |

The repo's own estimate for 20 companies is 40 new pieces of work an hour
(`docs/wiki/economy-quests/shared-world.md`). F5 plans renewable work in P1,
after the pilot. That is safe for 3–5 testers and unsafe for 10–20.

Ultima Online is the precedent. Koster says its creatures came from a fixed
pool, players locked the materials up and the bank could not respawn them. He
now calls closed loops a mistake and finds timers dull, preferring causes [19, 20].

## 4. Why players stay and why they quit

### Drop-off between milestones (SOURCED, Steam API, 23 December)

Steam's global percentages, all time. They carry no timing, and the denominator
is Steam's own.

| Game | Early                   | Middle                    | Late                              |
| ---- | ----------------------- | ------------------------- | --------------------------------- |
| BB   | First contract 81.7%    | Full company of 12, 62.7% | Noble contract 48.8%              |
| WT   | First contract 82.4%    | First region story 52.7%  | 1,000 krowns inside a month 41.8% |
| UR   | First win 72.3%         | Second zone 25.9%         | Won the game 7.1%                 |
| IO   | Prologue 46.4%          | Renown 5, 17.9%           | Campaign finished 2.7%            |
| BL   | Tutorial finished 36.9% | Hideout cleared 54.8%     | First fief 39.0%                  |

UR loses about two in three first-fight winners before the second zone. The
steep loss comes after the first loop, so the **second job** is the number to
watch. More BL players clear a hideout than finish the tutorial, which hints
that a long compulsory one is a poor bet.

### Reasons (SOURCED from players, anecdotal)

| Stay                                        | Quit                                                                                | Effect of a shared persistent world (INFERRED)                      |
| ------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Men can die, so fights matter [21]          | Boredom once nobody dies, one player at day 115 [21]                                | Amplifies. A public death has witnesses                             |
| Building a team and testing builds [21, 22] | About 10 h to replace a level 11 man [8]                                            | Breaks if a wipe also ends the account's game                       |
| New places and rare fights [21]             | Same contract text again [21]. All variety seen by about hour 5 in WT [23, SNIPPET] | Breaks. Others consume unique jobs first                            |
| Player sets the pace                        | Too many fights for poor loot in WT and UR [22, 3]                                  | Breaks. No pause, and time costs money offline                      |
| —                                           | Low-tier work gated by renown [24, SNIPPET]                                         | Mixed. A changed town gives a reason to return only if work remains |

**Closest failure: Book of Travels**, a small shared-world RPG with slow travel.
Concurrency was in double digits within months of launch, staff fell from about
35 to 10, and online play ended on 31 July 2026 [25, 26, SNIPPET]. The studio
blames overreach. Good reviews did not fill the world. INFERRED: design for a
tester who meets nobody online.

**Travian** shows absence rules matter. Its vacation mode blocks attacks for up
to 15 days, needs troops at rest, and still lets troops starve [27].

## 5. Top eight changes

Impact 1–5 for a small test. Cost S, M or L by layers touched. All INFERRED.
Items 1–3 need an owner decision on the rule before code.

|   # | Change                                                                                                                                                                                                                                                                                                                                      | Impact | Cost                           | Principle borrowed                                                        | Do not copy                                                                      |
| --: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -----: | ------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
|   1 | **Let a loser start again.** After `GAME_OVER`, offer a new company in the same world. Keep the old one in the archive and its dead in the chronicle. Replace the one-row ownership key with one active company per account                                                                                                                 |      5 | S–M                            | BB: 57.2% have lost a campaign and the game expects it                    | Reviving the dead, or passing money and gear to the new company                  |
|   2 | **Make absence survivable.** First, accept orders after a food shortfall and charge a capped, visible consequence. Second, use the guard service. «Служба Гордея» already covers food, lodging and wages (`economy-accrual.ts`) and exists only at Каменный Брод. Offer it in all four settlements and remind players before a long absence |      5 | S for the text, M for the rest | WT cost follows rests. Travian lets only a resting army go on leave       | Freezing deadlines or the world, paid pauses, Travian's starvation               |
|   3 | **Match companies to work.** Until jobs renew, run a separate world per 3–5 companies. Before 10 or more, add 2–3 funded templates with a new cause, payer and budget each time, and keep at least two open jobs per active company                                                                                                         |      5 | S, then L                      | Koster: causes over timers, no closed pool                                | BB's recycled text, respawning a named victim, personal copies of a unique story |
|   4 | **First fight with no road.** Add a daytime hunt of 1–2 weak foes at Северный Двор, playable at once with the three-step guide. The sheepfold there is four wolves at night and has wiped companies                                                                                                                                         |      4 | S                              | BB starts near a fight. BL's tutorial completion warns against length     | A scripted loss, a compulsory tutorial                                           |
|   5 | **Show the deal honestly.** On each card: danger grade, advised headcount, round-trip time, night-only flag, pay after expected upkeep. The river camp pays 130 and three fighters almost never win it in autoplay                                                                                                                          |      4 | S–M                            | BB skull ratings and negotiable terms [16]                                | Enemies scaled to the player, against an owner decision                          |
|   6 | **Give each long leg one decision.** On the ford and mill roads let a sighting offer wait, detour or approach, each with a stated cost. Allow equipping from packs on the road. Show arrival time in the browser tab so leaving is safe                                                                                                     |      4 | M                              | BB tracks, night and avoidance. Torn keeps some features usable in flight | Ambushing an offline company, a speed-up button                                  |
|   7 | **Traces of other companies.** On return show two or three public facts by name: who rescued whom, what closed, what opened. Build it from existing receipts                                                                                                                                                                                |      3 | S–M                            | Elden Ring-style traces stand in for live meetings [28, SNIPPET]          | Free-text messages, leaked private testimony                                     |
|   8 | **One chosen ambition.** After the first payout, pick one of three goals and show progress on return                                                                                                                                                                                                                                        |      3 | M                              | BB ambitions, already a candidate in `mechanics/ambitions.md`             | Renown gates that hide work                                                      |

Below the line: more enemy types, more skills, a crisis. None fixes a reason a
tester would stop in the first week.

**Order.** 1, 2 and the world-size half of 3 before any invitation. 4 and 5
before the first cold tester. 6–8 between rounds.

## 6. Running the test

1. **Cohort.** Six per player type finds problems, 12 supports interviews, about
   100 supports a measurement [29]. The planned 3–5 finds defects only. Report
   counts, never a retention rate.
2. **Rounds.** Use fresh players each round. Fix after one or two people hit the
   same problem, then retest. One reported Microsoft tutorial study ran about
   16 people this way [30, SNIPPET].
3. **World size.** One world per 3–5 companies until work renews (INFERRED).
4. **Overlap.** Open the world always, and announce two fixed windows so co-op
   can happen. Minimo ran one-hour slots three times in a day [31].
5. **Instrumentation.** A search for analytics or telemetry in server and web
   found none. Derive a funnel from existing receipts: sign-in, company, equipped,
   first order, first fight, first pay, second job, first return. Add idle time
   per leg, refusals by code and last action before leaving. Use anonymous IDs.
6. **Feedback.** A «Сообщить» button that attaches build, place and last refusal.
   Six to eight questions after a session [32, SNIPPET, vendor]. Ask first what
   the player was about to do when they stopped.
7. **Save policy.** State it in the invitation. One developer promises a single
   reset with two weeks' notice [33, SNIPPET]. A rebuild that erased progress is
   the case to avoid [34, SNIPPET]. Suggested: progress lasts for this test, at
   most one announced reset, archive exportable.
8. **Pass marks set before invitations** [35, SNIPPET, vendor]. Suggested for six
   starters: five reach first pay unaided, four accept a second job, three return
   unprompted within 72 hours.
9. **Stop.** Keep the repo list: data loss, duplicated value, leaked knowledge,
   failed restore, blocked progress. Add a tester in a food lock or `GAME_OVER`
   with no way on, and any world with fewer open jobs than active companies.
10. **Access.** Keep private invitations. A Steam Playtest picks testers at random
    and shares no wishlists, hours or reviews with the main app [36, SNIPPET].

## 7. Sources

1. BB origins, SNIPPET: https://battlebrothers.fandom.com/wiki/Origins
2. BB party size by day: https://steamcommunity.com/app/365360/discussions/0/1621724915795295950/
3. Urtuk, SNIPPET: https://turnbasedlovers.com/review/urtuk-the-desolation-2/ and https://torns-games.blogspot.com/2025/03/urtuk-desolation.html
4. Iron Oath, SNIPPET: https://www.bigbossbattle.com/the-iron-oath-review/
5. Wartales start, SNIPPET: https://playgearpro.wordpress.com/2023/04/24/wartales-a-comprehensive-beginners-guide/
6. Bannerlord start, SNIPPET: https://gamerofpassion.com/bannerlord-beginner-guide/
7. BB funds, SNIPPET: https://battlebrothers.fandom.com/wiki/Game_Guide
8. BB fights to level 11, one player: https://steamcommunity.com/app/365360/discussions/0/1644292361960165503/?ctp=3
9. BB XP, SNIPPET: https://battlebrothers.fandom.com/wiki/Level_and_Experience and https://raiderking.com/battle-brothers-what-is-the-max-level-answered/
10. BB day logs, about 2017: https://forum.quartertothree.com/t/battle-brothers-ignominy-challenge/135001
11. BB upkeep, SNIPPET: https://forums.somethingawful.com/showthread.php?threadid=3832936&userid=29347
12. Wartales krowns, SNIPPET: https://wartales.fandom.com/wiki/Krowns
13. BB day length, SNIPPET: https://steamcommunity.com/app/365360/discussions/0/1621726179562805007/
14. BB map, SNIPPET: https://battlebrothersgame.com/dev-blog-36-strategic-worldmap/ , https://www.indiedb.com/games/battle-brothers/news/dev-blog-17-progress-update-villages-daynight-cycle-banners-and-more , https://www.rpgwatch.com/forums/threads/battle-brothers-a-turn-based-strategy-rpg-mix-for-pc-mac-and-linux.23157/page-7
15. Torn travel, SNIPPET, tables conflict: https://wiki.torn.com/wiki/Travel and https://torncity.fandom.com/wiki/Travelling
16. BB contracts: http://battlebrothersgame.com/dev-blog-61-progress-update-contracts-part-1/
17. BB achievements: https://steamcommunity.com/stats/365360/achievements
18. Achievements for 1527950, 1181830, 699330, 261550: api.steampowered.com `GetGlobalAchievementPercentagesForApp`. Iron Oath milestones read from internal names
19. https://www.raphkoster.com/games/snippets/did-players-destroy-the-uo-ecology/
20. https://www.raphkoster.com/2006/06/05/uos-resource-system-part-3/
21. BB boredom thread: https://steamcommunity.com/app/365360/discussions/0/1729837292649377491/
22. Wartales grind thread: https://steamcommunity.com/app/1527950/discussions/0/3827539750712587615/
23. Wartales variety, SNIPPET, search summary did not name the exact thread
24. BB renown gate, SNIPPET: https://steamcommunity.com/app/365360/discussions/0/5913806367102424480
25. Book of Travels layoffs, SNIPPET: https://www.pcgamer.com/tiny-mmo-book-of-travels-developer-lays-off-staff-but-promises-development-will-continue/
26. Book of Travels closure, SNIPPET: https://www.mmorpg.com/news/might-and-delight-shutting-down-book-of-travels-servers-in-july-will-be-playable-offline-2000137809
27. https://support.travian.com/en/articles/61-vacation-mode
28. SNIPPET: https://arxiv.org/pdf/2204.10949
29. https://gamesuserresearch.com/how-many-players-do-i-need-for-a-playtest/
30. RITE, SNIPPET, headcount reported as 15 or 16: https://measuringu.com/rite-method/
31. https://www.mmorpg.com/columns/indie-mmo-spotlight-broken-android-2000139192
32. SNIPPET: https://www.launchlens.io/blog/steam-playtest-guide
33. SNIPPET: https://store.steampowered.com/app/5215230/Valdrys/
34. SNIPPET: https://brokenoath.wiki/guides/start/playtest-status/
35. SNIPPET: https://blog.playio.co/steam-playtest-guide
36. SNIPPET: https://partner.steamgames.com/doc/features/playtest

**Limits.** No peer game was played. Forum numbers are single players, some from
2016–2019 builds. Warwrit timings are one scripted run in natural time. Automated
battle rates are not human win rates.
