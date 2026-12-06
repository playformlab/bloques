import { H, normalizeAngle } from '../engine/geometry';
import type { ComplexityLevel, Point, RecipeTile, ShapeId } from '../types';

export type LevelOpts = {
  minLevel?: ComplexityLevel;
  maxLevel?: ComplexityLevel;
};

export const THIN_HALF_DIAG = Math.cos(Math.PI / 12); // ~0.9659258263

export function unitVec(deg: number): Point {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

export function addPt(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function tileAt(
  id: string,
  shape: ShapeId,
  x: number,
  y: number,
  rot: number,
  opts?: LevelOpts
): RecipeTile {
  return {
    id,
    shape,
    x,
    y,
    rot: normalizeAngle(rot),
    minLevel: opts?.minLevel ?? 1,
    maxLevel: opts?.maxLevel,
  };
}

/**
 * Place any rhombus (thin 30°, wide 60°, or square 90°) starting from corner vertex P
 * with its two unit edge vectors at angles a1Deg and a2Deg (CCW, diff in {30, 60, 90, 120, 150}).
 */
export function rhombFrom(
  id: string,
  p: Point,
  a1Deg: number,
  a2Deg: number,
  opts?: LevelOpts
): RecipeTile {
  let diff = normalizeAngle(a2Deg - a1Deg);
  let baseA = a1Deg;
  let origin = p;
  if (diff > 180) {
    diff = 360 - diff;
    baseA = a2Deg;
  }
  const v1 = unitVec(baseA);
  const v2 = unitVec(baseA + diff);
  const cx = origin.x + 0.5 * (v1.x + v2.x);
  const cy = origin.y + 0.5 * (v1.y + v2.y);

  // Acute corner angle determines shape; obtuse angles (>90) swap to complementary acute corner
  if (Math.abs(diff - 30) < 1e-3) {
    return tileAt(id, 'thin', cx, cy, baseA, opts);
  }
  if (Math.abs(diff - 150) < 1e-3) {
    return tileAt(id, 'thin', cx, cy, baseA + 150, opts);
  }
  if (Math.abs(diff - 60) < 1e-3) {
    return tileAt(id, 'wide', cx, cy, baseA + 30, opts);
  }
  if (Math.abs(diff - 120) < 1e-3) {
    return tileAt(id, 'wide', cx, cy, baseA + 60 + 90, opts);
  }
  return tileAt(id, 'square', cx, cy, baseA, opts);
}

/**
 * Place an equilateral triangle starting from vertex P with two unit edges along a1Deg and a1Deg+60°.
 */
export function triFrom(id: string, p: Point, a1Deg: number, opts?: LevelOpts): RecipeTile {
  const v1 = unitVec(a1Deg);
  const v2 = unitVec(a1Deg + 60);
  const cx = p.x + (v1.x + v2.x) / 3;
  const cy = p.y + (v1.y + v2.y) / 3;
  return tileAt(id, 'tri', cx, cy, a1Deg, opts);
}

/** Auto-parity lattice triangle at exact cell (u, r). UP if (u+r) odd, DOWN if (u+r) even. */
export function tri(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  const isOdd = (((u + r) % 2) + 2) % 2 === 1;
  return isOdd
    ? tileAt(id, 'tri', u / 2, (r + 1 / 3) * H, 0, opts)
    : tileAt(id, 'tri', u / 2, (r + 2 / 3) * H, 180, opts);
}

/** Flat-top hexagon centered at lattice vertex (u, r) ((u+r) even). Occupies [u-1..u+1] on rows r & r-1. */
export function hexL(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'hex', u / 2, r * H, 0, opts);
}

/** Upward trapezoid (wide base on row r, narrow top on row r+1). Requires (u+r) even. */
export function trapUp(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'trap', u / 2, (r + 0.5) * H, 0, opts);
}

/** Downward trapezoid (wide base on row r+1, narrow bottom on row r). Requires (u+r) odd. */
export function trapDown(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'trap', u / 2, (r + 0.5) * H, 180, opts);
}

