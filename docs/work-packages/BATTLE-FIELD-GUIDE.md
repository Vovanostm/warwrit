# Fighters, field guide and battle terrain

**2026-12-17 · Local implementation and focused acceptance**

## Goal and scope

Give the player a reason to compare recruits, recognise a threat and choose a
route before spending a turn. In the baseline at `1e4d04d1`, five campaign
hunts use two flat layouts. The editor has relief but only ten creatures.
The field describes the mill beast as an enormous animal and can fall back
to wolf art. Only one hire has a dedicated appearance. The [bestiary](../wiki/bestiary/index.md)
separates the design catalogue from knowledge acquired by a company.

## Stages and definition of done

1. [x] **Recruitment.** Add Василиса, a female spear fighter at the market
       in Каменный Брод (W16), and Мирон, a male sword and shield fighter at the
       bank in Тихая Гать (W17). They are optional ordinary hires from the existing
       finite pool. Keep all other identities, stable IDs, quest gates, signing
       fees, wages and availability rules. No free inventory or story unlock.
       Verify the local offer, paid hire, competing claim, retry and roster
       readback. Carry the portrait into an owned battle and match all six
       weapon stances. Foreign appearances stay private.
2. [x] **Field guide.** Show the company's recorded wolf and mill beast
       encounters through the company screen. Count real admitted participation
       once per encounter. Keep public sightings on the current site screen only.
       Show neither an unseen species nor a current location, loot promise,
       hidden attribute or speculative ability. No offer or editor fixture
       grants an entry. Read without mutating state. Verify empty, seen,
       helper, unrelated company, stale request, error/retry and reload.
       The enormous animal at the mill uses B053 on the field and in the queue.
3. [x] **Creature and character catalogue.** Add the retained
       [moose](../wiki/bestiary/creatures/b004.md) and
       [lynx](../wiki/bestiary/creatures/b007.md) as playable editor opponents
       with original art and existing heavy and light melee rules. Provide
       illustrated cards with roles and pools for all twelve editor species, a playable
       height scenario and both new fighters. This authoring catalogue confers
       no campaign knowledge. Do not add a hunt, magic, economic rewards
       or a regional population from a draft. Inspect both directions,
       creature silhouettes, face size, foot positions and motion.
4. [x] **Tactics.** New V6 admissions use authored site layouts with
       levels 0–2 across the set, open alternative lanes and limited mud.
       Retain each hunt's boundary, obstacles, spawns, repeat slots and exits.
       No fire or new combat formula. Expose relevant ground on the quoted
       route before the order. The server owns costs, visibility and legality.
       Verify connectivity, a real difference in costs or bow sight, exact
       terrain in the projection, re-entry and unchanged stored flat setups.
5. [x] **Review.** Review specialist diffs, compare packed and rendered
       results in Chrome, exercise the affected journeys and record checks,
       limitations and the next open beta trace. Keep balance and enjoyment
       separate from technical tests.

## Ownership and compatibility

The recruit catalogue in server/company owns hire identities. The protocol
carries appearance keys and a company-scoped guide read. Derive observations
from durable encounter participation without an extra save or polling writes.
The company UI clears observations on scope changes. The editor and battle
UI use the same creature catalogue and sprite geometry. Keep the existing
server admission path, V6 combat rules and stored setup snapshots. Version
the new terrain content independently of stored hunt and quest identity.
Rejection, retreat and re-entry use the existing order and receipt path.
No map painting, transport authority, RNG, campaign clock or reward change.

## Local results

