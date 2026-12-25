import type { CombatLabBattleConfig, CombatLabFieldRecipe, CombatLabHex } from '@warwrit/protocol';
import type { Zippable } from 'fflate';
import {
  FIELD_HEIGHT,
  FIELD_WIDTH,
  loadFieldImages,
  paintBattlefield,
  paintFieldSurvey,
} from './battlefield-art.js';
import { generateBattlefield } from './generate-battlefield.js';

type FieldMap = CombatLabBattleConfig['map'];
export const collectionImageWidth = 960;
export const collectionImageHeight = Math.round(
  (collectionImageWidth * FIELD_HEIGHT) / FIELD_WIDTH,
);

export const fieldNumber = (seed: number) => String(seed).padStart(3, '0');

const mapFile = (map: FieldMap) => ({ version: 1, ...map });

export function downloadMapJson(map: FieldMap) {
  const blob = new Blob([JSON.stringify(mapFile(map), null, 2) + '\n'], {
    type: 'application/json',
  });
  downloadFile(blob, map.name + '.json');
}

export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function collectionContext() {
  const canvas = document.createElement('canvas');
  canvas.width = collectionImageWidth;
  canvas.height = collectionImageHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  return context;
}

function encodeWebp(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === 'image/webp') resolve(blob);
        else reject(new Error('WebP encoding failed'));
      },
      'image/webp',
      0.86,
    );
  });
}

export async function makeFieldArchive(
  recipes: readonly CombatLabFieldRecipe[],
  reserved: readonly CombatLabHex[],
  options: {
    readonly pictures?: { readonly cells: boolean };
    readonly signal: AbortSignal;
    readonly onProgress: (count: number) => void;
  },
) {
  const { strToU8, zipSync } = await import('fflate');
  const { pictures, signal, onProgress } = options;
  signal.throwIfAborted();
  const context = pictures && collectionContext();
  const files: Zippable = {};
  for (const [index, { seed, location, relief }] of recipes.entries()) {
    const map = generateBattlefield(seed, reserved, location, relief);
    const number = fieldNumber(seed);
    files[number + '.json'] = strToU8(JSON.stringify(mapFile(map)));
    if (context && pictures) {
      const images = await loadFieldImages(map.tiles, location);
      signal.throwIfAborted();
      paintBattlefield(context, map.tiles, images, true, map.exits);
      if (pictures.cells) paintFieldSurvey(context, map.tiles);
      const blob = await encodeWebp(context.canvas);
      const imageBytes = new Uint8Array(await blob.arrayBuffer());
      signal.throwIfAborted();
      files[number + '.webp'] = [imageBytes, { level: 0 }];
      onProgress(index + 1);
    }
  }
  const data = zipSync(files, { level: 1 });
  return new Blob([new Uint8Array(data)], { type: 'application/zip' });
}