/** Wide rhombus leaning UP-RIGHT on row r. Requires (u+r) odd. Occupies (u, r) & (u+1, r). */
export function wideR(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'wide', (u + 0.5) / 2, (r + 0.5) * H, 30, opts);
}

/** Wide rhombus leaning UP-LEFT on row r. Requires (u+r) odd. Occupies (u-1, r) & (u, r). */
export function wideL(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'wide', (u - 0.5) / 2, (r + 0.5) * H, 150, opts);
}

/** Vertical diamond wide rhombus. Requires (u+r) odd. Occupies (u, r) & (u, r-1). */
export function wideV(id: string, u: number, r: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'wide', u / 2, r * H, 90, opts);
}

/** Orthogonal unit square centered at (gx, gy) */
export function sq(id: string, gx: number, gy: number, opts?: LevelOpts): RecipeTile {
  return tileAt(id, 'square', gx, gy, 0, opts);
}

/** Swept-back wide rhombus wing attached flush to right vertical edge x = edgeX at height centerY */
export function sweptWingR(
  id: string,
  edgeX: number,
  centerY: number,
  step = 0,
  opts?: LevelOpts
): RecipeTile {
  return tileAt(
    id,
    'wide',
    edgeX + H / 2 + step * H,
    centerY - 0.25 - step * 0.5,
    120,
    opts
  );
}

/** Upward-swept wide rhombus attached flush to right vertical edge x = edgeX at height centerY */
export function upWingR(
  id: string,
  edgeX: number,
  centerY: number,
  step = 0,
  opts?: LevelOpts
): RecipeTile {
  return tileAt(
    id,
    'wide',
    edgeX + H / 2 + step * H,
    centerY + 0.25 + step * 0.5,
    60,
    opts
  );
}

/** Exact horizontal mirror of a tile across x = axisX (default 0) */
export function mirrorX(tile: RecipeTile, newId: string, axisX = 0): RecipeTile {
  const x = tile.x ?? 0;
  const y = tile.y ?? 0;
  const rot = tile.rot ?? 0;
  const mirroredRot =
    tile.shape === 'thin' ? normalizeAngle(150 - rot) : normalizeAngle(-rot);
  return {
    ...tile,
    id: newId,
    x: 2 * axisX - x,
    y,
    rot: mirroredRot,
  };
}

/** Emit both a right-side tile and its exact left-side mirror across x = axisX */
export function sym(tile: RecipeTile, axisX = 0): RecipeTile[] {
  return [tile, mirrorX(tile, `${tile.id}_m`, axisX)];
}

/** Rotate a tile around the origin (0, 0) by angleDeg CCW */
export function rotAroundOrigin(tile: RecipeTile, newId: string, angleDeg: number): RecipeTile {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const x = tile.x ?? 0;
  const y = tile.y ?? 0;
  return {
    ...tile,
    id: newId,
    x: x * c - y * s,
    y: x * s + y * c,
    rot: normalizeAngle((tile.rot ?? 0) + angleDeg),
  };
}

/** Emit 6-fold radial copies of a tile around the origin (0, 60, 120, 180, 240, 300 deg) */
export function radial6(tile: RecipeTile): RecipeTile[] {
  return [0, 60, 120, 180, 240, 300].map((deg, i) =>
    i === 0 ? tile : rotAroundOrigin(tile, `${tile.id}_${i}`, deg)
  );
}

/** Emit 3-fold radial copies (0, 120, 240 deg) */
export function radial3(tile: RecipeTile): RecipeTile[] {
  return [0, 120, 240].map((deg, i) =>
    i === 0 ? tile : rotAroundOrigin(tile, `${tile.id}_${i}`, deg)
  );
}

/** Edge-attachment shorthand */
export function attach(
  id: string,
  shape: ShapeId,
  attachTo: string,
  parentEdge: number,
  myEdge: number,
  opts?: LevelOpts & { slide?: number; gap?: number }
): RecipeTile {
  return {
    id,
    shape,
    attachTo,
    parentEdge,
    myEdge,
    slide: opts?.slide,
    gap: opts?.gap,
    minLevel: opts?.minLevel ?? 1,
    maxLevel: opts?.maxLevel,
  };
}
