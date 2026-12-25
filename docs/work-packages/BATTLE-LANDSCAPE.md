# Battle landscape

**Owner request · 2026-12-17 · 9.8/10 target · Local work**

## Player result

On entering a campaign encounter or the ridge in Playground, recognise the
place and read the terrain before choosing a move. Keep ground, standing
figures, shadows, targeting and HUD coherent during approach, attack, pan,
zoom, night and re-entry. [Earlier checks](BATTLE-FIELD-GUIDE.md) established
mechanical behavior. The owner rejected the look of the fields at 0686b310.
The previous visual acceptance is withdrawn.

## Plan and definition of done

1. [x] **Site identity.** Map the public hostile identities to the burned
       Old Mill, Bereznyak woodland and Tikhaya Gat bank. Both wolf hunts at the
       bank use their actual objective. Preserve the existing fallback for an
       unknown site. The battle editor's recipe owns its location. No discovery,
       clock, RNG, encounter DTO, navigation, map topology or save change.
2. [ ] **Composition.** Anchor a continuous ink and wash landscape to the
       [approved 35° orthographic view](../wiki/battlefield-test-maps.md#камера-сетка-и-высоты--решение-владельца-2026-10-30). Show recognisable perimeter landmarks and
       quiet fighting space at opening. Frame the ridge and ford. Keep real
       blockers on blocked cells, visual clutter off exits and paths, and no
       pasted border, black void, texture swimming or abrupt crop on zoom out.
3. [ ] **Relief and tactical cues.** Broaden soil banks, soften hard hex
       bevels, distinguish mud and heights from flat ground. Retain the same
       pick surface, exact foot heights, hazard and legal order semantics. Use
       legible low-noise movement, weapon and overlap marks. Grid remains optional.
4. [x] **Grounding.** Attach contact and directional shade to each live
       silhouette, keep opaque figures above ground markings, preserve pivots,
       six-way motion and reduced motion. Check daylight and night.
5. [x] **Play and critique.** Exercise actual shared battle rendering in
       Chrome, including 1280 × 720, different sites, hover and pick, grid,
       camera controls, day/night and a played scenario. Compare new captures
       to baseline, local style and place sources. Record misses separately
       from mechanical checks. Fix reproducible defects before acceptance.

## Evidence contract

Inspect the ten criteria below at play size. Baseline is the previous visual
review, a subjective estimate. Aim for 98/100 across equally weighted rows,
with no obstructed order or misleading terrain. Keep the target open until
demonstrated. Human preference needs direct playtest feedback.

| Criterion             | Before /10 | Revised /10 | Evidence needed                                    |
| --------------------- | ---------: | ----------: | -------------------------------------------------- |
| Art direction         |          4 |         8.5 | Consistent graphic-novel contours and palette      |
| Ground                |          3 |         8.5 | Broad washes, worn paths, quiet playable centre    |
| Elevation             |          2 |         8.0 | Connected banks, readable upper ground and descent |
| Storytelling          |          2 |         8.5 | Site-specific wear, construction and ruin          |
| Tactical readability  |          5 |         8.0 | Legible range, overlap, height and blocker states  |
| Character integration |          4 |         8.5 | Silhouettes and foot anchors during movement       |
| Lighting              |          3 |         8.5 | Contact and cast shadows, night contrast           |
| Variety               |          3 |         9.0 | Distinct campaign places and ridge                 |
| Composition           |          3 |         8.5 | Landmarks visible around the combat opening        |
| Overall appeal        |          3 |         8.5 | Cohesive frame at actual play scale                |

The baseline estimate was **3.2/10**. An independent visual review of
the first painted build gave **7.1/10**. The same reviewer scored the
corrected Chrome captures **8.45/10** after the projection, bank, lighting,
framing and grid changes. Those are subjective image reviews. The baseline
and final captures differ in formation. The 9.8 target remains open.

## Implementation boundary

The encounter adapter chooses appearance only from public participants.
The shared Babylon renderer owns projection and light. Its terrain and grid
use the same continuous surface. A missing site keeps the generic renderer.
A remount rebuilds presentation from the saved projection. Existing command
validation, refusal, retry, rewards and replay remain with the server.
No atlas, road or world-zone changes. References are the local
[graphic novel](../../assets/art/styles/graphic-novel.json) and
[place records](../content/world/places.csv).

## Local implementation and traces · 2026-12-17

| Action                                                                | Implementation                                                                                                                                                                                                                                                                                                               | Direct check                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enter the Old Mill raid or beast hunt, Wolf Trail or either bank hunt | [Encounter presentation](../../apps/web/src/encounter/battle-presentation.ts) resolves only public world IDs. A survivor keeps the place. Unknown or conflicting sites use the generic ground.                                                                                                                               | [Adapter regressions](../../apps/web/src/encounter/battle-presentation.test.ts) and Chrome fixtures using actual hunt maps, hostile identities and opening slots. Company members and grants were synthetic.                                                    |
| Load the ridge, zoom or drag and return Home                          | [Shared scene](../../apps/web/src/combat-lab/sprite-battle-scene.ts) fits the painted world and HUD on the same 35° axes. The original workshop paintings remain available for exports. A configured lab battle without a recipe keeps the mill setting.                                                                     | [Framing tests](../../apps/web/src/combat-lab/battle-framing.test.ts) cover short and wide displays. At 1440 × 900 the near and far row spacing measured 86.54 CSS pixels in Chrome.                                                                            |
| Compare the low road with the crest, inspect a move and issue it      | [Surface](../../apps/web/src/renderer/battle-terrain.ts), [shading](../../apps/web/src/combat-lab/battle-terrain.ts) and [grid](../../apps/web/src/renderer/battle-cell-grid.ts) share corner heights and normals. Wet ruts indicate mud. Two pale strokes mark move-only destinations. Grid view reveals free raised cells. | [Surface checks](../../apps/web/src/renderer/hex-mesh.test.ts) and a move to (9,5) on the ridge. The panel forecast one climb to +1. Right-click submitted that hex, the server accepted it and the lynx moved there.                                           |
| Watch an attack or remount the field                                  | [Contact shadows](../../apps/web/src/combat-lab/battle-shadow.ts) follow feet. [Motion](../../apps/web/src/combat-lab/battle-motion.ts) preserves lateral weapon space at the rendered fighter scale.                                                                                                                        | W17 initially obscured B007 at diagonal impact. After correction, reviewed six attack directions, return strikes, misses, wolf response, reduced motion and remount. [Regression](../../apps/web/src/combat-lab/battle-motion.test.ts) checks blade separation. |

The four 1672 × 941 plates, generation prompts, source hashes and conversion
are in the [art record](../../assets/art/combat/landscape-2026-12-17/provenance.json).
The briefs requested an approximate 30° painted view. The camera, grid and
sprite anchors use the selected 35° orthographic projection. The artist's
perspective within a painted landmark is approximate. Each fight requests
one place. The six catalogue omissions found by content validation were added
to the [manifest](../../assets/manifest.json), including the reused rock bank
and wet rut.

### Reproduce and inspect

1. Open Playground, create a sandbox and load Гребень. Save, validate and
   start. Compare the front and back rows. Toggle grid and night, then
   restore day and hide the grid.
2. Hover (9,5) and inspect the route on parchment. Move with the right
   mouse button. Pan after zooming, use Home and let Autoplay finish.
   Check the replay. On an isolated migrated PostgreSQL instance, Chrome
   drove the Playground UI through local Fastify injection. One manual
   order and autoplay reached round 8, revision 86, victory for the human
   side and replay MATCH. Authentication used a test session.
3. Compare the local captures under `output/playwright/battle-landscape/`.
   `playable.png`, `hover-move.png`, `moved.png`, `pan.png`, `overview.png`,
   `round.png` and `outcome.png` cover the played scenario. The five hunt
   captures and their night and grid variants use the shared BattleView.
   `small.png` is the 1280 × 720 check. `W17/` contains 336 sampled frames
   in six JSON traces and separate impact images. Compare the previous
   opening under `output/playwright/field-guide/`. Initial placements differ.
4. Focused web Vitest passed 403 tests across 47 files. Changed TypeScript
   passed ESLint. Content validation passed for 143 registered assets.
   Web typecheck and production build passed with a large chunk warning.
   Full live campaign, remote reconnect, all editor seeds and native mobile
   hardware were NOT_RUN. Human satisfaction and frame times are NOT_MEASURED.

### Obstacle verification

A separate Chrome check compared the visible obstacle set to each map's
`blocked` array. The first check incorrectly read `tiles[].blocked` from the
raw hunt data, which stores the list separately. After correcting that
comparison, all nine foot anchors coincided with the matching ground mesh
and a screen pick at each base hit that cell. Both mill encounters use
(0,0), the woodland and two bank encounters use (1,1), and the ridge uses
(8,2), (7,3), (7,7) and (8,8). See `obstacle.log` in the same capture folder.

## Remaining visual acceptance

- [ ] **Relief.** In the same grid-off shot, follow the connected crest
      and separate isolated rises from passable flat ground. Pale seams
      still suggest individual slabs in places. Test softer transitions on
      the long banks and keep the +1 and +2 steps legible. Repeat the
      uphill hover and right-click check after any geometry change.
- [ ] **Place detail.** The mill wheel has broken paddles but its outline
      reads nearly round at 1280 × 720. Compare a larger missing rim section
      against the current silhouette. Reduce small marks only where they
      compete with actors. Preserve the water channel and free centre.
- [ ] **Player confirmation.** In ordinary campaign play, have fresh players
      identify the site, predict a climb, mark impassable terrain, select
      a move that leaves an attack and carry it out. Repeat at night and
      after re-entry. Log misreads, order refusals and time to first correct
      order. Re-score all ten rows on the resulting captures. Close at
      98/100 or above with no misleading terrain or obstructed orders.

## Ground determines the road

**Revision of 2026-12-17**

The owner rejected the crossing in the first painted build. A diagonal rut
was baked into the ford illustration. Independently, the workshop scattered
hills and the ridge preset extruded five columns across that rut. The old
visual score omits this contradiction and cannot establish acceptance.

### Design references and tests

- [Stirling Bridge, 1297](https://portal.historicenvironment.scot/designation/BTL28).
  The narrow crossing, bend of the Forth, causeway and position overlooking
  it shaped who could deploy. Borrow the constraint, keeping Warwrit's
  stone crossing and geography. A party can hold the shoulder or hurry along
  the approach. There is room to move around an isolated obstacle.
- [Bannockburn, 1314](https://portal.historicenvironment.scot/designation/BTL4).
  Read the approach road, higher ground, woods and bogs together. The
  location of some fighting is debated. A low wet flank can cost time without
  becoming a wall. A level road here is a deliberate game abstraction.
- [Battle Brothers, location environments](https://battlebrothersgame.com/dev-blog-135-location-environments/)
  and [tactical combat](https://battlebrothersgame.com/tactical-combat-mechanics/).
  A camp clears trees and seeks dry ground. Test each prop against what
  somebody would actually do here. Look at [screens 0, 3 and 6](https://store.steampowered.com/app/365360/)
  for worn tracks, figure contrast and the use of empty ground.
- [Songs of Conquest, screen 1](https://store.steampowered.com/app/867210/)
  groups trees against the edges of the fighting space.
  [Heroes III HD, screen 2](https://store.steampowered.com/app/297000/)
  makes long obstructions and their gaps visible from the deployment line.
  Use these as composition studies only. Local copies are in the earlier
  battle icon gallery. No third-party pixels enter the build.
- [Porechye](../wiki/world/porechye.md) supplies the reason to fight.
  Control of grain and the only stone cart crossing matters here. Mark
  the old fighting through damaged infrastructure. The mill was burnt during
  retreat. It has no fresh blaze or working wheel in the background. At
  the bank look for hauling and loading, in the woods a clearing in birch
  cover. Use only visible evidence. Do not reveal plot facts or add rewards.

### Stages and acceptance

1. [x] Reserve a continuous dry route between the named approaches of each
       generated 15 × 11 field. Keep both exits, deployment, flank choices and
       access to every walkable cell. Give ridge, hollow and paired heights
       distinct silhouettes. Use placed groups with a local purpose. Check all
       240 numbered recipes and generated variants, including occupied sites.
2. [x] Rebuild the ford exercise around its level approach with sight
       blocked across the crest and clear along the alternative. Keep the
       existing six-unit exercise. Check a second, human encounter for
       believable opposition. Show both alternatives in the opening view.
3. [x] Compose the workshop preview, image export and live ground from
       the same route. Draw wear inside the clear corridor, keep mud and
       obstructions outside it and remove baked roads from the fighting space.
       Recheck grid, day, night, zoom, HUD, selection and a completed replay.
4. [x] Preserve stored tiles, combat, server authority, V1 replay and
       campaign rules. Imported or edited layouts with a cut route must never
       advertise continuous safe passage. Preserve the existing editor error
       and retry flows. Review the final results alongside the references.

This revision changes freshly generated workshop layouts. Bookmark numbers
still identify the same place and relief. Existing exports, saved drafts
and encounters carry their own tiles and must never be regenerated on load.
The client generates workshop proposals. The server validates and stores
the submitted map. The preset catalogue owns fresh exercises. Tactical
tracks have no additional speed bonus and do not alter world roads.

### Site review and art direction

The road itself is an engineering decision. Start with the two exits and
what must pass between them. Place the dry crossing, then the shoulders and
the catchment. Let use explain the objects. Keep a second way around the
first obstacle. A footprint on the playable area needs a matching tile.
A distant building belongs beyond it. Show the difference at deployment.

| Site                                                                      | Reason to move or hold                  | Ground and evidence to look for                                                                                | Reject if                                                                 |
| ------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Stone crossing](../../assets/art/combat/approaches-2026-12-17/ford.webp) | Control cart traffic over the Mutnya    | Wheel wear leads from the bridge around a spur. The wet margin and fallen birch mark the bank.                 | The track crosses the crown, a blocker or the river away from the bridge. |
| [Old Mill](../../assets/art/combat/approaches-2026-12-17/mill.webp)       | Reach grain held by deserters           | Charred foundations, a broken wheel and fallen rafters. The human exercise places sacks by the cart.           | A working wheel or fresh blaze suggests the mill is operating.            |
| [Tikhaya Gat](../../assets/art/combat/approaches-2026-12-17/gat.webp)     | Carry loads inland from the ferry       | Landing, net, damp silt and a continuous timber crossing. The dry strip saves movement in comparison with mud. | Boards climb a mound, end in a blocker or sit beneath the exit text.      |
| [Bereznyak](../../assets/art/combat/mill-generator/birchwood.webp)        | Track wolves into a clearing            | A light trail through birches. Fallen trunks and stumps occur in groups.                                       | A cart highway cuts across the wood.                                      |
| Northern yard                                                             | Reach the field from the perimeter road | A wheel track crosses stubble beside broken fencing.                                                           | A fence seals the exit.                                                   |
| Chapel                                                                    | Move from the wicket to the large gate  | A light gravel crossing with the chapel above the yard.                                                        | The approach goes through masonry.                                        |
| Below the bridge                                                          | Get from the shelters to the embankment | A sand path passes the bridge footing and flood debris.                                                        | Props close the bank completely.                                          |
| Willow ford                                                               | Cross between channels                  | A pale gravel bar with wet margins.                                                                            | The bar and mud merge at play size. Contrast still needs player review.   |
| Spring ravine                                                             | Follow low ground between the slopes    | A curved footpath and a wet seam below the trees.                                                              | The path climbs onto the lip.                                             |
| Granary                                                                   | Load a cart at the store                | Dry sacks, a cart and two ruts through the yard.                                                               | The loading area blocks the cart lane.                                    |
| Sheepfold                                                                 | Move between hurdle lines               | The gap stays passable. Watch the painted perimeter fence against the outer cells.                             | The fence visually seals a playable exit.                                 |
| Old camp                                                                  | Approach a shelter from two directions  | Two paths split and rejoin. The ground between them can shelter an approach.                                   | Either branch disappears under terrain.                                   |

The [campaign sheepfold](M1-CAMPAIGN-BATTLE.md#reading-the-gap-and-the-free-strike)
uses a smaller field than the workshop. Its two panels mark blocked
ground. The playable yard fits inside the painted fence at both tested
desktop sizes.

These are design checks for the workshop. The six-unit ford is an exercise
with wildlife. It does not assert that a mixed animal pack fought a historical
battle. The deserter exercise supplies the human opposition. The campaign
retains its own small authored battlefields and public site identities.

### Implementation and evidence

- [Site plans](../../apps/web/src/combat-lab/field-sites.ts) supply continuous
  axial rows to the [generator](../../apps/web/src/combat-lab/generate-battlefield.ts).
  A fixed alignment per site allows a road to meet its landmark across
  seeds. Variation comes from the side, width, position and height of the
  banks and the placement of obstacles. Reserve 1.1 rows on either side,
  then test connectivity after each obstacle and camp hearth. The hearth is
  beside a shelter on generated mill fields. Neither authored exercise has fire.
- [Track painting](../../apps/web/src/combat-lab/field-track.ts) checks real
  tiles and any named exits. An edited interruption suppresses the whole
  track. A separate [survey projection](../../apps/web/src/combat-lab/battlefield-art.ts)
  and the [35° scene](../../apps/web/src/combat-lab/sprite-battle-scene.ts)
  sample the same alignment. The latter uploads a transparent layer at
  framing changes. [Shading](../../apps/web/src/combat-lab/battle-terrain.ts)
  exposes stone on the near face and samples wet ground across cell edges.
  The [three original briefs and digests](../../assets/art/combat/approaches-2026-12-17/provenance.json)
  record the new art. The existing birch clearing replaces the fixed diagonal road.
- [Workshop regressions](../../apps/web/src/combat-lab/generate-battlefield.test.ts)
  check 240 distinct layouts, six-neighbour route continuity, reserved
  cells, exits, both camp branches, interrupted imports and intermediate
  samples between columns. [Preset regressions](../../apps/server/src/combat-lab/custom-battle.test.ts)
  check the authored banks, supply positions and sight blocked from (5,4)
  to (9,4) and clear from (5,9) to (9,9). No campaign rule, combat RNG,
  protocol, stored map or replay format changed.
- Chrome with local Fastify and isolated PostgreSQL, 1440 × 900. Start
  Playground, create a sandbox, select the ridge, save, validate and start.
  Inspect grid and night, right-click the level cell (8,6), zoom, pan and
  return to overview. The move succeeded. Autoplay finished in round 8.
  Replay matched all 80 commands. The deserter exercise opened with six
  against five and accepted a step.
- In the atlas, reject seed 4294967296, retry with 418 and ridge relief.
  Export PNG and JSON for each location. Toggle the height and retreat
  overlays, apply Tikhaya Gat, save, validate, start and advance a turn.
  All 165 live tiles matched the JSON. Local gallery and reproduction
  scripts are under `output/playwright/battle-ground/` in this checkout.
  Open `index.html` to compare the rejected and current ford and inspect
  the twelve exports. The previous section's coordinates and screenshots
  describe the earlier build.
- The first visual review found tiled mud, a hard bend and bright seams.
  The second pass varied wheel wear, softened the bank, moved exit names
  away from the track and grouped cargo and broken equipment. Switching
  campaign fixtures exposed a stale health strip. Dispose it with its
  fighter, even during motion. The four presentation fixtures then ran
  without the previous exception. Two test helpers now clear obsolete
  object tags when constructing an empty duel. The validator still rejects
  an obstacle on a passable tile.
- **Final checks.** 461 tests across 53 files passed, including the
  PostgreSQL Playground and Map Editor route tests. ESLint, server
  typecheck, web typecheck and production build, content validation and
  diff whitespace checks passed. Vite still warns about large chunks.
  The local gallery passed a Chrome check of its comparison buttons,
  images and 33 file links.
- **Open for player review.** Grid-off height recognition, the contrast
  of pale routes against gravel, foliage and fencing on the outer cells,
  and the time to a correct order remain NOT_MEASURED. Full campaign travel,
  reconnect and fresh-player testing were NOT_RUN in this revision.
  The 98/100 goal remains open.

## Fighter detail at play size

The owner saw coarse speckles on W02 beside smooth grain sacks. At the
mill, compare the axe fighter's face, mail, shield and legs with the sacks
in overview, on both sides of the old 64 CSS pixels per world unit switch
and at night. Preserve readable contours during wheel zoom and movement.
The fighter has a 1330 × 1183 source and the sacks a 256 × 256 source.
Chrome reported WebGL minification filter LINEAR for W02 even in overview
when the Babylon property already reported trilinear. The sacks used
LINEAR_MIPMAP_LINEAR throughout.

The October review flagged soft ink. `c50ba373` disabled mipmap sampling for
units and `3128ec2d` tried to restore it at distance. The camera threshold
ignored the source dimensions. Even a close view reduced W02 substantially.
At distance, a pending image upload could reapply the creation filter after
the camera changed it. The next frame saw the requested mode in Babylon
and skipped the update. The measured mismatch is confirmed. The precise
order of callbacks on the owner's device is unknown.

Use trilinear sampling from texture creation for units, including action
frames, and keep it through camera changes. The GPU can choose the filtered
level from the actual projected size. Keep the existing near and far outline
widths, night tint, alpha mask, picking and foot positions. No asset, rule,
save, admission, network or retry changes. Compare native Chrome captures and
the bound WebGL filters after loading. Check a second pixel density and verify
combat scene tests and production compilation.

Local verification on 2026-12-17 used the captured mill encounter in Chrome.
In overview, three wheel zooms and night mode, both W02 and the sacks used
LINEAR_MIPMAP_LINEAR at 1× and 2×. The 1× comparison crossed the former
switch. Both projected anchors stayed within 0.003 CSS pixels of baseline.
The shield rim, coat and legs no longer broke into isolated dots. The
separate ink outline now has mipmaps too. Captures and filter readings are
in `output/playwright/fighter-filter/` (local). Lint, 388 focused tests and
the production web build passed. Action frames share the same texture path.
Motion and the owner's physical GPU were NOT_MEASURED.

For future changes use the [play-size review](../engineering/VISUAL_CRITIQUE.md#battle-sprites-at-play-size).
The matched stills show the defect and the correction. Cold versus warm
reload comparisons and motion remain open.

## Obstacles that belong to the site

A player should see why a fighter must go around a cell and be able to
follow a clear approach from either gate. A bundle of usable beams has
no reason to sit in open country. A ruined mill part cannot stand in for
woodland cover. The old workshop searched the whole map for the nearest
available cell, even across a road or up a bank. Unnamed blocked cells
could also inherit generic rubble. The [place accounts](../wiki/world/porechye.md)
and [register](../content/world/places.csv) constrain the following designs.

### Candidate inventory before distribution

Each numbered item occupies about one fighting position. The mass of a
root plate, a thorn wall, a steep face or an anchored structure blocks
passage. Sparse grass, loose twigs, puddles, scattered stones, single
posts and small supplies remain ground detail. These are candidates.
Only inspected art with a matching placement rule enters the generator.

| IDs   | Physical obstruction, in order                                                      | Why it persists                                          |
| ----- | ----------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 01–04 | Fallen birch, torn stump, mossy boulder, broken rail fence                          | Storm damage, embedded stone or posts still sunk in soil |
| 05–08 | Split millstone, loaded grain pallet, farm cart, woven hurdle                       | Too heavy to shift during a fight, at a work site or pen |
| 09–12 | Moored skiff, pegged shelter, uprooted spruce, split oak snag                       | A landing, an occupied footprint or storm damage         |
| 13–16 | Thorn brake, interlocked windfall, alder coppice, exposed root bank                 | Dense growth and timber bound into soil                  |
| 17–20 | Slate outcrop, erratic split in two, rockfall, limestone ledge                      | Bedrock or heavy blocks below a slope                    |
| 21–24 | Thorn-covered field stones, dense juniper, flood log jam, willow root fan           | Cleared field edge, scrub or timber caught by floodwater |
| 25–28 | Silted reed tangle, snapped landing piles, stranded tree crown, undercut clay shelf | Waterlogged debris, fixed piles or a vertical bank       |
| 29–32 | River rock cluster, collapsed revetment, snagged driftwood, old bridge footing      | Channel erosion and fixed river works                    |
| 33–36 | Charred foundation, collapsed chimney, burnt roof truss, ruined mill pier           | Bonded masonry or fire-damaged wreckage at the mill      |
| 37–40 | Churchyard wall, stone gate pier, collapsed boundary wall, hedge on a bank          | Enclosed yards and long-standing boundaries              |
| 41–44 | Field clearance cairn, fixed manger, braced pen corner, thatched hayrick            | Farm work beside a field, pen or store                   |
| 45–46 | Collapsed clay oven, abandoned stone hearth with standing back wall                 | A fixed cooking site beside a shelter                    |

### Placement and acceptance

1. Compose each workshop site from local groups. Choose variants by seed
   after relief. Keep structures on suitable ground, water features at the
   wet edge and the mill wreckage at the burned works. Omit a group if its
   site is unavailable. Test repeated seeds, crowded deployments and all
   twelve places. Protect both camp paths, gates and starting cells.
2. Keep the existing independent height stream and six-neighbour flood
   fill. Undo any placement that isolates walkable ground. Check all 240
   recipes and both seed limits. The dry road must join the two exits.
3. Match the atlas, exported map and battle. Use public location and tile
   data for campaign scenery. Preserve stored object IDs, tile
   passability, V1 replay, combat rolls and player data. Unknown sites
   get natural obstructions. Check a forest, bank and built site at play
   scale. Verify that restarting from saved tiles keeps the same layout.

### Delivered locally on 2026-12-17

The [placement table](../../apps/web/src/combat-lab/field-obstacles.ts)
uses ten existing objects and [36 new drawings](../../apps/web/src/combat-lab/obstacle-art.ts).
The [production record](../../assets/art/combat/obstacles-2026-12-17/provenance.json)
contains the briefs, sheet order, source digests and cell extraction settings.
Preview and export load the art present on the map. A group can move at
most two hexes from its anchor. A companion must touch its primary on the
same level. River objects require level zero on or beside mud. Slope
objects require a change of height next door. An occupied site can lose
its dressing. No blocked hex is required for decoration alone.

- The mill keeps its wreckage near the wheel and its cooking fire beside
  a shelter. Grain goes by a cart or the granary. The granary, field and
  fold share hayricks. Pen corners and mangers belong to the fold.
- Birchwood and the ravine use windfall, root banks, stone and thorn.
  The campsite pairs a shelter with the remains of a cooking place.
  Chapel masonry stays near the boundary.
- The stone crossing and willow ford use rock and flood debris. Only
  the bridge takes an old footing. Only the landing at Tikhaya Gat
  can pair a skiff with piles.

The [protocol](../../packages/protocol/src/combat-lab.ts) accepts the
additional object IDs. Older clients may reject a new export. Existing
maps retain their stored tiles. The atlas and battle substitute local
art for legacy `timber` and misplaced mill parts at known sites without
rewriting their IDs. Rebuilding an old recipe can change the obstacles.
Loading its exported JSON preserves the layout. Campaign battles retain
their authored blocked cells. No random campaign terrain was introduced.

**Checks.** All 240 workshop recipes passed the route and object checks.
An independent walk from the first gate on 1,008 combinations (12 sites,
three reliefs, 28 seeds including 0 and 4294967295, twelve starting
positions) reached all ground outside blockers and fire. All 46 objects
occurred. A first pass found a detached wall at the chapel and sparse
banks. Moved the wall towards the boundary, paired the scrub and added
dry flank choices at the ravine and willow ford. A stale test variable
was corrected. 436 focused tests, lint, protocol build, server types,
web production build and content validation passed. Vite reported large
chunks.

Chrome exported all twelve ridge maps at 418. Each JSON matched fresh
generation with the same deployment. In a disposable PostgreSQL sandbox,
apply Tikhaya Gat, save, validate, start, step, inspect grid and night,
pan, zoom and finish via autoplay. Round nine resolved with a replay
match for 165 commands. All 165 tiles matched the export in play and
after a new process read the saved battle. Separate Chrome fixtures
showed windfall in Bereznyak, willow roots at the landing and a burned
foundation at the mill. Local captures, JSON and a checked gallery are in
`output/playwright/obstacles/index.html`. Full campaign travel was NOT_RUN.
Unaided player recognition and encounter balance remain NOT_MEASURED.