| Action                                       | Observed result and check                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hire at the market or bank                   | Four [PostgreSQL recruitment cases](../../apps/server/src/company/recruitment.integration.test.ts) verified paid claims, retry, competition and saved identity. Joining a party remains a separate choice. The owned fighter uses that identity in [battle](../../apps/web/src/encounter/battle-presentation.test.ts).                                                                                               |
| Open Отряд → Полевой справочник              | [The read](../../apps/server/src/company/field-guide.ts) intersects the active binding and terminal encounter IDs with the same world's hunt admissions. Owner and helper each see one wolf entry during and after a pack fight. Empty states, unrelated admissions, mill beast, refresh, retry and late responses have separate tests. The browser card preview used fixture data.                                  |
| Select Каталог существ and place an opponent | Chrome displayed all 12 cards. Selecting a creature set the opponent brush and placing it updated the board. The [art record](../../assets/art/combat/field-guide-2026-12-17/provenance.json) covers 48 new frames on eight sheets. Other weapon kits on W16/W17 use their own ready poses with shared motion.                                                                                                       |
| Hover a route before committing              | [Five fields](../../packages/game-core/src/world/hunt-terrain.ts) have 37 hexes each. [Movement tests](../../packages/game-core/src/world/hunt-terrain.test.ts) measured 1 AP and 4 stamina on saved flat ground, 2 and 8 uphill, 2 and 5 in mud. The forecast shows the server quote, climbs, mud and destination height. Wolf Trail and Not One Pack retained the exact saved terrain through terminal settlement. |
| Load Бой за гребень in Playground            | A seeded session in Chrome created a sandbox, saved, validated, started and stepped the fight. Autoplay finished in round 8 after 86 commands. Saved replay matched. Requests used Fastify injection and PostgreSQL.                                                                                                                                                                                                 |

### Tactical comparison

The northern ridge blocks bow sight from (5,4) to (9,4). The southern
crossing keeps (5,9) to (9,9) open, with mud on the nearer approach.
In Playground V5, both sides used the tactical AI with seeds 20261009–18.
The control flattened the terrain and retained the blockers and deployment.

| Layout         | Resolved | Human-side wins | Mean commands | Mean rounds |
| -------------- | -------: | --------------: | ------------: | ----------: |
| Flat control   |    10/10 |               7 |          79.3 |         8.4 |
| Ridge and ford |    10/10 |               7 |          86.7 |         8.2 |

The ridge changed sight and the winning side in two paired runs. The sample
does not establish player preference, balance or campaign difficulty.

### Review and limits

Review caught sparse terrain, a wolf fallback for the mill beast, a sword
passing over the lynx and health bars crowding tall figures. The corrected
build uses complete tiles, B053, low melee contact drawings and scale-aware
offsets. Chrome exercised movement, six attack directions, return attacks,
target changes, selection and reduced motion. A second visual review covered
six captures. The packer checked 427 frames from 113 sheets. The portrait
preview covered 34 profiles at widths 1280, 1440 and 1920.

393 focused tests in 46 files passed, plus 4 recruitment and 32
[encounter SQL cases](../../apps/server/src/encounters/postgres.integration.test.ts)
on disposable PostgreSQL 16. The encounter fixtures now use normal leader
health. A 10,000 HP stress fixture had triggered near-death nicknames even
on the original flat field. Deterministic worlds exercise both unchanged
revision release and a leader death with a surviving successor on the new
terrain. Restart, rejection, rollback, retry and replay checks passed.
The web build passed with a large main chunk warning (7.97 MB minified).

Local logs and captures are under `output/playwright/field-guide/`.
See `play.log`, `playable.png`, `outcome.png`, `balance.json`, `guide.png`,
`catalogue.png`, `small.png` and `W17/5-W17-impact.jpg`.

**Next beta check.** Continue [stage 2.3](BETA-READINESS.md) and
[traces 15, 18, 19 and 24–29](../engineering/BETA-TRACES.md). Recruit on a
normal save, enter a hunt with a helper, compare the two approaches manually,
disconnect and rejoin, settle the proof and reopen the guide after restart.
That continuous login-to-restart journey and real network loss were NOT_RUN
here. Human enjoyment and balance remain NOT_MEASURED.

[Campaign battle](M1-CAMPAIGN-BATTLE.md) · [Beta checks](BETA-READINESS.md)
