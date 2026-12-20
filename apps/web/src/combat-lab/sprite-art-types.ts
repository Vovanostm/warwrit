export interface StaticSpriteArt {
  readonly facing: 'LEFT' | 'RIGHT' | 'FRONT';
  readonly id: string;
  readonly url: string;
  /** Gallery measurements in source pixels. Body height excludes weapons and canvas margin. */
  readonly width: number;
  readonly height: number;
  readonly bodyHeight: number;
  readonly portraitBounds?: readonly [number, number, number, number];
  readonly footX: number;
  readonly footY: number;
  /** Opaque art bounds plus a small source-pixel safety margin; UI never crops anatomy. */
  readonly visibleBounds: readonly [number, number, number, number];
}

export type Facing = -1 | 1;
