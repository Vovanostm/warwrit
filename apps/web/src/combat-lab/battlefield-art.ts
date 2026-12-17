import type { CombatLabExits, CombatLabFieldRecipe, CombatLabTile } from '@warwrit/protocol';
import legacyMill from '../../../../assets/art/combat/stage1-2026-10-09/battlefield/mill-field-v1.png';
import mill from '../../../../assets/art/combat/approaches-2026-12-17/mill.webp';
import wood from '../../../../assets/art/combat/mill-generator/birchwood.webp';
import ford from '../../../../assets/art/combat/approaches-2026-12-17/ford.webp';
import field from '../../../../assets/art/combat/mill-generator/harvest.webp';
import gat from '../../../../assets/art/combat/approaches-2026-12-17/gat.webp';
import chapel from '../../../../assets/art/combat/mill-generator/chapel.webp';
import bridge from '../../../../assets/art/combat/mill-generator/bridge.webp';
import willows from '../../../../assets/art/combat/mill-generator/willows.webp';
import spring from '../../../../assets/art/combat/mill-generator/spring.webp';
import granary from '../../../../assets/art/combat/mill-generator/granary.webp';
import fold from '../../../../assets/art/combat/mill-generator/fold.webp';
import camp from '../../../../assets/art/combat/mill-generator/camp.webp';
import skiff from '../../../../assets/art/combat/mill-generator/skiff.webp';
import sacks from '../../../../assets/art/combat/mill-generator/sacks.webp';
import hurdle from '../../../../assets/art/combat/mill-generator/hurdle.webp';
import shelter from '../../../../assets/art/combat/mill-generator/shelter.webp';
import earth from '../../../../assets/art/combat/mill-generator/earth-bank.webp';
import rock from '../../../../assets/art/combat/mill-generator/rock-bank.webp';
import damp from '../../../../assets/art/combat/mill-generator/damp-grass.webp';
import scree from '../../../../assets/art/combat/mill-generator/scree.webp';
import grass from '../../../../assets/art/combat/mill-generator/torn-turf.webp';
import cart from '../../../../assets/art/combat/mill-generator/cart.webp';
import millstone from '../../../../assets/art/combat/mill-generator/millstone.webp';
import timber from '../../../../assets/art/combat/mill-generator/timber.webp';
import boulder from '../../../../assets/art/combat/mill-generator/boulder.webp';
import birch from '../../../../assets/art/combat/mill-generator/birch.webp';
import fence from '../../../../assets/art/combat/mill-generator/fence.webp';
import stump from '../../../../assets/art/combat/mill-generator/stump.webp';
import fire from '../../../../assets/art/combat/mill-generator/fire.webp';
import rubble from '../../../../assets/art/m1/battle/obstacle-rubble.png';
import { HEX_NEIGHBOURS, HEX_RADIUS, hexToWorld } from '../renderer/hex-projection.js';
import { CAMERA_ELEVATION } from '../renderer/three-quarter-camera.js';
import { hasFieldTrack, paintFieldTrack } from './field-track.js';
import { retreatSides, type FieldRetreatRoutes } from './field-retreat.js';

// A shallow lip keeps the far side of the road visible in the illustrated survey.
const LEVEL_HEIGHT = 0.32;

export const fieldPaintings = {
  mill,
  wood,
  ford,
  field,
  gat,
  chapel,
  bridge,
  willows,
  spring,
  granary,
  fold,
  camp,
};
const props = {
  cart: { url: cart, size: 1.45, pivot: 0.68, name: 'Телега' },
  millstone: { url: millstone, size: 1.2, pivot: 0.56, name: 'Расколотый жёрнов' },
  timber: { url: timber, size: 1.35, pivot: 0.62, name: 'Штабель балок' },
  fire: { url: fire, size: 1, pivot: 0.69, name: 'Костёр' },
  rubble: { url: rubble, size: 1.1, pivot: 288.5 / 512, name: 'Завал' },
  birch: { url: birch, size: 1.53, pivot: 0.6, name: 'Упавшая берёза' },
  boulder: { url: boulder, size: 1.15, pivot: 0.7, name: 'Замшелый валун' },
  stump: { url: stump, size: 1.02, pivot: 0.7, name: 'Вывороченный пень' },
  fence: { url: fence, size: 1.26, pivot: 0.7, name: 'Сломанная изгородь' },
  skiff: { url: skiff, size: 1.56, pivot: 0.57, name: 'Рыбацкая лодка' },
  sacks: { url: sacks, size: 1.03, pivot: 0.75, name: 'Мешки с зерном' },
  hurdle: { url: hurdle, size: 1.3, pivot: 0.72, name: 'Плетень' },
  shelter: { url: shelter, size: 1.47, pivot: 0.73, name: 'Холщовый навес' },
};
export const fieldObjectNames = Object.fromEntries(
  Object.entries(props).map(([k, v]) => [k, v.name]),
) as Record<keyof typeof props, string>;

