# Dark fantasy, shared visual style and lore

Owner policy moved verbatim from [AGENTS.md](../../AGENTS.md) on 2026-10-21 to
keep the always-loaded contract short; its authority is unchanged. Read it
before any art, scene, UI-art, lore or player-text work.

Owner decision — 2026-12-17. The old monochrome shield fighter is retired.
Use the [current character reference](../../assets/art/styles/references/graphic-novel/character.png)
for style and the [ochre fighter](../../assets/art/combat/ink-fighters-2026-10-27/sword.png) for W01 identity.
Past prompts and reviews document their original inputs only.

Owner amendment — 2026-11-06: style/lore requirements below remain binding.
[VISUAL_CRITIQUE](VISUAL_CRITIQUE.md) now owns proportional evidence selection.
The historical full day/night/overview/close-view requirement applies when the
scene/art feature needs those views, not as a universal prerequisite for controls
or unrelated gameplay. Missing broader comparisons leave scene quality unassessed.

Owner amendment — 2026-10-25:

- The default for new 2D illustrations and sprites is **«Сдержанный графический
  роман»**; **«Туман и мокрый камень»** is an explicit location/environment
  override. The [owning decision](../wiki/vision.md#основной-стиль-и-профиль-локаций--решение-2026-10-25)
  records scope and reference authority. Current profiles and selected images
  are under `assets/art/styles/`: `graphic-novel.json`, `fog-wet-stone.json`
  and their `references/` directories. Open matching current references before
  art work or critique.
- Older M1 place images below retain historical, proportion,
  material and geography value; they no longer prescribe the previous dense
  texture for new 2D work. Preserve accepted history and existing assets.
  Do not infer a camera, renderer or 3D-character workflow change from this
  2D art selection. No specific location list for the fog override is assigned.

Owner policy — 2026-10-04:

- Treat Warwrit as serious, grounded dark fantasy. Preserve the approved
  ink/flat-wash direction in [ADR-0006](../architecture/0006-m1-renderer-babylon.md).
  View the relevant `assets/art/m1/places/` scene and use existing building
  art for credible materials.
  Similar genre mood does not authorize copying franchise art.
- Give all artists the same inspected, source-linked reference and constraints.
  Match irregular ink contours, strong shadow masses, weathered stone/timber,
  muted slate/soot/umber/ochre and restrained rust accents across map, places,
  units and UI. Reject cute rounded silhouettes, toy castles, pristine pale
  masonry, vivid lawns, glossy surfaces and unrelated visual styles. Dark fantasy
  requires credible forms and material character, not just a darker filter.
- Preserve one approved projection per view: shared ground axes, verticals,
  aspect, foot/gate pivots and light direction for towns, roads, trees and parties.
  Do not squash already projected sprites again or mirror their baked lighting.
  Keep roots and entrances grounded with irregular natural contact; retain
  readable paths, labels and targets in both day and night.
- Read the relevant place/contract sources before drawing or writing. Use
  [the M1 source map](../wiki/m1-spec.md) and
  [contract provenance](../content/CONTRACTS_M1_DERIVATIVE.md) as pointers,
  respecting canonical authority. Keep the same place identity, geography,
  construction, condition, names and symbols across map, visits and narrative;
  the dangerous ruined old mill must not become a working picturesque mill.
  Do not invent factions, gods, magic, witnesses or historical events for mood.
  Weathering does not make every inhabited settlement abandoned or ruined.
- Owner amendment — 2026-10-07: Warwrit is an MMO with a large world of several
  duchies at war with each other (Witcher analogy, no franchise copying). Use
  [the world page](../wiki/world/index.md) and
  [writing rules](../wiki/world/writing.md) for lore and player text; the
  ban above still applies to anything those pages do not define.
- Keep one current reference set and the exact asset prompts/provenance with the
  consuming assets. Compare proposed art with established assets before batch
  production; a new worktree or artist does not reset accepted style or lore.
- The PNG of a picture is its source. The client imports a WebP copy beside it, about
  a sixth of the size:
  `cwebp -q 88 -m 6 -sharp_yuv -alpha_q 100 -exact <name>.png -o <name>.webp`.
  Depth maps stay PNG, because their values are data. Make the copy again after every
  change of the source.
- The independent playable critic must compare current integrated day/night,
  overview and close views with those references and applicable lore, as well as
  the actual journey. A style/lore conflict is an acceptance defect. Fix material
  findings and repeat the review before claiming completion; palette-only,
  isolated-asset or green-build approval does not accept the game scene.
