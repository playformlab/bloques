import type { ComplexityLevel, Point, RecipeTile, ShapeId, Tile } from '../types';

export const H = Math.sqrt(3) / 2; // ~0.8660254037844386
const THIN_DX = (1 + H) / 2;
const THIN_DY = 0.25;

/**
 * Canonical local vertices for each of the 6 standard pattern blocks.
 * - Coordinate space: unit edge length = 1.0 (+x right, +y up).
 * - Vertices are strictly counter-clockwise (CCW) and centered around (0, 0).
 * - Every edge direction across all 6 shapes is an exact multiple of 30 degrees.
 * - Trapezoid edge 0 (v0 -> v1) has length 2.0; all other edges have length 1.0.
 */
export const LOCAL_VERTICES: Record<ShapeId, Point[]> = {
  hex: [
    { x: -0.5, y: -H },
    { x: 0.5, y: -H },
    { x: 1.0, y: 0 },
    { x: 0.5, y: H },
    { x: -0.5, y: H },
    { x: -1.0, y: 0 },
  ],
  trap: [
    { x: -1.0, y: -H / 2 },
    { x: 1.0, y: -H / 2 },
    { x: 0.5, y: H / 2 },
    { x: -0.5, y: H / 2 },
  ],
  tri: [
    { x: -0.5, y: -H / 3 },
    { x: 0.5, y: -H / 3 },
    { x: 0.0, y: (2 * H) / 3 },
  ],
  wide: [
    { x: -H, y: 0 },
    { x: 0, y: -0.5 },
    { x: H, y: 0 },
    { x: 0, y: 0.5 },
  ],
  thin: [
    { x: -THIN_DX, y: -THIN_DY },
    { x: 1 - THIN_DX, y: -THIN_DY },
    { x: THIN_DX, y: THIN_DY },
    { x: THIN_DX - 1, y: THIN_DY },
  ],
  square: [
    { x: -0.5, y: -0.5 },
    { x: 0.5, y: -0.5 },
    { x: 0.5, y: 0.5 },
    { x: -0.5, y: 0.5 },
  ],
};

export function normalizeAngle(deg: number): number {
  const m = ((deg % 360) + 360) % 360;
  // Clean floating point near integers (e.g. 359.999999 -> 0)
  const rounded = Math.round(m);
  if (Math.abs(m - rounded) < 1e-6) {
    return rounded % 360;
  }
  return m;
}

export function rotatePoint(p: Point, deg: number): Point {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: p.x * c - p.y * s,
    y: p.x * s + p.y * c,
  };
}