const imageCache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(url: string) {
  let ready = imageCache.get(url);
  if (!ready) {
    const image = new Image();
    image.src = url;
    ready = image
      .decode()
      .then(() => image)
      .catch((cause: unknown) => {
        imageCache.delete(url);
        throw cause;
      });
    imageCache.set(url, ready);
  }
  return ready;
}

export async function loadFieldImages(location?: CombatLabFieldRecipe['location']) {
  const [yard, bank, details, sprites] = await Promise.all([
    loadImage(location ? fieldPaintings[location] : legacyMill),
    loadImage(
      !location || ['ford', 'mill', 'chapel', 'bridge', 'willows'].includes(location)
        ? rock
        : earth,
    ),
    Promise.all([damp, scree, grass].map(loadImage)),
    Promise.all(
      Object.entries(props).map(async ([key, prop]) => [key, await loadImage(prop.url)] as const),
    ),
  ]);
  return {
    location,
    yard,
    bank,
    details,
    sprites: Object.fromEntries(sprites) as Record<keyof typeof props, HTMLImageElement>,
  };
}
type FieldImages = Awaited<ReturnType<typeof loadFieldImages>>;

export const FIELD_WIDTH = 1672;
export const FIELD_HEIGHT = 941;
export const FIELD_SCALE = FIELD_WIDTH / 25.5;
const cos = Math.cos(CAMERA_ELEVATION);
const sin = Math.sin(CAMERA_ELEVATION);
const lift = LEVEL_HEIGHT * cos * FIELD_SCALE;
export const FIELD_CENTER_X = 25.5 * 0.35 - 1.1;
export const FIELD_CENTER_UP = (FIELD_HEIGHT / FIELD_SCALE) * 0.38 - 2 * sin;

export function fieldPixel(x: number, y: number, z: number) {
  return {
    x: FIELD_WIDTH / 2 + (x - FIELD_CENTER_X) * FIELD_SCALE,
    y: FIELD_HEIGHT / 2 - (y * cos + z * sin - FIELD_CENTER_UP) * FIELD_SCALE,
  };
}

export function fieldProps(tile: CombatLabTile) {
  const keys: (keyof typeof props)[] = [];
  if (tile.blocked) keys.push(tile.object ?? 'rubble');
  if (tile.terrain === 'fire') keys.push('fire');
  return keys.map((key) => ({ key, ...props[key] }));
}

const corners = Array.from({ length: 6 }, (_, i) => {
  const angle = Math.PI / 6 + (i * Math.PI) / 3;
  return { x: HEX_RADIUS * Math.cos(angle), z: HEX_RADIUS * Math.sin(angle) };
});
type Point = { x: number; y: number };
const mix = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const pointKey = (p: Point) => Math.round(p.x * 10) + '/' + Math.round(p.y * 10);

