# W10 sword and shield missing-pose batch

Built-in image_gen, generation `exec-29a33e27-d6a2-4ea4-b9b1-35e3147ad570`.

## Prompt

Use case: stylized-concept
Asset type: Warwrit production fighter animation sprite sheet
Input images: Image 1 is the approved W10 commander ready pose and exact character/equipment reference; Image 2 is his approved shield-brace pose, used to make ordinary guard clearly different; Image 3 is his approved armor-pressure strike, which the new preparation must lead into; Image 4 is style-only reference for restrained graphic-novel ink and flat washes; Image 5 is the original W10 identity reference.
Primary request: Draw exactly two new full-body transparent animation poses for the same veteran commander. Arrange them in cells 1 and 2 of a 3-column by 2-row transparent sheet. Cell 1 is W10-sword-shield-guard. Cell 2 is W10-sword-shield-armor-pressure-windup.
Subject: Preserve the exact commander from Images 1 and 5: mature man with short tousled dark hair streaked grey, stubble and rugged nose; taupe diamond-quilted gambeson, wool collar, aged steel pauldrons, leather belt, tan boots; straight steel sword in right hand and the same plain dark-wood round shield strapped to his left forearm. Three-quarter view facing right.
Style/medium: Warwrit restrained graphic-novel style: irregular confident ink contours, muted realistic flat washes, decisive readable shadow shapes and weathered material. Image 4 is style only, not identity.
Composition/framing: 3:2 landscape canvas, exact invisible 3-column x 2-row grid of six equal square cells. Only the first two top-row cells contain one isolated complete figure each. Cells 3–6 are fully transparent. Both figures share the same standing body height, scale, camera, light direction and bottom-of-cell boot baseline. Whole heads, boots, swords and shields inside their own cells with clear transparent gutters. No cell borders or grid lines.
Cell 1, ordinary guard: clearly defensive but upright. Turn the wooden shield toward the incoming threat so it covers his chest and left shoulder while remaining close to his torso; raise the right-hand sword across his body at chest height, blade angled up toward the right as a ward. Feet set apart and knees only lightly bent. This must differ unmistakably from Image 1's relaxed ready pose (sword pointing down, shield hanging at side): do not repeat the ready pose. It must also differ from Image 2's shield brace: do not crouch, do not thrust the shield far forward or high above the shoulder, and keep the sword raised rather than low beside the hip. The silhouette should read as a maintained guard at a glance.
Cell 2, armor-pressure windup: planted broad stance, torso visibly rotated, sword pulled back high behind the right shoulder to load a heavy committed forward armor strike. Keep the shield tucked close and slightly back for balance. It is anticipation only, with complete visible blade and hands; no contact, opponent or impact effect. The sword path and loaded posture must lead into Image 3's existing forward armor-pressure strike and differ from the normal attack windup.
Lighting/mood: Match established upper-left light and sober field readability.
Backdrop: genuinely transparent alpha outside the figures; no environment, floor, cast shadow, glow or particles.
Constraints: same W10 identity, weapons, costume, palette, camera, proportions, body height and boot baseline as approved assets. Keep guard distinct from both ready and brace. Keep technique windup distinct from normal attack windup and from the existing strike.
Avoid: extra characters or weapons, helmet, changed face/costume/shield, broken/cropped equipment, cropped boots, text, labels, watermark, background, drawn checkerboard, grid, border, smoke, blood, magic or combat effects.

## Reference paths

- `assets/art/combat/fighter-loadouts/frames/W10-sword-shield-ready.webp`
- `assets/art/combat/fighter-loadouts/frames/W10-sword-shield-brace.webp`
- `assets/art/combat/fighter-loadouts/frames/W10-sword-shield-armor-pressure-strike.webp`
- `assets/art/styles/references/graphic-novel/character.png` (style only)
- `assets/art/combat/stage1-2026-10-09/roster/w10/sprite.png` (identity)

## Crop rectangles from the preserved source sheet

Coordinates use top-left origin; each crop is 512 x 640 pixels with transparency retained.

- `W10-sword-shield-guard.crop.png`: x=0, y=0, width=512, height=640.
- `W10-sword-shield-armor-pressure-windup.crop.png`: x=512, y=0, width=512, height=640.

The original source is preserved at full 1536 x 1024 resolution with RGBA alpha as `sources/commander-sword-defense-techniques.png`. Generation references inspired the poses and style; neither final pose copies an approved frame as-is.