export function getWorldVertices(tile: Tile): Point[] {
  const local = LOCAL_VERTICES[tile.shape];
  const rad = (tile.rot * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return local.map((v) => ({
    x: tile.x + v.x * c - v.y * s,
    y: tile.y + v.x * s + v.y * c,
  }));
}

export interface EdgeGeometry {
  p1: Point;
  p2: Point;
  mid: Point;
  length: number;
  angleDeg: number; // direction from p1 to p2 in degrees [0, 360)
  tangent: Point; // unit vector p1 -> p2
  normal: Point; // outward unit normal for CCW polygon
}

export function getEdgeGeometry(verts: Point[], edgeIndex: number): EdgeGeometry {
  const n = verts.length;
  const idx = ((edgeIndex % n) + n) % n;
  const p1 = verts[idx];
  const p2 = verts[(idx + 1) % n];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const length = Math.hypot(dx, dy);
  const tangent = { x: dx / length, y: dy / length };
  const normal = { x: tangent.y, y: -tangent.x };
  const angleDeg = normalizeAngle((Math.atan2(dy, dx) * 180) / Math.PI);
  return {
    p1,
    p2,
    mid: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
    length,
    angleDeg,
    tangent,
    normal,
  };
}

/**
 * Compute world position & rotation of a child tile attached flush to a parent tile's edge.
 */
export function attachTileToEdge(
  parent: Tile,
  parentEdgeIdx: number,
  childShape: ShapeId,
  childEdgeIdx: number,
  childId: string,
  slide = 0,
  gap = 0
): Tile {
  const parentVerts = getWorldVertices(parent);
  const pe = getEdgeGeometry(parentVerts, parentEdgeIdx);
  const childLocal = LOCAL_VERTICES[childShape];
  const ce = getEdgeGeometry(childLocal, childEdgeIdx);

  // Child edge must run anti-parallel to parent edge so interiors sit on opposite sides
  const rot = normalizeAngle(pe.angleDeg + 180 - ce.angleDeg);
  const rotatedChildMid = rotatePoint(ce.mid, rot);

  const anchorX = pe.mid.x + slide * pe.tangent.x + gap * pe.normal.x;
  const anchorY = pe.mid.y + slide * pe.tangent.y + gap * pe.normal.y;

  return {
    id: childId,
    shape: childShape,
    x: anchorX - rotatedChildMid.x,
    y: anchorY - rotatedChildMid.y,
    rot,
  };
}

/**
 * Separating Axis Theorem (SAT) overlap test for two convex polygons.
 * Returns true ONLY if interiors genuinely intersect beyond epsilon (touching edges/vertices return false).
 */
export function polygonsOverlap(a: Point[], b: Point[], eps = 1e-3): boolean {
  const checkAxes = (poly: Point[]): boolean => {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const ax = -(p2.y - p1.y);
      const ay = p2.x - p1.x;
      const len = Math.hypot(ax, ay);
      if (len < 1e-9) continue;
      const nx = ax / len;
      const ny = ay / len;

      let minA = Infinity;
      let maxA = -Infinity;
      for (const p of a) {
        const proj = p.x * nx + p.y * ny;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }

      let minB = Infinity;
      let maxB = -Infinity;
      for (const p of b) {
        const proj = p.x * nx + p.y * ny;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }

      // If separated (or merely touching within eps), no interior overlap
      if (maxA <= minB + eps || maxB <= minA + eps) {
        return false;
      }
    }
    return true;
  };

  return checkAxes(a) && checkAxes(b);
}

export function tilesOverlap(t1: Tile, t2: Tile, eps = 1e-3): boolean {
  // Fast bounding radius reject (max radius of any pattern block is 1.12)
  if (Math.hypot(t1.x - t2.x, t1.y - t2.y) > 2.3) return false;
  return polygonsOverlap(getWorldVertices(t1), getWorldVertices(t2), eps);
}