/** Trace only the outside edges. Continuous tops and banks have no seams between neighbouring hexes. */
function contours(tiles: readonly CombatLabTile[], level: number): Point[][] {
  const occupied = new Set(tiles.map((t) => t.r * 32 + t.q));
  const edges = new Map<string, { a: Point; b: Point }>();
  for (const t of tiles) {
    const w = hexToWorld(t.q, t.r);
    for (const [i, [dq, dr]] of HEX_NEIGHBOURS.entries()) {
      if (occupied.has((t.r + dr) * 32 + t.q + dq)) continue;
      const p = corners[i]!,
        n = corners[(i + 1) % 6]!;
      const a = fieldPixel(w.x + p.x, level * LEVEL_HEIGHT, w.z + p.z);
      const b = fieldPixel(w.x + n.x, level * LEVEL_HEIGHT, w.z + n.z);
      edges.set(pointKey(a), { a, b });
    }
  }
  const loops: Point[][] = [];
  while (edges.size) {
    let key = edges.keys().next().value!;
    const raw: Point[] = [];
    while (edges.has(key)) {
      const { a, b } = edges.get(key)!;
      edges.delete(key);
      raw.push(a);
      key = pointKey(b);
    }
    // Round the broad landform while keeping every raised tile centre on the top.
    const soft = raw.map((a, i) => {
      const prev = raw[(i + raw.length - 1) % raw.length]!,
        next = raw[(i + 1) % raw.length]!;
      const mean = mix(prev, next, 0.5);
      return mix(a, mean, 0.72);
    });
    const round: Point[] = [];
    for (let i = 0; i < soft.length; i++) {
      const a = soft[i]!,
        prev = soft[(i + soft.length - 1) % soft.length]!,
        next = soft[(i + 1) % soft.length]!;
      const before = mix(a, prev, 0.5),
        after = mix(a, next, 0.5);
      for (const t of [0, 0.25, 0.5, 0.75]) {
        const point = mix(mix(before, a, t), mix(a, after, t), t);
        // Fractures follow the landscape, independently of its hex corners.
        round.push({
          x: point.x,
          y:
            point.y +
            2.7 * Math.sin(point.x * 0.062 + point.y * 0.031) +
            1.3 * Math.sin(point.x * 0.18 - point.y * 0.08),
        });
      }
    }
    loops.push(round);
  }
  return loops;
}

function contourPath(loops: Point[][], offset = 0) {
  const path = new Path2D();
  for (const loop of loops) {
    path.moveTo(loop[0]!.x, loop[0]!.y + offset);
    for (const p of loop.slice(1)) path.lineTo(p.x, p.y + offset);
    path.closePath();
  }
  return path;
}

function paintShelf(
  ctx: CanvasRenderingContext2D,
  loops: Point[][],
  level: number,
  images: FieldImages,
) {
  const foot = contourPath(loops, lift);
  ctx.save();
  ctx.shadowColor = 'rgba(33,28,19,.53)';
  ctx.shadowBlur = (8 * ctx.canvas.width) / FIELD_WIDTH;
  ctx.shadowOffsetX = (5 * ctx.canvas.width) / FIELD_WIDTH;
  ctx.shadowOffsetY = (5 * ctx.canvas.height) / FIELD_HEIGHT;
  ctx.fillStyle = 'rgba(80,63,41,.52)';
  ctx.fill(foot);
  ctx.restore();

  const bank = images.bank;
  for (const loop of loops) {
    let offset = Math.abs(loop[0]!.x * 0.73) % bank.width;
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i]!,
        b = loop[(i + 1) % loop.length]!;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        span = Math.hypot(dx, dy);
      if (dx < 0.08) continue;
      // A continuous native-scale section of the bank follows each visible face.
      const sw = Math.min(bank.width - 1, span * 2.6);
      if (offset + sw > bank.width) offset = 0;
      ctx.save();
      ctx.transform(dx, dy, 0, lift, a.x, a.y);
      ctx.globalAlpha = 0.76;
      ctx.drawImage(bank, offset, 0, sw, bank.height, -0.03, 0, 1.06, 1.02);
      const shade = 0.14 + 0.17 * (1 - dy / span);
      ctx.fillStyle = 'rgba(39,36,29,' + shade + ')';
      ctx.fillRect(-0.02, 0, 1.04, 1);
      ctx.restore();
      offset += sw;
    }
  }
  const top = contourPath(loops);
  // A broad, soft slope at the far rim separates its sunlit crown from lower ground.
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(87,80,50,.15)';
  ctx.shadowColor = 'rgba(58,53,38,.26)';
  ctx.shadowBlur = (11 * ctx.canvas.width) / FIELD_WIDTH;
  ctx.stroke(top);
  ctx.restore();
  ctx.save();
  ctx.clip(top);
  ctx.drawImage(images.yard, 0, -level * 5, FIELD_WIDTH, FIELD_HEIGHT);
  const wash = ctx.createLinearGradient(250, 180, 1280, 740);
  wash.addColorStop(0, 'rgba(246,226,163,' + (0.065 + level * 0.035) + ')');
  wash.addColorStop(1, 'rgba(224,205,143,' + (0.035 + level * 0.032) + ')');
  ctx.fillStyle = wash;
  ctx.fill(top);
  ctx.restore();

  for (const loop of loops) {
    let until = 0;
    for (let i = 0; i < loop.length; i++) {
      const p = loop[i]!,
        next = loop[(i + 1) % loop.length]!;
      until -= Math.hypot(next.x - p.x, next.y - p.y);
      if (until > 0) continue;
      const pick = 0.5 + 0.5 * Math.sin(p.x * 3.79 + p.y * 1.69);
      until = 21 + pick * 57;
      const front = next.x > p.x;
      const stone = front && pick > 0.43;
      const width = stone ? 25 + pick * 38 : 16 + pick * 36;
      const height = width * (stone ? 0.43 : 0.32);
      const base = p.y + (front && pick > 0.27 ? lift : 0);
      ctx.save();
      ctx.globalAlpha = stone ? 0.87 : 0.76;
      ctx.translate(p.x, base);
      ctx.scale(i % 2 ? -1 : 1, 1);
      ctx.drawImage(images.details[stone ? 1 : 2]!, -width / 2, -height * 0.66, width, height);
      ctx.restore();
    }
  }
}

