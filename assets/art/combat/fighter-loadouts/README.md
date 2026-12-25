# Fighter loadouts

The ochre swordsman and the grey-haired mercenary retain their existing Warwrit art. The blue-coated fighter's sword-and-shield drawing came from the campaign roster work in [PR #439](https://github.com/Vovanostm/warwrit/pull/439). All three use the same art style and 3/4 camera. Their sword-and-shield drawings supply stable portraits across weapon changes.

The manifest lists 427 ready and action frames across 113 source sheets. The packer
validates their pixels and geometry from the source manifest. The [blue scout](../ink-fighters-2026-10-29/female-spear-v1.png) uses the original portrait and spear stance, plus 18 frames across all six loadouts and six dedicated frames for the armor strike, long thrust and aimed shot. The [hooded archer](../ink-roster-2026-10-27/bow-hood.png) keeps her original portrait and bow sequence when switching equipment. Twenty additional frames cover five other loadouts, three offensive techniques, a shield brace, rally, recoil and evasion. She has drawn strides and falls with both the bow and the sword and shield. The [braided crossbow fighter](../ink-roster-2026-10-27/crossbow-braid.png) has distinct standing and kneeling shots, two strides, a defensive stance, hit and dodge reactions, and a fall. She keeps her portrait with a sword and shield, spear, hand axe, greatsword, or bare fists. The additional sheets include armor strikes with all three compatible kits, a long thrust, a shield brace and rally poses with each armed kit. The existing ochre sword frames live in [ink-roster-motion-2026-11-28](../ink-roster-motion-2026-11-28/README.md). Guarding, evasions and rallies also use the battle player's motion and color feedback.

Dedicated sheets add preparation, contact or release, and recovery to the axe and shield, great axe, knife, hammer, halberd, mace, falchion and the two original bow and spear variants. They reuse the Warwrit drawings referenced under [ImageGen prompts](prompts.md). The ochre swordsman also has dedicated brace, rally and recoil drawings. The source art retains the original roster identity and equipment for each profile.

The [ginger archer](../ink-roster-2026-10-27/bow-youth.png) has a second loadout, with a spear stance, a short thrust, a separate long thrust and a rally pose. The bow keeps its original portrait and gains aimed-shot, rally, stride and fall frames. The green-coat mercenary uses the sword-and-shield stance for her portrait with both loadouts. Her sword has separate brace, armor strike and rally poses. The spear has its own long thrust and rally poses. Both weapons have drawn movement, guard, hit and dodge reactions and a fall. Normal defense uses the `guard` pose. Shield Brace still uses `brace`. The ginger archer now has those same motion phases with both weapons, plus a separate preparation pose for the long thrust.

