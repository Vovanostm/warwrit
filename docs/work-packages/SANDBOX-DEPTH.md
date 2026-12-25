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

## Owner decisions, 24 December 2026

| Question                                                   | Owner's answer                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What a fight should earn                                   | Fight jobs and trophies pay more, so a won fight covers wounds and hiring. Deliveries stay the quiet reserve income                                                                                                                                                  |
| What happens to a lair that nobody clears                  | It raids. After two days at its peak the band robs the settlement, prices there rise for a while, the lair stands empty, and later a new weak one opens in its place                                                                                                 |
| Where the situations of settlements come from              | From lairs and from time. A lair nearby makes bread dearer and people do not hire on until it is dealt with. A fair, recruiters and cattle plague come on their own days. Each has a cause, an effect on prices or hiring, and work that ends it                     |
| What a company plays for between crises                    | It chooses one goal out of three, such as beating a pack at night, dressing four people in leather or clearing the mill. The reward is renown and a sign on the banner or a nickname. Then it chooses again                                                          |
| Why carrying pays more than fighting                       | A parcel attracts bands. They notice a loaded company from farther away and chase it for longer. A closed tab no longer protects a company on the road: the AI fights for it and retreats from a stronger foe, as decided on 7 October. The pay for deliveries stays |
| How fighters get back to a fight sooner                    | A victory lifts spirits: 10 morale to everybody who still stands on a field that was held, up to the usual 50. After a defeat only rest helps                                                                                                                        |
| The next large step                                        | The war of the duchies, the first crisis                                                                                                                                                                                                                             |
| What begins that war                                       | The day of the world. Signs from campaign day 16, war from day 20, about three real days, then the world recovers                                                                                                                                                    |
| The next step after the war                                | New foes                                                                                                                                                                                                                                                             |
| Which new foes come first                                  | All four: grave beasts, bone keepers, boars and a bear                                                                                                                                                                                                               |
| What if a grave beast reaches the body of a fallen fighter | The fighter dies: nobody finds an eaten one alive, and the beast grows stronger. A body that was defended in time keeps its chance                                                                                                                                   |
| How common are the walking dead                            | Rare and only at night: one or two places, empty by day, well paid, and people speak of them in whispers                                                                                                                                                             |
| What a killed beast leaves besides the pay                 | Hides, tusks and bones for gear: a master in town makes something special of them                                                                                                                                                                                    |
| The next step after new foes                               | Escorts                                                                                                                                                                                                                                                              |
| Whom a company takes along                                 | A merchant with a cart, refugees, and wounded people                                                                                                                                                                                                                 |
| What they do in a battle                                   | They hide by themselves and keep behind the fighters. The captain covers them and does not steer them                                                                                                                                                                |
| What if some of them die                                   | Pay by those who arrive. Renown only when all do. When nobody arrives there is no pay, and the settlement remembers it as harm                                                                                                                                       |
| How a group is attacked                                    | Both ways. Bands of the road see it from farther away and chase it longer, and they are seen in advance. A costly convoy has an ambush too, and people warn about it before the company signs                                                                        |

