# Fighter loadouts

The ochre swordsman and the grey-haired mercenary retain their existing Warwrit art. The blue-coated fighter's sword-and-shield drawing came from the campaign roster work in [PR #439](https://github.com/Vovanostm/warwrit/pull/439). All three use the same art style and 3/4 camera. Their sword-and-shield drawings supply stable portraits across weapon changes.

The six source sheets provide 34 additional ready and action frames. Their separate identity, weapon and pose names bind them to the battle animation player. The existing ochre sword frames live in [ink-roster-motion-2026-11-28](../ink-roster-motion-2026-11-28/README.md). Guarding, evasions and rallies also use the battle player's motion and color feedback.

## Prepare the next sheet

1. Keep the same fighter reference, camera, light and costume. Request a transparent sheet with full weapons and boots. A new identity needs a stable portrait and a declared skin ID in the client.
2. Save the reviewed sheet in `sources/`. Add its cells to `sheets.json`. Each entry holds a crop rectangle, a point between the boots on the lower contact baseline, and the source-pixel height of the standing body. When rectangles overlap, add a sample point inside the required figure to retain its connected alpha. Use the same body-height reference for all comparable pixels in the sheet.
3. Run the packer using Python with Pillow installed.

```sh
python3 scripts/art/prepare-fighter-sprites.py assets/art/combat/fighter-loadouts/sheets.json
```

The packer validates transparency, crop clearance and pivots, then creates lossless WebP frames and the geometry consumed by the game. Asset names use `<skin>-<weapon>-<pose>`. The accepted weapon IDs are `sword-shield`, `spear`, `bow`, `raider`, `great-weapon` and `fists`. The player uses `ready`, `windup`, `strike`, `draw`, `evade` and `brace` as applicable. Check a frame and its motion at game scale in Combat Lab → «Анимации бойцов». Check that equipment changes preserve the portrait and that the boots stay on the same ground point.

## Source sheets

All six were generated with ImageGen from the original Warwrit fighter drawings on 2026-11-28. The source WebPs preserve the visible pixels and generated alpha. [Original prompts](prompts.md).

| Sheet | Original ImageGen output |
| --- | --- |
| `ochre-light.webp` | `exec-3b93d517-b341-4132-a3b7-88bbd7d29aa9.png` |
| `ochre-heavy.webp` | `exec-e754c54c-c0e0-455d-9a0b-6e201d739bf8.png` |
| `grey-light.webp` | `exec-4ddb25a8-7c02-46c8-82dc-6eacc46d44b0.png` |
| `grey-heavy.webp` | `exec-24ba9803-1ad3-48c2-b5bc-b4433f116aec.png` |
| `slate-light.webp` | `exec-df8ddda0-5c61-4963-a3b8-d727a22bdf88.png` |
| `slate-heavy.webp` | `exec-29971734-2d92-41e9-909f-4fc342823f81.png` |
