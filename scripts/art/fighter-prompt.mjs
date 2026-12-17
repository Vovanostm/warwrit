// Print one built-in ImageGen request. This command makes no network calls.
import { access, readFile } from 'node:fs/promises';
import { argv } from 'node:process';

const [, , target, identity] = argv;
if (!target || !identity?.trim()) {
  throw new Error('Usage: node scripts/art/fighter-prompt.mjs source.png "Identity and costume"');
}
const profile = JSON.parse(await readFile('assets/art/styles/graphic-novel.json', 'utf8'));
const template = profile.templates.character_sprite;
const style = profile.references.find((entry) => entry.subject === 'character').path;
const inputs = {
  subject: 'Redraw the single adult fighter in image 1 for the Warwrit battle roster',
  canonical_facts: identity.trim().replace(/\.$/, ''),
  projection: 'match the mildly elevated three-quarter battle camera and grounded pose of image 1',
  facing: 'screen right, face clearly visible in three-quarter profile',
  light_direction: 'soft daylight from upper left, warm skin, grouped shadows, matte cloth',
  anchor_contract:
    'the complete standing figure fills about 88% of the height. Allow at least 5% clear margin beyond every extremity. Keep the lower sole near 94% canvas height. Crown to chin about one sixth of the standing height. Leave the head clear of hands and gear for a square portrait crop',
};
const prompt = [
  'Use case: stylized-concept.',
  'Image 1 is the edit target. Retain its silhouette, pose and inventory. Replace its harsh white highlights, scratchy sepia texture and crowded hatching. Image 2 sets the ink, colour and adult proportions. Image 3 sets the battle camera and finish at game scale. Do not copy the other characters, outfits or backgrounds.',
  profile.style_prompt,
  template.prompt.replace(/{{(\w+)}}/g, (_, key) => {
    if (!inputs[key]) throw new Error('Missing sprite input ' + key);
    return inputs[key];
  }),
  'Make the eye, brow, nose, jaw and hair mass distinct in a 48-pixel icon. Use a single quiet colour for the broad chest plane. Avoid white streaks in dark hair, metallic skin, grain filters and decorative trim.',
  'Preserve the supplied identity and clothing. No invented insignia, runes, scenery, text, interface, border, watermark, extra items, magic, or sheet of variants. One continuous silhouette with transparent space between limbs.',
].join('\n\n');
const refs = [target, style, 'assets/art/combat/ink-fighters-2026-10-27/sword.png'];
await Promise.all(refs.map((path) => access(path)));
console.log(
  JSON.stringify(
    {
      prompt,
      referenced_image_paths: refs,
      transparent_background: template.transparent_background,
    },
    null,
    2,
  ),
);
