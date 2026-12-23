# Sandbox depth: a world that keeps giving work and fighters worth keeping

**23 December 2026 · Branch `codex/beta-readiness-plan` · In progress**

This page owns the rules and steps that take Warwrit from a three-day world to a
lasting mercenary sandbox. Invitations and hosting stay in the
[public test plan](PUBLIC-TEST.md).

## Player goal

A captain always finds a danger worth choosing, comes home with better gear or
new scars, and knows people by more than their numbers. Today every job is
written by hand and paid once, so a world runs dry in about three real days
([measured](PUBLIC-TEST.md#6-accelerated-playthroughs)).

## Owner decisions, 23 December 2026

The owner asked for the depth of Battle Brothers with as much autonomy as
possible: «твоя задача максимально автономно довести игру до состояния battle
bros. grill me only for mechanics, players, game logic». Engineering, tests,
pushing this branch and its pull request need no further question. Merging,
deployment, paid services and automation still follow
[AGENTS.md](../../AGENTS.md#permission-policy--current-as-of-2026-10-25).

| Question                                   | Owner's answer                                                                                                                                                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where endless work and its money come from | Living threats **and** a job board. Lairs appear and grow until someone clears them, and the settlement that suffers pays from a treasury that refills every campaign day. The board keeps issuing repeatable orders |
| Who can start a fight on the road          | Both sides. Enemy bands walk the map, are seen in advance and can catch a travelling company. A company resting in a settlement is safe, and a field camp takes the risk already decided on 7 October                |
| What zero health means                     | A chance to survive with a permanent injury when the company holds the field. People abandoned in a retreat die                                                                                                      |
| How gear grows                             | Three or four tiers. Better gear comes off strong foes in the state you left it. Rare named items lie in dangerous lairs                                                                                             |
| How large a company gets                   | Slow growth, as now: three places, a fourth at Leadership 5, a fifth at 50, a sixth at 75                                                                                                                            |
| How recruits differ                        | A visible past that sets price and strong sides, one or two traits and a hidden talent, revealed with time or by a paid tryout                                                                                       |
| What renown gives                          | Better pay and heavier orders, later service to the duchies. Each settlement also remembers help and harm. Simple work always stays                                                                                  |
| Who is paid for a shared target            | Whoever brings the trophy. Personal orders from the board stay with one company and its helper                                                                                                                       |

Unchanged: a shared world without pause, foes never scale to the visitor, growth
by practice, no PvP.

## Order of work

Each step must be playable before the next one starts.

1. **Living threats and the renewing board.** Without them nothing else has time to matter.
2. **Survival with injuries.** Makes a won fight leave a mark.
3. **Gear tiers and named items.** Makes a dangerous lair worth the risk.
4. **Pasts, traits and talents.** Makes one recruit different from another.
5. **Renown and settlement memory.** Connects one job to the next.
6. **Bands that roam and attack.** Makes the road part of the game.

## 1. Living threats and the renewing board

**Player goal.** Come back after any absence, see which danger grew while you
were gone, and choose one you can beat for money the village can pay today.

**Today.** 41 jobs, each written by hand and paid once. The last is paid on
campaign day 12 to 13. After that wages drain every company.

### Rules

- A **lair** is a pack or a camp in one of eight places. It grows by one step a
  campaign day until its cap, and only while nobody has taken it or fought it.
  A company that lost there finds the same foes with the same wounds.
- Foes and pay depend on the place and the lair's age, never on who comes.
- **Pay follows the foes:** wolf 15, axeman or archer 25, heavy 35, plus 5 for each
  foe after the first. This repeats the pay of the authored jobs.
- **The village pays from what the lair costs it.** A lair is created with exactly
  its own pay, and growth replaces that sum. Untouched money cannot pile up: eight
  full lairs hold at most 630 crowns. New money enters only when a lair opens or
  grows, at most 560 crowns a campaign day for the whole world.
- **Number of lairs** follows the companies active in the last three real days: one
  each, at least five and at most eight. A cleared place opens again on the next
  campaign day, so the longest wait is six real hours.
- **The reward is open to everyone.** Any company may take a lair that has no
  running battle and no trophy, even when another company took it earlier. The one
  that starts the fight holds the field. Whoever presents the trophy is paid, once.
- A trophy that a company keeps for itself does not hold the place closed.
- The first lairs of each place stay small, so a company of two always has work.
- The authored bounties already open in an old world stay valid. No new ones open,
  except the opening fight, and their place gets a lair once they are paid.

| Place        | Payer, where                   | Foes, first → cap         | Pay      |
| ------------ | ------------------------------ | ------------------------- | -------- |
| `fold`       | Ерёма, sheepfold by day        | 2 → 3 wolves              | 35 → 55  |
| `meadow`     | Тихон, Березняк                | 2 → 3 wolves              | 35 → 55  |
| `landing`    | Фрол, Тихая Гать               | 2 axemen → and a heavy    | 55 → 95  |
| `gate`       | Гордей, toll field in Березняк | axeman and archer         | 55       |
| `ferry`      | Фрол, river camp               | axeman, heavy → 2 archers | 65 → 125 |
| `pack`       | Фрол, the river bank           | 3 → 6 wolves              | 55 → 115 |
| `night-fold` | Ерёма, sheepfold at night      | 3 → 4 wolves              | 55 → 75  |
| `stray`      | Тихон, the bank field          | 2 → 3 wolves              | 35 → 55  |

### How it is stored

No new table. The lair's ID carries its place, birth day and step, for example
`ci.m1.lair-ferry.12.2`, and one pure function rebuilds the whole profile from
that ID. A reader opens and grows lairs under the campaign clock lock, as
bounties work today. Growth replaces the untouched rows. A seat, a battle or a
trophy freezes the lair. Released numbers never change: new gear and foes come
as new places.

### What the player sees

The board says who is asking, what lives there, how many foes, since when, the pay
today and how many fighters won at least 80% of simulated battles. If the lair
grew between reading and accepting, the order is refused and the card refreshes.
If another company took it over, the card says that the reward is open again.

### Steps

- [ ] **1A. Lairs at the known places.** Fight, lose, let another company win, be
      paid once, see a new one the next day, restart the server.
- [ ] **1B. Lairs in the wilds.** Old ruins, bridges and woods of the atlas become
      places a company can walk to, scout and clear.
- [ ] **1C. Repeat orders.** One delivery per settlement per campaign day, plus a
      personal hunt that only its owner may finish.

## 2. Survival with permanent injury

**Player goal.** Win a hard fight, find a fallen friend alive under the bodies and
decide whether a man with one eye still belongs in the front line.

**Today.** Zero health always means death.

### Rules

- A fallen fighter may survive only if their side won and at least one person of
  the same company still stands on the field. After a retreat, a defeat, the
  round limit or a wipe, everyone who fell is dead, as now.
- The chance is 50%, one constant. Battle Brothers takes less, but a company here
  has three to six people and each death costs more. The roll is a hash of the
  battle and the fighter, so a retry gives the same answer.
- A survivor returns with 1 health, a severe wound that needs ordinary care and
  one permanent injury they do not have yet. With all seven they survive with the
  wound alone. Gear stays on them with its battle wear.
- A captain who falls and survives stays captain. No heir is asked for.
- The result is decided when the battle settles. Combat commands, random numbers
  and replays do not change.

| ID                      | Name                  | Effect                             |
| ----------------------- | --------------------- | ---------------------------------- |
| `injury-lost-eye`       | Потерян глаз          | Accuracy −10                       |
| `injury-broken-hand`    | Искалеченная кисть    | Accuracy −5                        |
| `injury-limp`           | Хромота               | Initiative −12                     |
| `injury-deaf-ear`       | Глухота на одно ухо   | Initiative −5                      |
| `injury-stiff-shoulder` | Перебитое плечо       | Defence −5                         |
| `injury-bad-ribs`       | Плохо сросшиеся рёбра | Defence −3                         |
| `injury-head`           | Травма головы         | Cannot study from books or lessons |

An injury cannot be treated and does not ask for care. The battle result and the
roster name it and state its effect. An older build cannot read a save with an
injury, so this only rolls forward.

### Step

- [ ] **2A.** Win with one fighter down, see them alive with the injury in the
      result and the roster, treat the wound, fight again with the penalty. Check
      with real SQL, a captain who fell, a retreat and a wipe.

## 3. Gear tiers and named items

**Player goal.** Beat a dangerous foe, take the mail off its back in the state
the fight left it, repair it and feel the difference in the next battle.

**Today.** Armour points come from the item, so a new coat works at once. A
weapon item only names one of five combat profiles, and all numbers live in the
ruleset, so a better axe would hit exactly like a poor one.

### Rules

- The five profiles stay as weapon **classes**: animation, orders and reach. An
  item of tier 2 or higher carries its own numbers into battle in an optional
  frozen field `weapon` on the combat unit. The field is absent for every
  existing item, so stored battles, bindings and replays keep their bytes.
- **Burden.** Heavy armour lowers maximum stamina by its burden and initiative by
  half of it, rounded down. Existing armour has burden 0.
- A war axe ignores the damage reduction a raised shield gives its bearer.
- Accuracy never comes from an item.
- Foes wear gear by the kind and age of their lair, never by who comes. Existing
  hunts keep their exact gear.
- Loot keeps the condition it had at the end of the fight.
- `COMPANY_CATALOGUE_VERSION` stays. Item IDs are only added.

| Weapon         | Name          | Tier | Class, skill         | Damage |  AP | Stamina | Penetration | Armour damage | Price, resale |
| -------------- | ------------- | ---: | -------------------- | ------ | --: | ------: | ----------: | ------------: | ------------- |
| `war-axe`      | Боевой топор  |    2 | raider, blades       | 22 ± 4 |   3 |      14 |         20% |          110% | 60, 12        |
| `war-spear`    | Боевое копьё  |    2 | spear, polearms      | 23 ± 3 |   3 |      15 |         20% |           95% | 55, 11        |
| `knight-sword` | Рыцарский меч |    3 | sword-shield, blades | 26 ± 4 |   3 |      12 |         25% |           85% | not sold, 30  |
| `great-sword`  | Большой меч   |    3 | great-weapon, heavy  | 36 ± 5 |   4 |      20 |         40% |          140% | not sold, 35  |
| `war-bow`      | Боевой лук    |    3 | bow, archery         | 22 ± 4 |   4 |      18 |         30% |           80% | not sold, 28  |

| Armour          | Name                | Tier | Slot | Points | Weight, kg | Burden | Price, resale |
| --------------- | ------------------- | ---: | ---- | -----: | ---------: | -----: | ------------- |
| `leather-coat`  | Кожаный доспех      |    2 | body |     60 |          7 |      4 | 90, 12        |
| `kettle-helmet` | Железная шапка      |    2 | head |     30 |        2.2 |      1 | 45, 8         |
| `mail-coat`     | Кольчуга            |    3 | body |     85 |         11 |     10 | not sold, 28  |
| `mail-helmet`   | Шлем с бармицей     |    3 | head |     45 |          3 |      3 | not sold, 16  |
| `plate-coat`    | Пластинчатый доспех |    4 | body |    115 |         15 |     18 | not sold, 45  |
| `great-helmet`  | Шлем с личиной      |    4 | head |     60 |          4 |      6 | not sold, 24  |

Numbers are provisional until the balance runner has played them.

**Resale** of these items scales with their condition. The price per armour point
stays under the 0.4 crowns that a point of repair costs, so buying repairs to
sell for profit never pays.

**Named items.** `ItemInstance` may carry `named: { nameId, bonuses }`. Two
bonuses are rolled from the world ID and the foe ID, so the server can recompute
and refuse a forged item. Weapons roll from damage +2 to +4, armour damage +15 to
+30 points and stamina cost −2 to −3. Armour rolls from points +10 to +20% and
burden −30 to −50%.

**Held back.** A mace, a war hammer and a halberd need their own frames in a
company fighter's hands, because one weapon may not be drawn as another
([combat](../wiki/combat.md)). A dagger has no job without swapping weapons
in battle.

### Steps

- [ ] **3A. Numbers from the item.** Catalogue, optional combat field, burden,
      named items in the save. Check: a stored battle replays the same, and a
      mail coat changes the next battle.
- [ ] **3B. Foes wear it and drop it.** Only on new lairs. Check with real SQL:
      loot keeps its condition, is worn and counts in the next fight.
- [ ] **3C. The shop sells tiers 1 and 2** at Каменный Брод, with a finite shelf.
