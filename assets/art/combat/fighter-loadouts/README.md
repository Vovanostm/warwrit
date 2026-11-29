# Fighter loadouts

The ochre swordsman and the grey-haired mercenary retain their existing Warwrit art. The blue-coated fighter's sword-and-shield drawing came from the campaign roster work in [PR #439](https://github.com/Vovanostm/warwrit/pull/439). All three use the same art style and 3/4 camera. Their sword-and-shield drawings supply stable portraits across weapon changes.

Fifty-three source sheets provide 258 ready and action frames. The [blue scout](../ink-fighters-2026-10-29/female-spear-v1.png) uses the original portrait and spear stance, plus 18 frames across all six loadouts and six dedicated frames for the armor strike, long thrust and aimed shot. The [hooded archer](../ink-roster-2026-10-27/bow-hood.png) keeps her original portrait and bow sequence when switching equipment. Twenty additional frames cover five other loadouts, three offensive techniques, a shield brace, rally, recoil and evasion. She has drawn strides and falls with both the bow and the sword and shield. The [braided crossbow fighter](../ink-roster-2026-10-27/crossbow-braid.png) has distinct standing and kneeling shots, two strides, a defensive stance, hit and dodge reactions, and a fall. She keeps her portrait with a sword and shield, spear, hand axe, greatsword, or bare fists. The additional sheets include armor strikes with all three compatible kits, a long thrust, a shield brace and rally poses with each armed kit. The existing ochre sword frames live in [ink-roster-motion-2026-11-28](../ink-roster-motion-2026-11-28/README.md). Guarding, evasions and rallies also use the battle player's motion and color feedback.

Dedicated sheets add preparation, contact or release, and recovery to the axe and shield, great axe, knife, hammer, halberd, mace, falchion and the two original bow and spear variants. They reuse the Warwrit drawings referenced under [ImageGen prompts](prompts.md). The ochre swordsman also has dedicated brace, rally and recoil drawings. The source art retains the original roster identity and equipment for each profile.

The [ginger archer](../ink-roster-2026-10-27/bow-youth.png) has a second loadout, with a spear stance, a short thrust, a separate long thrust and a rally pose. The bow keeps its original portrait and gains aimed-shot, rally, stride and fall frames. The green-coat mercenary uses the sword-and-shield stance for her portrait with both loadouts. Her sword has separate brace, armor strike and rally poses. The spear has its own long thrust and rally poses. Both weapons have drawn movement, guard, hit and dodge reactions and a fall. Normal defense uses the `guard` pose. Shield Brace still uses `brace`. The ginger archer now has those same motion phases with both weapons, plus a separate preparation pose for the long thrust.

The axe-and-shield veteran has her own portrait and thirteen frames for stance, attack, defense, movement, collapse, reactions, rally and the armor strike. Her hand axe and round shield remain visible throughout. [References and prompts](prompts.md#ginger-archer-reactions-and-axe-and-shield-veteran).

## Prepare the next sheet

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

The command prints JSON. Pass `--names` to give the cells their runtime frame names in row order. Use `-` for a cell that should stay out of the pack.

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

Use `stride-a`, `stride-b` and `fall` for movement and collapse. Assign a standing scale to a crouched or downed pose from a comparable upright drawing. A landscape fall drawing can use a standing height larger than the canvas height. Place its pivot on the ground beneath the body. The same fighter and equipment must appear in every pose. Select «Шаг» and «Падение» in the animation preview to replay the two movements and check whether the current loadout has drawn frames.

The packer validates transparency, crop clearance and pivots, then creates lossless WebP frames and the geometry consumed by the game. Asset names use `<skin>-<weapon>-<pose>`. Use the weapon ID from the combat profile. The crossbow profile uses the `bow` ID and gets its own poses through `W08`. The weapon IDs are `sword-shield`, `spear`, `bow`, `raider`, `great-weapon` and `fists`. Use `ready` for the standing figure. The animation can use `windup`, `strike`, `recover`, `draw`, `release`, `hit`, `evade`, `brace` or `rally` when the matching drawing exists. Check a frame and its motion at game scale in Combat Lab → «Анимации бойцов». Check that equipment changes preserve the portrait and that the boots stay on the same ground point.

Repacking preserves existing frame files when their visible pixels and alpha match. Append `--check` to verify every stored frame and its geometry against the source sheets without writing output. It reports missing, extra or outdated frames.

Combat Lab → «Анимации бойцов» discovers alternate weapons from the packed ready drawings. Open «Кадры для выбранного оружия» to see any missing motion phases. A technique phase counts as complete when it has its own drawing. The preview plays the ordinary pose or shared motion for missing phases.

For a dedicated offensive technique use `<skin>-<weapon>-<skill>-<pose>`. The shared battle renderer looks for the technique phase when the cue includes its skill ID. An unavailable phase falls back to the normal drawing for that weapon and pose. Combat Lab → «Анимации бойцов» can play each technique and the ordinary attack with the same equipment.

## Source sheets

The sheets were generated with ImageGen from the original Warwrit fighter drawings on 2026-11-28–29. The source WebPs preserve the visible pixels and generated alpha. [Original prompts](prompts.md).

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
