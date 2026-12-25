import type { CombatLabExits, CombatLabFieldRecipe, CombatLabTile } from '@warwrit/protocol';
import { hexToWorld } from '../renderer/hex-projection.js';
import { fieldLaneRows, LANE_HALF_WIDTH } from './field-sites.js';

type Location = CombatLabFieldRecipe['location'];
type Point = { x: number; y: number };

/** Saved tiles win over a recipe. A modified or partial field may no longer have this route. */
export function hasFieldTrack(
  location: Location,
  tiles: readonly CombatLabTile[],
  exits?: CombatLabExits,
) {
  if (
    exits &&
    [exits.human, exits.opponent].some(
      (gate) =>
        !gate.hexes.some(({ q, r }) =>
          fieldLaneRows(location, q).some((row) => Math.abs(row - r) <= LANE_HALF_WIDTH),
        ),
    )
  )
    return false;
  const ground = new Map(tiles.map((t) => [t.q + ',' + t.r, t]));
  for (let q = 0; q <= 14; q++) {
    for (const row of fieldLaneRows(location, q)) {
      for (let r = Math.ceil(row - LANE_HALF_WIDTH); r <= row + LANE_HALF_WIDTH; r++) {
        const tile = ground.get(q + ',' + r);
        if (!tile || tile.height || tile.blocked || tile.terrain !== 'plain') return false;
      }
    }
  }
  return true;
}

// The landing, yard and bridge have fixed mouths in their illustrations.
// Only the unplayable apron connects these points to the actual edge cells.
const mouths: Partial<Record<Location, Point>> = {
  field: { x: 0.068, y: 0.65 },
  ford: { x: 0.18, y: 0.264 },
  gat: { x: 0.148, y: 0.315 },
  mill: { x: 0.196, y: 0.333 },
  granary: { x: 0.195, y: 0.445 },
};

export function paintFieldTrack(
  ctx: CanvasRenderingContext2D,
  location: Location,
  projection: { origin: Point; scale: number; sin: number; width: number; height: number },
) {
  const { origin, scale, sin, width, height } = projection;
  const mouth = mouths[location];
  const cart = ['mill', 'ford', 'granary', 'field'].includes(location);
  const boards = location === 'gat';
  const gravel = location === 'willows' || location === 'chapel';
  const breadth = boards ? 0.96 : cart || gravel ? 0.94 : 0.57;
  // Brush variation is independent of gameplay RNG, frame count and zoom.
  let seed = 7949;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.scale(scale, scale * sin);
  for (let branch = 0; branch < fieldLaneRows(location, 7).length; branch++) {
    const points: Point[] = [];
    for (let i = 0; i <= 14 * 10; i++) {
      const q = i / 10;
      const rows = fieldLaneRows(location, q);
      const { x, z } = hexToWorld(q, rows[branch] ?? rows[0]!);
      points.push({ x, y: -z });
    }
    const start = points[0]!,
      end = points.at(-1)!;
    const left = mouth
      ? {
          x: (mouth.x * width - origin.x) / scale,
          y: (mouth.y * height - origin.y) / (scale * sin),
        }
      : { x: start.x - 2, y: start.y };
    const right = { x: end.x + 4, y: end.y + (end.y - points.at(-6)!.y) * 4 };
    const entry = points[location === 'ford' ? 10 : 5]!;
    const exit = points.at(-6)!;
    // Approach the gates tangentially. Fade wheel marks out into the surrounding grass.
    for (let i = 1; i <= 30; i++) {
      const t = i / 30;
      points.unshift({
        x: start.x + (left.x - start.x) * t * t - 2 * t * (1 - t) * (entry.x - start.x),
        y: start.y + (left.y - start.y) * t * t - 2 * t * (1 - t) * (entry.y - start.y),
      });
      points.push({
        x: end.x + (right.x - end.x) * t * t + 3 * t * (1 - t) * (end.x - exit.x),
        y: end.y + (right.y - end.y) * t * t + 3 * t * (1 - t) * (end.y - exit.y),
      });
    }
    let distance = 0,
      nextBoard = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!;
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      const steps = Math.ceil(length / 0.042);
      for (let j = 0; j < steps; j++) {
        distance += length / steps;
        const fade = Math.min(
          1,
          (i + j / steps) / (mouth ? 8 : 30),
          (points.length - i - j / steps) / 29,
        );
        ctx.save();
        ctx.translate(a.x + (dx * j) / steps, a.y + (dy * j) / steps);
        ctx.rotate(Math.atan2(dy, dx));
        const dab = (color: string, alpha: number, x: number, y: number, w: number, h: number) => {
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha * fade;
          ctx.beginPath();
          ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
          ctx.fill();
        };
        const scatter = (random() - 0.5) * 0.2 + 0.038 * Math.sin(distance * 5.3);
        const wear =
          0.55 +
          random() * 0.32 +
          0.19 * Math.sin(distance * 3.1) +
          0.14 * Math.sin(distance * 8.9);
        const verge = breadth * (0.37 + random() * 0.24);
        dab('#7d5b3e', 0.073 * wear, 0, scatter, 0.23, verge + 0.12);
        dab(gravel ? '#d6bd93' : '#cca775', 0.12 * wear, 0, scatter, 0.15, verge);
        if (cart) {
          for (const side of [-1, 1]) {
            const rut = side * 0.273 + scatter * 0.42 + Math.sin(distance * 4.2 + side) * 0.024;
            dab('#63432d', (0.08 + random() * 0.26) * wear, 0, rut, 0.13, 0.035 + random() * 0.046);
            dab('#e5c28a', random() * 0.39 * wear, 0, rut - 0.065, 0.09, 0.025);
          }
        }
        for (let k = 0; k < (gravel ? 8 : 4); k++) {
          const y = (random() - 0.5) * breadth * 1.6;
          dab(
            random() < 0.5 ? '#473828' : '#f6d795',
            random() * 0.43,
            (random() - 0.5) * 0.2,
            y,
            0.012 + random() * 0.056,
            0.009 + random() * 0.023,
          );
        }
        if (boards && distance >= nextBoard && i > 12 && i < points.length - 22) {
          const plank = 0.11 + random() * 0.08;
          nextBoard = distance + plank;
          const span = 0.9 + random() * 0.19;
          ctx.globalAlpha = 0.96;
          ctx.fillStyle = '#372920';
          ctx.fillRect(0, -span / 2, plank + 0.045, span + 0.065);
          ctx.fillStyle = random() > 0.5 ? '#85684e' : '#aa8c61';
          ctx.fillRect(0, -span / 2, plank, span);
          ctx.fillStyle = '#e2bc84';
          ctx.fillRect(0, -span / 2, 0.018, span * 0.87);
          dab('#47382d', 0.6, plank * 0.5, scatter, 0.012, random() * 0.4);
          for (const peg of [-0.34, 0.34]) dab('#2e241a', 0.8, plank * 0.5, peg, 0.018, 0.024);
        }
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