Rows five to eight came after the [fourth replay](PUBLIC-TEST.md#6-accelerated-playthroughs).

## Order of work

Each step must be playable before the next one starts.

1. **Living threats and the renewing board.** Without them nothing else has time to matter.
2. **Survival with injuries.** Makes a won fight leave a mark.
3. **Gear tiers and named items.** Makes a dangerous lair worth the risk.
4. **Pasts, traits and talents.** Makes one recruit different from another.
5. **Renown and settlement memory.** Connects one job to the next.
6. **Bands that roam and attack.** Makes the road part of the game.
7. **Raids and situations of settlements.** Give waiting a price and each settlement its own days.
8. **Pay for fights.** Lets a fighting company live by fighting.
9. **Goals of the company.** Give a captain something of their own to play for.
10. **War of the duchies.** Gives strong companies an end to play for and changes the settlements.
11. **New foes.** Makes one fight unlike another and gives a reason to hunt beyond money.
12. **Escorts.** Gives a battle another aim than beating the others.

## 1. Living threats and the renewing board

**Player goal.** Come back after any absence, see which danger grew while you
were gone, and choose one you can beat for money the village can pay today.

**Today.** 41 jobs, each written by hand and paid once. The last is paid on
campaign day 12 to 13. After that wages drain every company.

### Rules

- A **lair** is a pack or a camp in one of nine places. It grows by one step a
  campaign day until its cap, and only while nobody has taken it or fought it.
  A company that lost there finds the same foes with the same wounds. Two days after
  its cap an untouched lair [raids](#raids).
- Foes and pay depend on the place and the lair's age, never on who comes.
- **Hunger does not stop a fight.** A company that ran out of food at the place may
  still start it, alone or with a hungry helper. It fights with what hunger left it.
- **Pay follows the foes.** The sums on this page are the first ones; lairs opened
  later pay [twice as much](#8-pay-for-fights): wolf 15, axeman or archer 25, heavy or veteran 35,
  deserter 50, captain 90, plus 5 for each foe after the first. The first three
  prices repeat the pay of the authored jobs.
- **The village pays from what the lair costs it.** A lair is created with exactly
  its own pay, and growth replaces that sum. Untouched money cannot pile up: all
  nine lairs, fully grown, hold 920 crowns. New money enters only when a lair opens
  or grows, at most 485 crowns a campaign day for the whole world.
- **Number of lairs** follows the companies active in the last three real days: one
  each, at least five and at most eight. A cleared lair is replaced on the next
  campaign day, so the longest wait is six real hours.
- **Places take turns.** The place that stood empty longest opens next, so every one
  comes up even in a small world. The two easy places, `fold` and `meadow`, do not
  wait for a turn and may bring the board one or two above its count. Places that
  never held a lair open in the order of the table below, so `mill` comes last.
- **The reward is open to everyone.** Any company may take a lair that has no
  running battle and no trophy, even when another company took it earlier. The one
  that starts the fight holds the field. Whoever presents the trophy is paid, once.
- A trophy that a company keeps for itself does not hold the place closed.
- `meadow` never grows and always reopens, so a company of two has a fight it can win.
- The authored bounties already open in an old world stay valid. No new ones open,
  except the opening fight, and their place gets a lair once they are paid.

| Place        | Payer, where                   | Foes, first → cap                                                        | Pay            |
| ------------ | ------------------------------ | ------------------------------------------------------------------------ | -------------- |
| `fold`       | Ерёма, sheepfold by day        | 2 → 3 wolves                                                             | 35 → 55        |
| `meadow`     | Тихон, Березняк                | 2 wolves, never grows                                                    | 35             |
| `landing`    | Фрол, Тихая Гать               | 2 axemen → and a heavy → and a veteran                                   | 55 → 95 → 135  |
| `gate`       | Гордей, toll field in Березняк | axeman and archer → and a veteran                                        | 55 → 95        |
| `ferry`      | Фрол, river camp               | axeman, heavy → 2 archers                                                | 65 → 125       |
| `pack`       | Фрол, the river bank           | 3 → 6 wolves                                                             | 55 → 115       |
| `night-fold` | Ерёма, sheepfold at night      | 3 → 4 wolves                                                             | 55 → 75        |
| `stray`      | Тихон, the bank field          | 2 → 3 wolves                                                             | 35 → 55        |
| `mill`       | Гордей, yard of the old mill   | deserter with a shield, axeman → and a deserter archer → and the captain | 80 → 135 → 230 |

### How it is stored

No new table. The lair's ID carries its place, birth day and step, for example
`ci.m1.lair-ferry.12.2`, and one pure function rebuilds the whole profile from
that ID. A reader opens and grows lairs under the campaign clock lock, as
bounties work today. Growth replaces the untouched rows. A seat, a battle or a
trophy freezes the lair. Released numbers never change: new gear and foes come
as new places.

### How hard each lair is

Automated play on both sides, 200 battles per cell, opening gear and morale, real
fields, commit `db1d8908`; the steps with a veteran and all of `mill` were measured
with step 3B. The fourth person is trained. These are not human win rates
(`NOT_MEASURED`).

| Lair, foes            | Captain and swordsman | Captain and spearman | Three | Four | Advice                 |
| --------------------- | --------------------: | -------------------: | ----: | ---: | ---------------------- |
| `fold`, 2 wolves      |                   99% |                  94% |  100% | 100% | two                    |
| `fold`, 3             |                   68% |                  22% |   99% | 100% | three                  |
| `meadow`, 2 wolves    |                   99% |                  98% |  100% | 100% | two                    |
| `stray`, 2 wolves     |                  100% |                  99% |  100% | 100% | two                    |
| `stray`, 3            |                   49% |                  22% |  100% | 100% | three                  |
| `landing`, 2 axemen   |                   94% |                  81% |  100% | 100% | two                    |
| `landing`, + heavy    |                    1% |                   0% |   29% |  96% | four                   |
| `landing`, + veteran  |                    0% |                   0% |    1% |  33% | two companies          |
| `gate`, axe and bow   |                   68% |                  52% |  100% | 100% | three                  |
| `gate`, + veteran     |                    1% |                   0% |   46% |  97% | four                   |
| `ferry`, axe, heavy   |                   25% |                  21% |   89% | 100% | three                  |
| `ferry`, + bow        |                    1% |                   0% |   46% |  99% | four                   |
| `ferry`, + 2 bows     |                    0% |                   0% |    2% |  58% | two companies          |
| `pack`, 3 wolves      |                   69% |                  39% |  100% | 100% | three                  |
| `pack`, 4             |                   24% |                   3% |   80% |  99% | three                  |
| `pack`, 5             |                    3% |                   0% |   57% |  98% | four                   |
| `pack`, 6             |                    0% |                   0% |   31% |  97% | four                   |
| `night-fold`, 3       |                   68% |                  22% |   99% | 100% | three                  |
| `night-fold`, 4       |                   16% |                   2% |   64% | 100% | four                   |
| `mill`, deserter, axe |                    3% |                   5% |   76% | 100% | four                   |
| `mill`, + archer      |                    0% |                   0% |    1% |  30% | four in armour         |
| `mill`, + captain     |                    0% |                   0% |    0% |   3% | two armoured companies |

Better gear and more people open the hardest steps. «Armour» changes only the
armour, «full» the weapons too.

| Lair, foes            | Four, tier 2 armour | Four, tier 3 armour | Four, full tier 3 | Two companies of three | The same, tier 2 armour | Two companies of four |
| --------------------- | ------------------: | ------------------: | ----------------: | ---------------------: | ----------------------: | --------------------: |
| `gate`, + veteran     |                100% |                100% |              100% |                   100% |                    100% |                  100% |
| `landing`, + veteran  |                 66% |                 87% |               97% |                    97% |                    100% |                  100% |
| `mill`, deserter, axe |                100% |                100% |              100% |                   100% |                    100% |                  100% |
| `mill`, + archer      |                 90% |                 95% |              100% |                   100% |                    100% |                  100% |
| `mill`, + captain     |                 33% |                 70% |               81% |                    31% |                     98% |                   98% |

The advice is the smallest party that wins at least 80% with opening gear. When
none does but four in tier 2 armour do, the card asks for four in leather or
better. Two companies of three with opening gear beat the captain in only 31%.

### What the player sees

The board says who is asking, what lives there, how many foes, since when, the pay
today and how many fighters won at least 80% of simulated battles. If the lair
grew between reading and accepting, the order is refused and the card refreshes.
If another company took it over, the card says that the reward is open again.

### Lairs in the wilds

Every lair of step 1A stands at a village or at the mill, so a captain has no reason
to leave the four roads. Five old places of the painted atlas become harder and richer
targets. Times are one way on foot from the payer, computed with the released
navigation field.

| Place       | Where           | Payer, road        | Foes, first → cap                                            | Road money |
| ----------- | --------------- | ------------------ | ------------------------------------------------------------ | ---------: |
| `bridge`    | Караульный мост | Тихон, 4 minutes   | axeman, archer → and an axeman → and a heavy                 |         10 |
| `redoubt`   | Земляные редуты | Ерёма, 6 minutes   | veteran, axeman → and an archer → and a veteran              |         10 |
| `ruin`      | Вязов           | Тихон, 7 minutes   | 3 axemen → and an archer → and a heavy                       |         15 |
| `graves`    | Братские ямы    | Фрол, 10 minutes   | 4 wolves at night → 5 → 6                                    |         15 |
| `tollhouse` | Пустая мытарня  | Гордей, 14 minutes | deserter, deserter archer → and a deserter → and the captain |         25 |

- Everything from step 1A holds: growth, takeover, one payment, frozen while touched,
  a pure profile from the ID. Pay is the price of the foes plus the road money.
- **Their own count.** Two wild lairs stand at once, three when more than five
  companies are active. They take turns among themselves and never use up the places
  of the village lairs, so a beginner's board stays as it is.
- **The captain of `tollhouse` always carries a named item.** Near a village that is
  one captain in three. Far places are where such things are found.
- **The payer shows the way.** Accepting puts the marker and a strip along the road to
  it on the company's map, so the order can be walked with one click. Fog still hides
  everything beside the road. A company that never took the order can find the place
  on its own.
- **At the place** the company sees its name, what the place looks like, who is there
  and the button that starts the fight. There is no shop, healer or board. An empty
  place says that nobody is here.
- The battlefield reuses the released hunt map that suits the ground.
- Only the painted world has these places. The old test map keeps its nine.
- The advice is measured the same way as in the table above, before the texts name it.

Automated play on both sides, 200 battles per cell, commit `5a93adcd`. Not human win
rates (`NOT_MEASURED`). «2 of 3» are two companies of three people each.

| Lair, step     | Pay | Captain and swordsman | Three |  Four | Four, tier 2 armour | Four, full tier 3 | 2 of 3 | 2 of 3, tier 2 armour | 2 of 4 | 2 of 4, tier 2 armour | Advice                 |
| -------------- | --: | --------------------: | ----: | ----: | ------------------: | ----------------: | -----: | --------------------: | -----: | --------------------: | ---------------------- |
| `bridge`, 1    |  65 |                 82.5% |  100% |  100% |                100% |              100% |   100% |                  100% |   100% |                  100% | two                    |
| `bridge`, 2    |  95 |                    1% |   73% |  100% |                100% |              100% |   100% |                  100% |   100% |                  100% | four                   |
| `bridge`, 3    | 135 |                    0% |  2.5% |   57% |               96.5% |              100% |    99% |                  100% |  99.5% |                  100% | four in armour         |
| `redoubt`, 1   |  75 |                 30.5% | 91.5% |  100% |                100% |              100% |   100% |                  100% |   100% |                  100% | three                  |
| `redoubt`, 2   | 105 |                    0% |    9% | 83.5% |                100% |              100% |  99.5% |                  100% |   100% |                  100% | four                   |
| `redoubt`, 3   | 145 |                    0% |  0.5% | 45.5% |               74.5% |               95% |  83.5% |                  100% |   100% |                  100% | two companies          |
| `ruin`, 1      | 100 |                  4.5% |   38% |   98% |                100% |              100% |   100% |                  100% |   100% |                  100% | four                   |
| `ruin`, 2      | 130 |                    0% |    0% |   34% |               90.5% |             99.5% |   100% |                  100% |   100% |                  100% | four in armour         |
| `ruin`, 3      | 170 |                    0% |    0% |  1.5% |                8.5% |             49.5% |  84.5% |                  100% |    85% |                  100% | two companies          |
| `graves`, 1    |  90 |                 12.5% |   83% |  100% |                100% |              100% |   100% |                  100% |   100% |                  100% | three                  |
| `graves`, 2    | 110 |                  0.5% |   40% |  100% |                100% |              100% |   100% |                  100% |   100% |                  100% | four                   |
| `graves`, 3    | 130 |                    0% | 22.5% |   85% |               97.5% |              100% |   100% |                  100% |   100% |                  100% | four                   |
| `tollhouse`, 1 | 130 |                    1% |   63% | 97.5% |                100% |              100% |   100% |                  100% |   100% |                  100% | four                   |
| `tollhouse`, 2 | 185 |                    0% |    0% | 11.5% |               84.5% |              100% |    89% |                  100% |  98.5% |                  100% | four in armour         |
| `tollhouse`, 3 | 280 |                    0% |    0% |    1% |               13.5% |               75% |    53% |                   91% |  86.5% |                 98.5% | two armoured companies |

Three standing lairs hold at most 595 crowns in unpaid rewards. A build before this
step does not know these places and its hunt board fails while a trophy from one is
unpaid, so 1B only rolls forward once a company has won such a lair.

### Repeat orders

A captain who has no strength for a fight today still earns the day's wages on the
road, and later meets the bands that watch it.

- Each of the four settlements keeps one delivery on its board. Every campaign day
  it asks for a new one. An untouched order is replaced, and its money goes with it.
- An accepted order stays with that company. Like every delivery it takes no helper.
  The settlement offers
  another one on the next day, so the board gives at most four orders a day.
- Each settlement sends to the other three in turn, with its own cargo and words
  for each road. The day alone decides, so every company reads the same board.
- **Pay follows the road:** 20 crowns for the shortest, up to 35 for the longest,
  fixed for each pair. That is about a day of wages for two or three people.
- A company may hold two repeat orders at once, so two parcels for one road are a
  good find and nobody can empty every board.
- An accepted order must arrive within four campaign days, 24 real hours, so an
  evening player can finish it the next evening. Later it expires unpaid, and the
  settlement remembers.
- Like a lair, the ID carries everything: `ci.m1.order-<from>-<to>.<day>`.

### Steps

- [x] **1A. Lairs at the known places.** Fight, lose, let another company win, be
      paid once, see a new one the next day, restart the server.
- [x] **1B. Lairs in the wilds.** Take the order, walk there along the shown road, see
      the foes, win, take the loot, return for the pay. Then let another company clear
      it first, lose once, find it empty, restart the server.
- [x] **1C. Repeat orders.** One delivery per settlement per campaign day. Take one,
      deliver it, be paid, see tomorrow's order, let another expire. Heavy personal
      hunts are step 5B.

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

| ID                      | Name                | Effect                             |
| ----------------------- | ------------------- | ---------------------------------- |
| `injury-lost-eye`       | Потерян глаз        | Accuracy −10                       |
| `injury-broken-hand`    | Искалеченная кисть  | Accuracy −5                        |
| `injury-limp`           | Хромота             | Initiative −12                     |
| `injury-deaf-ear`       | Глухота на одно ухо | Initiative −5                      |
| `injury-stiff-shoulder` | Перебитое плечо     | Defence −5                         |
| `injury-bad-ribs`       | Перебитые рёбра     | Defence −3                         |
| `injury-head`           | Разбитая голова     | Cannot study from books or lessons |

An injury cannot be treated and does not ask for care. The battle result and the
roster name it and state its effect. An older build cannot read a save with an
injury, so this only rolls forward.

### Step

- [x] **2A.** Win with one fighter down, see them alive with the injury in the
      result and the roster, treat the wound, fight again with the penalty. Check
      with real SQL, a captain who fell, a retreat and a wipe.
- [x] **2B. Care and food that never run out.** Lose the only healer, reach
      Каменный Брод, pay the chapel and see the wound start to heal. Empty a shelf
      and find new goods the next campaign day.

### Care and supplies for a shared world (step 2B)

The accelerated playtest found two dead ends. A wound needed a healer of the
company's own even at the chapel, so a survivor whose healer died stayed at
1 health and kept a place in the company. The whole world had 12 dressings and
1,200 rations, and nothing ever replaced them. By calculation ten companies of
three eat the food in about ten real days.

- **Chapel.** Отец Никон treats anyone who is brought to Каменный Брод for the same
  5 crowns, or 10 for the company that told the truth about the well. The wounded
  may come alone. Nobody learns healing by paying. A company with its own healer
  still practises there as before.
- **Daily goods.** Each campaign day every settlement gets 60 rations, up to 300.
  Березняк and Каменный Брод get 6 dressings, up to 12. All companies share them.
- **Two sources of dressings.** Агафья at Березняк sells them for 5 crowns, the
  large market of Каменный Брод for 8. Her exile closes her shelf for good, as
  before. The other companies then walk further and pay more, but can still fight.
- Migration `0041_daily_supplies` stores when a shelf was last written. The first
  delivery after it counts from the start of the world, so emptied shelves refill.
  Its rollback keeps the stock of Березняк and drops the rest.
- The amounts are a first guess. The replay after this change has to measure them.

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

| Weapon         | Name             | Tier | Class, skill         | Damage |  AP | Stamina | Penetration | Armour damage | Price, resale |
| -------------- | ---------------- | ---: | -------------------- | ------ | --: | ------: | ----------: | ------------: | ------------- |
| `war-axe`      | Боевой топор     |    2 | raider, blades       | 24 ± 4 |   3 |      14 |         20% |          110% | 60, 12        |
| `war-spear`    | Боевое копьё     |    2 | spear, polearms      | 23 ± 3 |   3 |      15 |         20% |           95% | 55, 11        |
| `knight-sword` | Рыцарский меч    |    3 | sword-shield, blades | 26 ± 4 |   3 |      12 |         25% |           85% | not sold, 30  |
| `great-sword`  | Боевой двуручник |    3 | great-weapon, heavy  | 36 ± 5 |   4 |      20 |         40% |          140% | not sold, 35  |
| `war-bow`      | Боевой лук       |    3 | bow, archery         | 22 ± 4 |   4 |      18 |         30% |           80% | not sold, 28  |

| Armour          | Name                | Tier | Slot | Points | Weight, kg | Burden | Price, resale |
| --------------- | ------------------- | ---: | ---- | -----: | ---------: | -----: | ------------- |
| `leather-coat`  | Кожаный доспех      |    2 | body |     60 |          7 |      4 | 90, 12        |
| `kettle-helmet` | Железная шапка      |    2 | head |     30 |        2.2 |      1 | 45, 8         |
| `mail-coat`     | Кольчуга            |    3 | body |     85 |         11 |     10 | not sold, 28  |
| `mail-helmet`   | Шлем с бармицей     |    3 | head |     45 |          3 |      3 | not sold, 16  |
| `plate-coat`    | Пластинчатый доспех |    4 | body |    115 |         15 |     18 | not sold, 41  |
| `great-helmet`  | Шлем с личиной      |    4 | head |     60 |          4 |      6 | not sold, 21  |

Numbers are provisional. Three opening fighters, 200 automated battles per cell,
the axe still at 22 damage. These are not human win rates (`NOT_MEASURED`).

| Company gear                  | River camp | Raid camp |
| ----------------------------- | ---------: | --------: |
| Tier 1, as at the start       |         2% |       25% |
| Tier 2 armour, tier 1 weapons |      17.5% |       81% |
| Tier 1 armour, tier 2 weapons |         0% |       18% |
| Tier 3 armour, tier 1 weapons |      34.5% |       93% |
| Tier 3                        |      64.5% |       96% |
| Tier 4 armour, tier 3 weapons |        89% |       97% |

Armour decides more than weapons. In the tier 2 weapons row one fighter gave up
a shield for the axe, which cost more than the axe gained, so its damage is now 24.

**Resale** of these items scales with their condition. The price per armour point
stays under the 0.36 crowns that a point of repair costs at the best discount, so buying repairs to
sell for profit never pays.

**Named items.** `ItemInstance` may carry `named: { nameId, bonuses }`. Two
bonuses are rolled from the world ID and the foe ID, so the server can recompute
and refuse a forged item. Weapons roll from damage +2 to +4, armour damage +15 to
+30 points and stamina cost −2 to −3. Armour rolls from points +10 to +20% and
burden −30 to −50%.

**Who carries it.** Better gear comes from stronger bandits, never from wolves.
What a foe wears is what lies on the ground afterwards, worn by the fight.

| Foe              | Weapon                                    | Armour                                      |    Pay |
| ---------------- | ----------------------------------------- | ------------------------------------------- | -----: |
| Raider           | Axe, great-weapon or bow                  | Padded coat                                 | as now |
| Veteran          | `war-axe`                                 | `leather-coat`, sometimes a `kettle-helmet` |     35 |
| Deserter         | `knight-sword` and a shield, or `war-bow` | `mail-coat`, `mail-helmet`                  |     50 |
| Raiders' captain | `great-sword`                             | `plate-coat`, `great-helmet`                |     90 |

- **Where.** `gate` grows a veteran on its second day and `landing` on its third.
  A ninth place, `mill`, holds deserters in the yard of the old mill. Гордей pays.
  It grows through a deserter archer to a captain on the last step.
- **Named items.** One captain in three carries one, his sword or his plate. The
  world ID and the foe ID decide it, so the board, a retry and a restart agree.
- The board names the kind of foe, so a company knows what it walks into. It does
  not reveal that a captain carries a named item.
- **Strength** comes from the gear. In simulation the authored raider's accuracy,
  defence and health were enough, so a veteran only has 4 more stamina and 2 more
  initiative, which his coat takes back. Deserters and the captain start with
  morale 65, not 100. Armour and burden count as they do for company people.
- **Targets.** Three with opening gear win the grown `gate` in 46%, wanted about
  half. Four trained in tier 2 armour win the first step of `mill` in 100%, wanted
  at least 80%. Four in full tier 3 win the captain's step in 81%.
- A helmet is an item of its own. Battle wear goes to the body armour first and to
  the helmet after it, the rule company people follow. The weapon does not wear.
- A foe with a shield mostly attacks. In simulation he raised his guard about once for
  every 34 attacks or less often.

**The shop.** Нил at the market of Каменный Брод sells gear of tiers 1 and 2, new
and whole. A hunter can buy a bow, and a company that lost its armour can arm again.

- **Prices.** Sword, spear, axe and bow 20 crowns, great-weapon 40, shield 15, simple
  helmet 20, padded coat 25. Tier 2 as in the tables above. Settlement memory moves
  them like other supplies.
- **Shelf.** Three of each tier 1 item, one more a day. One of each tier 2 item, one
  more every second day. All companies share it.
- **Loot buyer.** Every campaign day begins with at least 60 crowns in his purse for
  buying loot, so the first trophies of a new world find a buyer. Selling a thing
  back always loses money.
- Tier 3 and better is never sold. It comes off a foe.

**Putting gear on.** One order takes a thing from the wagon, another pack or the
ground and puts it on.

- What it replaces goes to the wagon: the old thing in the same slot, and a weapon
  or shield that cannot fight beside the new one. If the wagon is full, it stays in
  the fighter's pack.
- Nobody can take a thing that somebody else wears. That still needs a handover.
- The shop offers a bought thing to the chosen fighter at once. After a battle one
  button carries the spoils to the wagon and stops at the first refusal.

**Held back.** A mace, a war hammer and a halberd need their own frames in a
company fighter's hands, because one weapon may not be drawn as another
([combat](../wiki/combat.md)). A dagger has no job without swapping weapons
in battle.

### Steps

- [x] **3A. Numbers from the item.** Catalogue, optional combat field, burden,
      named items in the save. Check: a stored battle replays the same, and a
      mail coat changes the next battle.
- [x] **3B. Foes wear it and drop it.** Only on new lairs. Check with real SQL:
      loot keeps its condition, is worn and counts in the next fight.
- [x] **3C. The shop sells tiers 1 and 2** at Каменный Брод, with a finite shelf and a
      buyer for loot.

## 4. Pasts, traits and hidden talents

**Player goal.** Choose between two strangers for reasons, not for the bigger
number, and find out after a few fights that the cheap shepherd is a born archer.

**Today.** Six written recruits and unnamed newcomers. Every price is the same, the
stored aptitude is equal for everyone, and nobody has a character.

### Rules

- **Past** is visible at once and sets the starting skills and the price.
- **Traits:** one for 60% of people, two for 40%, never opposites. Hidden until the
  person has survived one battle in the company or served three campaign days.
- **Talent:** one skill that grows faster. Hidden until three survived battles or
  seven campaign days. Two times out of three it fits the past.
- **Tryout** before hiring: a fifth of the signing price, at least 5 crowns, paid to
  the candidate. It shows traits and talent to the paying company only.
- Price depends on the past alone, so it gives nothing hidden away.
- The draw happens once and is stored. Hidden facts never reach the browser early.
- People who are already hired keep their numbers and have no past to show.
- Company size does not change.

| Past           | Starting skills             | Signing | Daily wage |
| -------------- | --------------------------- | ------: | ---------: |
| Беглый холоп   | heavy 2, defence 2          |      20 |          7 |
| Пастух         | archery 3, defence 2        |      30 |          8 |
| Писарь         | scholarship 6, leadership 3 |      35 |          8 |
| Лодочник       | polearms 4, defence 3       |      40 |          9 |
| Дезертир       | polearms 6, defence 4       |      45 |         10 |
| Охотник        | archery 6, defence 2        |      60 |         10 |
| Кузнец         | heavy 6, defence 3          |      65 |         11 |
| Знахарь        | medicine 6, scholarship 2   |      70 |         12 |
| Стражник       | blades 5, defence 6         |      80 |         13 |
| Старый наёмник | blades 8, defence 7         |     120 |         16 |

| Trait pair                    | Effect              |
| ----------------------------- | ------------------- |
| Зоркий · Подслеповатый        | Accuracy ±4         |
| Проворный · Тяжёлый на подъём | Initiative ±4       |
| Увёртливый · Неуклюжий        | Defence ±3          |
| Двужильный · Хворый           | Health ±8           |
| Неробкий · Пугливый           | Starting morale ±10 |
| Смекалистый · Тугодум         | All practice ±15%   |

Talent: one star practises 25% faster (60% of people), two stars 50% (30%), three
stars twice as fast (10%). Released trait numbers never change, because a finished
battle is checked against them. An older build cannot read a person with traits.

### Steps

- [x] **4A.** Two strangers with different pasts and prices, a paid tryout, the hidden
      side of the other one shown after a battle. Check that no answer of the server
      contains a hidden fact before its time, including to a second company.
- [x] **4B. Parting with a fighter.** Dismiss a weak hire at a settlement, see the pay
      given, the gear in the wagon and the free place, then hire somebody better. Check
      with real SQL: a short purse, a wounded person, the captain, a repeated order.

### Parting with a fighter (step 4B)

Three places and slow growth mean that a bad hire blocks a good one for the whole
campaign. The replay found no way out: a company could only wait for the person to die.

- Any fighter except the captain can be dismissed on their own card, «Расстаться». The
  company stands in a settlement and the person is there, on their feet, not in a battle
  and not on guard duty with Гордей.
- The confirmation says what happens: the person leaves for good, their company gear
  goes to the wagon and all earned pay is due now. Nothing changes before «Да».
- The pay comes from the company purse. A short purse gives what it has. The rest stays
  a debt in «Жалованье» under the person's name and can be paid later in the settlement
  where they stayed. A debt never disappears because of a dismissal ([economy](../wiki/economy-quests/economy.md)).
- Gear must fit into the wagon, otherwise the order is refused and nothing is lost.
- A lesson of that person stops, as it does when the learner leaves for recovery.
- They do not return to the hiring list and their hidden traits stay unknown.
- One server order does all of it in one transaction and one receipt, so a repeated order
  changes nothing more. It uses the existing `RequestDeparture` and `ExecuteDeparture`
  rules of the core. No stored format changes.
- Excluded: a farewell gift, the opinion of the others, a person who leaves on their own
  over unpaid wages.

## 5. Renown and settlement memory

**Player goal.** Notice that people have heard of the company, and that Березняк
still remembers the parcel you lost.

### Rules

- **Renown** is the sum over paid work of its reward divided by 20 crowns, at least
  1 a job. An abandoned personal order costs 2 and an expired one 3. It never
  falls below 0. Leaving a lair costs nothing, because it is open to everyone.
- **Memory** is the last ten dealings with one settlement: paid +1, abandoned −2,
  expired −3. Each point moves supply and signing prices there by 1%, at most 10%.
  At −5 or lower that settlement gives no heavy orders.
- Both are computed from receipts the server already keeps. No counter is stored.
- **Pay.** Renown raises personal board orders only. The price is fixed at
  acceptance. The bounty for a lair is the same for everyone.
- **Heavy orders** are personal hunts for veterans and deserters. Only the company
  that signed and its helper may finish one, nobody can take it over, and it must be
  done within four campaign days. Simple work, lairs and hiring never close.
  - Гордей in Каменный Брод and Фрол in Тихая Гать each have at most one on offer, and
    ask anew every second campaign day. An untouched one is replaced.
  - **A helper cannot hold a job up.** Whoever took a hunt may start without a helper
    who has not come, on every hunt and lair. The helper loses the place and nothing
    else. A signer who gave up a personal order cannot return to it as a helper.
  - The foes are fixed by the order: veterans, deserters or a captain with his men.
    They do not grow. After a lost fight the same company may try again in time.
  - Pay is the price of the foes and a quarter more, then the raise for renown, both
    rounded down to whole crowns.
  - A less known company sees the card and what it lacks, so it has something to aim
    for. A settlement with memory of −5 or lower refuses and says why.
  - The groups take turns. Automated play, 200 battles per cell, opening morale, commit
    `9b666e56`; not human win rates (`NOT_MEASURED`). Pay is before the renown raise.

| Order, foes                                       |    Pay | Three | Four | Four, tier 2 armour | Four, full tier 3 | Two companies of three | The same, tier 2 armour | Advice         |
| ------------------------------------------------- | -----: | ----: | ---: | ------------------: | ----------------: | ---------------------: | ----------------------: | -------------- |
| Гордей: 2 veterans, archer                        | 131.25 |   17% |  94% |                100% |              100% |                   100% |                    100% | four           |
| Гордей: captain, axeman, archer                   |  187.5 |    3% |  61% |                 94% |              100% |                    98% |                    100% | four in armour |
| Гордей: 2 deserters, deserter archer              |    200 |    0% |   4% |                 53% |              100% |                    96% |                    100% | two companies  |
| Фрол: veteran, heavy, archer                      | 131.25 |   10% |  84% |                100% |              100% |                   100% |                    100% | four           |
| Фрол: 2 deserters, deserter archer, another field |    200 |    0% |  36% |                 86% |               99% |                   100% |                    100% | four in armour |
| Фрол: captain, deserter, deserter archer          |    250 |    0% |   8% |                 33% |               99% |                    93% |                     99% | two companies  |

- A company sees its points, its name and what the next name gives. In a settlement
  it sees what is remembered there and what that does to prices. Other companies
  see only the name.
- A company founded after a wipe starts without renown.

| Points | Name          | Personal orders           |
| -----: | ------------- | ------------------------- |
|      0 | Безвестные    | as written                |
|      8 | На слуху      | +5%                       |
|     25 | Известные     | +10%, heavy orders        |
|     60 | Именитые      | +15%                      |
|    120 | Прославленные | +20%, later duchy service |

### Steps

- [x] **5A. Renown and memory.** Two companies see different pay for the same
      repeat order and the same bounty for the same lair. Abandoning an order raises
      prices in that settlement alone. Comes with the repeat orders of 1C.
- [x] **5B. Heavy orders** at Каменный Брод and Тихая Гать for a known company.
      Needs the foes of 3B.

## 6. Bands that roam and attack

**Player goal.** See armed men on the southern road, count them, and choose: turn
back to the village, go around through the wood, or meet them first.

**Today.** Two painted groups walk a fixed timetable. Nobody can meet them, and
sixteen minutes of road ask for no decision.

### Rules

- **Cause.** A lair that has grown sends out one band. Clearing the lair ends the
  band. A beaten band is replaced only after the lair's next growth.
- **Size** never follows the company. The first band is always two axemen, which two
  people beat in 81 to 94% of simulated fights.
- **Patrol** is a pure function of world time. It keeps 160 map units away from
  every settlement.
- **Seen in advance.** By day a company sees 1,088 units and a band notices it at
  420, so on a road there are about 100 seconds between the two and another 49
  before contact. At night the last figure is 29. In night fog both notice at once.
- **Pursuit** is 15% faster than the company on the same ground. It ends 160 units
  from a settlement, beyond 600 units, after 20 seconds without sight, after two
  minutes, or 1,200 units from the band's home.
- **A company in a settlement is never touched.** Only a player who is online can
  be noticed.
- **Closing the tab does not end a pursuit that has begun.** The AI then fights and
  retreats for the company, as decided on
  [7 October](../wiki/vision.md#компания-без-игрока).
- **Attack first** by clicking the band. Contact starts the battle.
- **The field** is the map that suits the ground under the meeting point.
- **Reward** is what the band carries. It pays no bounty, because the lair already
  does. Loot must be taken before leaving, and the screen says so.
- **A returning player has a minute.** Whoever comes back after more than 15 seconds
  away, or after the server was down, is left in peace for 60 seconds. A chase that
  had already begun goes on.
- **The fallen.** On the road, as at a hunt, the company takes the gear of its fallen
  on the spot, and their death is known at once, so their wage stops.
- **Truce.** After a win or an escape no band attacks that company for five
  minutes, after a retreat for ten, unless the player attacks. After a retreat the
  company stands at the meeting point and the band walks home.
- **A silent player.** The AI plays the turn whenever the player of a band battle has
  left the game or lets the turn timer run out. Nobody chose this fight, so skipped
  turns would be unfair. In contract battles a silent company still waits.
- With two companies near, the band takes the nearest one it sees. The other can
  pass. Joining the fight comes later.
- A restart continues a pursuit by world time and catches nobody retroactively.

Numbers are provisional.

### Bands of the lairs, step 6B

The southern band of 6A walks its road whatever happens to the lairs, so one road is
always watched. Four more bands depend on lairs:

| Band         | Sent by, from its second step | Who                     | Walks                                                                                  |
| ------------ | ----------------------------- | ----------------------- | -------------------------------------------------------------------------------------- |
| `wood-road`  | `gate` or `bridge`            | axeman, archer          | the road between Березняк and Северный Двор                                            |
| `mill-road`  | `mill` or `tollhouse`         | deserter, axeman        | the road from Каменный Брод towards the mill, past Братские ямы                        |
| `river-road` | `ferry` or `landing`          | 2 axemen and an archer  | the field road west of Тихая Гать, from the southern wood to the southern road         |
| `grey-pack`  | `pack`, `stray` or `graves`   | 3 wolves, only at night | the wood south of Старая мельница; by day the pack lies in its lair and nobody sees it |

The river road itself belongs to the southern band, so `river-road` watches the field
road beside it. The rounds stay 420 units or more apart.

- **It comes and goes with its lair.** A band gathers when one of its lairs reaches the
  second step. It is gone when no such lair is left. A chase or a battle that has begun
  is played to the end, and then those people go home for good.
- **It leads back to the lair.** A company that beats the band learns where it came
  from: the lair is marked on its map and the result says who asks for it to be
  cleared. This is how a company without an order finds a lair in the wilds. The mark
  names the place and never the foes. When the lair fell meanwhile, the result says
  nothing about it.
- **The board warns.** The card of such a lair says that its people also watch a road,
  and which one. Clearing it frees the road, and the card says so. The line appears
  only while the band really walks.
- Wolves chase like people but give up after one minute, because they want sheep and
  not a fight. They carry nothing. They never leave their wood by day: at dawn a pack
  that is not chasing or fighting is gone at once. A company may attack them first at
  night. A pack leaves no line «Вооружённый отряд видели» in the road memories.
- At most three bands walk at once, the southern one among them, and never two on one
  road. When more could, those whose lair is oldest walk. A band that is chasing or
  fighting keeps its turn until it is done. Two bands never go after one company.
- **No farming.** A beaten band comes back only when a lair of its road grows again, so
  a fully grown lair never replaces its band. Only the southern road gets new people
  each day. An unbeaten band stays the same people while its lair stands. Those who
  lost comrades in a battle walk on as they are.
- **One truce for all.** A win, an escape or a retreat keeps every band off the company,
  not only the one it met. The company may still attack.
- **Once a day.** The lairs are asked for their bands once a campaign day, a second or
  two after it begins. The answer follows from the lairs, the day and what the band
  rows remember, so a restart, a skipped day or a second server changes nothing.
- **Gear** follows the same tiers as in the lair that sent them, without named items.
- Strength never follows the company. The advice is shown when the band is in sight, in
  the words of the board, until one of them has fallen. No second company can join a
  fight on the road yet, so the advice for four fighters does not offer one.

**Advice.** Measured as in section 1: 200 automated battles per cell, the same party
columns, percent of wins. The hardest ground that the patrol crosses decides. People
walk on roads alone and the pack in the wood alone. The other grounds matter when the
company chooses where to meet them.

| Band         | Ground | Captain, swordsman | Captain, spearman | Three | Four | Advice |
| ------------ | ------ | ------------------ | ----------------- | ----- | ---- | ------ |
| `south-road` | road   | 90                 | 82.5              | 100   | 100  | two    |
|              | wood   | 98.5               | 70.5              | 100   | 100  |        |
|              | bank   | 98.5               | 59.5              | 100   | 100  |        |
| `wood-road`  | road   | 99.5               | 98.5              | 100   | 100  | two    |
|              | wood   | 89                 | 87                | 100   | 100  |        |
|              | bank   | 75.5               | 29                | 100   | 100  |        |
| `mill-road`  | road   | 14                 | 8.5               | 91    | 100  | three  |
|              | wood   | 36.5               | 8.5               | 97.5  | 100  |        |
|              | bank   | 37                 | 5                 | 100   | 100  |        |
| `river-road` | road   | 2                  | 0                 | 30    | 97   | four   |
|              | wood   | 0.5                | 1                 | 33.5  | 98.5 |        |
|              | bank   | 5                  | 0                 | 43.5  | 100  |        |
| `grey-pack`  | wood   | 71.5               | 23                | 97.5  | 100  | three  |
|              | road   | 52                 | 22                | 95    | 100  |        |
|              | bank   | 47                 | 26.5              | 97.5  | 100  |        |

**Sight.** Simulated on the released navigation field for a company on foot that sets
out at every phase of the patrol. Figures are the least, the median and the most.
«Warning» is the time from the first sight to being noticed when the company walks on.

| Road, by day in clear weather      | First seen, units | Warning, seconds |
| ---------------------------------- | ----------------- | ---------------- |
| Березняк to Северный Двор          | 651, 920, 1149    | 58, 120, 193     |
| Северный Двор to Березняк          | 599, 880, 1120    | 45, 110, 180     |
| Каменный Брод to Старая мельница   | 781, 1019, 1130   | 116, 287, 386    |
| Старая мельница to Каменный Брод   | 332, 619, 913     | 0, 70, 176       |
| Тихая Гать to Братские ямы         | 1071, 1123, 1170  | 129, 285, 425    |
| Тихая Гать by the field road south | 913, 1095, 1160   | 91, 216, 268     |
| Каменный Брод by the field road    | 947, 1059, 1171   | 170, 296, 354    |

- On these roads a company that never turns has at least 48 seconds between the first
  sight and contact, in any weather.
- A company that turned back ten seconds after the first sight was never caught: not in
  clear weather, rain or fog, from any phase and any side. In fog it may be noticed
  first, but the chase ends without a battle.
- At night the pack is first seen at 323 to 608 units in clear weather. Walking the
  trail between Караульный мост and the mill, a company is noticed in a quarter of the
  phases and never caught.
- The rounds stay 599, 781, 913 and 1,872 units from every settlement, in the order of
  the table of bands.

### Steps

- [x] **6A.** One band on the southern road instead of the painted scouts: warning,
      escape, battle in the open field, loot, truce, restart.
- [x] **6B.** Bands of grown lairs and a wolf pack at night. Meet one, beat it, learn
      its lair, clear the lair and see the road free the next day.
- [x] **6C.** A company without its player finishes its way, and one left in the open is found.
- [x] **6D.** Parcels attract people, and a company that walks without its player is found.
- [ ] **6E.** A second company joins a fight on the road.

### Parcels and closed tabs, step 6D

**Today.** In the fourth replay the carriers earned 25 crowns a real hour and never fought.
Nobody noticed a company whose player had closed the game, and whoever came back got a
minute of peace each time.

- **A parcel** is anything a company carries for somebody else, also one that it has to
  bring back. People notice such a company at 600 units by day and 350 at night instead of
  420 and 250. They chase it for three minutes instead of two and up to 900 units instead of 600. After an escape it has one minute of peace instead of five.
- **Wolves do not care** for parcels.
- **A company sees 1,088 units by day**, so it still sees the band first and can turn back.
  Simulated on two roads for 40 phases of the round: a company that turned back ten seconds
  after the first sight was never noticed, with a parcel or without. One that walked on was
  caught in 311 of 320 walks.
- **Without its player a walking company is found** like any other. The AI fights and
  retreats for it.
- **The minute of peace after a return** comes at most once in five minutes.
- The delivery card and the road card say what a parcel does. The travel panel says what
  happens when the game is closed.

### The way without a player, step 6C

**Player goal.** Send the company to a settlement, close the game and find it there, with a
clear account of what happened on the way.

**Today.** The owner decided on
[7 October](../wiki/vision.md#компания-без-игрока) that the AI plays the fights on the way and
brings the company to its settlement. After such a fight it stands where it fought until the
player returns, its loot lies beside it, and nobody tells him about the fight. A company left
standing in the open is never touched, so closing the game near a band is the best defence.

- **Left in the open is found.** Bands notice a company that stands outside every place
  without its player as they notice one that walks. The first 15 seconds after the last word
  from the game still count as played.
- **Places stay safe.** A camp can be made only inside a named place, and bands do not enter
  those. A camp by the road will need its own step if camps ever leave these places.
- **It walks on after the fight.** When the battle ends and the player is still away, the
  company first takes what the beaten people left, the dearest things first, as far as it can
  carry. Then it goes on to the place it was going to. A company that stood, or was going to
  a point in the open, goes to the nearest settlement that it knows a way to.
- **It stays** when no such way is open, for example when nobody can walk. A company whose
  captain fell waits for the player to name an heir, as before, and nobody touches it.
- **A player who is back gives the orders himself.** The rules lead only a company whose player
  is still away when the battle has been settled.
- **The report on return** names each such fight, its result, how many things were taken and
  where the company went. It opens after an absence of 90 minutes, and after a shorter one when
  such a fight or a late job outcome belongs to it. The server alone decides this. A report that
  nobody is shown is not kept, because the next one could never replace it.
- The travel panel says before leaving that the company fights and walks on without the player,
  and warns when it stands in the open.

**Stored.** `company_road_status.onward_encounter_id` holds the battle after which the company
still has to be led on. It is set when the battle is settled and cleared once the company
walks or cannot walk, so a restart continues and two servers do it once. The report reads two
company events, `RoadBattleWithoutPlayer` and `RoadWalkedOn`.

**Checks.** On PostgreSQL: a company left standing is found, wins, takes its loot and walks to
the nearest settlement; one that walked reaches its own settlement; a restart between the
battle and the walk; a player who came back is not led; the report names it once. In Chrome:
the warning, the report.

**Result, 24 December.** PASS in a real database and in Chrome against weakened foes: a company
left near the southern road was attacked, won, took four things, walked to Тихая Гать, and the
report told of it. The same run showed that this branch had opened no absence report since
23 December: the server kept the first short report, the page hid it, and nobody could close
it. The server no longer keeps such a report, and companies that have one get their next one.

## 7. Raids and situations of settlements

**Player goal.** Hear that Тихая Гать expects a raid tomorrow and decide: clear the
lair today, walk elsewhere for bread, or come later with a relief cart.

**Today.** A lair that has stopped growing stands at its peak for ever. In the replay
51 of 87 boards held nothing for one company, mostly lairs for two companies or for
four fighters. Every settlement has the same prices on every day of the year.

### Raids

- A lair that nobody has taken or fought raids after two whole days at its last step.
  A lair with three steps, opened on day 10, reaches its peak on day 12, stands on
  days 12 and 13 and raids when day 14 begins.
- It robs the settlement whose people pay for it. **One raid a day succeeds**, against
  the settlement that nobody has robbed for the longest time. The other bands that leave
  on that day bring nothing home. So at most two settlements of four are robbed at once,
  and there is always somewhere to buy at the usual price.
- The lair is empty after its raid, and the place waits for its turn like a cleared one. Another place opens on the same day,
  so a world that nobody watched for a week still has a full board.
- The two easy places, `fold` and `meadow`, never raid. Their wolves take sheep.
- Taking the order stops the raid while the company holds it. After an abandoned order
  the count goes on as if nobody had come, and a lair whose day has passed raids at once.
  A lair with wounded foes stays where it is.
- The card says it in advance: on the first day at the peak that the band leaves on the
  day after tomorrow, on the second that it leaves tomorrow.
- A raid belongs to the day on which it was due, also when nobody looked at the world on
  that day. Whoever comes back after a week finds that week's raids over.

### Situations

| Kind         | Name         | Cause                              | Lasts                                | Effect in that settlement   | What ends it                                             |
| ------------ | ------------ | ---------------------------------- | ------------------------------------ | --------------------------- | -------------------------------------------------------- |
| `EVE`        | Ждут набега  | a lair at a village raids tomorrow | one day                              | bread +25%, nobody signs on | somebody takes the order or clears the lair, or the raid |
| `ROBBED`     | После набега | a lair, near or far, has raided    | the day of the raid and the next one | all goods +25%              | a relief delivery, or time                               |
| `PLAGUE`     | Мор скота    | its turn                           | three days                           | bread +50%                  | a delivery of the remedy, or time                        |
| `RECRUITERS` | Вербовщики   | its turn                           | three days                           | signing +50%                | a delivered complaint, or time                           |
| `FAIR`       | Ярмарка      | its turn                           | three days                           | all goods −20%              | time; meanwhile one more delivery is paid                |

- **Turns.** Every four days, from day 4 on, one settlement gets a fair, a plague or
  recruiters, for three days. The kinds go round in three and the settlements in four,
  so all twelve pairs come up in 48 days. The day alone decides.
- **Hiring closes on the eve only**, and far lairs give no warning, because nobody sees
  them coming. Both days at the peak would have closed Каменный Брод for 65% of the days
  with eight active companies.
- **How often.** A simulation of 2,000 days. A campaign day is six real hours, so a
  player who comes once a day sees every fourth day. Share of the visits by the number of
  robbed settlements. Before the rule of one raid a day, three or four were robbed in 83%
  of the visits in the second row.

| Somebody plays   | Lairs on the board | Cleared by companies | None | One |  Two |
| ---------------- | ------------------ | -------------------- | ---: | --: | ---: |
| every day        | 5 near, 2 far      | none                 |   7% | 52% |  41% |
| one day in four  | 5 near, 2 far      | none                 |   0% |  0% | 100% |
| one day in four  | 5 near, 2 far      | 30% of them a day    |   1% | 39% |  60% |
| two days of four | 5 near, 2 far      | 15% of them a day    |   1% | 42% |  57% |
| every day        | 5 near, 2 far      | 30% of them a day    |  31% | 57% |  12% |
| every day        | 8 near, 3 far      | 30% of them a day    |  12% | 55% |  33% |

Three settlements wait for a raid on the same day in 4% of the days at most.

- **Misfortunes do not add up.** The dearest one counts. A fair and the memory of the
  settlement still move the price on top of it.
- A situation is no memory: it never closes heavy orders and other companies pay the
  same share.
- **Relief is a delivery** like a repeat order: four days to arrive, no helper, two at
  once with the ordinary ones, half as much pay again as for the same road. It is
  offered while the situation lasts and nobody has delivered it. An accepted one stays
  valid after the situation has ended. Delivering it ends the situation at once.
- **Who asks.** After a raid the nearest neighbour sends food. The healer of Березняк
  cooks the remedy for the others and buys herbs in Каменный Брод for her own village.
  Complaints about recruiters go to Каменный Брод, which itself pays Тихая Гать for a
  boat. A settlement far away sends goods to a fair.
- **News travel.** The settlement shows its own situation above the prices. The board
  tells what is heard from the other three, so a captain can choose where to go. Both
  name who pays for help while nobody has taken the delivery.
- The price on the screen is the price paid. If the day changes between reading and
  buying, the order is refused and the shop refreshes, as before.

### How it is stored

One table, `settlement_raids`: world, lair ID, day and the robbed settlement, which is
empty for a band that came home with nothing. Everything else
follows from the day, the standing lairs and the delivered relief orders. Relief orders
use the IDs of repeat orders with the misfortune instead of the road:
`ci.m1.order-plague-bereznyak.12`, where 12 is the first day of the situation. An older
build does not know these IDs, so this only rolls forward.

### Steps

- [x] **7A. Raids.** Leave a lair alone, read the warning, see the empty place, the robbed
      settlement and its prices, then a new weak lair. Check with real SQL: a taken
      lair, an abandoned one, a lost fight, an easy place, a skipped week, two readers
      at once, a restart.
- [x] **7B. Situations and relief.** Read the news, find the closed hiring, buy at the
      price shown, deliver the relief and see the price fall for another company too.

## 8. Pay for fights

**Player goal.** Come home from a hard fight, pay the healer and a new hand, and still
have more than before.

**Today.** In the replay the hunters won 17 of 20 fights in 27 campaign days and lost
4.4 crowns every real hour. A fight cost them about 138 crowns: 49 for new people, 37
for wages, 28 for gear, 21 for repair and 4 for food. A lair paid 54. The hauliers
never fought and earned 12.3 crowns an hour. Bot figures of one run, not human play.

- **Every lair and every heavy order that opens from now on pays twice as much:** wolf
  30, axeman or archer 50, heavy or veteran 70, deserter 100, captain 180, 10 for each
  foe after the first, and twice the road money. Heavy orders add their quarter to that.
- Open and unpaid ones keep the pay they were signed for. The new pay has its own ID,
  which ends with `.2`, so nothing that was released changes.
- Deliveries, the written jobs and renown stay as they are. Renown follows the pay, so
  fighters become known sooner than carriers.
- All village lairs, fully grown, now hold 1,840 crowns, and at most 970 new crowns a
  campaign day enter the world with them. Raids take the unpaid money out again.
- The market of Каменный Брод opens each day with at least 150 crowns for loot. In the
  replay 60 were often gone after one coat.

### Step

- [x] **8A.** Take a new lair for the new pay, be paid for an old one at the old pay, find
      150 crowns at the market every morning. Check with real SQL and an old world.

- [x] **8B. Spirits after a victory.** In the fourth replay fighters stood in camp 14 of 17
      days, mostly for morale. A won fight took 8 morale from a survivor on average and gave
      nothing back. Now everybody still standing on a field that was held gets 10, up to 50.
      Counted on the 51 victories of that replay, the lowest fighter has 40 again at once
      after 73% of them instead of 27%. Whoever fled, surrendered or fell gets nothing.

## 9. Goals of the company

**Player goal.** Always have something of one's own to work for, and carry a sign that
others recognise.

**Today.** The renown names are the only long aim, and every company walks the same way
to them.

### Rules

- The captain chooses **one goal out of three**: an easy one, a harder one and a hard
  one. The three are the same until one of them is reached. Goals already reached come
  back only when fewer than three others are left. The leather, the named item and the
  purse never come back, because the company would still own them.
- A goal is reached by ordinary play and counts from the moment it was chosen. What a
  company wears or owns counts as it is.
- The captain may give a goal up at any time and choose another of the three. It costs
  nothing.
- **Reward:** renown, a sign on the banner and a nickname. The company keeps all signs.
  The nickname is that of the last goal, and other companies see it next to the name.
- Renown for goals adds to the renown for work. It cannot be lost with the goal.
- Reaching a goal is noticed when the captain next looks, and is written once.

| Goal                                   | Renown | Sign                | Nickname       |
| -------------------------------------- | -----: | ------------------- | -------------- |
| Win two fights and lose nobody         |      5 | красная нить        | Уцелевшие      |
| Be paid in all four settlements        |      5 | четыре узла         | Дорожные       |
| End a misfortune of a settlement       |      5 | хлебный колос       | Добрые соседи  |
| Beat a pack at night                   |      5 | волчий клык         | Ночные         |
| Dress four people in leather or better |     10 | дублёный ремень     | Кожаные        |
| Beat a band on the road                |     10 | сломанное колесо    | Вольная дорога |
| Clear a lair in the wilds              |     10 | еловая ветка        | Лесные         |
| Finish a heavy order                   |     10 | сургучная печать    | Верное слово   |
| Clear the old mill                     |     20 | мельничный жёрнов   | Мельничные     |
| Beat a captain                         |     20 | чужая перчатка      | Гроза главарей |
| Own a named item                       |     20 | гравированная бляха | Именная сталь  |
| Have 2,000 crowns in the purse         |     20 | чеканная монета     | Полная казна   |

### Steps

- [x] **9A.** Choose a goal, reach it by a fight, see the renown, the sign and the
      nickname, let another company see the nickname, choose the next one. Check with
      real SQL: a repeated order, a goal given up, two tabs, a wipe, a restart.

## 10. War of the duchies

**Player goal.** Hear that the regiments are coming, choose whom to serve or whom to
stay away from, and see a settlement change hands because of it.

**Today.** Known companies have heavy orders and goals, but nothing in the world has an
end. Серое Поречье lies between Житное and Полесское, both collect its taxes, and the
[first crisis](../wiki/vision.md#кризисы) is their war. No regiment has ever come.

**Decided by the owner:** the world day starts it, signs from day 16, war from day 20,
about three real days, then the world recovers. Regiments walk, besiege and take
settlements. Both sides hire companies. A company never commands an army, and players
never fight each other. Everything below is a proposal within these answers.

### Rules

- **Calendar.** One war for each world. A campaign day is six real hours, so one siege
  is one real day and everybody who plays daily meets every siege. Days count from zero
  here, as everywhere in this specification. The screen counts from one and shows day 17
  for the first signs and day 21 for the first siege.

| Campaign days | What happens                                                  |
| ------------- | ------------------------------------------------------------- |
| 16–19         | Signs: people know that Северный Двор is first                |
| 20–23         | Siege of Северный Двор. Without help Полесское takes it       |
| 24–27         | Siege of Тихая Гать. Without help Житное takes it             |
| 28–31         | Siege of Каменный Брод. Without help nobody takes the city    |
| 32–35         | Truce: regiments get ready to leave the settlements they hold |
| from 36       | Peace, and everything is as before the war                    |

- **Березняк is never besieged**, and only one settlement is at a time. So there is
  always a place to hire, to buy and to take ordinary work.
- **The scales.** A delivery for a side during the siege is one deed, a won fight for it
  two. The screen calls them steps. The regiment that comes first has one deed ahead. When the siege ends, the side
  with more deeds takes the settlement. With equal deeds the settlement stands, and
  nobody holds it.
- Everybody sees the scales: the deeds of both sides and what happens if nothing changes.
- **One master in one siege.** A company that signs for one side gets no work from the
  other until this siege is over. For the next siege it chooses again. Giving the order
  up frees it, at the usual price of a broken word.
- A parcel brought after the siege is paid, but no longer counts.
- Turns of fair, plague and recruiters pause from day 20 to day 35. Raids go on.

| Kind        | Name             | Where and when                            | Effect in that settlement               | What ends it                         |
| ----------- | ---------------- | ----------------------------------------- | --------------------------------------- | ------------------------------------ |
| `WAR_COMES` | Сюда идут полки  | the next settlement, four days in advance | bread +25%, signing −25%                | the siege                            |
| `SIEGE`     | Осада            | the besieged one, four days               | bread +50%, goods +25%, nobody signs on | its last day                         |
| `OCCUPIED`  | Полк в поселении | a taken one, until day 31                 | bread +25%, signing +50%                | a won fight for the other side (10B) |
| `LEAVING`   | Полк уходит      | a taken one, days 32–35                   | bread +25%, goods −10%                  | one delivery, or time                |

- Before a siege people would rather leave with a company than meet the recruiters, so
  hiring is cheap for four days and then closes. This counts for Тихая Гать and Каменный
  Брод, because nobody signs on in Северный Двор. Weapons, armour and dressings are sold in
  the city and in Березняк only, so other goods change there alone.

### Work of the war

- **Deliveries (10A).** On each day of a siege each side has one parcel for its regiment.
  It is a repeat order with half as much pay again, like relief: four days, no helper,
  two at once with all others. Local people hand it out, because the quartermasters pay
  through them.

| Siege         | For Полесское, from | For Житное, from |
| ------------- | ------------------- | ---------------- |
| Северный Двор | Березняк            | Каменный Брод    |
| Тихая Гать    | Северный Двор       | Каменный Брод    |
| Каменный Брод | Северный Двор       | Тихая Гать       |

- **Fights (10B).** Every second day of a siege each side pays a known company to beat
  soldiers of the other. A settlement that was taken can be freed: the other side pays for
  beating its garrison every second day until the truce, and the regiment leaves as soon as
  the fight is won. These are heavy orders: 25 renown points, one signature, one helper,
  four days, the same raise for renown. The payer lives where the parcels are handed out.
- A fight won after its siege is paid, but no longer counts. A fight for either duchy binds
  the company for the current siege as a parcel does, and a helper too. The city is besieged
  last, so nobody is paid to free it.
- A beaten garrison never comes back, and the offer for the same work disappears. An order
  that somebody has already signed is still paid.

| Fight                   | Soldiers                                       | Pay | Four in opening gear | Four in tier 2 | Four in tier 3 | Advice           |
| ----------------------- | ---------------------------------------------- | --: | -------------------: | -------------: | -------------: | ---------------- |
| Siege, Северный Двор    | mail and shield, veteran, archer               | 300 |                  94% |            99% |           100% | four             |
| Siege, Тихая Гать       | the same on the bank                           | 300 |                  85% |           100% |           100% | four             |
| Siege, Каменный Брод    | mail and shield, veteran, archer in mail       | 362 |                  76% |            96% |           100% | four with armour |
| Garrison, Северный Двор | captain in plate, mail and shield, mail archer | 500 |                  17% |            44% |            90% | two companies    |
| Garrison, Тихая Гать    | the same on the bank                           | 500 |                  13% |            36% |            91% | two companies    |

Pay is without the raise for renown. The odds come from automatic battles: 300 for sieges in
opening gear and tier 2 and for garrisons in tiers 2 and 3, otherwise 60. Six fighters win 92–100% against a garrison.

- **Truce (10A).** One delivery brings the order to withdraw, and the regiment leaves
  that settlement at once.

### The war on the map and in memory

- **Camps (10C).** Everybody hears where the regiments stand, so the map shows it without
  sight: two camps about 200 map units from a besieged settlement, and one regiment at a
  settlement that is held. A settlement that the player does not know stays off the map.
  Житное is the colour of grain, Полесское of the forest.
- **Patrols (10C).** Soldiers of each side walk between their camp and the village where
  their work is handed out. World time alone tells where they are, as with the town watch,
  so a restart changes nothing. Only a company that sees them now has them on its map. They
  meet nobody, chase nobody and leave no last sighting. Those who rest in the camp are not
  shown apart from it. Only the side that holds a settlement still patrols from there after
  the siege, until the regiment is beaten or sent home.
- **Goal (10D).** From the first signs to the last siege a fourth goal stands beside the
  usual three: be paid for a fight for either duchy. It brings 10 renown points, the sign
  «полковая пряжка» and the nickname «Полковые», once. Peace takes an
  unreached one away, because nobody pays for such fights any more, and the captain chooses
  again.
- **News (10D).** From the truce until eight days after the peace each settlement tells who
  took what and which duchy holds more settlements that nobody freed.
- **Company book (10D).** A company that served in a siege or beat a garrison keeps the whole
  war in its book for good, with its own steps. A world where nobody took part tells nothing.

### How it is stored

Nothing new. The results of old sieges are worked out from the same finished orders. The calendar follows from the day, and the deeds from the finished orders
with their saved ticks, so every server gives the same answer after a restart, a week
without players or a late reader. Orders have the IDs of repeat orders:
`ci.m1.order-siege-polesye-severny-dvor.21` and `ci.m1.order-leaving-severny-dvor.32`.
Fights have the IDs of heavy orders with the side that pays:
`ci.m1.heavy-war-polesye-siege-severny-dvor.20.2` and
`ci.m1.heavy-war-polesye-garrison-severny-dvor.24.2`. A fight counts as won when its battle
is settled and left a banner; the day is the tick of its last command.
An older build does not know them, so this only rolls forward. A world that is already
past day 35 has no war.

### Steps

- [x] **10A. Sieges and parcels.** Read the signs, hire cheaply, sign for a side, be
      refused by the other, deliver, see the scales move and the settlement change hands
      for another company too, bring the order to withdraw. Check with real SQL: nobody
      plays, equal deeds, a late parcel, an abandoned order, a restart.
- [x] **10B. Fights for a side.** Sign for a fight, be refused by the other side for work
      and for help, win, see two steps on the scales, bring the banner, see the other side pay
      for the garrison, beat it and see the regiment gone. Check with real SQL: a late fight,
      an unsigned offer after the garrison is beaten, the truce.
- [x] **10C. Regiments on the map.** See both camps and the patrols on the road, see the loser
      gone after the siege and the garrison gone after a fight or an order to withdraw. Check
      with real SQL: nobody before the war, a company out of sight.
- [x] **10D. Memory of the war.** Choose the goal of the war and reach it, hear who won, find
      the own part in the company book. Check with real SQL: a second company, a goal after
      the war, a look long after the peace.

## 11. New foes

**Player goal.** Read on the board what waits there, change the weapons and the plan for it,
and see that the change won the fight.

**Today.** A company meets wolves and people. Wolves only bite and people only hit, so one
plan and one set of weapons wins everywhere. The one beast with a habit of its own, the one at the
mill, comes once in a world.

### Rules

- Each kind has **one habit** that nobody else has, and an answer that any opening company can
  give. The card of the order, the card of the foe in battle and the field guide say both.

| Kind          | Name            | Habit                                                                                                                                                                                                                                                    | Answer                                                                                    |
| ------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `boar`        | Вепрь           | Each hex of a straight run adds 25% damage, up to three. After two hexes a hit also throws the target one hex back and breaks its guard. One blow takes the whole activation                                                                             | Stand close or out of its line, keep somebody behind. A spear strikes first, just as hard |
| `grave-beast` | Могильный зверь | Goes for the most wounded. Eats a body within reach that no foe stands on: 40% of its health back and 20% more damage, up to three times. Eating takes the rest of the activation                                                                        | Stand on the body of the fallen, kill the fed ones first                                  |
| `bear`        | Медведь         | Rears up, and one activation later strikes for half as much again through armour. It keeps that target. When the target has stepped away, it drops the blow for 1 AP and claws somebody near. After the blow its defence is 20 lower until it acts again | Step away or take the blow in guard, strike while it stands open                          |
| `bones`       | Костяной сторож | Never loses heart. An arrow does 35% of its damage, a spear 45%, a fist 50%, a great-weapon 130%. Leaves nothing to eat                                                                                                                                  | Swords, axes and great-weapons                                                            |

- **An eaten fighter is dead.** The roll for [survival](#2-survival-with-permanent-injury) leaves
  them out. Bodies of foes are food as well, so a lost beast feeds the rest.
- Boars and grave beasts lose heart like wolves. A bear and the bones fight to the end.
- Beasts that announce a blow hold nobody near them, as the beast at the mill does.
- A run belongs to the activation it was made in. A boar that stands strikes with its plain
  weight at one who walks away.
- A grave beast is full after the third body and eats no more, even when it is wounded.

| Place       | Where, payer                                            | Foes, first → cap   | First pay       |
| ----------- | ------------------------------------------------------- | ------------------- | --------------- |
| `oats`      | The meadow of Березняк, Тихон                           | 2 → 4 boars         | 55 → 85 → 115   |
| `burial`    | The bank at Тихая Гать, Фрол                            | 3 → 5 grave beasts  | 85 → 115 → 145  |
| `hives`     | Behind the sheepfold of Северный Двор, Ерёма            | a bear, never grows | 80              |
| `clay-bank` | Глинистый берег, 8 minutes from Северный Двор, by night | 3 → 5 bone keepers  | 140 → 175 → 210 |

- They are [lairs](#1-living-threats-and-the-renewing-board) and follow every rule of one, with
  twice this pay. The village board holds six to nine lairs instead of five to eight, because
  there are twelve places now. The far places keep their count, so with six of them the
  bones are there about a third of the time.
- Boars, grave beasts and the bear raid like a pack. **The dead rob nobody.** They keep to
  their graves, and on the day of their raid they only lie down again.
- A trophy of its own for each kind: a tusk, a jaw, a paw and a scrap of a shroud.

### How hard they are

Automated play on both sides, 200 battles per cell, opening gear and morale, real fields,
commit `6f94fbc6`; the first two steps of the bones on `07fbc8a0`, whose rules for them are the
same. These are not human win rates (`NOT_MEASURED`).

| Lair, foes                  | Three | Four | Four, tier 2 armour |  Six | Six, tier 2 armour | Dead in the advised party | Advice                 |
| --------------------------- | ----: | ---: | ------------------: | ---: | -----------------: | ------------------------: | ---------------------- |
| `oats`, 2 boars             |  100% |    – |                   – |    – |                  – |                      0.03 | three                  |
| `oats`, 3                   |   73% |  96% |                100% |    – |                  – |                      0.66 | four                   |
| `oats`, 4                   |     – |  38% |                 83% | 100% |                  – |                      0.49 | four in armour         |
| `burial`, 3 grave beasts    |   56% | 100% |                100% |    – |                  – |                      0.24 | four                   |
| `burial`, 4                 |     – |  69% |                 96% |  98% |                  – |                      0.23 | four in armour         |
| `burial`, 5                 |     – |    – |                 74% |  92% |                99% |                      0.34 | two companies          |
| `hives`, a bear             |   88% | 100% |                100% |    – |                  – |                      0.74 | four                   |
| `clay-bank`, 3 bone keepers |   37% |  95% |                100% |    – |                  – |                      0.70 | four                   |
| `clay-bank`, 4              |     – |    – |                 85% |    – |               100% |                      0.48 | four in armour         |
| `clay-bank`, 5              |     – |    – |                   – |  61% |                93% |                      0.24 | two armoured companies |

Two people beat two boars in 60% and a bear in 1%. Three beat the bear in 88%, but they lose
0.8 people a fight, so the card asks for four.

Weapons change the result most against the bones. Three people against the first step of a
lair; with great-weapons and bows the captain keeps a sword:

| Three with    | 2 boars | 3 grave beasts | Bear | 3 bone keepers |
| ------------- | ------: | -------------: | ---: | -------------: |
| spears        |    100% |            35% |  88% |             0% |
| swords        |    100% |            46% | 100% |            71% |
| great-weapons |    100% |            61% |  98% |            84% |
| bows          |     96% |             8% |  87% |             2% |

Grave beasts ate somebody in nearly every fight that three people fought, and in one of ten
that four fought.

### How it is stored

- The habit is the existing field `threatProfile` of an NPC unit with new values. The name fixes
  the rules, so released numbers never change and a stronger beast comes under a new name. A
  battle stored before names none of them and replays as it did. There is no new ruleset.
- The unit state may carry `run`, `feasts`, `eaten` and `exposed`, and the battle knows the
  command `feed` and the events `unit.pushed` and `unit.fed`. The checks of stored battles are
  strict, so an older build refuses such a fight instead of misreading it: this only rolls
  forward once a company has met one.
- IDs name the kind: `world.boar.lair-oats.12.1`, `world.gravebeast.…`, `world.bear.…`,
  `world.bones.…`.

### Hides and bones, step 11B

- Every killed beast leaves one thing, wolves too. It lies on the field like the gear of
  a bandit, and nobody has to take it. A beast that fled leaves nothing.
- Нил at the market of Каменный Брод knows a master who sews them onto **body armour** as a
  lining. It takes the parts and money, and the coat is ready at once.
- One lining to a coat. A new one replaces the old one, which is lost.
- The coat keeps its wear: a lining that adds armour adds whole points, and one that takes them
  away again never leaves less than nothing.
- A lined coat stays the same thing. It can be worn, handed over, repaired, lost and sold. The
  buyer pays for the coat alone.

| Part         | Name           | From        | Weight, kg | Resale | Lining                                   | Takes | Crowns | Effect                         |
| ------------ | -------------- | ----------- | ---------: | -----: | ---------------------------------------- | ----: | -----: | ------------------------------ |
| `wolf-hide`  | Волчий мех     | wolf        |        1.5 |      3 | `wolf-fur`, only on a coat with a burden |     3 |     15 | burden −3, never below nothing |
| `boar-hide`  | Кабанья кожа   | boar        |        2.5 |      5 | `boar-leather`                           |     3 |     25 | armour +10                     |
| `grave-hide` | Серая кожа     | grave beast |        1.5 |      5 | `grave-leather`                          |     3 |     30 | armour +5, burden −2           |
| `bear-hide`  | Медвежья шкура | bear        |          7 |     25 | `bear-fur`                               |     1 |     40 | armour +20, burden +2          |
| `old-bone`   | Старая кость   | bone keeper |        0.5 |      6 | `bone-charm`                             |     3 |     40 | defence +3                     |

`ItemInstance` gets an optional field `lining` with one of these IDs. It is absent from every
stored item. The numbers follow from the ID, so nothing else is saved, and `COMPANY_CATALOGUE_VERSION`
stays.

### Steps

- [x] **11A. Four kinds in their lairs.** Read who waits, choose weapons, see each habit and beat
      it, lose a fighter to a grave beast and save another by standing on the body, find the
      bones only at night. Check with real SQL: an eaten fighter, a raid of each kind, the dead
      who rob nobody.
- [x] **11B. Linings.** Carry hides to Каменный Брод, line a coat, see its new points, wear it
      in the next fight, sell a spare hide. Check with real SQL: too few parts, a repeated
      request, a coat on somebody else, a restart.

## 12. Escorts

**Player goal.** Choose a road for people who cannot fight, see trouble early, and bring all of
them through a battle by where the fighters stand.

**Today.** A company carries parcels and rescued people, but nobody else is ever in a battle with
it. Every fight has one aim: beat the others.

### Rules

- **An escort is a personal order from the board** with the rules of a
  [parcel](#1-living-threats-and-the-renewing-board): one company without a helper, a pay fixed at
  acceptance and raised for renown, four campaign days. It takes one of the two places for
  orders, and a company leads one group at a time.

| Kind       | People                              | Waits                                                                     | Pay, of a parcel on that road | On the way                                 |
| ---------- | ----------------------------------- | ------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------ |
| `merchant` | A merchant and a driver with a cart | Two new ones every campaign day, never to or from a besieged settlement   | 2 times                       | A quarter longer; they eat their own       |
| `convoy`   | A merchant and two drivers          | One every second day; the merchant says that somebody asked about his way | 5 times                       | The same, and an ambush                    |
| `refugees` | Three people                        | While a settlement is robbed or besieged                                  | Half                          | A quarter longer; the company feeds them   |
| `wounded`  | Two people on stretchers            | While a settlement is robbed or besieged                                  | 1.5 times                     | Half as long again; the company feeds them |

- **On the road** bands treat the group as they treat a [parcel](#parcels-and-closed-tabs-step-6d):
  they notice it from farther away, chase it longer and soon try again. They are still seen first.
- **The ambush of a convoy** comes once, somewhere in the open between the two settlements,
  whatever way the company takes. The card says so before acceptance and names how many fighters
  are advised. Other bands may still come as well. Three people wait, and on the three longest
  roads one of them is a veteran in leather. They spring when the company is 35 to 65 percent of
  the distance away from the start, never near a settlement. Peace after another fight holds here
  too: they strike when it ends, if the convoy is still on its way.
- **In a battle on the road** the people stand behind the fighters. They act by themselves:
  they step away from foes and keep behind the fighters, and they never strike. People on
  stretchers stay where they are put down.
- **They leave the field** when the first fighter has left it or no fighter stands any more.
  Whoever gets away is with the company again after the battle.
- **A person whose health is gone is dead.** The roll for survival is for fighters alone. Somebody
  who gave up is free again if the company wins and lost if it does not.
- In a lair or at a hunt they wait outside, because the captain chose that fight.
- **Pay goes by those who arrive**, in whole crowns. Renown and the memory of the settlement grow
  only when all of them do. When nobody is left, the order ends at once like an expired one: 3
  renown and 3 points of memory. The settlement that takes refugees in remembers them, not
  the one they left.
- **Leaving them.** Before they are collected the order can be given back like a parcel. Later it
  can be given up only in a settlement: they stay there, and this costs what an abandoned order
  costs. Back with everybody at the start, the order is open again. Nobody can be left on the road.
- After the four days the group finds its own way and the order has expired.
- **Without its player** a company with a group walks on, fights and retreats as always. The report
  on return says who was lost.
- People who fell carry nothing worth taking.

### How it is stored

- The ID describes everything: `ci.m1.order-escort-<kind>-<from>-<to>.<day>`. Refugees and wounded
  use the first day of their misfortune. The steps `gather-people` and `bring-people` take and end
  custody of one group, so travel time, food and a stopped run follow the existing rules. The
  contract keeps `lostPeople`: who died and in which battle.
- In a battle a person is a world participant on the side of the company with `guarded: 'WALKING'`
  or `'CARRIED'`. This fixes what the person can do. Its `sourceId` is the ID of the order. No old
  battle has such a unit, so old battles replay as they did.
- The order alone describes its ambush: `ci.m1.band-ambush-<from>-<to>.<day>` is a hunt without a
  payer, like a band. A stored admission of that ID means that it has sprung. Nothing walks on the
  map before, because nobody could see them.
- Losses are written in the transaction that settles the battle. It locks the order first, because
  commands lock an order before its company.
- No migration. An older build cannot read a battle with guarded people and would pay in full for
  a group with losses, so this only rolls forward once a company has fought with a group.

### Steps

- [x] **12A. A merchant on the road.** Take the order, collect two people, see the road take
      longer, be found by a band, protect them in the battle, lose one and be paid half, lose
      both and see the order end, bring both and get renown. Give them up in a third settlement.
      Close the game on the way and read the report. Check with real SQL, a restart in the middle
      of the battle and an old world.
- [x] **12B. Refugees and wounded** from robbed and besieged settlements, with food and memory.
- [x] **12C. The convoy and its ambush.** Read the warning, be stopped in the open once, win and
      go on. Advice from 200 automated battles per cell, with the share of people who survive.

### Results of 12A and 12B, 24 December

- **Automated battles**, the share in which all people live. Each cell is a band of the road on
  the three grounds where it is met.

  | Company                 | Two foes on `south-road`, `wood-road` | `mill-road`     | Three foes on `river-road` | `grey-pack`  |
  | ----------------------- | ------------------------------------- | --------------- | -------------------------- | ------------ |
  | Three fighters, walking | 100%                                  | 93%, 100%, 100% | 80%, 100%, 85%             | 100%         |
  | Two fighters, walking   | 80–100%                               | 15%, 70%, 80%   | NOT_MEASURED               | NOT_MEASURED |
  | Three, on stretchers    | NOT_MEASURED                          | NOT_MEASURED    | 30%, 80%, 55%              | NOT_MEASURED |

  The advice on the road counts fighters for a victory. It does not promise that everybody lives.

- **A death weighs on the fighters**: each loses 18 morale, as for a fallen comrade. A fighter who
  flees takes the people off the field, even when the others win later.
- **Played in the browser:** the board and the terms, two people collected, the band that notices
  the group, the battle with the people behind the fighters, the panel of results, 42 crowns on
  arrival; refugees taken out of a siege on day 20 and a second battle with three of them.
- **Checked with SQL, not in the browser:** half pay after a loss, the end of the order when
  nobody is left, the memory of the settlement that takes refugees in, and the report on return.
- NOT_RUN: the wounded in the browser, landscape mobile.

### Results of 12C, 25 December

- **Automated battles**, 200 per cell, opening gear, the fourth person trained, three people of the
  convoy behind the fighters. First the share of victories, then the share of battles in which all
  three live. The advice is four fighters on every road.

  | Foes                               | Fighters | Road     | Wood     | Bank     |
  | ---------------------------------- | -------: | -------- | -------- | -------- |
  | Two axemen and an archer           |    three | 61%, 82% | 67%, 94% | 56%, 79% |
  |                                    |     four | 99%, 93% | 98%, all | 98%, 99% |
  |                                    |     five | all, all | all, all | all, all |
  | A veteran, an axeman and an archer |    three | 27%, 61% | 38%, 85% | 30%, 85% |
  |                                    |     four | 94%, 88% | 95%, 99% | 93%, all |
  |                                    |     five | all, all | all, all | all, all |

  The same script gives `river-road` 96–98% for four fighters without people, close to the 97–100%
  of section 6. For three it gives 49–75% instead of 30–44%, so its row for three is too kind.

- **Played in the browser:** the card with its warning, the convoy collected, the ambush near
  Каменный Брод, the battle with all three behind the fighters, the spoils, the rest of the way and
  140 crowns in Тихая Гать. The foes were weakened for this one look, because the company had three
  fighters in opening gear.
- **Checked with SQL:** no ambush at 30% of the way, one at 70%, another server instance that
  carries on with the battle, no second ambush, and pay for those who arrived.
- A search for escort contracts of Battle Brothers found players' accounts of none to four fights
  on one caravan contract and no rule of pay by survivors. That part is our own.