export function paintBattlefield(
  ctx: CanvasRenderingContext2D,
  tiles: readonly CombatLabTile[],
  images: FieldImages,
  includeProps: boolean,
  exits?: CombatLabExits,
) {
  ctx.save();
  ctx.scale(ctx.canvas.width / FIELD_WIDTH, ctx.canvas.height / FIELD_HEIGHT);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(images.yard, 0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  if (images.location && hasFieldTrack(images.location, tiles, exits)) {
    paintFieldTrack(ctx, images.location, {
      origin: fieldPixel(0, 0, 0),
      scale: FIELD_SCALE,
      sin,
      width: FIELD_WIDTH,
      height: FIELD_HEIGHT,
    });
  }
  for (const level of [0, 1, 2]) {
    if (level)
      paintShelf(
        ctx,
        contours(
          tiles.filter((t) => t.height >= level),
          level,
        ),
        level,
        images,
      );
    for (const tile of tiles) {
      if (tile.height !== level || tile.terrain !== 'mud') continue;
      const w = hexToWorld(tile.q, tile.r);
      const p = fieldPixel(w.x, level * LEVEL_HEIGHT, w.z);
      const variation = Math.sin(tile.q * 7.31 + tile.r * 5.1);
      const width = 84 + variation * 17;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(variation * 0.37);
      ctx.scale(tile.q % 3 === 0 ? -1 : 1, 1);
      ctx.globalAlpha = 0.78;
      ctx.drawImage(images.details[0]!, -width / 2, -24, width, 45 + variation * 9);
      ctx.restore();
    }
  }
  const sorted = [...tiles].sort((a, b) => b.r - a.r || a.q - b.q);
  for (const tile of sorted) {
    const { x, z } = hexToWorld(tile.q, tile.r);
    const p = fieldPixel(x, tile.height * LEVEL_HEIGHT, z);
    for (const prop of fieldProps(tile)) {
      const size = prop.size * FIELD_SCALE;
      ctx.save();
      ctx.translate(p.x + 5, p.y + 2);
      ctx.scale(size * 0.46, size * 0.19);
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shadow.addColorStop(0, 'rgba(28,26,19,.48)');
      shadow.addColorStop(1, 'rgba(28,26,19,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
      if (includeProps)
        ctx.drawImage(
          images.sprites[prop.key],
          p.x - size / 2,
          p.y - size * prop.pivot,
          size,
          size,
        );
    }
  }
  if (exits) {
    for (const side of retreatSides) {
      const left = side === 'human';
      for (const { q, r } of exits[side].hexes) {
        const tile = tiles.find((t) => t.q === q && t.r === r);
        if (!tile) continue;
        const world = hexToWorld(q, r);
        const point = fieldPixel(world.x, tile.height * LEVEL_HEIGHT, world.z);
        ctx.save();
        ctx.translate(point.x, point.y);
        ctx.scale(left ? -1 : 1, 1);
        // The chevron points off the actual flank, even when the camera is panned.
        ctx.beginPath();
        ctx.moveTo(-16, -9);
        ctx.lineTo(3, -9);
        ctx.lineTo(18, 0);
        ctx.lineTo(3, 9);
        ctx.lineTo(-16, 9);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fillStyle = left ? '#27575b' : '#893e2f';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#f9e9bd';
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

export const retreatPathColors = { human: '#91e0d9', opponent: '#ffc59d' } as const;

export function paintRetreatRoutes(
  ctx: CanvasRenderingContext2D,
  routes: FieldRetreatRoutes,
  tiles: readonly CombatLabTile[],
) {
  ctx.save();
  ctx.scale(ctx.canvas.width / FIELD_WIDTH, ctx.canvas.height / FIELD_HEIGHT);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const side of retreatSides) {
    const color = retreatPathColors[side];
    for (const path of routes[side].paths) {
      const points = path.map(({ q, r, height }) => {
        const { x, z } = hexToWorld(q, r);
        return fieldPixel(x, height * LEVEL_HEIGHT, z);
      });
      const start = points[0]!;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      // Stop short of the gate chevron so it remains visible.
      for (const [index, point] of points.slice(1).entries()) {
        if (index === points.length - 2) {
          const before = points[index]!;
          const ratio = Math.max(0, 1 - 20 / Math.hypot(point.x - before.x, point.y - before.y));
          ctx.lineTo(
            before.x + ratio * (point.x - before.x),
            before.y + ratio * (point.y - before.y),
          );
        } else ctx.lineTo(point.x, point.y);
      }
      ctx.setLineDash([]);
      ctx.lineWidth = 13;
      ctx.strokeStyle = '#1c1612';
      ctx.stroke();
      ctx.setLineDash(side === 'opponent' ? [12, 10] : []);
      ctx.lineWidth = 7;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(start.x, start.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#1c1612';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  for (const side of retreatSides) {
    for (const { q, r } of routes[side].unreachable) {
      const tile = tiles.find((candidate) => candidate.q === q && candidate.r === r);
      if (!tile) continue;
      const { x, z } = hexToWorld(q, r);
      const point = fieldPixel(x, tile.height * LEVEL_HEIGHT, z);
      ctx.beginPath();
      ctx.moveTo(point.x - 9, point.y - 9);
      ctx.lineTo(point.x + 9, point.y + 9);
      ctx.moveTo(point.x + 9, point.y - 9);
      ctx.lineTo(point.x - 9, point.y + 9);
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#1c1612';
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = retreatPathColors[side];
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Optional survey marks for elevations and cells. */
export function paintFieldSurvey(ctx: CanvasRenderingContext2D, tiles: readonly CombatLabTile[]) {
  ctx.save();
  ctx.scale(ctx.canvas.width / FIELD_WIDTH, ctx.canvas.height / FIELD_HEIGHT);
  for (const t of [...tiles].sort((a, b) => b.r - a.r)) {
    const w = hexToWorld(t.q, t.r),
      elevation = t.height * LEVEL_HEIGHT;
    const p = fieldPixel(w.x, elevation, w.z);
    const outline = new Path2D();
    for (const [i, c] of corners.entries()) {
      const v = fieldPixel(w.x + c.x, elevation, w.z + c.z);
      if (!i) outline.moveTo(v.x, v.y);
      else outline.lineTo(v.x, v.y);
    }
    outline.closePath();
    ctx.strokeStyle = 'rgba(246,234,207,.59)';
    ctx.lineWidth = 1.25;
    ctx.stroke(outline);
    if (t.height) {
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(36,31,22,.90)';
      ctx.lineWidth = 3;
      ctx.strokeText('+' + t.height, p.x, p.y + 6);
      ctx.fillStyle = '#fff1cc';
      ctx.fillText('+' + t.height, p.x, p.y + 6);
    }
  }
  ctx.restore();
}
