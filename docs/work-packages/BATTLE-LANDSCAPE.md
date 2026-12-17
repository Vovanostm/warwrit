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