export function findOverlaps(tiles: Tile[], eps = 2e-3): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  const verts = tiles.map(getWorldVertices);
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      if (Math.hypot(tiles[i].x - tiles[j].x, tiles[i].y - tiles[j].y) > 2.3) continue;
      if (polygonsOverlap(verts[i], verts[j], eps)) {
        pairs.push([tiles[i].id, tiles[j].id]);
      }
    }
  }
  return pairs;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export function getBoundingBox(tiles: Tile[]): BoundingBox {
  if (tiles.length === 0) {
    return { minX: -1, minY: -1, maxX: 1, maxY: 1, width: 2, height: 2, cx: 0, cy: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const tile of tiles) {
    for (const v of getWorldVertices(tile)) {
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
    }
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

export function centerTiles(tiles: Tile[]): Tile[] {
  if (tiles.length === 0) return [];
  const bb = getBoundingBox(tiles);
  return tiles.map((t) => ({
    ...t,
    x: t.x - bb.cx,
    y: t.y - bb.cy,
  }));
}

export function countShapes(tiles: Tile[]): Record<ShapeId, number> {
  const counts: Record<ShapeId, number> = {
    hex: 0,
    trap: 0,
    tri: 0,
    wide: 0,
    thin: 0,
    square: 0,
  };
  for (const t of tiles) {
    counts[t.shape]++;
  }
  return counts;
}

/**
 * Compile a progressive recipe into concrete centered Tile objects for a given complexity level.
 * If skipOverlaps is true (useful for AI-generated recipes), colliding tiles are gracefully
 * resolved by trying alternative non-overlapping edges or skipped cleanly.
 */
export function compileRecipe(
  recipe: RecipeTile[],
  level: ComplexityLevel,
  options?: { skipOverlaps?: boolean }
): Tile[] {
  const placed = new Map<string, Tile>();
  const result: Tile[] = [];
  const skipOverlaps = options?.skipOverlaps ?? false;

  for (const step of recipe) {
    const minL = step.minLevel ?? 1;
    const maxL = step.maxLevel ?? 5;
    if (level < minL || level > maxL) continue;

    let candidate: Tile | null = null;

    if (step.attachTo && placed.has(step.attachTo)) {
      const parent = placed.get(step.attachTo)!;
      candidate = attachTileToEdge(
        parent,
        step.parentEdge ?? 0,
        step.shape,
        step.myEdge ?? 0,
        step.id,
        step.slide ?? 0,
        step.gap ?? 0
      );
    } else if (!step.attachTo) {
      candidate = {
        id: step.id,
        shape: step.shape,
        x: step.x ?? 0,
        y: step.y ?? 0,
        rot: normalizeAngle(step.rot ?? 0),
      };
    }

    if (!candidate) continue;

    if (skipOverlaps) {
      const collides = result.some((existing) => tilesOverlap(existing, candidate!, 3e-3));
      if (collides) {
        // Attempt graceful recovery for AI recipes: try sliding along trapezoid long edge or flipping child edge
        let rescued: Tile | null = null;
        if (step.attachTo && placed.has(step.attachTo)) {
          const parent = placed.get(step.attachTo)!;
          const parentEdgeCount = LOCAL_VERTICES[parent.shape].length;
          const childEdgeCount = LOCAL_VERTICES[step.shape].length;
          const tries: Array<{ pe: number; ce: number; slide: number }> = [];
          const basePe = step.parentEdge ?? 0;
          const baseCe = step.myEdge ?? 0;
          // First try other child edges on the same parent edge
          for (let ce = 0; ce < childEdgeCount; ce++) {
            if (ce !== baseCe) tries.push({ pe: basePe, ce, slide: step.slide ?? 0 });
          }
          // Try half-slides on trapezoid edge 0
          if (parent.shape === 'trap' && ((basePe % 4) + 4) % 4 === 0) {
            for (const sl of [-0.5, 0.5, 0]) {
              tries.push({ pe: basePe, ce: baseCe, slide: sl });
            }
          }
          // Next try neighboring parent edges
          for (let delta = 1; delta < parentEdgeCount; delta++) {
            const pe = (basePe + delta) % parentEdgeCount;
            tries.push({ pe, ce: baseCe, slide: 0 });
          }

          for (const tr of tries) {
            const alt = attachTileToEdge(parent, tr.pe, step.shape, tr.ce, step.id, tr.slide, step.gap ?? 0);
            if (!result.some((existing) => tilesOverlap(existing, alt, 3e-3))) {
              rescued = alt;
              break;
            }
          }
        }
        if (!rescued) continue;
        candidate = rescued;
      }
    }

    placed.set(step.id, candidate);
    result.push(candidate);
  }

  return centerTiles(result);
}

export interface SnapResult {
  x: number;
  y: number;
  rot: number;
  snapped: boolean;
  snapEdge?: [Point, Point];
}

/**
 * Magnetic edge & vertex snapping for interactive tile dragging.
 * Checks anti-parallel edge midpoints (including trapezoid half-edges) and vertex alignment.
 */
export function snapTilePosition(
  movingTile: Tile,
  others: Tile[],
  snapRadius = 0.36
): SnapResult {
  const movingVerts = getWorldVertices(movingTile);
  const movingEdges = movingVerts.map((_, i) => getEdgeGeometry(movingVerts, i));

  // Build snap anchors for moving tile (midpoints + trap half-edges)
  const movingAnchors: Array<{ pt: Point; angleDeg: number; edgeIdx: number }> = [];
  for (let i = 0; i < movingEdges.length; i++) {
    const e = movingEdges[i];
    movingAnchors.push({ pt: e.mid, angleDeg: e.angleDeg, edgeIdx: i });
    if (movingTile.shape === 'trap' && i === 0) {
      movingAnchors.push({
        pt: { x: e.mid.x - 0.5 * e.tangent.x, y: e.mid.y - 0.5 * e.tangent.y },
        angleDeg: e.angleDeg,
        edgeIdx: i,
      });
      movingAnchors.push({
        pt: { x: e.mid.x + 0.5 * e.tangent.x, y: e.mid.y + 0.5 * e.tangent.y },
        angleDeg: e.angleDeg,
        edgeIdx: i,
      });
    }
  }

  let bestDist = snapRadius;
  let bestResult: SnapResult | null = null;

  for (const other of others) {
    if (other.id === movingTile.id) continue;
    if (Math.hypot(other.x - movingTile.x, other.y - movingTile.y) > 3.2) continue;

    const otherVerts = getWorldVertices(other);
    const otherEdges = otherVerts.map((_, i) => getEdgeGeometry(otherVerts, i));

    const otherAnchors: Array<{ pt: Point; angleDeg: number; edge: EdgeGeometry }> = [];
    for (let i = 0; i < otherEdges.length; i++) {
      const e = otherEdges[i];
      otherAnchors.push({ pt: e.mid, angleDeg: e.angleDeg, edge: e });
      if (other.shape === 'trap' && i === 0) {
        otherAnchors.push({
          pt: { x: e.mid.x - 0.5 * e.tangent.x, y: e.mid.y - 0.5 * e.tangent.y },
          angleDeg: e.angleDeg,
          edge: e,
        });
        otherAnchors.push({
          pt: { x: e.mid.x + 0.5 * e.tangent.x, y: e.mid.y + 0.5 * e.tangent.y },
          angleDeg: e.angleDeg,
          edge: e,
        });
      }
    }

    for (const ma of movingAnchors) {
      for (const oa of otherAnchors) {
        // Edges must be anti-parallel (difference ~ 180 deg)
        const diff = Math.abs(normalizeAngle(ma.angleDeg - oa.angleDeg) - 180);
        if (diff > 2 && Math.abs(diff - 360) > 2) continue;

        const dx = oa.pt.x - ma.pt.x;
        const dy = oa.pt.y - ma.pt.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          const testTile: Tile = {
            ...movingTile,
            x: movingTile.x + dx,
            y: movingTile.y + dy,
          };
          const collides = others.some(
            (o) => o.id !== movingTile.id && tilesOverlap(o, testTile, 3e-3)
          );
          if (!collides) {
            bestDist = dist;
            bestResult = {
              x: testTile.x,
              y: testTile.y,
              rot: testTile.rot,
              snapped: true,
              snapEdge: [oa.edge.p1, oa.edge.p2],
            };
          }
        }
      }
    }
  }

  if (bestResult) return bestResult;

  // Secondary fallback: vertex-to-vertex snap within tighter radius
  let bestVDist = snapRadius * 0.65;
  for (const other of others) {
    if (other.id === movingTile.id) continue;
    if (Math.hypot(other.x - movingTile.x, other.y - movingTile.y) > 3.2) continue;
    const otherVerts = getWorldVertices(other);
    for (const mv of movingVerts) {
      for (const ov of otherVerts) {
        const dx = ov.x - mv.x;
        const dy = ov.y - mv.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bestVDist) {
          const testTile: Tile = {
            ...movingTile,
            x: movingTile.x + dx,
            y: movingTile.y + dy,
          };
          const collides = others.some(
            (o) => o.id !== movingTile.id && tilesOverlap(o, testTile, 3e-3)
          );
          if (!collides) {
            bestVDist = dist;
            bestResult = {
              x: testTile.x,
              y: testTile.y,
              rot: testTile.rot,
              snapped: true,
            };
          }
        }
      }
    }
  }

  return bestResult ?? { x: movingTile.x, y: movingTile.y, rot: movingTile.rot, snapped: false };
}

/**
 * Convert math polygon points (+y up) to SVG points string (+y down, scaled & translated).
 */
export function toSvgPoints(
  verts: Point[],
  scale: number,
  offsetX: number,
  offsetY: number
): string {
  return verts
    .map((v) => `${(offsetX + v.x * scale).toFixed(2)},${(offsetY - v.y * scale).toFixed(2)}`)
    .join(' ');
}