The axe-and-shield veteran has her own portrait and thirteen frames for stance, attack, defense, movement, collapse, reactions, rally and the armor strike. Her hand axe and round shield remain visible throughout. [References and prompts](prompts.md#ginger-archer-reactions-and-axe-and-shield-veteran).

## Field guide additions

W16 and W17 have six equipped stances each. The spear and sword-and-shield
sequences include movement, reactions, a fall and a low contact pose for
wolves and lynxes. The other weapons use shared motion. B004 and B007 have
seven drawings each. Check the antlers, the rear boot and the weapon tip
when splitting a row. Measure a crouch against the standing body scale.
The [source record](../field-guide-2026-12-17/provenance.json) lists the eight
requests, reference sheets, source paths and hashes.

## W01 ochre swordsman

The sword-and-shield kit has four new drawings. After an ordinary attack the
swordsman draws his blade back across his waist. He raises his round shield
during Defend. Shield Brace retains its separate drawing. Armor Pressure uses
a deeper windup and a downward cut, then shares ordinary recovery.

Both source sheets use one standing body scale across their two poses: 893 px
for recovery and guard, and 680 px for Armor Pressure. Compare all four with
the ready, ordinary windup and strike, and Shield Brace at a 192 px body scale.
The pivots sit between the boots on the lower contact line.
[Source references and exact prompts](prompts.md#w01-sword-and-shield-completion).

The W01 sword-and-shield kit is complete. Its four drawings removed four
requests and one incomplete kit from the gallery's artist export.

## W01 spear

The ochre spearman pulls back with his spear raised, thrusts with the
established strike, and draws the shaft back across his waist. Both new
drawings use the existing grip, outfit and facing. [Source and prompts](prompts.md#w01-spear-windup-and-recovery).

## W05 ginger archer

Sword and shield, hand axe, greatsword and fists each have a new ready stance
for the ginger archer. His original bow portrait serves all six loadouts.
The new kits use the shared motion for their equipped weapon. Bow and spear
have their own action drawings.

The four new poses share a 588 px source body height. At 192 px body scale,
their lower boot soles are within 1 px of the pivot baseline. The four W05 kits
added 46 requests to the action queue when they became available.
[Source references and exact prompt](prompts.md#w05-ginger-archer-ready-stances).

## Ready stances for W13 and W15

The green-coat mercenary W13 gains bow, hand axe, greatsword and fist stances.
The grey-coat mercenary W15 gains sword and shield, spear, greatsword and fist
stances. Each sheet uses a shared source body height, 594 px for W13 and
632 px for W15. At the 192 px comparison scale the boot pivots align with the
lower soles within 1 px. Both fighters retain their original portraits.

All nine multi-weapon fighters have six available base stances, for 54 kits.
The gallery plays its shared weapon motion with the selected stance whenever
the movement needs a dedicated drawing. [References and exact prompts](prompts.md#w13-and-w15-ready-stances).

## W13 green-coat mercenary with a bow

The bow kit adds twelve action drawings to the existing stance. The quick
shot begins at chest height. For the aimed shot, W13 bends her knees and
draws to her cheek. Both release drawings leave the projectile to the battle
renderer. W13 lowers the bow in recovery and keeps it through both steps,
guard, recoil, evasion, rally and the fall.

The shot sheet uses a 476 px standing scale. The reaction sheet uses the
584 px upright rally pose to scale the bent poses. The same scales apply to
each set at runtime. Recovery, first step and fall use the 607 px standing
stature from their sheet. The separate second step uses 1189 px. The boot
soles anchor the standing frames. The fall uses the ground below her hips.
[References and exact prompts](prompts.md#w13-green-coat-mercenary-with-a-bow).

## W09 halberd and W10 commander

W09's nine new halberd drawings add two steps, a settled fall, guard, hit, evade,
rally and both phases of the dedicated reach-thrust. Their source-pixel body
heights were measured from helmet top to boot sole with the halberd excluded;
compressed poses use the 1053 px mean of the six upright drawings. The
[normalized W09 comparison](previews/w09-spear-contact-192px.png)
includes its approved ready and older windup frames.

W10 gains an upright sword-and-shield guard and a dedicated armor-pressure
windup. The guard differs from ready and shield brace; the windup loads into the
existing armor-pressure strike. The source measures 583 px and 585 px head to
sole, using a shared 584 px body height to preserve runtime scale against the
existing 474 px frames. The [normalized W10 comparison](previews/w10-sword-shield-contact-192px.png)
includes ready, brace and the existing strike. Source prompts and adaptation
notes are in [W09 provenance](w09-spear-prompts.md) and [W10 prompts](prompts.md#w10-commander-guard-and-armor-pressure-windup).

At that checkpoint, the packer validated 347 frames from 101 sheets and the art
queue contained 37 incomplete fighter/weapon pairs and 332 missing frame IDs.
W09 spear and W10 sword-and-shield had left the queue.

## W03 and W06 redraws · 2026-12-17

The [requests and source records](../ink-fighters-2026-12-17/provenance.json)
supersede the older W03 and W06 drawings below. Each identity uses one
packed ready stance for both field and portrait, plus twelve action frames.
W03 wears chestnut and has a beard. W06 is clean-shaven with cropped hair
and an olive coat. Each motion request uses the old poses as a layout guide
and the accepted standing drawing for identity. Keep the guides and the
first W06 pass outside the runtime catalogue.

## Prepare the next sheet

From the repository root, print a built-in ImageGen request for an existing
human stance. Replace the first path and supply the intended features,
costume and equipment. The script reads the graphic-novel profile, checks
the three references and makes no network requests.

```sh
node scripts/art/fighter-prompt.mjs assets/art/combat/stage1-2026-10-09/roster/w03/sprite.png "Dark tousled hair, short beard, chestnut quilted coat, russet collar. Keep the original kit."
```

Check the output against the [battle preview](../../../../docs/work-packages/M1-CAMPAIGN-BATTLE.md#mark-and-verify-a-portrait).
Mark the packed drawing after trimming. Coordinates from the source canvas
will include padding that the packer removes.

1. Keep the same fighter reference, camera, light and costume. Request a transparent sheet with full weapons and boots. A new identity needs a stable portrait and a declared skin ID in the client.
2. Save the reviewed sheet in `sources/`. Add its cells to `sheets.json`. Each entry holds a crop rectangle, a point between the boots on the lower contact baseline, and the source-pixel height of the standing body. When rectangles overlap, add a sample point inside the required figure to retain its connected alpha. Use the same body-height reference for all comparable pixels in the sheet.
3. Run the packer using Python with Pillow installed.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json
```

For a regularly spaced sheet, draft the entries before packing. Supply the filename under `sources/`, the column and row counts and the measured standing body height in pixels.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json --suggest-grid hooded-loadouts-heavy.webp 2 2 480
```

The command prints JSON. It estimates the pivot from the two largest
separate silhouettes in the bottom quarter, ignoring small detached marks.
Review the result when boots overlap or gear reaches the baseline. For a
fall, mark the horizontal body centre and retain the standing scale. For a
redraw with a different pixel density, compare head and shoulder sizes
against the ready stance at the same rendered height.

Pass `--names` to give the cells their runtime frame names in row order. Use `-` for a cell that should stay out of the pack.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json \
  --suggest-grid braided-crossbow-aim-walk.webp 3 2 492 \
  --names W08-bow-stride-a W08-bow-stride-b W08-bow-aimed-shot-draw W08-bow-aimed-shot-release - -
```

For attack sheets with three cells per row, supply one weapon ID per row. The packer names the stance, preparation, and contact frames automatically. If the empty gutters are not evenly spaced, set the inner grid lines in source pixels.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json \
  --suggest-grid braided-melee.webp 3 3 393 \
  --loadout-rows W08 sword-shield spear raider --y-lines 412 825
```

Use `--row-x-lines ROW X ...` for an uneven row. The row number starts at 1. The mercenary's wider spear thrust needs different gutters from the sword and shield.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json \
  --suggest-grid green-mercenary.webp 3 2 484 --y-lines 510 \
  --row-x-lines 1 490 920 --row-x-lines 2 480 945 --loadout-rows W13 sword-shield spear
```

For mixed action sheets, give each row a skin, weapon and the ordered pose names. The packer prefixes the names, suggests crops and estimates the boot pivots. A `-` skips a cell. This works for attack, reaction, movement and technique rows with the same number of columns.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json \
  --suggest-grid ginger-bow-and-spear-defense.webp 3 2 470 \
  --pose-row W05 bow guard hit evade --pose-row W05 spear stride-a stride-b guard
```

Inspect the proposed boot pivots before adding the entries to `sheets.json`. If a figure crosses a grid line, use a custom rectangle and a foreground sample for that cell.

To add several reviewed draft grids together, save each `--suggest-grid` JSON
result as a draft file and import the files in one batch:

```sh
python scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json \
  --import-drafts reviewed-a.json reviewed-b.json
```

Batch import validates every crop against the combined manifest before it writes
`sheets.json`. If any crop is invalid, the manifest and packed frames remain
unchanged. Reimporting identical drafts is a no-op; duplicate sheet IDs in one
batch and conflicting frame names are rejected.

The workshop's gallery export is a separate runtime-frame work queue with
`schemaVersion`, `groups`, and missing frame IDs. It helps plan source art, but
it is not a geometry draft and cannot be passed to `--import-drafts`. First use
`--suggest-grid` on reviewed source sheets to create the crop/pivot/body-height
drafts that the batch importer accepts.

Use `stride-a`, `stride-b` and `fall` for movement and collapse. Assign a standing scale to a crouched or downed pose from a comparable upright drawing. A landscape fall drawing can use a standing height larger than the canvas height. Place its pivot on the ground beneath the body. The same fighter and equipment must appear in every pose. Select «Шаг» and «Падение» in the animation preview to replay the two movements and check whether the current loadout has drawn frames.

The packer validates transparency, crop clearance and pivots, then creates lossless WebP frames and the geometry consumed by the game. Asset names use `<skin>-<weapon>-<pose>`. Use the weapon ID from the combat profile. The crossbow profile uses the `bow` ID and gets its own poses through `W08`. The weapon IDs are `sword-shield`, `spear`, `bow`, `raider`, `great-weapon` and `fists`. Use `ready` for the standing figure. The animation can use `windup`, `strike`, `recover`, `draw`, `release`, `hit`, `evade`, `brace` or `rally` when the matching drawing exists. Check a frame and its motion at game scale in Combat Lab → «Анимации бойцов». Check that equipment changes preserve the portrait and that the boots stay on the same ground point.

Repacking preserves existing frame files when their visible pixels and alpha match. Append `--check` to verify every stored frame and its geometry against the source sheets without writing output. It reports missing, extra or outdated frames.

Combat Lab → «Анимации бойцов» discovers alternate weapons from the packed ready drawings. Open «Кадры для выбранного оружия» to see any missing motion phases. A technique phase counts as complete when it has its own drawing. The preview plays the ordinary pose or shared motion for missing phases.

For a dedicated offensive technique use `<skin>-<weapon>-<skill>-<pose>`. The shared battle renderer looks for the technique phase when the cue includes its skill ID. An unavailable phase falls back to the normal drawing for that weapon and pose. Combat Lab → «Анимации бойцов» can play each technique and the ordinary attack with the same equipment.

## Whole-roster art queue

In `/dev/playground/combat`, open the sprite animation preview, expand
«Кадры для художников» and choose «Скачать список недостающих кадров». The
download is `warwrit-missing-fighter-frames.json` (`schemaVersion: 1`), grouped
by fighter and weapon. It omits complete kits and lists each missing runtime
frame with its ID, filename and action/pose/technique uses. The braided
crossbow fighter's bare-hands kit has packed `W08-fists-ready`,
`W08-fists-windup` and `W08-fists-strike` frames plus a separate sheet for
recovery, strides, fall, guard, hit and evade. The gallery includes its
remaining gaps in the shared queue. Use this roster-wide list to choose later
art batches.

The current export contains 47 incomplete fighter/weapon pairs and 451 unique
missing frame IDs. W13 bow has left the queue. The W01/great-weapon
`--plan-poses` example resolves an existing packed reference and retains the
exact queued IDs in its grid plans.

To plan a batch from that export, pass its fighter/weapon IDs to the packer:

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json \
  --plan-poses warwrit-missing-fighter-frames.json W01 sword-shield
```

The planner groups up to six queued frames into an ordered batch, carries the
queue IDs, uses and technique notes into a prompt, and prints a
`--suggest-grid` command template. `names` contains only real queued IDs in
order; the grid command uses `-` for unused cells. `SHEET.webp` is a filename
placeholder under `sources/`. The planner resolves an existing packed pose as an
image reference, preferring the kit's ready frame, and reports either the exact
image path or that a manual reference is required. Measure `BODY_HEIGHT` from
head top to boot sole, excluding the weapon; a fall uses the same body stature
across a separate wide 1×1 sheet. Review and generate the source art, then pass
its geometry draft—not the gallery export—to `--import-drafts`.

## W06 knife fighter and W08 bare hands

The W06 knife fighter adds guard, hit, evade, two strides, rally, fall, and the
dedicated armor-pressure windup and strike. The W08 braided fighter's bare-hands
kit adds recovery, two strides, fall, guard, hit and evade to its existing ready,
windup and strike frames. [References and prompt summaries](prompts.md#w06-knife-fighter-and-w08-bare-hands).

| Packed source sheet       | Original ImageGen output                        |
| ------------------------- | ----------------------------------------------- |
| `w06-knife-actions.webp`  | `exec-1c3d3e75-f334-4a5b-98e9-9137e19ec24c.png` |
| `w06-knife-specials.webp` | `exec-0e623b0b-2f44-44a8-b6aa-92c410b22596.png` |
| `w06-knife-fall.webp`     | `exec-b6128886-86cb-4f79-a884-fa13c5ad6279.png` |
| `w08-fists-extra.webp`    | `exec-780a67e4-5fe4-4eec-bec5-db84c5d90b9a.png` |

## W07 hammer fighter

Nine individual sheets extend W07 with guard, hit, evade, two strides, fall,
rally and dedicated armor-pressure windup and strike. The weapon stays a
compact, square-headed hammer. The [reference choices and prompt
summary](prompts.md#w07-hammer-fighter) records the roster sprite, accepted
base strike and the correction made to the fall and rally poses.

| Packed source sheet                           | Original ImageGen output                        |
| --------------------------------------------- | ----------------------------------------------- |
| `W07-great-weapon-guard.webp`                 | `exec-11446b59-b117-4de5-9c25-b73568af30b2.png` |
| `W07-great-weapon-hit.webp`                   | `exec-ce97d551-0e52-43c0-b725-46a6b1599a04.png` |
| `W07-great-weapon-evade.webp`                 | `exec-16b36c58-3c23-4c6c-ae2f-c965f645634d.png` |
| `W07-great-weapon-stride-a.webp`              | `exec-1e03dc93-041b-43f1-bec0-f125e7b6a8f4.png` |
| `W07-great-weapon-stride-b.webp`              | `exec-a7f42205-7432-4f6c-ab3a-b558bd4f171f.png` |
| `W07-great-weapon-armor-pressure-windup.webp` | `exec-3eafbcb5-0f6b-411e-bf51-f5ab2f2537b3.png` |
| `W07-great-weapon-armor-pressure-strike.webp` | `exec-f4f7adac-ee40-4493-86ef-a789f371a8ef.png` |
| `W07-great-weapon-fall-revised.webp`          | `exec-b40189bb-5757-4226-9176-0d0e72160003.png` |
| `W07-great-weapon-rally-revised.webp`         | `exec-7a4cddd7-ba60-4d81-a0e9-2d4321a24e6a.png` |

## W02 axe-and-shield fighter

The three added sheets use the [W02 roster fighter](../stage1-2026-10-09/roster/w02/sprite.png)
and existing W02 attack frames for the same bald identity, shield, hand axe,
camera and proportions. The [graphic-novel character reference](../../styles/references/graphic-novel/character.png)
guides the restrained ink-and-wash finish. The action sheet has separate guard,
hit, evade, armor-pressure windup and strike, and rally poses. Its first row uses
unequal crop boundaries to keep the hit reaction and evasion axe apart. The
stride sheet shows alternating steps with both weapons visible; the wide fall
sheet shows the fighter settled on his back with the shield on his torso and axe
beside his lowered hand. [Prompts and provenance](prompts.md#w02-raider-source-prompts).

| Source sheet             | Original ImageGen output                        |
| ------------------------ | ----------------------------------------------- |
| `w02-raider-strides.png` | `exec-1b996006-302d-4e60-8683-85e6c200af89.png` |
| `w02-raider-actions.png` | `exec-267ab3dc-e514-4ebb-a3aa-0f4ffa48b816.png` |
| `w02-raider-fall.png`    | `exec-0f3e9544-aee2-47e2-a391-1bb6ebd98da7.png` |

## W03 great-weapon fighter

The nine isolated poses follow the [W03 roster drawing](../stage1-2026-10-09/roster/w03/sprite.png)
and existing W03 great-weapon attack frames. They preserve his dark hair, short
beard, brown-grey quilted coat and two-handed curved axe. The [graphic-novel
character reference](../../styles/references/graphic-novel/character.png) guided
the selected ink-and-wash rendering. The set covers two strides, fall, guard,
hit, evade, rally and dedicated armor-pressure preparation and strike. The fall
pivot was corrected to the midpoint between the boots. [Exact prompts and
provenance](prompts.md#w03-great-weapon-imagegen-prompts).

| Source pose                                  | Original ImageGen output                        |
| -------------------------------------------- | ----------------------------------------------- |
| `W03-great-weapon-guard.png`                 | `exec-f7eb1074-d094-460b-9153-571b4604934a.png` |
| `W03-great-weapon-hit.png`                   | `exec-df9e4f5b-8f2d-4ea7-9863-730f92f98f8e.png` |
| `W03-great-weapon-stride-a.png`              | `exec-fb6550b9-c53e-43f8-87c3-1dc758cad61c.png` |
| `W03-great-weapon-stride-b.png`              | `exec-e4a1e0ea-b9a2-4005-81db-19973869e1ee.png` |
| `W03-great-weapon-evade.png`                 | `exec-1fb84241-58c0-45cd-abf8-94b91af45570.png` |
| `W03-great-weapon-fall.png`                  | `exec-ba2251b2-f926-4c24-99e0-3fa3c3e68744.png` |
| `W03-great-weapon-rally.png`                 | `exec-d182917b-5fef-4d13-98fd-1f8fac8597c1.png` |
| `W03-great-weapon-armor-pressure-windup.png` | `exec-13533539-3188-43a4-ba0d-6c4a7f04e4a1.png` |
| `W03-great-weapon-armor-pressure-strike.png` | `exec-b731cb4c-89af-4a6e-b23e-377df2646ed7.png` |

## W04 spear fighter

The nine single-pose sheets extend the [W04 spear veteran](../ink-roster-2026-10-27/spear-veteran.png)
with alternating strides, a settled fall, guard, hit, evade, rally and both
phases of the dedicated long thrust. The [existing spear sheets](sources/spearmen.webp)
and W04 attack frames preserve the established head, scarf, coat, spear, camera
and proportions. A first combined sheet was discarded because it retained a
painted background; the selected individual images have transparent alpha and
passed the packer's crop checks. All nine use the 1041px standing-body reference.
[Prompt and provenance](prompts.md#w04-spear-pose-batch).

| Source pose                         | Original ImageGen output                        |
| ----------------------------------- | ----------------------------------------------- |
| `W04-spear-stride-a.png`            | `exec-bc46ba6e-68e1-482e-b0ec-4cbec031e363.png` |
| `W04-spear-stride-b.png`            | `exec-32302590-8ecb-4b9a-b633-944214220fb6.png` |
| `W04-spear-fall.png`                | `exec-2c502cf8-73ec-41ee-8006-bb423c41c9f0.png` |
| `W04-spear-guard.png`               | `exec-276d55be-d8b9-478b-a1f8-e44b91bad5c7.png` |
| `W04-spear-hit.png`                 | `exec-e7fb34ea-208a-40ee-a3af-2145bfed57a9.png` |
| `W04-spear-evade.png`               | `exec-cd8a8326-57ea-4dea-bb2b-acfbde6e1ec9.png` |
| `W04-spear-reach-thrust-windup.png` | `exec-22a965f7-c767-4e21-9d8c-13aea4423ae5.png` |
| `W04-spear-reach-thrust-strike.png` | `exec-76c08028-4ffc-44e7-bca2-87e5b222db8d.png` |
| `W04-spear-rally.png`               | `exec-176a8132-b940-4a62-afc6-fa860b057f50.png` |

## W15 grey-coat mercenary

The W15 mercenary uses the same face and costume with a hand axe or short bow.
The 4×3 axe sheet and bow sheet pack twelve frames each for attacks, weapon
techniques, movement and reactions. Separate fall sheets pack one settled
side-prone frame for each weapon. See the [reference choices and prompt
summaries](prompts.md#w15-grey-coat-mercenary-hand-axe-and-bow--2026-11-29).

| Packed source sheet    | Original ImageGen output                        |
| ---------------------- | ----------------------------------------------- |
| `w15-raider.webp`      | `exec-7f5a8055-87b3-42c8-bbdf-e84449b57a41.png` |
| `w15-bow.webp`         | `exec-29436659-2278-45ce-8b3f-e6929d7bf4f6.png` |
| `w15-raider-fall.webp` | `exec-a6adb185-e7d0-4210-bfe8-1c32e47ef4ad.png` |
| `w15-bow-fall.webp`    | `exec-66b675c9-14df-4e9b-a855-eb50aeacae0b.png` |

To compare a kit's packed poses at one body scale and baseline, run
`python scripts/art/preview-fighter-poses.py assets/art/combat/fighter-loadouts/geometry.json W15 raider output/fighter-loadouts/w15/axe-contact.png`
(use `bow` and `bow-contact.png` for the bow).

## Source sheets

The sheets were generated with ImageGen from the original Warwrit fighter drawings on 2026-11-28–30. The source WebPs preserve the visible pixels and generated alpha. [Original prompts](prompts.md).

| Sheet                        | Original ImageGen output                        |
| ---------------------------- | ----------------------------------------------- |
| `ochre-light.webp`           | `exec-3b93d517-b341-4132-a3b7-88bbd7d29aa9.png` |
| `ochre-heavy.webp`           | `exec-e754c54c-c0e0-455d-9a0b-6e201d739bf8.png` |
| `grey-light.webp`            | `exec-4ddb25a8-7c02-46c8-82dc-6eacc46d44b0.png` |
| `grey-heavy.webp`            | `exec-24ba9803-1ad3-48c2-b5bc-b4433f116aec.png` |
| `slate-light.webp`           | `exec-df8ddda0-5c61-4963-a3b8-d727a22bdf88.png` |
| `slate-heavy.webp`           | `exec-29971734-2d92-41e9-909f-4fc342823f81.png` |
| `blue-scout-light.webp`      | `exec-fbb9f1fc-15d0-4e51-a6dd-55cf26ba7b5f.png` |
| `blue-scout-heavy.webp`      | `exec-22f98e9d-a20b-49a9-8b70-fecacf22d5e9.png` |
| `blue-scout-reactions.webp`  | `exec-3801a998-3466-4d0b-8b43-c4f3c7b3ec14.png` |
| `blue-scout-techniques.webp` | `exec-318d9390-2f0d-4e97-869c-637261451c65.png` |
| `braided-crossbow.webp`      | `exec-622d61a9-97dc-4ce8-849f-39173615d3f8.png` |
| `hooded-loadouts-light.webp` | `exec-f3d20c86-4ae6-47a3-aaa1-be5f3846e181.png` |
| `hooded-loadouts-heavy.webp` | `exec-ccb1808f-52e3-4ce8-af88-73cb91c59d42.png` |
| `hooded-techniques.webp`     | `exec-864a2d15-1116-42b6-b72e-3598a4d582fb.png` |
| `hooded-reactions.webp`      | `exec-cd8adbe0-3c9d-4edb-a244-1ba7aefef6a2.png` |

The [commander](../stage1-2026-10-09/roster/w10/sprite.png) keeps his grey-streaked hair, quilted coat and original portrait. The new battle stance and action frames add a round shield to match the existing sword-and-shield profile. `commander-sword.webp` covers stance, anticipation, strike, brace, rally and hit. `commander-movement.webp` covers recovery, two strides, fall and evasion. `commander-armored-strike.webp` provides the heavy armor strike. [Commander references and prompts](prompts.md#commander-sword-and-shield).

The hooded archer's `hooded-bow-and-shield-movement.webp` supplies two strides for each weapon and the sword-and-shield fall. `hooded-bow-fall.webp` shows the bow lying across her coat so its curve remains visible on the field. [Hooded archer references and prompts](prompts.md#hooded-archer-walk-and-fall).

## Human movement sheets

The ochre swordsman carries his sword and shield through the walk and fall. The blue scout retains her spear. The first ochre sheet supplies the extended stride and fall. A separate close-legged pose supplies the passing stride. The scout sheet supplies all three poses. [Original prompts](prompts.md).

| Sheet                             | Warwrit identity                                                        | Original ImageGen output                        |
| --------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------- |
| `ochre-walk-fall.webp`            | [Ochre swordsman](../ink-fighters-2026-10-27/sword.png)                 | `exec-57210ef7-9977-4c47-b741-022e4b81c3a6.png` |
| `ochre-walk-passing.webp`         | [Ochre swordsman](../ink-fighters-2026-10-27/sword.png)                 | `exec-d6ac4ac7-43b4-4ead-bc51-c99cf58abae5.png` |
| `blue-scout-walk-fall.webp`       | [Blue scout](../ink-fighters-2026-10-29/female-spear-v1.png)            | `exec-03024edc-1623-4614-a5d4-76ecf02801ad.png` |
| `braided-crossbow-aim-walk.webp`  | [Braided crossbow fighter](../ink-roster-2026-10-27/crossbow-braid.png) | `exec-8ddab5a8-0330-4543-8312-e5dee8f57887.png` |
| `braided-crossbow-reactions.webp` | [Braided crossbow fighter](../ink-roster-2026-10-27/crossbow-braid.png) | `exec-44253c08-fee7-48b6-aa24-e03140c92f41.png` |

## Specialist sheets

| Sheet                     | Original ImageGen output                        | Warwrit references by row                                                                                           |
| ------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `knife-hammer.webp`       | `exec-e8f1c6df-57f6-424d-8a2c-30547f702272.png` | [w06](../stage1-2026-10-09/roster/w06/sprite.png) · [w07](../stage1-2026-10-09/roster/w07/sprite.png)               |
| `great-axe-halberd.webp`  | `exec-3f8a4e5b-2cbd-4e6c-bb7f-5bbeee59d2a3.png` | [w03](../stage1-2026-10-09/roster/w03/sprite.png) · [w09](../stage1-2026-10-09/roster/w09/sprite.png)               |
| `shield-axe-mace.webp`    | `exec-11bf02e9-94ae-4fdf-ba82-67b44054db5e.png` | [axe-bald](../ink-roster-2026-10-27/axe-bald.png) · [mace-grey](../ink-roster-2026-10-27/mace-grey.png)             |
| `falchion-bow.webp`       | `exec-28103588-0f05-43cd-ac6e-5801836caa9d.png` | [falchion-curly](../ink-roster-2026-10-27/falchion-curly.png) · [bow-youth](../ink-roster-2026-10-27/bow-youth.png) |
| `spearmen.webp`           | `exec-8bf4ad25-bd8d-4f52-83c3-979300d71a01.png` | [spear-veteran](../ink-roster-2026-10-27/spear-veteran.png) · [pike-tall](../ink-roster-2026-10-27/pike-tall.png)   |
| `hooded-bow-command.webp` | `exec-14d4d51a-fcbc-41df-abb4-da81da990016.png` | [bow-hood](../ink-roster-2026-10-27/bow-hood.png) · [sword](../ink-fighters-2026-10-27/sword.png)                   |

## Beast sheets

The three large sheets supply two stride frames, anticipation, attack, hit reaction and fall. The wolf uses a clearer recoil drawing from its single-frame sheet. The packed names use `<skin>-natural-<pose>` and load without a displayed weapon. The wolf faces left, as in the campaign stance. The other beasts face right. Each source preserves the same ground anchor and standing body scale across its six cells.

| Sheet                    | Stance reference                                                 | Original ImageGen output                        |
| ------------------------ | ---------------------------------------------------------------- | ----------------------------------------------- |
| `beast-wolf.webp`        | B001 · [Wolf](../../m1/battle/unit-wolf.png)                     | `exec-724bd42c-b488-4833-9326-f9367145bc7f.png` |
| `beast-bear.webp`        | B002 · [Brown bear](../stage1-2026-10-09/roster/b002/sprite.png) | `exec-3b3a8f13-926b-4829-b672-ec0e6ed4df72.png` |
| `beast-boar.webp`        | B003 · [Wild boar](../stage1-2026-10-09/roster/b003/sprite.png)  | `exec-01c5bb86-530e-403b-a791-a3a058b4b4d7.png` |
| `beast-wolf-recoil.webp` | B001 · [Wolf](../../m1/battle/unit-wolf.png)                     | `exec-2ddec578-29ef-4b19-843b-a6ddb860f5a9.png` |

## Ginger archer and green-coat mercenary sheets

| Sheet                       | Original ImageGen output                        |
| --------------------------- | ----------------------------------------------- |
| `ginger-spear.webp`         | `exec-5210f33f-6da5-4b68-8dc9-ecf7fd434962.png` |
| `ginger-bow.webp`           | `exec-4054692c-06f2-434b-8e02-24bdf2e72e84.png` |
| `green-mercenary.webp`      | `exec-8daf66b0-8299-430f-a232-1b2f62321d1d.png` |
| `green-techniques.webp`     | `exec-cdc53c9e-9971-47ad-aeb3-edb0135f73f4.png` |
| `green-sword-movement.webp` | `exec-cb604166-6c4c-41f3-8595-3e7837a76c59.png` |
| `green-spear-movement.webp` | `exec-a9de1733-84b3-4ad3-89f2-0d444c23e101.png` |
| `green-sword-recovery.webp` | `exec-611a580a-13d8-4938-9240-dd54e162f3b0.png` |
| `green-guard.webp`          | `exec-8367c373-70eb-4b1e-89cb-fa2bcf85cc12.png` |

See the [ginger archer prompts](prompts.md#ginger-archer-bow-and-spear) and [mercenary prompts](prompts.md#green-coat-mercenary).
