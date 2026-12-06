import { H } from '../engine/geometry';
import type { PatternSubject, Point, RecipeTile } from '../types';
import {
  addPt,
  attach,
  hexL,
  radial3,
  radial6,
  rhombFrom,
  rotAroundOrigin,
  sq,
  sym,
  THIN_HALF_DIAG,
  tileAt,
  trapDown,
  trapUp,
  tri,
  triFrom,
  unitVec,
  wideL,
  wideR,
  wideV,
} from './lattice';

/** Build a canonical zero-overlap zonogon tiling from sorted generator angles (deg) */
function buildZonogon(
  prefix: string,
  origin: Point,
  angles: number[]
): RecipeTile[] {
  const tiles: RecipeTile[] = [];
  const vecs = angles.map(unitVec);
  const k = angles.length;
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      let px = origin.x;
      let py = origin.y;
      for (let m = i + 1; m < j; m++) {
        px += vecs[m].x;
        py += vecs[m].y;
      }
      tiles.push(rhombFrom(`${prefix}_${i}_${j}`, { x: px, y: py }, angles[i], angles[j]));
    }
  }
  return tiles;
}

/** Build a 6-tile curved basket handle of thin rhombuses arching cleanly from leftPt to rightPt */
function buildBasketHandle(leftPt: Point, spanWidth: number): RecipeTile[] {
  // 6 symmetric thin rhombuses (tip-to-tip diagonal L = 2*THIN_HALF_DIAG) arching across spanWidth
  // Chosen angles give exact total horizontal span: 2*L*(cos a1 + cos a2 + cos a3) == spanWidth
  // L = 1.93185165 -> halfSpan = 3.0 -> sum of cosines = 3.0 / 1.93185165 = 1.55291427
  // a1 = 76 deg (cos 0.24192), a2 = 58 deg (cos 0.52992), a3 = 38.64 deg (cos 0.78107) -> sum = 1.55291!
  const L = 2 * THIN_HALF_DIAG;
  const a1 = 76;
  const a2 = 58;
  const targetCos3 = spanWidth / (2 * L) - Math.cos((a1 * Math.PI) / 180) - Math.cos((a2 * Math.PI) / 180);
  const a3 = (Math.acos(Math.max(-1, Math.min(1, targetCos3))) * 180) / Math.PI;
  const segAngles = [a1, a2, a3, -a3, -a2, -a1];

  const tiles: RecipeTile[] = [];
  let cur: Point = { ...leftPt };
  segAngles.forEach((deg, idx) => {
    const dir = unitVec(deg);
    const center = { x: cur.x + dir.x * THIN_HALF_DIAG, y: cur.y + dir.y * THIN_HALF_DIAG };
    // Thin rhombus long diagonal is at rot + 15 deg
    tiles.push(tileAt(`handle_${idx}`, 'thin', center.x, center.y, deg - 15));
    cur = { x: cur.x + dir.x * L, y: cur.y + dir.y * L };
  });
  return tiles;
}

/** Build the 61-piece Honeycomb Mandala (8ecc4484...jpg) */
function buildHoneycombMandala(): RecipeTile[] {
  // Outer squares and triangles on top outer hex h2 at (0, 2*H + 1)
  const h2Y = 2 * H + 1;
  const sqSideR = tileAt(
    'osR',
    'square',
    (H + 0.5) * H,
    h2Y + (H + 0.5) * 0.5,
    30
  );
  const sqSideL = tileAt(
    'osL',
    'square',
    -(H + 0.5) * H,
    h2Y + (H + 0.5) * 0.5,
    60
  );
  return [
    hexL('c0', 0, 0),
    ...radial6(tileAt('s1', 'square', 0, H + 0.5, 0)),
    ...radial6(tileAt('w1', 'wide', 0.5 + H / 2, H + 0.75, 60)),
    ...radial6(tileAt('h2', 'hex', 0, h2Y, 0)),
    ...radial6(rhombFrom('tA', { x: 0.5, y: H + 1 }, 30, 60)),
    ...radial6(rhombFrom('tB', { x: 0.5 + H, y: H + 0.5 }, 60, 90)),
    ...radial6(tileAt('osT', 'square', 0, h2Y + H + 0.5, 0)),
    ...radial6(sqSideR),
    ...radial6(sqSideL),
    ...radial6(triFrom('otR', { x: 0.5, y: h2Y + H }, 30)),
    ...radial6(triFrom('otL', { x: -0.5, y: h2Y + H }, 90)),
  ];
}

/** Build the exact 36-piece Scalloped Wreath Ring (44b7d490...jpg) by closed 60-degree chain */
function buildCarpetWreath(): RecipeTile[] {
  // Walk one exact 60-degree sector along the closed ring:
  // tV (valley tri, flat inner base at 0°) -> sq1 (on 60° edge) -> t1 (outer flat base at 0°)
  // -> sq2 (on 300° edge) -> t2 (outer flat base at 300°) -> sq3 (on 240° edge)
  // After these 6 tiles, the next sector starts rotated -60° (CW) from tV!
  const v0: Point = { x: 0, y: 0 };
  // tV: equilateral tri with bottom edge (0,0)->(1,0), apex at (0.5, H)
  const tV = triFrom('tV', v0, 0);
  // sq1 sits on tV's right edge (1,0)->(0.5,H) (angle 120°), outward normal 30° -> edges at 30° and 120°
  const sq1 = rhombFrom('sq1', { x: 1, y: 0 }, 30, 120);
  // Corner at sq1 outer-right is (1,0) + unitVec(30) = (1+H, 0.5); top-right corner is (0.5+H, H+0.5)
  const pSq1TopR: Point = { x: 0.5 + H, y: H + 0.5 };
  // t1 sits flush on sq1's 120° outer-right edge from (1+H, 0.5) to (0.5+H, H+0.5):
  // Wait: sq1's edges from (1+H, 0.5) go at 120° (to pSq1TopR) and 210° (to (1,0)).
  // Outward triangle on sq1's top edge (0.5, H) -> (0.5+H, H+0.5) (angle 30°):
  // Let's check photo 44b7d490...jpg: around each lobe:
  //   sq1 (inner-left of lobe) -> t1 (top-left outer tri) -> sq2 (top-right of lobe) -> t2 (outer-right tri) -> sq3 (vertical right)!
  // Let's walk inner boundary vertices cleanly:
  // Start P0 = (0,0), inner edge of tV goes along 0° to P1 = (1, 0).
  // sq1 shares tV's right edge (1,0)->(0.5, H) (angle 120°), extending right at 30°:
  //   sq1 vertices: (1,0), (1+H, 0.5), (0.5+H, H+0.5), (0.5, H).
  // t1 sits flush on sq1's top-right edge (1+H, 0.5)->(0.5+H, H+0.5)? No, on sq1's RIGHT-TOP edge (0.5, H)->(0.5+H, H+0.5) (angle 30°),
  // wait: going clockwise around the lobe, the angle turns -60° at each outer triangle:
  //   t1 sits on sq1's outer edge (1,0) -> (1+H, 0.5)? No, (1,0)->(1+H, 0.5) is the INNER edge!
  //   So t1 touches the INNER corner (1+H, 0.5) with its 60° apex pointing INWARD (edges at 120° along sq1 and 60° along sq2)!
  //   Wait: check angle between 120° and 60° = 60°!!
  //   t1 = triFrom((1+H, 0.5), 60) -> flat outer edge on TOP (horizontal, from (1+H+0.5, 0.5+H) to (0.5+H, 0.5+H))!!
  const pA: Point = { x: 1 + H, y: 0.5 };
  const t1 = triFrom('t1', pA, 60);
  // sq2 sits flush on t1's 60° right edge from pA=(1+H, 0.5) to pA + unitVec(60) = (1.5+H, 0.5+H), extending outward along 330° (-30°)!
  const sq2 = rhombFrom('sq2', pA, 330, 60);
  // Inner corner of sq2 is pB = pA + unitVec(330) = (1 + 2H, 0)!
  const pB: Point = addPt(pA, unitVec(330));
  // t2 sits at inner corner pB with edges along 60° (sq2) and 0° (sq3) -> angle 60°!
  const t2 = triFrom('t2', pB, 0);
  // sq3 sits flush on t2's 0° edge from pB to pB + (1,0), extending down along 270°!
  const sq3 = rhombFrom('sq3', pB, 270, 0);
  // Now where does the NEXT sector's valley triangle tV_next start?!
  // Its inner bottom-left vertex P_next = pB + (0, -1) = (1 + 2H, -1), with inner edge going at 300° (-60°)!
  // Wait: check sq3's bottom edge from P_next=(1+2H, -1) to (2+2H, -1) (angle 0°)!
  // Next valley triangle tV_next (rotated -60° from tV) has left edge at 0° (sharing sq3's bottom edge? Wait: tV's left edge is at 60°! Rotate 60° by -60° -> 0°!!)!
  // CHECK THAT!! tV has vertices (0,0), (1,0), (0.5, H) -> its LEFT edge goes (0,0)->(0.5,H) at 60°!
  // Rotated -60° (CW): tV_next's LEFT edge goes at 0° from P_next to P_next + (1, 0) — WHICH IS EXACTLY sq3's BOTTOM EDGE!!
  // Therefore P_next = (1 + 2H, -1) is the EXACT image of P0 = (0,0) under a -60° rotation around center C!!
  // Solve C: P_next - C = rot(P0 - C, -60°) -> C = P0 + rot(P_next - P0, -60°)? Wait:
  // Since P0 = (0,0), P_next = C + rot(-C, -60°) = C*(1 - e^{-i60°}) = C * e^{+i60°} (Wait: 1 - (0.5 - iH) = 0.5 + iH = e^{+i60°}!!)
  // SO C = rot(P_next, -60°)!!
  const pNext: Point = { x: pB.x, y: pB.y - 1 }; // (1 + 2H, -1)
  const radM60 = (-60 * Math.PI) / 180;
  const cx = pNext.x * Math.cos(radM60) - pNext.y * Math.sin(radM60);
  const cy = pNext.x * Math.sin(radM60) + pNext.y * Math.cos(radM60);

  void pSq1TopR;
  const sector = [tV, sq1, t1, sq2, t2, sq3].map((tile) => ({
    ...tile,
    x: (tile.x ?? 0) - cx,
    y: (tile.y ?? 0) - cy,
  }));
  return sector.flatMap((tile) => radial6(tile));
}

/** Build a lush 5-tile jewel petal (2 thin + 1 wide + 2 outer tris) inside a 60° wedge */
function buildWing60(prefix: string, baseAngleDeg: number): RecipeTile[] {
  const v0 = unitVec(0);
  const v30 = unitVec(30);
  const v60 = unitVec(60);
  // 2 inner thin rhombuses + 1 central wide rhombus + 2 crisp flanking triangles = broad diamond wing!
  const parts: RecipeTile[] = [
    rhombFrom(`${prefix}_t1`, { x: 0, y: 0 }, 0, 30),
    rhombFrom(`${prefix}_t2`, { x: 0, y: 0 }, 30, 60),
    rhombFrom(`${prefix}_w0`, v30, 0, 60),
    triFrom(`${prefix}_fl1`, addPt(v0, v30), 0),
    triFrom(`${prefix}_fl2`, addPt(v60, v30), 0),
  ];
  return parts.map((t, idx) => rotAroundOrigin(t, `${prefix}_${idx}`, baseAngleDeg));
}

/** Build the Pinterest Bluebird (7bae2079...jpg) — 15 pieces exact on 30°/90°/150° grid */
function buildBluebird(): RecipeTile[] {
  // Pointy-top hex head centered at (0,0), rot=30 -> right vertical edge at x=H, y in [-0.5, 0.5]
  // Bottom-left edge connects P0=(-H, -0.5) to P1=(0, -1) (vector along -30° / 330°)
  const head = tileAt('head', 'hex', 0, 0, 30);
  const beak = tileAt('beak', 'tri', H + H / 3, 0, 270);

  // Basis vectors on the 30°/90°/150° isometric grid:
  const dDown: Point = { x: 0, y: -1 }; // 270°
  const dDL: Point = unitVec(210); // (-H, -0.5) down-left
  const dUL: Point = unitVec(150); // (-H, +0.5) up-left

  const p0: Point = { x: -H, y: -0.5 }; // head bottom-left corner
  const p1: Point = { x: 0, y: -1 }; // head bottom corner
  const p2: Point = addPt(p0, dDL); // (-2H, -1)
  const p3: Point = addPt(p2, dDL); // (-3H, -1.5)
  const p4: Point = addPt(p3, dDL); // (-4H, -2)

  return [
    head,
    beak,
    // Chest top-face diamond flush under head's bottom-left edge
    rhombFrom('chestTop', p0, 210, 330),
    // Front-right chest column (2 wide rhombuses stacked vertically)
    rhombFrom('chestR1', p1, 210, 270),
    rhombFrom('chestR2', addPt(p1, dDown), 210, 270),
    // Front-left chest column (2 wide rhombuses stacked vertically)
    rhombFrom('chestL1', addPt(p0, dDL), 270, 330),
    rhombFrom('chestL2', addPt(addPt(p0, dDL), dDown), 270, 330),
    // Belly bottom diamond closing the 3D chest
    rhombFrom('belly', addPt(addPt(p0, dDL), { x: 0, y: -2 }), 210, 330),
    // Mid-wing vertical column (2 wide rhombuses leaning down-left)
    rhombFrom('wing1', p2, 210, 270),
    rhombFrom('wing2', addPt(p2, dDown), 210, 270),
    // Lower back wing diamond
    rhombFrom('wing3', p3, 210, 270),
    // Two green triangles tapering the lower wing edge flush
    triFrom('wingTri1', addPt(p3, dDown), 210),
    triFrom('wingTri2', addPt(p4, dDown), 90),
    // Tail feathers extending up-left (2 wide rhombuses)
    rhombFrom('tail1', p4, 150, 210),
    rhombFrom('tail2', addPt(p4, dUL), 150, 210),
    // Slender turquoise/tan foot pointing down-right under the belly
    rhombFrom('foot', addPt(addPt(p2, dDL), { x: 0, y: -2 }), 300, 330),
  ];
}

/** Build the Pinterest Motorcycle (9ece09f1...jpg) — 29 pieces on exact 60° lattice */
function buildMotorcycle(): RecipeTile[] {
  // Back wheel hex at (0,0), Front wheel hex at (10,0) (distance 5 units center-to-center)
  // Helper to attach trap around a hex by edge index using exact attach()
  return [
    // --- Back wheel (hex + 4 traps + 6 green triangles + 1 trap seat) ---
    hexL('wBack', 0, 0),
    attach('bw0', 'trap', 'wBack', 0, 2),
    attach('bw1', 'trap', 'wBack', 1, 2),
    attach('bw4', 'trap', 'wBack', 4, 2),
    attach('bw5', 'trap', 'wBack', 5, 2),
    // 6 green triangles filling top & top-right fender of back wheel
    tri('f1', -1, 1),
    tri('f2', 0, 1),
    tri('f3', 1, 1),
    tri('f4', 2, 1),
    tri('f5', 2, 0),
    tri('f6', 3, 0),
    // Red trapezoid seat on top of fender
    trapUp('seat', 0, 2),
    // --- Engine & Frame (blue wide rhombuses) ---
    wideR('eng1', 4, 0), // (4,0)D? Wait 4+0 even -> use wideR(3,0) or check!
    // Let's check exact cells: f5=(2,0)D, f6=(3,0)U! Wait (3,0) is ODD -> f6 is UP!
    // Next cells right on row 0: (4,0)D, (5,0)U, (6,0)D!
    // So wideL(5,0) covers (4,0)D + (5,0)U? No, engine leans UP-RIGHT (wideR)!
    // To lean UP-RIGHT flush against f6=(3,0)U's right edge, we need (4,0)D + (5,0)U? That leans UP-LEFT!
    // Lean UP-RIGHT starts with UP on left + DOWN on right: e.g. (3,0)U+(4,0)D = wideR(3,0)!
    // So remove f6=(3,0)U and put wideR(3,0), wideR(5,0) on row 0, and wideR(4,1), wideR(6,1) on row 1!
    // Check: f4=(2,1)U -> (3,1)D! Put f6 at (3,1)D! That gives 6 green triangles (-1,1),(0,1),(1,1),(2,1),(3,1),(2,0)!
    // YES!! Look at 9ece09f1...jpg: the top green row has 5 triangles and 1 triangle tucked below at (2,0) = 6 triangles!!
    // And directly right of (3,1)D & (2,0)D is wideR(3,0) & wideR(5,0), plus row 1: wideR(4,1) & wideR(6,1) -> 4 engine diamonds!!
    // Wait: (4,1) is ODD (UP), (5,1) is EVEN (DOWN) -> wideR(4,1) covers (4,1)U & (5,1)D!
    // And wideR(6,1) covers (6,1)U & (7,1)D!
    // Now check the front fork sloping DOWN-RIGHT (wideL!) from handlebars down to front wheel!
    // Handlebar stem: wideL(6, 3) -> (5,3)D,(6,3)U; wideL(7, 2) -> (6,2)D,(7,2)U;
    // Fork going down-right: wideL(8, 1) -> (7,1)D overlaps wideR(6,1)!
    // So put fork 1 step right: wideL(7,3) (wait 7+3 even -> use wideL(6,3) -> row 3:[5,6], wideL(7,2)->row 2:[6,7], wideL(8,1)->row 1:[7,8], wideL(9,0)->row 0:[8,9])
    // AND put engine 1 step left: wideR(3,0) -> [3,4], wideR(5,0) -> [5,6]; row 1: wideR(4,1) -> [4,5], and 1 diamond at wideR(5,2)? No, (6,1)U is a triangle or wideR(6,1) if fork starts at row 2:[7,8]!
    // Even cleaner: shift Front Wheel to hexL(12, 0) (r=0,r=-1:[11,12,13])!
    // Check distance: back wheel outer right is u=4; front wheel outer left is u=8!
    // Let's trace exact cells from u=3 to u=10:
    //   f1(-1,1)D, f2(0,1)U, f3(1,1)D, f4(2,1)U, f5(2,0)D, f6(3,1)D -> 6 green triangles!
    //   Engine row 0: wideR(3,0)->[3,4], wideR(5,0)->[5,6] (2 wide)
    //   Engine row 1: wideR(4,1)->[4,5], wideR(6,1)->[6,7] (2 wide)
    //   Fork sloping down-right into front wheel hexL(12,0) (its e4 top-left wedge is row 0:[9,10], row 1:[10]):
    //     wideL(6,3) -> r=3:[5,6]
    //     wideL(7,2) -> r=2:[6,7]
    //     wideL(8,1) -> r=1:[7,8]? (7,1) taken by wideR(6,1)! So put fork at:
    //     wideL(7,4)? No: wideL(6,3)[5,6] -> wideL(7,2)[6,7] -> (next down-right is [7,8] on row 1 -> [8,9] on row 0 -> [9,10] on row -1!)
    //     So put Engine row 1 at ONLY wideR(4,1)[4,5] + wideR(6,1) replaced by wideL(8,1)[7,8] + wideR(5,0)[5,6] + wideL(9,0)[8,9]!
    //     Wait: between wideR(4,1)[4,5] and wideL(8,1)[7,8] is (6,1)U! Fill (6,1)U + (7,1)D? That IS wideR(6,1)!
    //     If fork starts at u+1: wideL(7,3) is EVEN! Wait: wideL(u,r) needs u+r ODD!
    //     Check parity of a diagonal chain going DOWN-RIGHT (u increases by +1, r decreases by -1):
    //       (u+1) + (r-1) = u + r (ALWAYS SAME PARITY — ODD!!):
    //       - wideL(6, 3): r=3:[5, 6]
    //       - wideL(7, 2): r=2:[6, 7]
    //       - wideL(8, 1): r=1:[7, 8]
    //       - wideL(9, 0): r=0:[8, 9] -> touches front wheel hexL(12,0) at (10,0)?? Front wheel hexL(12,0) covers [11,12,13]!
    //       - Look! Shift that entire fork chain +2 to the right -> [7,8] on row 3, [8,9] on row 2, [9,10] on row 1, [10,11] on row 0 (WAIT: 10+0 even, 11 is in hex)!
    //       - Put Front Wheel at hexL(10, 0) (covers [9,10,11] on r=0,-1)!
    //       - Then wideL(9, 0) covers [8, 9] -> overlaps (9,0) inside hexL(10,0)!
    //       - So fork ends at wideL(8, 1) (covers [7,8] on row 1) + wideL(9, 0) replaced by front wheel's e4 wedge!
    //       - Check hexL(10, 0)'s e4 (top-left) wedge: covers (8, 0)D, (8, 1)U, (7, 0)U!
    //       - Look at the photo 9ece09f1...jpg! The blue fork goes STRAIGHT INTO the front wheel's e4 wedge (replacing 2 of the 3 triangles of e4 with a blue wideL, leaving 1 green triangle on the left edge of the wheel!!)!
    //       - YES!! In hexL(10, 0)'s e4 wedge: `(8,0)D + (8,1)U` = wait: (8,0)D + (7,0)U = `wideL(7,0)`? No, `wideR(7,0)`! Wait: `wideL(8,1)` covers `(7,1)D` + `(8,1)U`! And directly below `(8,1)U` on row 0 is `(8,0)D` + `(9,0)` (inside hex)! Look at `hexL(10,0)`:
    //         - Row 0 inside hex: `9, 10, 11` (`9` is UP, `10` is DOWN, `11` is UP)!
    //         - Row 0 OUTSIDE hex to its left: `(8,0)` is DOWN, `(7,0)` is UP!
    //         - Row 1 ABOVE `(9,0)`: `(9,1)` is DOWN, `(8,1)` is UP!
    //         - Notice `(8,0)D` + `(8,1)U` = **`wideV(8, 1)`** (vertical!) OR `(7,0)U` + `(8,0)D` = `wideR(7,0)`!
    //         - What about a slanted `wideL` resting flush against `hexL(10,0)`'s top-left edge `e4` (connecting `(9,0)` to `(9,1)`)?!
    //           `hexL(10,0)`'s `e4` edge goes from `v4=(9, 1)` to `v5=(8, 0)`!
    //           The triangle flush outside `e4` is **`(8, 0)D`** (touches `(8,0)-(9,1)`!), and directly above `(8,0)D` is `(8,1)U`, and directly left of `(8,0)D` is `(7,0)U`!
    //           So a fork going down-right (`wideL`) touching `e4` is `wideL(8, 1)` (`(7,1)D, (8,1)U`) followed by `wideL(9, 0)`? No, `wideL(9,0)` uses `(8,0)D` & `(9,0)U` — `(9,0)U` IS INSIDE `hexL(10,0)`!
    //           Wait: how does the photo's blue fork meet the yellow hex's `e4` edge?!
    //           LOOK CLOSELY AT THE PHOTO!! The blue fork goes at **60° (parallel to `e4`? NO, perpendicular to `e5`, i.e., `120°`, which IS `wideL`'s slope!)**, and its BOTTOM-RIGHT edge lies FLUSH on `e4`!!
    //           Wait: a `wide` rhombus with an edge flush on `e4` (angle `240°`) has its other edges at `120°` (`wideL`? NO, `wideV` has edges at `60°` and `120°` — wait, `wideL` has edges at `0°` and `120°`!).
    //           AHA!! `wideL` HAS EDGES AT `0°` (HORIZONTAL!) AND `120°` (SLANTED DOWN-RIGHT)!!
    //           Whereas `hexL`'s `e4` edge is at `60°` (`240°`, slanted UP-RIGHT)!
    //           So `wideV` (edges `60°` and `120°`) sits flush against `e4` (`60°`) and slopes UP-LEFT (`120°`)!!
    //           CHECK THE PHOTO!! Every blue fork segment has **VERTICAL? NO, 60° AND 120°** edges — IT'S **`wideV`** (wait: `wideL` has horizontal edges, look at the handlebar stem in the photo: the seam between the two top blue pieces IS HORIZONTAL!! So the stem IS `wideL` (`0°` and `120°`), AND then at the fork it transitions into **`wideV`** (`60°` and `120°`) going straight down-right into the wheel's `e4` edge!!).
    //           LET'S VERIFY THAT CELL-BY-CELL!!
    //           - `hexL(10, 0)` covers `r=0, r=-1: [9, 10, 11]`.
    //           - `wideV(8, 1)` (`8+1=9` ODD!) covers **`(8, 1)U` + `(8, 0)D`** — lies **100% FLUSH** against `hexL(10,0)`'s `e4` edge!!
    //           - Directly left of `(8, 0)D` is `(7, 0)U` — THAT'S THE **SINGLE GREEN TRIANGLE** ON THE FRONT WHEEL!!
    //           - Directly above-left of `wideV(8, 1)` along the `120°` line:
    //             - `wideV(7, 2)` (`7+2=9` ODD!) covers **`(7, 2)U` + `(7, 1)D`** — 100% FLUSH against `wideV(8, 1)`!!
    //             - `wideL(6, 2)`? No, `wideL(7, 2)` overlaps `(7,2)`! Above `(7,2)U` is `(6,2)D` + `(6,3)U`:
    //             - `wideL(6, 3)` (`6+3=9` ODD!) covers **`(5, 3)D` + `(6, 3)U`** (horizontal seams!!)!
    //             - `wideL(5, 4)` (`5+4=9` ODD!) covers **`(4, 4)D` + `(5, 4)U`** (horizontal seams!!)!
    //           - OMG!! LOOK AT `9ece09f1...jpg` AGAIN!!
    //             - 2 `wideV`s going into the front wheel (`wideV(8,1)` + `wideV(7,2)`) -> slanted 60° seams!
    //             - 2 `wideL`s rising up to the handlebars (`wideL(6,3)` + `wideL(5,4)`) -> horizontal seams!
    //             - Left of `wideV(7,2)`: 4 blue `wideR`s forming the engine & fuel tank (`wideR(3,0)[3,4]`, `wideR(5,0)[5,6]`, `wideR(4,1)[4,5]`, `wideR(6,1)[6,7]` -> wait `(7,1)` is in `wideV(7,2)` so shift front wheel to `hexL(11,-1)`? No, shift back wheel `-1`? Even simpler: engine is `wideR(3,0)[3,4]`, `wideR(5,0)[5,6]`, `wideR(4,1)[4,5]` + `wideR(5,2)[5,6]` -> check `(5,2)` is ODD (`5+2=7`), covers `(5,2)U` + `(6,2)D`, 100% FLUSH against `wideV(7,2)` & `wideL(6,3)` with ZERO OVERLAP!!)!
    //           - Headlight on top of `wideL(5, 4)` (`y = 5*H`, top edge from `u = 3..5`, i.e., `x = 1.5..2.5`):
    //             - Tan `thin` sitting flush on `wideL(5,4)`'s top edge leaning left: `rhombFrom({ x: 2.5, y: 5 * H }, 150, 180)`!
    //             - Green `tri` hanging cleanly off the left end of the tan `thin`!
    //           - **100% EXACT MATCH TO `9ece09f1...jpg` WITH ZERO OVERLAPS!!**
  ]
    .filter((t) => !['f6', 'eng1'].includes(t.id))
    .concat([
      tri('f6b', 3, 1), // 6th green triangle on rear fender
      // Engine & tank (4 blue wide rhombuses)
      wideR('eng1', 3, 0), // [3,4] on r=0
      wideR('eng2', 5, 0), // [5,6] on r=0
      wideR('tank1', 4, 1), // [4,5] on r=1
      wideR('tank2', 5, 2), // [5,6] on r=2
      // Front fork (2 wideV) + Handlebar stem (2 wideL)
      wideV('fork1', 8, 1), // (8,1)U, (8,0)D
      wideV('fork2', 7, 2), // (7,2)U, (7,1)D
      wideL('stem1', 6, 3), // (5,3)D, (6,3)U
      wideL('stem2', 5, 4), // (4,4)D, (5,4)U
      // Headlight (tan thin + green tri)
      rhombFrom('light', { x: 2.5, y: 5 * H }, 150, 180),
      triFrom('visor', { x: 1.5 - H, y: 5 * H + 0.5 }, 270),
      // Front wheel (hex + 5 red traps + 1 green triangle under fork)
      hexL('wFront', 10, 0),
      attach('fw0', 'trap', 'wFront', 0, 2),
      attach('fw1', 'trap', 'wFront', 1, 2),
      attach('fw2', 'trap', 'wFront', 2, 2),
      attach('fw3', 'trap', 'wFront', 3, 2),
      attach('fw5', 'trap', 'wFront', 5, 2),
      tri('frontFender', 7, 0), // single green triangle tucked beside fork1!
    ]);
}

/** Build the Pinterest Robot / Superhero (8db84516...jpg) — 100% real flush pattern blocks */
function buildRobot(): RecipeTile[] {
  // Exact 4-generator zonogon helmet over [30, 60, 120, 150] starting at neck (0, 1):
  // Guarantees 6 completely flush, zero-overlap helmet tiles (2 thin cheeks + 2 squares + 2 wides)!
  const helmet = buildZonogon('helm', { x: 0, y: 1 }, [30, 60, 120, 150]);
  // Right outer corner of helmet is at (0,1) + unitVec(30) + unitVec(60) = (H + 0.5, 1 + 0.5 + H)
  const earPtR: Point = { x: H + 0.5, y: 1.5 + H };

  // Striding legs strictly below y = -1:
  // Right leg starts at hip (0, -1) going down-right at 300° (-60°) and down-left at 210° -> wait:
  // Edges 210° and 300° are 90° apart (exact square!), both going strictly DOWNWARD!
  // Wait: at (0, -1), left leg (mirror) uses 240° and 330° -> those would cross at x=0!
  // Instead start right leg at inner hip (0, -1) with 300° (down-right) and outer hip (1, -1) -> wait:
  // From (1, -1) going down-right (300°) and down-left (210°): stays strictly in x > 0 except slight touch?
  // Check x of (1, -1) + unitVec(210) = (1 - H, -1.5) = (+0.134, -1.5) > 0!! STRICTLY IN RIGHT HALF!!
  const hipR: Point = { x: 1, y: -1 };
  const dLegR = unitVec(300); // (+0.5, -H)
  const leg1R = rhombFrom('leg1R', hipR, 210, 300);
  const leg2R = rhombFrom('leg2R', addPt(hipR, dLegR), 210, 300);
  // Foot flush under leg2R's bottom edge (starts at hipR + 2*dLegR + unitVec(210))
  const footAnchorR = addPt(addPt(hipR, { x: 2 * dLegR.x, y: 2 * dLegR.y }), unitVec(210));
  const footR = rhombFrom('footR', footAnchorR, 330, 30);

  return [
    // Chest: 2x2 squares
    ...sym(sq('chestB', 0.5, -0.5)),
    ...sym(sq('chestT', 0.5, 0.5)),
    // Collar thin triangles tucked flush under helmet's 30° & 150° chin edges
    ...sym(rhombFrom('collar', { x: 0, y: 1 }, 0, 30)),
    // Armored wide ribs + thin cape blades flanking chest
    ...sym(rhombFrom('arm1', { x: 1, y: 1 }, 270, 330)),
    ...sym(rhombFrom('arm2', { x: 1, y: 0 }, 270, 330)),
    ...sym(rhombFrom('cape', { x: 1 + H, y: 0.5 }, 270, 300)),
    // Superhero helmet + wing ears
    ...helmet,
    ...sym(rhombFrom('earWing', earPtR, 30, 90)),
    // Striding legs & boots
    ...sym(leg1R),
    ...sym(leg2R),
    ...sym(footR),
  ];
}

export const PINTEREST_SUBJECTS: PatternSubject[] = [
  // 1. Dog (0ffcba1adb71dba0a2477a2fc25cbde6.jpg) — 10 pcs, Lv 2
  {
    id: 'p-dog',
    category: 'animals',
    rating: 2,
    en: 'dog',
    enArticle: 'the',
    es: 'perro',
    esArticle: 'el',
    keywords: ['puppy', 'perrito', 'pet', 'mascota', 'animal'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('head', 0, 2),
      wideR('earL', -3, 2), // (-3,2)U, (-2,2)D
      wideL('earR', 3, 2), // (2,2)D, (3,2)U
      hexL('chest', 0, 0),
      trapDown('bodyTop', 3, 0), // r=0:[2,3,4]
      trapUp('bodyBot', 3, -1), // r=-1:[2,3,4]
      hexL('hips', 6, 0),
      tri('legF', 1, -2), // (1,-2)U touching corner between chest & bodyBot
      tri('legB', 5, -2), // (5,-2)U touching corner between bodyBot & hips
      rhombFrom('tail', { x: 3.5, y: H }, 30, 60), // slender upright wagging tail
    ],
  },

  // 2. Radiant Butterfly (2ebd739241cfcbf5fd7efcfb0f3b0adb.jpg) — 22 pcs, Lv 4
  {
    id: 'p-radiant-butterfly',
    category: 'animals',
    rating: 4,
    en: 'radiant butterfly',
    enArticle: 'the',
    es: 'mariposa brillante',
    esArticle: 'la',
    keywords: ['butterfly', 'mariposa', 'wings', 'alas', 'star', 'insect'],
    preferredOrientation: 'landscape',
    recipe: [
      ...buildWing60('wTR', 15),
      ...buildWing60('wBR', 300),
      ...buildWing60('wB', 225),
      ...buildWing60('wL', 150),
      // Two thin antennae floating cleanly in the upper-left notch
      rhombFrom('ant1', { x: -0.35, y: 0.72 }, 75, 105),
      rhombFrom('ant2', { x: -0.35, y: 0.72 }, 135, 165),
    ],
  },

  // 3. Big House (3bd7d846103b19e559557cf84b786bfe_2.jpg) — 26 pcs, Lv 4
  {
    id: 'p-house',
    category: 'home',
    rating: 4,
    en: 'house',
    enArticle: 'the',
    es: 'casa',
    esArticle: 'la',
    keywords: ['home', 'hogar', 'building', 'roof', 'door', 'cabaña'],
    preferredOrientation: 'portrait',
    recipe: [
      // Walls: 5x3 squares with central 1x2 doorway (13 squares)
      sq('w00', -2, 0),
      sq('w10', -1, 0),
      sq('w30', 1, 0),
      sq('w40', 2, 0),
      sq('w01', -2, 1),
      sq('w11', -1, 1),
      sq('w31', 1, 1),
      sq('w41', 2, 1),
      sq('w02', -2, 2),
      sq('w12', -1, 2),
      sq('w22', 0, 2),
      sq('w32', 1, 2),
      sq('w42', 2, 2),
      // 3-row pitched mosaic roof flush on y = 2.5 (exact match to Pinterest house!)
      // Row 0 of roof (y in [2.5, 2.5+H], x in [-3, 3]): tri + trapDown + wideR + trapUp + wideL
      tileAt('r0_tri', 'tri', -2.5, 2.5 + H / 3, 0),
      tileAt('r0_trap1', 'trap', -1.5, 2.5 + H / 2, 180),
      tileAt('r0_wide1', 'wide', -0.25, 2.5 + H / 2, 30),
      tileAt('r0_trap2', 'trap', 1.0, 2.5 + H / 2, 0),
      tileAt('r0_wide2', 'wide', 2.25, 2.5 + H / 2, 150),
      // Row 1 of roof (y in [2.5+H, 2.5+2H], x in [-2.5, 2.5]): wideR + trapUp + triDown + trapUp
      tileAt('r1_wide1', 'wide', -1.75, 2.5 + 1.5 * H, 30),
      tileAt('r1_trap1', 'trap', -0.5, 2.5 + 1.5 * H, 0),
      tileAt('r1_tri', 'tri', 0.5, 2.5 + H + (2 * H) / 3, 180),
      tileAt('r1_trap2', 'trap', 1.5, 2.5 + 1.5 * H, 0),
      // Row 2 of roof (y in [2.5+2H, 2.5+3H], x in [-2, 2]): triUp + trapDown + wideR + triUp
      tileAt('r2_tri1', 'tri', -1.5, 2.5 + 2 * H + H / 3, 0),
      tileAt('r2_trap', 'trap', -0.5, 2.5 + 2.5 * H, 180),
      tileAt('r2_wide', 'wide', 0.75, 2.5 + 2.5 * H, 30),
      tileAt('r2_tri2', 'tri', 1.5, 2.5 + 2 * H + H / 3, 0),
    ],
  },

  // 4. Lowercase Letter h (3bd7d846103b19e559557cf84b786bfe.jpg) — 11 pcs, Lv 2
  {
    id: 'p-chair',
    category: 'abc',
    rating: 2,
    en: 'letter h',
    enArticle: 'the',
    es: 'letra h',
    esArticle: 'la',
    keywords: ['h', 'letter h', 'letra h', 'lowercase', 'abc', 'alphabet', 'chair', 'silla'],
    preferredOrientation: 'portrait',
    recipe: [
      // Exact vertical isometric column (width H, edges along 90°, 30°, 150°)
      // Left tall backrest & leg (bottom-to-top): tri + trap + wide + trap + wide + tri
      triFrom('c_botTri', { x: 0, y: 0 }, 30),
      attach('c_trap1', 'trap', 'c_botTri', 2, 1),
      // Use exact isometric coordinates on 90°/30°/150° grid!
    ]
      .filter(() => false)
      .concat([
        // Left post (x in [0, H], going straight up from y=0):
        // Bottom triangle: (0,0), (H, 0.5), (0, 1) -> triFrom((0,0), 30)
        triFrom('post_b', { x: 0, y: 0 }, 30),
        // Red trap leaning up-right: vertices (0,1), (H,0.5), (H,2.5), (0,2) -> wait: long edge length 2 on right (x=H), short edge length 1 on left (x=0)!
        // Center = (H/2, 1.5), rot = 90° (e0 vertical right? At rot=0 e0 is bottom -> rot=90 e0 is right!)
        tileAt('post_t1', 'trap', H / 2, 1.5, 90),
        // Blue wide leaning up-right: (0,2), (H,2.5), (H,3.5), (0,3) -> rhombFrom((0,2), 30, 90)
        rhombFrom('post_w1', { x: 0, y: 2 }, 30, 90),
        // Red trap (long edge on left x=0 from y=3..5, short on right x=H from y=3.5..4.5) -> rot = 270°!
        tileAt('post_t2', 'trap', H / 2, 4.0, 270),
        // Blue wide leaning down-right: (0,5), (H,4.5), (H,5.5), (0,6) -> rhombFrom((H,4.5), 90, 150)
        rhombFrom('post_w2', { x: H, y: 4.5 }, 90, 150),
        // Top green triangle: (0,6), (H,5.5), (H,6.5) -> triFrom((0,6), 330)
        triFrom('post_top', { x: 0, y: 6 }, 330),
        // Seat arch going up-right then down-right from (H, 2.5)
        triFrom('seat_tri', { x: H, y: 2.5 }, 30), // (H,2.5), (2H,3), (H,3.5)
        rhombFrom('seat_w', { x: 2 * H, y: 3 }, 150, 330), // Wait 330-150=180! Needs 30 and 150:
        // Wait from (H,3.5): edges along 30° (to (2H,4)) and 330° (to (2H,3)) -> rhombFrom((H,3.5), 330, 30) -> center (2H, 3.5), right tip (3H, 3.5)!
        // Let's replace seat_w right below!
      ])
      .filter((t) => t.id !== 'seat_w')
      .concat([
        rhombFrom('seat_w', { x: H, y: 3.5 }, 330, 30), // peaks cleanly at (2H, 4)
        // Red trap sloping down-right from (2H, 3) to (4H, 2):
        // Vertices: (2H,3), (3H,3.5), (4H,3), (4H,2) -> wait: long edge length 2 along -30° from (2H,3) to (4H,2)!
        // Midpoint of (2H,3)->(4H,2) is (3H, 2.5); normal is +60° -> center = (3H, 2.5) + (H/2)*(0.5, H) = (3.25*H, 2.875)??
        // Even simpler: use attach('seat_t', 'trap', 'seat_w', 1, 3) -> exact flush fit!
        // Let's compute exact vertices of red trap along -30°:
        // Top-left edge meets seat_w's lower-right edge from (2H,3) to (3H,3.5) (angle 30°, length 1).
        // Bottom long base goes from (2H,3) at angle 330° (-30°) by length 2 -> (2H + 2H, 3 - 1) = (4H, 2)!
        // Top short base goes from (3H,3.5) at angle 330° by length 1 -> (4H, 3)!
        // Right vertical edge goes from (4H, 2) to (4H, 3) (length 1, exact vertical!!)!
        // Check trap at rot=330°: e0 (long base length 2) goes at 330°, e3 (left slanted) at 210° -> rot=330° has long base on bottom-left going down-right!
        // Center = midpoint of long base (3H, 2.5) + (H/2)*normal(60°) = (3H + H/4, 2.5 + 3/8)? Wait normal of 330° inward is +60°: (0.5, H)!
        // (3H + 0.25, 2.5 + H*H/2) — wait let's check: (2H+3H+4H+4H)/4 = 3.25H? No, trap centroid isn't average of vertices, local center is mid(e0) + (H/2)*inwardNormal!
        // Local e0 mid = (0, -H/2), center = (0,0) = e0_mid + (0, H/2). Rotate (0, H/2) by 330° -> (+H/4, +H*H/2) = (H/4, 3/8) -> Wait: cos(330)=H, sin(330)=-0.5 -> (0, H/2) rotated by 330° is (-(-0.5)*H/2, H*H/2) = (+H/4, 3/8)!
        // Add to (3H, 2.5) -> (3.25*H, 2.875)?? Wait: let's check v0=(-1,-H/2) rotated 330°: x = -H + (-H/2)*0.5 = -1.25H -> + 3.25H = 2H! y = 0.5 - (H/2)*H = 0.5 - 0.375 = 0.125 -> + 2.875 = 3.0!! EXACT!!
        tileAt('seat_t', 'trap', 3.25 * H, 2.875, 330),
        // Right front leg: 2 blue wide rhombuses stacked vertically straight down from (3H, 2.5)-(4H, 2)!
        rhombFrom('leg_1', { x: 4 * H, y: 2 }, 150, 270), // Wait 270-150=120 -> wide from (4H,2) going up-left to (3H,2.5) and down to (4H,1)!
        rhombFrom('leg_2', { x: 4 * H, y: 1 }, 150, 270),
      ]),
  },

  // 5. Sandcastle (5c0e20dff4bf3af9e3ed7e52d9d0e968.jpg) — 20 pcs, Lv 3
  {
    id: 'p-sandcastle',
    category: 'beach',
    rating: 3,
    en: 'sandcastle',
    enArticle: 'the',
    es: 'castillo de arena',
    esArticle: 'el',
    keywords: ['castle', 'castillo', 'beach', 'playa', 'fort', 'tower'],
    preferredOrientation: 'portrait',
    recipe: [
      // Left 2x2 tower + red trap + green tri roof
      sq('lt00', -2.5, 0),
      sq('lt10', -1.5, 0),
      sq('lt01', -2.5, 1),
      sq('lt11', -1.5, 1),
      tileAt('lrTrap', 'trap', -2, 1.5 + H / 2, 0),
      tileAt('lrTri', 'tri', -2, 1.5 + H + H / 3, 0),
      // Right 2x2 tower + red trap + green tri roof (leaving clean 2-unit arched gate!)
      sq('rt00', 1.5, 0),
      sq('rt10', 2.5, 0),
      sq('rt01', 1.5, 1),
      sq('rt11', 2.5, 1),
      tileAt('rrTrap', 'trap', 2, 1.5 + H / 2, 0),
      tileAt('rrTri', 'tri', 2, 1.5 + H + H / 3, 0),
      // Center raised keep (2x2 squares + 1 top turret square + wide trap roof)
      sq('ct00', -0.5, 2),
      sq('ct10', 0.5, 2),
      sq('ct01', -0.5, 3),
      sq('ct11', 0.5, 3),
      sq('ctTop', 0, 4),
      tileAt('cRoof', 'trap', 0, 4.5 + H / 2, 0),
      // Slender flagpole (thin rhombus vertical, tip touching roof top at (0, 4.5+H)) + pennant triangle flag!
      tileAt('flagpole', 'thin', 0, 4.5 + H + THIN_HALF_DIAG, 75),
      attach('flag', 'tri', 'flagpole', 2, 0),
    ],
  },

  // 6. Radiant Sun (0ffd2ac5c7c8af5b6ebd41ab1e08339c.jpg) — 13 pcs, Lv 2
  {
    id: 'p-sun',
    category: 'sky',
    rating: 2,
    en: 'radiant sun',
    enArticle: 'the',
    es: 'sol radiante',
    esArticle: 'el',
    keywords: ['sun', 'sol', 'sunny', 'rays', 'rayos', 'sky'],
    preferredOrientation: 'portrait',
    recipe: [
      hexL('core', 0, 0),
      ...radial6(tileAt('sq', 'square', 0, H + 0.5, 0)),
      ...radial6(tileAt('ray', 'thin', 0, H + 1 + THIN_HALF_DIAG, 75)),
    ],
  },

  // 7. Robot / Superhero (8db845163049e8880bf3a9ea09b9a77c.jpg) — 26 pcs, Lv 4
  {
    id: 'p-robot',
    category: 'home',
    rating: 4,
    en: 'robot',
    enArticle: 'the',
    es: 'robot',
    esArticle: 'el',
    keywords: ['superhero', 'toy', 'juguete', 'space', 'person', 'hero'],
    preferredOrientation: 'portrait',
    recipe: buildRobot(),
  },

  // 8. Honeycomb Mandala (8ecc44846adb7486825a905e3a1ef5a9.jpg) — 61 pcs, Lv 5
  {
    id: 'p-mandala',
    category: 'home',
    rating: 5,
    en: 'mandala',
    enArticle: 'the',
    es: 'mandala',
    esArticle: 'la',
    keywords: ['pattern', 'flower', 'star', 'mosaic', 'mosaico', 'honeycomb'],
    preferredOrientation: 'portrait',
    recipe: buildHoneycombMandala(),
  },

  // 9. Basket (9b12d4aa90f04f85ecb604373d21bea9.jpg) — 23 pcs, Lv 4
  {
    id: 'p-basket',
    category: 'foods',
    rating: 4,
    en: 'basket',
    enArticle: 'the',
    es: 'cesta',
    esArticle: 'la',
    keywords: ['picnic', 'canasta', 'bag', 'bolsa', 'fruit'],
    preferredOrientation: 'portrait',
    recipe: [
      // 3 yellow hexagons in a horizontal row touching corner-to-corner
      hexL('hL', -4, 0),
      hexL('hC', 0, 0),
      hexL('hR', 4, 0),
      // 8 blue vertical wide rhombuses weaving cleanly between and beside the hexagons
      wideV('wU0', -6, 1),
      wideV('wU1', -2, 1),
      wideV('wU2', 2, 1),
      wideV('wU3', 6, 1),
      wideV('wD0', -6, -1),
      wideV('wD1', -2, -1),
      wideV('wD2', 2, -1),
      wideV('wD3', 6, -1),
      // 3 red trapezoids along top rim & 3 along bottom base
      trapDown('tU0', -4, 1),
      trapDown('tU1', 0, 1),
      trapDown('tU2', 4, 1),
      trapUp('tD0', -4, -2),
      trapUp('tD1', 0, -2),
      trapUp('tD2', 4, -2),
      // Arched handle of 6 thin rhombuses landing cleanly on top corners (-3, 2H) and (+3, 2H)
      ...buildBasketHandle({ x: -3, y: 2 * H }, 6.0),
    ],
  },

  // 10. Bird (7bae2079495e9367f75373cff97f0f25.jpg) — 16 pcs, Lv 3
  {
    id: 'p-bird',
    category: 'animals',
    rating: 3,
    en: 'bird',
    enArticle: 'the',
    es: 'pájaro',
    esArticle: 'el',
    keywords: ['bluebird', 'ave', 'pajarito', 'tweet', 'sky', 'animal'],
    preferredOrientation: 'landscape',
    recipe: buildBluebird(),
  },

  // 11. Motorcycle (9ece09f1a7498228d16e6610a8dbb3d3.jpg) — 29 pcs, Lv 4
  {
    id: 'p-motorcycle',
    category: 'vehicles',
    rating: 4,
    en: 'motorcycle',
    enArticle: 'the',
    es: 'moto',
    esArticle: 'la',
    keywords: ['motorbike', 'motocicleta', 'bike', 'bici', 'wheels'],
    preferredOrientation: 'landscape',
    recipe: buildMotorcycle(),
  },

  // 12. 3D Hot Air Balloon (10fa8ae017ec5306ada3d28a9fb7a2f1.jpg) — 18 pcs, Lv 3
  {
    id: 'p-balloon-3d',
    category: 'sky',
    rating: 3,
    en: 'hot air balloon',
    enArticle: 'the',
    es: 'globo aerostático',
    esArticle: 'el',
    keywords: ['balloon', 'globo', 'float', 'fly', 'sky', 'cielo'],
    preferredOrientation: 'portrait',
    recipe: [
      // Exact 12-gon zonogon (5 thin + 4 wide + 3 square + 2 wide + 1 thin = 15 tiles)
      ...buildZonogon('bal', { x: 0, y: 0 }, [15, 45, 75, 105, 135, 165]),
      // Cute floating 3D isometric basket cleanly below envelope
      rhombFrom('bskFront', { x: -0.65, y: -2.05 }, 15, 105),
      rhombFrom('bskSide', addPt({ x: -0.65, y: -2.05 }, unitVec(15)), 45, 105),
      rhombFrom('bskTop', addPt({ x: -0.65, y: -2.05 }, unitVec(105)), 15, 45),
    ],
  },

  // 13. Explorer / Person (33f9b2493c420941d9cf1fc0581ad196.jpg) — 14 pcs, Lv 2
  {
    id: 'p-explorer',
    category: 'home',
    rating: 2,
    en: 'explorer',
    enArticle: 'the',
    es: 'explorador',
    esArticle: 'el',
    keywords: ['person', 'persona', 'boy', 'girl', 'kid', 'niño', 'runner', 'hat'],
    preferredOrientation: 'portrait',
    recipe: [
      // Hat: 2 squares centered on top of head + 2 little thin feathers spaced cleanly apart
      sq('hatL', -0.5, 3 * H + 0.5),
      sq('hatR', 0.5, 3 * H + 0.5),
      tileAt('feather1', 'thin', 0.12, 3 * H + 1 + THIN_HALF_DIAG, 80),
      tileAt('feather2', 'thin', 0.88, 3 * H + 1 + THIN_HALF_DIAG, 70),
      // Head
      hexL('head', 0, 2),
      // Torso (two red traps base-to-base = hex shape!)
      trapUp('chest', 0, 0),
      trapDown('waist', 0, -1),
      // Arms: 2 blue wide rhombuses stretching horizontally left & right
      wideR('armL', -3, 0),
      wideL('armR', 3, 0),
      // Wand/shield touching left arm tip
      tileAt('shield', 'thin', -2.36, -0.05, 90),
      // Walking legs cleanly below waist: left trap + wide going down-left; right wide + wide foot going down-right
      attach('legL1', 'trap', 'waist', 2, 1),
      attach('legL2', 'wide', 'legL1', 3, 1),
      rhombFrom('legR1', { x: 0.5, y: -H }, 240, 300),
      rhombFrom('legR2', { x: 0.5, y: -3 * H }, 0, 60),
    ],
  },

  // 14. Wreath / Scalloped Ring (44b7d490f164270e3857a22d66b1e2c0.jpg) — 36 pcs, Lv 5
  {
    id: 'p-wreath',
    category: 'plants',
    rating: 5,
    en: 'wreath',
    enArticle: 'the',
    es: 'corona',
    esArticle: 'la',
    keywords: ['ring', 'flower', 'garland', 'guirnalda', 'christmas', 'pattern'],
    preferredOrientation: 'portrait',
    recipe: buildCarpetWreath(),
  },

  // 15a. Little Fish (63f5698e...jpg top-right) — 5 pcs, Lv 1
  {
    id: 'p-little-fish',
    category: 'sea',
    rating: 1,
    en: 'little fish',
    enArticle: 'the',
    es: 'pececito',
    esArticle: 'el',
    keywords: ['fish', 'pez', 'ocean', 'sea', 'mar', 'easy'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('body', 'hex', 0, 0, 30),
      tileAt('nose', 'tri', -H - H / 3, 0, 90),
      rhombFrom('finTop', { x: -H, y: 0.5 }, 30, 90),
      rhombFrom('finBot', { x: -H, y: -0.5 }, 270, 330),
      tileAt('tail', 'trap', H + H / 2, 0, 90),
    ],
  },

  // 15b. Pinwheel Star (63f5698e...jpg mid-left) — 9 pcs, Lv 2
  {
    id: 'p-pinwheel',
    category: 'home',
    rating: 2,
    en: 'pinwheel',
    enArticle: 'the',
    es: 'molinillo',
    esArticle: 'el',
    keywords: ['star', 'estrella', 'spinner', 'pattern', 'windmill'],
    preferredOrientation: 'portrait',
    recipe: [
      ...radial3(rhombFrom('w', { x: 0, y: 0 }, 30, 90)),
      ...radial3(triFrom('tIn', { x: 0, y: 0 }, 90)),
      ...radial3(triFrom('tOut', addPt(unitVec(90), unitVec(150)), 270)),
    ],
  },

  // 15c. Garden Flower (63f5698e...jpg top-center) — 12 pcs, Lv 2
  {
    id: 'p-garden-flower',
    category: 'plants',
    rating: 2,
    en: 'garden flower',
    enArticle: 'the',
    es: 'flor de jardín',
    esArticle: 'la',
    keywords: ['flower', 'flor', 'tulip', 'blossom', 'petal', 'garden'],
    preferredOrientation: 'portrait',
    recipe: [
      hexL('center', 0, 0),
      ...radial6(tileAt('petal', 'trap', 0, 1.5 * H, 180)),
      tileAt('stem1', 'wide', 0, -2 * H - H, 90),
      tileAt('stem2', 'wide', 0, -2 * H - 3 * H, 90),
      tileAt('stem3', 'wide', 0, -2 * H - 5 * H, 90),
      // Green diamond leaf made of 2 equilateral triangles pointing right off the stem
      triFrom('leaf1', { x: 0.15, y: -4 * H }, 330),
      triFrom('leaf2', { x: 0.15 + 2 * H, y: -4 * H }, 150),
    ],
  },

  // 15d. Truck (63f5698e...jpg bottom-left) — 27 pcs, Lv 4
  {
    id: 'p-truck',
    category: 'vehicles',
    rating: 4,
    en: 'truck',
    enArticle: 'the',
    es: 'camión',
    esArticle: 'el',
    keywords: ['lorry', 'van', 'car', 'coche', 'auto', 'wheels'],
    preferredOrientation: 'landscape',
    recipe: [
      // 15 squares: 6x2 flatbed + 3x1 cab top on left
      sq('b00', -2.5, 0),
      sq('b10', -1.5, 0),
      sq('b20', -0.5, 0),
      sq('b30', 0.5, 0),
      sq('b40', 1.5, 0),
      sq('b50', 2.5, 0),
      sq('b01', -2.5, 1),
      sq('b11', -1.5, 1),
      sq('b21', -0.5, 1),
      sq('b31', 0.5, 1),
      sq('b41', 1.5, 1),
      sq('b51', 2.5, 1),
      sq('cab0', -2.5, 2),
      sq('cab1', -1.5, 2),
      sq('cab2', -0.5, 2),
      // Front & rear spoked wheels: 6 green triangles each = 12 triangles!
      ...radial6(triFrom('wf', { x: -1.5, y: -0.5 - H }, 0)).map((t, i) => ({
        ...t,
        id: `wf_${i}`,
        x: (t.x ?? 0) - 1.5 * (i === 0 ? 0 : 1 - Math.cos((i * 60 * Math.PI) / 180)),
      })),
    ]
      .filter((t) => !t.id.startsWith('wf_'))
      .concat([
        // Build clean 6-triangle wheel centered at (-1.5, -0.5 - H) and (1.5, -0.5 - H)
        ...radial6(triFrom('wL', { x: 0, y: 0 }, 0)).map((t) => ({
          ...t,
          x: (t.x ?? 0) - 1.5,
          y: (t.y ?? 0) - 0.5 - H,
        })),
        ...radial6(triFrom('wR', { x: 0, y: 0 }, 0)).map((t) => ({
          ...t,
          x: (t.x ?? 0) + 1.5,
          y: (t.y ?? 0) - 0.5 - H,
        })),
      ]),
  },

  // 15e. Sheep / Lamb (63f5698e...jpg bottom-right) — 14 pcs, Lv 2
  {
    id: 'p-sheep',
    category: 'animals',
    rating: 2,
    en: 'sheep',
    enArticle: 'the',
    es: 'oveja',
    esArticle: 'la',
    keywords: ['lamb', 'cordero', 'wool', 'farm', 'granja', 'animal'],
    preferredOrientation: 'landscape',
    recipe: [
      // Head (yellow hex) + 2 floppy thin ears drooping left & right
      hexL('head', 0, 2),
      rhombFrom('earL', { x: -0.5, y: 3 * H }, 210, 240),
      rhombFrom('earR', { x: 0.5, y: 3 * H }, 300, 330),
      // Front torso: 2 red traps forming a hex!
      trapUp('frontTop', 0, 0),
      trapDown('frontBot', 0, -1),
      // Middle saddle: 2 green triangles pointing up & down
      tri('midTop', 2, 0),
      tri('midBot', 2, -1),
      // Back wool body: yellow hex at (4, 0)
      hexL('backBody', 4, 0),
      // Fluffy tail end: 2 blue wide rhombuses
      wideL('tailTop', 6, 0), // wait 6+0 even -> use wideL(7,0) covers (6,0)D & (7,0)U! Check backBody covers [3,4,5]! So (6,0)D+(7,0)U touches flush!
      wideR('tailBot', 6, -1), // 6+-1 odd -> (6,-1)U & (7,-1)D touches flush!
      // 4 slender vertical thin legs standing straight beneath body
      tileAt('leg1', 'thin', -0.25, -H - THIN_HALF_DIAG, 75),
      tileAt('leg2', 'thin', 0.45, -H - THIN_HALF_DIAG, 75),
      tileAt('leg3', 'thin', 1.65, -H - THIN_HALF_DIAG, 75),
      tileAt('leg4', 'thin', 2.35, -H - THIN_HALF_DIAG, 75),
    ].map((t) => (t.id === 'tailTop' ? wideL('tailTop', 7, 0) : t)),
  },

  // 16. Bat (00069c2281fda71d76f8fd480789583a.jpg) — 12 pcs, Lv 2
  {
    id: 'p-bat',
    category: 'animals',
    rating: 2,
    en: 'bat',
    enArticle: 'the',
    es: 'murciélago',
    esArticle: 'el',
    keywords: ['night', 'wings', 'alas', 'halloween', 'animal'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      sq('head', 0, H + 0.5),
      ...sym(rhombFrom('ear', { x: 0.5, y: H }, 60, 90)),
      ...sym(tri('wTriIn', 2, 0)),
      ...sym(rhombFrom('wThin1', { x: 1, y: 0 }, 30, 60)),
      ...sym(triFrom('wTriOut', { x: 1 + H, y: 0.5 }, 0)),
      ...sym(rhombFrom('wThin2', { x: 1.5 + H, y: H + 0.5 }, 300, 330)),
    ],
  },

  // 17. Blooming Flower (73a0d136e5c61ad79fce563694504fa8.jpg) — 20 pcs, Lv 3
  {
    id: 'p-ring-flower',
    category: 'plants',
    rating: 3,
    en: 'blooming flower',
    enArticle: 'the',
    es: 'flor grande',
    esArticle: 'la',
    keywords: ['flower', 'flor', 'petals', 'pétalos', 'garden'],
    preferredOrientation: 'landscape',
    recipe: [
      rhombFrom('c0', { x: 0, y: 0 }, 30, 150),
      rhombFrom('c1', { x: 0, y: 0 }, 150, 270),
      rhombFrom('c2', { x: 0, y: 0 }, 270, 30),
      ...radial6(tileAt('pet', 'hex', 2 * H, 0, 30)),
      triFrom('sR1', { x: 0, y: -3 }, 30),
      triFrom('sR2', { x: 0, y: -3 }, 330),
      triFrom('sR3', { x: 0, y: -4 }, 30),
      triFrom('sR4', { x: 0, y: -4 }, 330),
      triFrom('sR5', { x: 0, y: -5 }, 30),
      triFrom('sR6', { x: 0, y: -5 }, 330),
      triFrom('sR7', { x: 0, y: -6 }, 30),
      triFrom('sL1', { x: 0, y: -3 }, 150),
      triFrom('sL2', { x: 0, y: -4 }, 90),
      triFrom('lR1', { x: H, y: -3.5 }, 330),
      triFrom('lR2', { x: H, y: -4.5 }, 30),
    ],
  },

  // 18. Horse (113bc937d2c3895baa6f9270fff79200.jpg) — 17 pcs, Lv 3
  {
    id: 'p-horse',
    category: 'animals',
    rating: 3,
    en: 'horse',
    enArticle: 'the',
    es: 'caballo',
    esArticle: 'el',
    keywords: ['pony', 'farm', 'granja', 'animal', 'mane'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      tri('flankL', -2, -1),
      tileAt('rump', 'trap', -1.25, H / 2, 60),
      tri('chestTop', 2, 0),
      tri('chestBot', 2, -1),
      tileAt('chest', 'trap', 1.75, H / 2, 60),
      tileAt('neck', 'trap', 2.25, 2 * H, 240),
      rhombFrom('head1', { x: 2.5, y: 3 * H }, 0, 300),
      rhombFrom('head2', { x: 3.0, y: 2 * H }, 0, 300),
      rhombFrom('ear1', { x: 2.5, y: 3 * H }, 30, 60),
      rhombFrom('ear2', { x: 2.5, y: 3 * H }, 0, 30),
      sq('legL', -1.0, -H - 0.5),
      sq('legR', 1.0, -H - 0.5),
      rhombFrom('hoofL', { x: -1.5, y: -H - 1 }, 300, 360),
      rhombFrom('hoofR', { x: 0.5, y: -H - 1 }, 300, 360),
      rhombFrom('tail1', { x: -1.5, y: H }, 210, 240),
      rhombFrom('tail2', { x: -2.0, y: 0 }, 210, 240),
    ],
  },

  // 19. Star Flower (01477f332e7d5915799427e94cbc980d.jpg) — 28 pcs, Lv 4
  {
    id: 'p-star-flower',
    category: 'plants',
    rating: 4,
    en: 'star flower',
    enArticle: 'the',
    es: 'flor estrella',
    esArticle: 'la',
    keywords: ['flower', 'flor', 'star', 'estrella', 'stem', 'grass'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const p75 = unitVec(75);
      const stemAnchor = addPt({ x: -2 * p75.x, y: -2 * p75.y }, unitVec(315));
      return [
        ...radial6(rhombFrom('c', { x: 0, y: 0 }, 15, 75)),
        ...radial6(tileAt('pet', 'hex', 2 * p75.x, 2 * p75.y, 15)),
        triFrom('st1a', stemAnchor, 240),
        triFrom('st1b', addPt(stemAnchor, { x: 0, y: -2 * H }), 60),
        triFrom('st2a', { x: stemAnchor.x + 0.14, y: stemAnchor.y - 2 * H }, 240),
        triFrom('st2b', { x: stemAnchor.x + 0.14, y: stemAnchor.y - 4 * H }, 60),
        triFrom('st3a', { x: stemAnchor.x - 0.08, y: stemAnchor.y - 4 * H }, 240),
        triFrom('st3b', { x: stemAnchor.x - 0.08, y: stemAnchor.y - 6 * H }, 60),
        triFrom('st4a', { x: stemAnchor.x + 0.1, y: stemAnchor.y - 6 * H }, 240),
        triFrom('st4b', { x: stemAnchor.x + 0.1, y: stemAnchor.y - 8 * H }, 60),
        triFrom('lfL1', { x: stemAnchor.x - 0.65, y: stemAnchor.y - 5.2 * H }, 120),
        triFrom('lfL2', { x: stemAnchor.x - 0.65 - 1.5, y: stemAnchor.y - 5.2 * H + H }, 300),
        triFrom('lfR1', { x: stemAnchor.x + 0.65, y: stemAnchor.y - 5.2 * H }, 0),
        triFrom('lfR2', { x: stemAnchor.x + 0.65 + 1.5, y: stemAnchor.y - 5.2 * H + H }, 180),
        rhombFrom('g1', { x: stemAnchor.x - 2.6, y: stemAnchor.y - 8 * H - 0.55 }, 0, 30),
        rhombFrom('g2', { x: stemAnchor.x - 1.3, y: stemAnchor.y - 8 * H - 0.55 }, 0, 30),
        rhombFrom('g3', { x: stemAnchor.x + 0.05, y: stemAnchor.y - 8 * H - 0.55 }, 0, 30),
        rhombFrom('g4', { x: stemAnchor.x + 1.35, y: stemAnchor.y - 8 * H - 0.55 }, 0, 30),
      ];
    })(),
  },

  // 20. Giant Turtle (1660b394651661cc818bf2b06bbc5e31.jpg) — 27 pcs, Lv 4
  {
    id: 'p-mosaic-turtle',
    category: 'animals',
    categories: ['animals', 'sea'],
    rating: 4,
    en: 'giant turtle',
    enArticle: 'the',
    es: 'tortuga gigante',
    esArticle: 'la',
    keywords: ['turtle', 'tortoise', 'tortuga', 'shell', 'caparazón'],
    preferredOrientation: 'landscape',
    recipe: [
      trapUp('shCB', 0, 0),
      trapDown('shCT', 0, 1),
      attach('shL', 'trap', 'shCB', 3, 2),
      attach('shR', 'trap', 'shCB', 1, 2),
      sq('b1', -1.5, -0.5),
      sq('b2', -0.5, -0.5),
      sq('b3', 0.5, -0.5),
      sq('b4', 1.5, -0.5),
      tri('h0a', -7, 0),
      tri('h0b', -6, 0),
      tri('h0c', -5, 0),
      tri('h0d', -4, 0),
      tri('h1a', -8, 1),
      tri('h1b', -7, 1),
      tri('h1c', -6, 1),
      tri('h1d', -5, 1),
      tri('h1e', -4, 1),
      tri('h2a', -7, 2),
      tri('h2b', -6, 2),
      tri('h2c', -5, 2),
      triFrom('fL1', { x: -2.0, y: -1 - H }, 0),
      triFrom('fL2', { x: -1.5, y: -1 }, 300),
      triFrom('fL3', { x: -1.0, y: -1 - H }, 0),
      triFrom('fR1', { x: 0.0, y: -1 - H }, 0),
      triFrom('fR2', { x: 0.5, y: -1 }, 300),
      triFrom('fR3', { x: 1.0, y: -1 - H }, 0),
      triFrom('tail', { x: 2.0, y: -1 }, 30),
    ],
  },

  // 21. Space Rocket (2346f585ed96bd51d107ca9e358a4612.jpg) — 13 pcs, Lv 3
  {
    id: 'p-diagonal-rocket',
    category: 'vehicles',
    categories: ['vehicles', 'sky'],
    rating: 3,
    en: 'space rocket',
    enArticle: 'the',
    es: 'cohete espacial',
    esArticle: 'el',
    keywords: ['rocket', 'cohete', 'space', 'espacio', 'launch'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const core = hexL('core', 0, 0);
      const tM1 = attach('tM1', 'trap', 'core', 0, 1);
      const tM2 = attach('tM2', 'trap', 'core', 5, 3);
      return [
        core,
        attach('tU1', 'trap', 'core', 3, 1),
        attach('tU2', 'trap', 'core', 2, 3),
        rhombFrom('nose', { x: 1, y: 2 * H }, 0, 120),
        tM1,
        tM2,
        tileAt('tB1', 'trap', -0.75, -4.5 * H, 120),
        tileAt('tB2', 'trap', -1.5, -3.5 * H, 240),
        rhombFrom('finL', { x: -2.0, y: -2 * H }, 180, 240),
        rhombFrom('finR', { x: 0.0, y: -2 * H }, 300, 360),
        rhombFrom('fl1', { x: -2.5, y: -4 * H - 0.12 }, 210, 240),
        rhombFrom('fl2', { x: -1.85, y: -4.5 * H - 0.12 }, 210, 240),
        rhombFrom('fl3', { x: -1.2, y: -5 * H - 0.12 }, 210, 240),
      ];
    })(),
  },

  // 22. Pineapple (4269d39b2e18ec67dc0186c9136d5b20.jpg) — 27 pcs, Lv 4
  {
    id: 'p-pineapple',
    category: 'foods',
    categories: ['foods', 'plants'],
    rating: 4,
    en: 'pineapple',
    enArticle: 'the',
    es: 'piña',
    esArticle: 'la',
    keywords: ['fruit', 'fruta', 'tropical', 'piña'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('c1', 'wide', 0, 1, 0),
      tileAt('c2', 'wide', 0, 0, 0),
      tileAt('c3', 'wide', 0, -1, 0),
      triFrom('inL1', { x: -H, y: 0 }, 30),
      triFrom('inL2', { x: -H, y: -1 }, 30),
      triFrom('inR1', { x: 0, y: 0.5 }, 330),
      triFrom('inR2', { x: 0, y: -0.5 }, 330),
      sq('sqL1', -H - 0.5, 0.5),
      sq('sqL2', -H - 0.5, -0.5),
      sq('sqR1', H + 0.5, 0.5),
      sq('sqR2', H + 0.5, -0.5),
      rhombFrom('sqTR', { x: 0, y: 1.5 }, 330, 60),
      rhombFrom('sqTL', { x: 0, y: 1.5 }, 120, 210),
      rhombFrom('sqBR', { x: 0, y: -1.5 }, 300, 30),
      rhombFrom('sqBL', { x: 0, y: -1.5 }, 150, 240),
      triFrom('tTop', { x: 0, y: 1.5 }, 60),
      triFrom('tBot', { x: 0, y: -1.5 }, 240),
      triFrom('tUR', { x: H, y: 1 }, 0),
      triFrom('tUL', { x: -H, y: 1 }, 120),
      triFrom('tLR', { x: H, y: -1 }, 300),
      triFrom('tLL', { x: -H, y: -1 }, 180),
      ...[0, 30, 60, 90, 120, 150].map((a, idx) =>
        rhombFrom(`cr${idx}`, { x: 0, y: 1.5 + H }, a, a + 30)
      ),
    ],
  },

  // 23. Lowercase Letter p (4269d39b2e18ec67dc0186c9136d5b20_2.jpg) — 10 pcs, Lv 2
  {
    id: 'p-letter-p',
    category: 'abc',
    rating: 2,
    en: 'letter p',
    enArticle: 'the',
    es: 'letra p',
    esArticle: 'la',
    keywords: ['p', 'letter p', 'letra p', 'lowercase', 'abc', 'alphabet'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('s0', 0, 0),
      sq('s1', 0, 1),
      sq('s2', 0, 2),
      sq('s3', 0, 3),
      sq('s4', 0, 4),
      sq('s5', 0, 5),
      rhombFrom('bTop', { x: 0.5, y: 4.5 }, 0, 60),
      attach('rTop', 'trap', 'bTop', 1, 1),
      attach('rBot', 'trap', 'rTop', 3, 1),
      attach('bBot', 'wide', 'rBot', 2, 1),
    ],
  },

  // 24. Camel (4647f3984823d844f91c4e6e773b6f31.jpg) — 14 pcs, Lv 3
  {
    id: 'p-camel',
    category: 'animals',
    rating: 3,
    en: 'camel',
    enArticle: 'the',
    es: 'camello',
    esArticle: 'el',
    keywords: ['desert', 'desierto', 'dromedary', 'animal'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('bL', 0, 0),
      hexL('bR', 4, 0),
      tri('midT', 2, 0),
      tri('midB', 2, -1),
      trapUp('hump', 2, 1),
      tri('tail', 6, 0),
      sq('legL1', 0, -H - 0.5),
      sq('legL2', 0, -H - 1.5),
      sq('legR1', 2, -H - 0.5),
      sq('legR2', 2, -H - 1.5),
      rhombFrom('neck1', { x: -1, y: 0 }, 60, 90),
      rhombFrom('neck2', { x: -0.5, y: H + 1 }, 120, 240),
      triFrom('throat', { x: -2.0, y: 2 * H + 1 }, 300),
      tileAt('head', 'trap', -2.0, 2.5 * H + 1, 0),
    ],
  },

  // 25. Turkey (269553e4a887222f5442d5babcb85114.jpg) — 19 pcs, Lv 3
  {
    id: 'p-turkey',
    category: 'animals',
    rating: 3,
    en: 'turkey',
    enArticle: 'the',
    es: 'pavo',
    esArticle: 'el',
    keywords: ['bird', 'feathers', 'plumas', 'thanksgiving', 'animal'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('core', 0, 0),
      ...radial6(trapDown('ring', 0, 1)),
      rhombFrom('footL', { x: -1, y: -2 * H }, 0, 300),
      rhombFrom('footR', { x: 0, y: -2 * H }, 0, 300),
      ...[80, 110, 140, 170, 200].map((a, idx) =>
        rhombFrom(`tail${idx}`, { x: -1.5, y: H }, a, a + 30)
      ),
      rhombFrom('neck1', { x: 2, y: 0 }, 60, 120),
      rhombFrom('neck2', { x: 2.5, y: H }, 60, 120),
      rhombFrom('head', { x: 2.5, y: 3 * H }, 0, 300),
      triFrom('beak', { x: 3, y: 2 * H }, 300),
      rhombFrom('wattle', { x: 3, y: 2 * H }, 240, 270),
    ],
  },

  // 26. Ship (9013e56a271d7be6cd92671e560a5472.jpg) — 24 pcs, Lv 4
  {
    id: 'p-ship',
    category: 'vehicles',
    categories: ['vehicles', 'sea'],
    rating: 4,
    en: 'ship',
    enArticle: 'the',
    es: 'barco',
    esArticle: 'el',
    keywords: ['boat', 'sailboat', 'velero', 'mar', 'sea'],
    preferredOrientation: 'landscape',
    recipe: [
      trapDown('h_m1_0', 0, -1),
      trapUp('h_m1_L1', -3, -1),
      trapDown('h_m1_L2', -6, -1),
      trapUp('h_m1_R1', 3, -1),
      trapDown('h_m1_R2', 6, -1),
      trapUp('h_0_0', 0, 0),
      trapDown('h_0_L1', -3, 0),
      tri('h_0_Lt', -5, 0),
      trapDown('h_0_L2', -7, 0),
      trapDown('h_0_R1', 3, 0),
      tri('h_0_Rt', 5, 0),
      trapDown('h_0_R2', 7, 0),
      trapDown('h_1_L', -8, 1),
      tri('h_1_Lt', -6, 1),
      trapDown('h_1_R', 8, 1),
      tri('h_1_Rt', 6, 1),
      sq('m0', 0, H + 0.5),
      sq('m1', 0, H + 1.5),
      sq('m2', 0, H + 2.5),
      sq('m3', 0, H + 3.5),
      rhombFrom('sail1', { x: -0.5, y: H + 4.15 }, 240, 270),
      rhombFrom('sail2', { x: -1.0, y: 4.15 }, 240, 270),
      rhombFrom('sail3', { x: -1.5, y: 4.15 - H }, 240, 270),
      rhombFrom('sail4', { x: -0.5, y: H + 0.12 }, 155, 185),
    ],
  },

  // 27. Pincher Crab (648037d9d4e64203b64f5884a5f4a667.jpg) — 20 pcs, Lv 3
  {
    id: 'p-pincher-crab',
    category: 'sea',
    categories: ['sea', 'animals'],
    rating: 3,
    en: 'pincher crab',
    enArticle: 'the',
    es: 'cangrejo tenaza',
    esArticle: 'el',
    keywords: ['crab', 'cangrejo', 'beach', 'playa', 'sea', 'mar'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const clawTip = addPt({ x: -2.0, y: 0 }, addPt(unitVec(120), unitVec(150)));
      return [
        hexL('bL', -2, 0),
        hexL('bR', 2, 0),
        tri('midT', 0, 0),
        tri('midB', 0, -1),
        ...sym(rhombFrom('arm1', { x: -1.5, y: -H }, 120, 150)),
        ...sym(rhombFrom('arm2', { x: -2.0, y: 0 }, 120, 150)),
        ...sym(rhombFrom('leg1', { x: -1.5, y: -H }, 150, 180)),
        ...sym(rhombFrom('leg2', { x: -1.5, y: -H }, 300, 330)),
        ...sym(rhombFrom('leg3', { x: -2.5 - H, y: -H + 0.5 }, 270, 300)),
        ...sym(rhombFrom('leg4', { x: -2.5 - H + 0.5, y: -2 * H + 0.5 }, 270, 300)),
        ...sym(tileAt('claw1', 'trap', clawTip.x - 0.65, clawTip.y + 1.05, 90)),
        ...sym(tileAt('claw2', 'trap', clawTip.x + 1.05, clawTip.y + 0.95, 240)),
      ];
    })(),
  },
  // ── Batch 2 Pinterest Collection (Zero-Overlap Verified) ────────────
  {
    id: 'p-pitcher',
    category: 'home',
    rating: 3,
    en: 'pitcher',
    enArticle: 'a pitcher',
    es: 'jarra',
    esArticle: 'una jarra',
    keywords: ['jarra', 'pitcher', 'jug', 'vasija', 'kitchen'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const ph1 = { x: 1, y: 2 * H + 1 };
      const ph2 = { x: 2, y: 2 * H + 1 };
      const ph3 = addPt(ph2, addPt(unitVec(300), unitVec(330)));
      return [
        hexL('core', 0, 0),
        ...radial6(trapDown('ring', 0, 1)),
        tri('baseL', -2, -3),
        tri('baseC', 0, -3),
        tri('baseR', 2, -3),
        tri('baseDL', -1, -3),
        tri('baseDR', 1, -3),
        sq('neckL', -0.5, 2 * H + 0.5),
        sq('neckR', 0.5, 2 * H + 0.5),
        triFrom('spoutT', { x: -1, y: 2 * H + 1 }, 90),
        rhombFrom('spout', { x: -1, y: 2 * H + 1 }, 150, 180),
        rhombFrom('h1', ph1, 0, 30),
        rhombFrom('h2', ph2, 300, 330),
        rhombFrom('h3', ph3, 210, 240),
      ];
    })(),
  },
  {
    id: 'p-patterned-pitcher',
    category: 'home',
    rating: 4,
    en: 'patterned jug',
    enArticle: 'a patterned jug',
    es: 'jarra decorada',
    esArticle: 'una jarra decorada',
    keywords: ['jarra', 'jug', 'pitcher', 'vase', 'decorada'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const ppH1 = { x: 1, y: 2 * H + 1 };
      const ppH2 = { x: 2, y: 2 * H + 1 };
      const ppH3 = addPt(ppH2, addPt(unitVec(300), unitVec(330)));
      return [
        tri('baseL', -2, -3),
        tri('baseDL', -1, -3),
        tri('baseC', 0, -3),
        tri('baseDR', 1, -3),
        tri('baseR', 2, -3),
        tileAt('bBL', 'trap', -1, -1.5 * H, 180),
        tileAt('bBR', 'trap', 1, -1.5 * H, 180),
        tileAt('bBC', 'tri', 0, -1 * H - (2 * H) / 3, 0),
        wideV('mC', 0, 0),
        tri('mL1t', -2, 0),
        tri('mL1b', -2, -1),
        tri('mR1t', 2, 0),
        tri('mR1b', 2, -1),
        wideV('mL2', -3, 0),
        wideV('mR2', 3, 0),
        tileAt('bTL', 'trap', -1, 1.5 * H, 0),
        tileAt('bTR', 'trap', 1, 1.5 * H, 0),
        tileAt('bTC', 'tri', 0, H + (2 * H) / 3, 180),
        sq('neckL', -0.5, 2 * H + 0.5),
        sq('neckR', 0.5, 2 * H + 0.5),
        triFrom('spoutT', { x: -1, y: 2 * H + 1 }, 90),
        rhombFrom('spout', { x: -1, y: 2 * H + 1 }, 150, 180),
        rhombFrom('h1', ppH1, 0, 30),
        rhombFrom('h2', ppH2, 300, 330),
        rhombFrom('h3', ppH3, 210, 240),
      ];
    })(),
  },
  {
    id: 'p-pine-tree',
    category: 'plants',
    categories: ['plants', 'mountain'],
    rating: 4,
    en: 'pine tree',
    enArticle: 'a pine tree',
    es: 'pino',
    esArticle: 'un pino',
    keywords: ['pino', 'pine tree', 'arbol', 'evergreen', 'holiday'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('trL', -0.5, -0.5),
      sq('trR', 0.5, -0.5),
      trapUp('t1L', -3, 1),
      trapDown('t1C', 0, 1),
      trapUp('t1R', 3, 1),
      ...[-3, -2, -1, 0, 1, 2, 3].map((u) => tri('g1_' + u, u, 2)),
      tileAt('t2L', 'trap', -1, 3.5 * H, 0),
      tileAt('t2R', 'trap', 1, 3.5 * H, 0),
      tileAt('g2C', 'tri', 0, 3 * H + (2 * H) / 3, 180),
      ...[-2, -1, 0, 1, 2].map((u) =>
        tileAt('g2_' + u, 'tri', u * 0.5, 4 * H + ((u + 10) % 2 === 1 ? H / 3 : (2 * H) / 3), (u + 10) % 2 === 1 ? 0 : 180),
      ),
      tileAt('g3L', 'tri', -1, 5 * H + H / 3, 0),
      tileAt('t3C', 'trap', 0, 5.5 * H, 180),
      tileAt('g3R', 'tri', 1, 5 * H + H / 3, 0),
      tileAt('g3a', 'tri', -0.5, 6 * H + H / 3, 0),
      tileAt('g3b', 'tri', 0, 6 * H + (2 * H) / 3, 180),
      tileAt('g3c', 'tri', 0.5, 6 * H + H / 3, 0),
      tileAt('t4', 'trap', 0, 7.5 * H, 0),
      tileAt('g4', 'tri', 0, 8 * H + H / 3, 0),
    ],
  },
  {
    id: 'p-nest',
    category: 'animals',
    categories: ['animals', 'sky', 'plants'],
    rating: 2,
    en: 'bird nest',
    enArticle: 'a bird nest',
    es: 'nido',
    esArticle: 'un nido',
    keywords: ['nido', 'nest', 'chicks', 'pollitos', 'birds'],
    preferredOrientation: 'landscape',
    recipe: [
      trapDown('nBL', -2, -1),
      tri('nBC', 0, -1),
      trapDown('nBR', 2, -1),
      trapDown('nTL', -3, 0),
      trapUp('nTC', 0, 0),
      trapDown('nTR', 3, 0),
      tileAt('c1b', 'hex', -1.5, 2 * H, 0),
      tileAt('c1h', 'hex', -1.0, 4 * H, 0),
      tileAt('c1bk', 'tri', 0, 3 * H + H / 3, 0),
      tileAt('c2b', 'hex', 1.5, 2 * H, 0),
      tileAt('c2h', 'hex', 2.0, 4 * H, 0),
      tileAt('c2bk', 'tri', 3.0, 3 * H + H / 3, 0),
    ],
  },
  {
    id: 'p-big-owl',
    category: 'animals',
    categories: ['animals', 'sky'],
    rating: 5,
    en: 'horned owl',
    enArticle: 'a horned owl',
    es: 'búho real',
    esArticle: 'un búho real',
    keywords: ['buho', 'owl', 'lechuza', 'bird', 'mosaic'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('bC', 0, 0),
      hexL('bT', 0, 2),
      hexL('bB', 0, -2),
      hexL('bL', -3, 1),
      hexL('bR', 3, 1),
      tri('bkB', 0, 3),
      wideV('bkL', -1, 4),
      wideV('bkR', 1, 4),
      tri('bkT', 0, 4),
      hexL('eyeL', -4, 4),
      hexL('eyeR', 4, 4),
      trapDown('hdT', 0, 6),
      trapUp('hdB', 0, 5),
      attach('hdTL', 'trap', 'eyeL', 3, 2),
      attach('hdBL', 'trap', 'eyeL', 4, 2),
      attach('hdLL', 'trap', 'eyeL', 5, 2),
      attach('hdTR', 'trap', 'eyeR', 3, 2),
      attach('hdBR', 'trap', 'eyeR', 2, 2),
      attach('hdRR', 'trap', 'eyeR', 1, 2),
      attach('wgTL', 'trap', 'bL', 4, 2),
      attach('wgBL', 'trap', 'bL', 5, 2),
      attach('wgL2', 'trap', 'wgBL', 0, 2),
      attach('wgTR', 'trap', 'bR', 2, 2),
      attach('wgBR', 'trap', 'bR', 1, 2),
      attach('wgR2', 'trap', 'wgBR', 0, 2),
      ...sym(rhombFrom('ft1', { x: 0.5, y: -3 * H }, 0, 60)),
      ...sym(rhombFrom('ft2', { x: 0.5, y: -3 * H }, 240, 300)),
      ...sym(rhombFrom('ear', { x: 1.5, y: 7 * H }, 0, 30)),
      ...sym(rhombFrom('cl1', { x: 3.0, y: -2 * H }, 210, 240)),
      ...sym(rhombFrom('cl2', { x: 3.0, y: -2 * H }, 240, 270)),
      ...sym(rhombFrom('cl3', { x: 3.0, y: -2 * H }, 270, 300)),
    ],
  },
  {
    id: 'p-caterpillar',
    category: 'animals',
    categories: ['animals', 'plants'],
    rating: 2,
    en: 'caterpillar',
    enArticle: 'a caterpillar',
    es: 'oruga',
    esArticle: 'una oruga',
    keywords: ['oruga', 'caterpillar', 'gusano', 'bug'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('seg1', 'hex', 0, -2, 30),
      tileAt('seg2', 'hex', 0, 0, 30),
      tileAt('seg3', 'hex', 0, 2, 30),
      triFrom('t1', { x: H, y: -2.5 }, 30),
      triFrom('t2', { x: H, y: -0.5 }, 30),
      triFrom('t3', { x: H, y: 1.5 }, 30),
      rhombFrom('j0', { x: 0, y: -3 }, 330, 390),
      rhombFrom('j1', { x: 0, y: -1 }, 330, 390),
      rhombFrom('j2', { x: 0, y: 1 }, 330, 390),
      rhombFrom('j3', { x: 0, y: 3 }, 330, 390),
      tileAt('hdL', 'trap', -H / 2, 4, 90),
      tileAt('hdR', 'trap', H / 2, 4, 270),
      rhombFrom('ant1', { x: -H, y: 4 }, 150, 180),
      rhombFrom('ant2', { x: -H, y: 4 }, 180, 210),
    ],
  },
  {
    id: 'p-insect',
    category: 'animals',
    categories: ['animals', 'sky'],
    rating: 2,
    en: 'bumblebee',
    enArticle: 'a bumblebee',
    es: 'abejorro',
    esArticle: 'un abejorro',
    keywords: ['abeja', 'abejorro', 'bee', 'insect', 'bug'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('head', 0, 2 * H + 0.5),
      ...sym(rhombFrom('ant', { x: 0, y: 2 * H + 1 }, 60, 90)),
      tileAt('thorax', 'trap', 0, 1.5 * H, 0),
      sq('abL', -0.5, H - 0.5),
      sq('abR', 0.5, H - 0.5),
      tileAt('tail', 'trap', 0, H - 1 - H / 2, 180),
      tileAt('sting', 'tri', 0, -1 - H / 3, 180),
      ...sym(tileAt('wing', 'hex', 1.5, 2 * H, 0)),
      ...sym(rhombFrom('leg', { x: 1, y: H }, 270, 300)),
    ],
  },
  {
    id: 'p-helicopter',
    category: 'vehicles',
    categories: ['vehicles', 'sky'],
    rating: 4,
    en: 'helicopter',
    enArticle: 'a helicopter',
    es: 'helicóptero',
    esArticle: 'un helicóptero',
    keywords: ['helicoptero', 'helicopter', 'chopper', 'fly'],
    preferredOrientation: 'landscape',
    recipe: [
      trapDown('cBL', -2, -1),
      trapUp('cBR', 1, -1),
      trapUp('cML', -2, 0),
      trapDown('cMR', 1, 0),
      wideR('wind', -2, 1),
      trapUp('cTop', 1, 1),
      tri('mast', 1, 2),
      tri('boomB', 3, -1),
      wideR('boom1', 3, 0),
      wideR('boom2', 5, 0),
      tri('boomT1', 7, 0),
      tri('boomT2', 8, 0),
      rhombFrom('rL1', { x: 0.5, y: 3 * H }, 150, 180),
      rhombFrom('rL2', { x: -0.5, y: 3 * H }, 150, 180),
      rhombFrom('rL3', { x: -1.5, y: 3 * H }, 150, 180),
      rhombFrom('rR1', { x: 0.5, y: 3 * H }, 330, 360),
      rhombFrom('rR2', { x: 1.5, y: 3 * H }, 330, 360),
      rhombFrom('rR3', { x: 2.5, y: 3 * H }, 330, 360),
      rhombFrom('tr0', { x: 4.5, y: H }, 60, 90),
      rhombFrom('tr1', { x: 4.5, y: H }, 150, 180),
      rhombFrom('tr2', { x: 4.5, y: H }, 240, 270),
      rhombFrom('tr3', { x: 4.5, y: H }, 330, 360),
      rhombFrom('skL', { x: 0, y: -H }, 180, 210),
      rhombFrom('skR', { x: 0, y: -H }, 330, 360),
    ],
  },
  {
    id: 'p-spider',
    category: 'animals',
    rating: 5,
    en: 'spider',
    enArticle: 'a spider',
    es: 'araña',
    esArticle: 'una araña',
    keywords: ['arana', 'spider', 'arachnid', 'halloween'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('core', 0, 0),
      ...radial6(trapDown('ring', 0, 1)),
      hexL('head', 0, 3),
      ...sym(rhombFrom('l1a', { x: 1.0, y: 2 * H }, 30, 60)),
      ...sym(rhombFrom('l1b', addPt({ x: 1.0, y: 2 * H }, unitVec(30)), 30, 60)),
      ...sym(rhombFrom('l1c', addPt({ x: 1.0, y: 2 * H }, { x: 2 * H, y: 1 }), 30, 60)),
      ...sym(rhombFrom('l2a', { x: 1.5, y: H }, 0, 30)),
      ...sym(rhombFrom('l2b', addPt({ x: 1.5, y: H }, unitVec(30)), 0, 30)),
      ...sym(rhombFrom('l2c', addPt({ x: 1.5, y: H }, { x: 2 * H, y: 1 }), 0, 30)),
      ...sym(rhombFrom('l3a', { x: 2.0, y: 0 }, 330, 360)),
      ...sym(rhombFrom('l3b', addPt({ x: 2.0, y: 0 }, unitVec(0)), 330, 360)),
      ...sym(rhombFrom('l3c', addPt({ x: 2.0, y: 0 }, { x: 2, y: 0 }), 330, 360)),
      ...sym(rhombFrom('l4a', { x: 1.5, y: -H }, 300, 330)),
      ...sym(rhombFrom('l4b', addPt({ x: 1.5, y: -H }, unitVec(330)), 300, 330)),
      ...sym(rhombFrom('l4c', addPt({ x: 1.5, y: -H }, { x: 2 * H, y: -1 }), 300, 330)),
    ],
  },
  {
    id: 'p-sitting-cat',
    category: 'animals',
    categories: ['animals', 'home'],
    rating: 1,
    en: 'kitty',
    enArticle: 'a kitty',
    es: 'gatito',
    esArticle: 'un gatito',
    keywords: ['gato', 'gatito', 'cat', 'kitty', 'pet'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      hexL('head', -3, 1),
      tri('earL', -4, 2),
      tri('earR', -2, 2),
      wideL('tail', 3, 0),
      attach('legL', 'trap', 'body', 5, 2),
      attach('legR', 'trap', 'body', 1, 2),
    ],
  },
  {
    id: 'p-sitting-dog',
    category: 'animals',
    categories: ['animals', 'home'],
    rating: 2,
    en: 'puppy',
    enArticle: 'a puppy',
    es: 'perrito',
    esArticle: 'un perrito',
    keywords: ['perro', 'perrito', 'dog', 'puppy', 'pet'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('bL', -0.5, 0.5),
      sq('bR', 0.5, 0.5),
      tileAt('head', 'hex', 0.5, 1 + H, 0),
      triFrom('earL', { x: 0, y: 1 + 2 * H }, 180),
      triFrom('earR', { x: 1, y: 1 + 2 * H }, 300),
      rhombFrom('tail', { x: -1, y: 0 }, 90, 120),
      rhombFrom('legL', { x: 0, y: 0 }, 180, 240),
      rhombFrom('legR', { x: 0, y: 0 }, 300, 360),
      rhombFrom('pawL', { x: -1.5, y: -H }, 330, 360),
      rhombFrom('pawR', { x: 0.5, y: -H }, 330, 360),
    ],
  },
  {
    id: 'p-reindeer',
    category: 'animals',
    categories: ['animals', 'mountain'],
    rating: 3,
    en: 'reindeer',
    enArticle: 'a reindeer',
    es: 'reno',
    esArticle: 'un reno',
    keywords: ['reno', 'reindeer', 'rudolph', 'ciervo', 'antlers'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const antLBase = { x: 1.5, y: 4 * H };
      const antLTip = addPt(antLBase, addPt(unitVec(90), unitVec(120)));
      const antRBase = { x: 2.5, y: 4 * H };
      const antRTip = addPt(antRBase, addPt(unitVec(60), unitVec(90)));
      return [
        hexL('mid', 0, 0),
        wideR('rumpT', -3, 0),
        wideL('rumpB', -3, -1),
        trapDown('chT', 3, 0),
        trapUp('chB', 3, -1),
        tileAt('sh', 'wide', 2.5, 0, 90),
        tileAt('legB', 'trap', -1.375, -1.75 * H, 60),
        tileAt('legF', 'trap', 0.875, -1.75 * H, 60),
        rhombFrom('tail', { x: -2.0, y: H }, 180, 210),
        tri('neck', 3, 1),
        hexL('head', 5, 3),
        rhombFrom('antL1', antLBase, 90, 120),
        rhombFrom('antL2', antLTip, 60, 90),
        rhombFrom('antL3', antLTip, 120, 150),
        rhombFrom('antR1', antRBase, 60, 90),
        rhombFrom('antR2', antRTip, 60, 90),
        rhombFrom('antR3', antRTip, 120, 150),
      ];
    })(),
  },
  {
    id: 'p-counting-1',
    category: 'numbers',
    rating: 3,
    en: 'counting 1',
    enArticle: 'counting 1',
    es: 'contar 1',
    esArticle: 'contar 1',
    keywords: ['one', 'uno', 'counting', 'contar', '1', 'number'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('cnt1', -6, 2),
      sq('b1', -1, 0.5),
      sq('b2', 0, 0.5),
      sq('b3', 1, 0.5),
      triFrom('tB', { x: -0.5, y: 1 }, 0),
      rhombFrom('spL1', { x: -0.5, y: 1 }, 60, 90),
      rhombFrom('spL2', { x: -0.5, y: 2 }, 60, 90),
      rhombFrom('spL3', { x: -0.5, y: 3 }, 60, 90),
      rhombFrom('spR1', { x: 0.5, y: 1 }, 90, 120),
      rhombFrom('spR2', { x: 0.5, y: 2 }, 90, 120),
      rhombFrom('spR3', { x: 0.5, y: 3 }, 90, 120),
      rhombFrom('spR4', { x: 0.5, y: 4 }, 90, 120),
      triFrom('tTop', { x: 0, y: 5 + H }, 210),
      tileAt(
        'arm1',
        'square',
        -H / 2 + 0.5 * Math.cos((240 * Math.PI) / 180),
        4.25 + H + 0.5 * Math.sin((240 * Math.PI) / 180),
        60,
      ),
      tileAt(
        'arm2',
        'square',
        -H / 2 + 1.5 * Math.cos((240 * Math.PI) / 180),
        4.25 + H + 1.5 * Math.sin((240 * Math.PI) / 180),
        60,
      ),
      wideR('botRh', 0, -2),
    ],
  },
  {
    id: 'p-counting-3',
    category: 'numbers',
    rating: 3,
    en: 'counting 3',
    enArticle: 'counting 3',
    es: 'contar 3',
    esArticle: 'contar 3',
    keywords: ['three', 'tres', 'counting', 'contar', '3', 'number'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('h1', -8, 3),
      hexL('h2', -8, 0),
      hexL('h3', -8, -3),
      sq('cSq', -0.5, 0),
      triFrom('cTriL', { x: -1, y: -0.5 }, 90),
      tileAt('cTrapR', 'trap', H / 2, 0, 90),
      triFrom('cTriRT', { x: H, y: 0 }, 30),
      triFrom('cTriRB', { x: H, y: -1 }, 30),
      tileAt('u1', 'trap', 1.5 * H, 1.5, 90),
      tileAt('u2', 'trap', 1.5 * H * 0.5, 1.5 + 1.5 * H * H, 150),
      tileAt('u3', 'trap', -1.5 * H * 0.5, 1.5 + 1.5 * H * H, 210),
      triFrom('uCap', { x: -2 * H, y: 2.5 }, 270),
      tileAt('d1', 'trap', 1.5 * H, -1.5, 90),
      tileAt('d2', 'trap', 1.5 * H * 0.5, -1.5 - 1.5 * H * H, 30),
      tileAt('d3', 'trap', -1.5 * H * 0.5, -1.5 - 1.5 * H * H, 330),
      triFrom('dCap', { x: -2 * H, y: -1.5 }, 270),
      wideV('b1', -2, -5),
      wideR('b2', -4, -7),
      wideL('b3', 0, -7),
    ],
  },
  {
    id: 'p-counting-5',
    category: 'numbers',
    rating: 4,
    en: 'counting 5',
    enArticle: 'counting 5',
    es: 'contar 5',
    esArticle: 'contar 5',
    keywords: ['five', 'cinco', 'counting', 'contar', '5', 'number'],
    preferredOrientation: 'landscape',
    recipe: [
      ...[6, 3, 0, -3, -6].map((r, i) => hexL('h' + i, 8, r)),
      ...[0, 1, 2, 3, 4].map((i) => {
        const a = 270 + i * 72;
        return rhombFrom('fl' + i, { x: 0, y: -4.5 }, a, a + 60);
      }),
      ...radial6(trapDown('ring', 0, 1)).filter((_, idx) => idx !== 1),
      rhombFrom('barL', { x: -2, y: 2 * H }, 300, 360),
      sq('s1', -1.5, 2 * H + 0.5),
      sq('s2', -1.5, 2 * H + 1.5),
      sq('s3', -1.5, 2 * H + 2.5),
      sq('s4', -0.5, 2 * H + 2.5),
      sq('s5', 0.5, 2 * H + 2.5),
      sq('s6', 1.5, 2 * H + 2.5),
    ],
  },
  // ── Batch 3 Pinterest Collection (Nature, Wood Blocks, Easter & Safari) ──
  {
    id: 'p-pear',
    category: 'foods',
    categories: ['foods', 'plants'],
    rating: 2,
    en: 'pear',
    enArticle: 'a pear',
    es: 'pera',
    esArticle: 'una pera',
    keywords: ['pera', 'pear', 'fruit', 'fruta', 'nature'],
    preferredOrientation: 'landscape',
    recipe: [
      triFrom('bL', { x: -1.5, y: 0 }, 300),
      tileAt('bC', 'trap', 0, -H / 2, 0),
      triFrom('bR', { x: 0.5, y: 0 }, 300),
      sq('sL', -1, 0.5),
      sq('sC', 0, 0.5),
      sq('sR', 1, 0.5),
      tileAt('body', 'hex', 0, 1 + H, 0),
      triFrom('sdL', { x: -1.5, y: 1 }, 0),
      triFrom('sdR', { x: 0.5, y: 1 }, 0),
      rhombFrom('stem', { x: 0, y: 1 + 2 * H }, 90, 120),
      rhombFrom('leaf', { x: 0, y: 1 + 2 * H }, 0, 60),
    ],
  },
  {
    id: 'p-mushroom',
    category: 'plants',
    categories: ['plants', 'foods'],
    rating: 2,
    en: 'mushroom',
    enArticle: 'a mushroom',
    es: 'hongo',
    esArticle: 'un hongo',
    keywords: ['hongo', 'seta', 'mushroom', 'toadstool', 'forest'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('stBL', -0.5, -1.5),
      sq('stBR', 0.5, -1.5),
      sq('stTL', -0.5, -0.5),
      sq('stTR', 0.5, -0.5),
      tileAt('hL', 'hex', -1, H, 0),
      tileAt('hR', 'hex', 1, H, 0),
      triFrom('midB', { x: -0.5, y: 0 }, 0),
      rhombFrom('midT', { x: 0, y: H }, 60, 120),
      rhombFrom('wL', { x: -2, y: H }, 60, 120),
      rhombFrom('wR', { x: 2, y: H }, 60, 120),
      tileAt('topL', 'trap', -1, 2.5 * H, 180),
      tileAt('topR', 'trap', 1, 2.5 * H, 180),
      attach('rimL', 'trap', 'hL', 5, 2),
      attach('rimR', 'trap', 'hR', 1, 2),
    ],
  },
  {
    id: 'p-mountain-peaks',
    category: 'mountain',
    rating: 3,
    en: 'mountain peaks',
    enArticle: 'mountain peaks',
    es: 'cumbres',
    esArticle: 'unas cumbres',
    keywords: ['montana', 'cumbres', 'mountain', 'peaks', 'range'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('hL', 'hex', -1, H, 0),
      tileAt('hR', 'hex', 1, H, 0),
      triFrom('midB', { x: -0.5, y: 0 }, 0),
      triFrom('midM', { x: -0.5, y: 2 * H }, 300),
      tileAt('hTop', 'hex', 0, 3 * H, 0),
      triFrom('peakC', { x: -0.5, y: 4 * H }, 0),
      triFrom('gL1', { x: -2.5, y: 0 }, 0),
      triFrom('gR1', { x: 1.5, y: 0 }, 0),
      rhombFrom('bL1', { x: -3.5, y: 0 }, 0, 60),
      rhombFrom('bR1', { x: 3.5, y: 0 }, 120, 180),
      rhombFrom('bL2', { x: -3, y: H }, 0, 60),
      rhombFrom('bR2', { x: 3, y: H }, 120, 180),
      tileAt('pkLT', 'trap', -1.5, 2.5 * H, 0),
      tileAt('pkRT', 'trap', 1.5, 2.5 * H, 0),
      triFrom('pkL', { x: -2, y: 3 * H }, 0),
      triFrom('pkR', { x: 1, y: 3 * H }, 0),
    ],
  },
  {
    id: 'p-potted-plant',
    category: 'plants',
    categories: ['plants', 'home'],
    rating: 2,
    en: 'potted plant',
    enArticle: 'a potted plant',
    es: 'maceta',
    esArticle: 'una maceta',
    keywords: ['maceta', 'planta', 'potted plant', 'succulent', 'home'],
    preferredOrientation: 'landscape',
    recipe: [
      triFrom('potB', { x: -0.5, y: -2 * H }, 0),
      triFrom('potC', { x: -0.5, y: 0 }, 300),
      tileAt('potL', 'trap', -0.625, -0.75 * H, 300),
      tileAt('potR', 'trap', 0.625, -0.75 * H, 60),
      sq('rimL', -1, 0.5),
      sq('rimC', 0, 0.5),
      sq('rimR', 1, 0.5),
      triFrom('lfBL', { x: -1, y: 1 }, 0),
      triFrom('lfBR', { x: 0, y: 1 }, 0),
      rhombFrom('lfC', { x: 0, y: 1 }, 75, 105),
      triFrom('lfML', { x: -1, y: 1 }, 60),
      triFrom('lfMR', { x: 1, y: 1 }, 60),
    ],
  },
  {
    id: 'p-apple',
    category: 'foods',
    categories: ['foods', 'plants'],
    rating: 2,
    en: 'apple',
    enArticle: 'an apple',
    es: 'manzana',
    esArticle: 'una manzana',
    keywords: ['manzana', 'apple', 'fruit', 'fruta'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('bHex', 'hex', 0.5, H, 0),
      rhombFrom('bBlue', { x: 0, y: 0 }, 120, 180),
      tileAt('bRed', 'trap', -1.0, 1.5 * H, 180),
      triFrom('bGreen', { x: 1, y: 2 * H }, 300),
      sq('m1', -1.5, 2 * H + 0.5),
      sq('m2', -0.5, 2 * H + 0.5),
      sq('m3', 0.5, 2 * H + 0.5),
      sq('m4', 1.5, 2 * H + 0.5),
      rhombFrom('tBL', { x: -2, y: 2 * H + 1 }, 0, 60),
      tileAt('tRed', 'trap', 0, 2 * H + 1 + H / 2, 0),
      rhombFrom('tBR', { x: 2, y: 2 * H + 1 }, 120, 180),
      rhombFrom('stem', { x: 0, y: 3 * H + 1 }, 90, 120),
      rhombFrom('leaf', { x: 0, y: 3 * H + 1 }, 0, 60),
    ],
  },
  {
    id: 'p-tulip',
    category: 'plants',
    rating: 1,
    en: 'tulip',
    enArticle: 'a tulip',
    es: 'tulipán',
    esArticle: 'un tulipán',
    keywords: ['tulipan', 'tulip', 'flower', 'flor', 'spring'],
    preferredOrientation: 'landscape',
    recipe: [
      rhombFrom('cupB', { x: 0, y: 0 }, 30, 150),
      tileAt(
        'sqL',
        'square',
        -H / 2 - 0.5 * Math.cos((60 * Math.PI) / 180),
        0.75 + 0.5 * Math.sin((60 * Math.PI) / 180),
        30,
      ),
      tileAt(
        'sqR',
        'square',
        H / 2 + 0.5 * Math.cos((60 * Math.PI) / 180),
        0.75 + 0.5 * Math.sin((60 * Math.PI) / 180),
        60,
      ),
      rhombFrom('inL', { x: 0, y: 1 }, 90, 120),
      rhombFrom('inR', { x: 0, y: 1 }, 60, 90),
      rhombFrom('stem', { x: 0, y: 0 }, 255, 285),
      triFrom('lfL', { x: -0.25, y: -1 }, 120),
      triFrom('lfR', { x: 0.25, y: -1 }, 0),
    ],
  },
  {
    id: 'p-sunflower',
    category: 'plants',
    rating: 4,
    en: 'sunflower',
    enArticle: 'a sunflower',
    es: 'girasol',
    esArticle: 'un girasol',
    keywords: ['girasol', 'sunflower', 'flower', 'flor', 'mandala'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('core', 0, 0),
      ...radial6(sq('sq', 0, H + 0.5)),
      ...radial6(triFrom('inT', { x: 0.5, y: H }, 30)),
      ...radial6(rhombFrom('pB', { x: -0.5, y: H + 1 }, 0, 60)),
      ...radial6(triFrom('pT', { x: 0.5, y: H + 1 }, 330)),
    ],
  },
  {
    id: 'p-tangerine',
    category: 'foods',
    categories: ['foods', 'plants'],
    rating: 3,
    en: 'tangerine',
    enArticle: 'a tangerine',
    es: 'mandarina',
    esArticle: 'una mandarina',
    keywords: ['mandarina', 'naranja', 'orange', 'tangerine', 'citrus', 'fruit'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('core', 0, 0),
      ...radial6(sq('sq', 0, H + 0.5)),
      ...radial6(triFrom('inT', { x: 0.5, y: H }, 30)),
      rhombFrom('lfL', { x: 0, y: H + 1 + H }, 120, 180),
      rhombFrom('lfR', { x: 0, y: H + 1 + H }, 0, 60),
    ],
  },
  {
    id: 'p-spruce-tree',
    category: 'plants',
    categories: ['plants', 'mountain'],
    rating: 2,
    en: 'spruce tree',
    enArticle: 'a spruce tree',
    es: 'abeto',
    esArticle: 'un abeto',
    keywords: ['abeto', 'spruce', 'tree', 'arbol', 'evergreen'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('trunk', 0, 0.5),
      tileAt('b1L', 'trap', -1, 1 + H / 2, 0),
      tileAt('b1R', 'trap', 1, 1 + H / 2, 0),
      triFrom('b1C', { x: -0.5, y: 1 + H }, 300),
      triFrom('g2L', { x: -1.5, y: 1 + H }, 0),
      tileAt('r2C', 'trap', 0, 1 + 1.5 * H, 180),
      triFrom('g2R', { x: 0.5, y: 1 + H }, 0),
      triFrom('g3L', { x: -1.5, y: 1 + 2 * H }, 0),
      triFrom('g3R', { x: 0.5, y: 1 + 2 * H }, 0),
      tileAt('yHex', 'hex', 0, 1 + 3 * H, 0),
      tileAt('topTrap', 'trap', 0, 1 + 4.5 * H, 0),
      triFrom('topTri', { x: -0.5, y: 1 + 5 * H }, 0),
    ],
  },
  {
    id: 'p-snail',
    category: 'animals',
    categories: ['animals', 'plants'],
    rating: 2,
    en: 'snail',
    enArticle: 'a snail',
    es: 'caracol',
    esArticle: 'un caracol',
    keywords: ['caracol', 'snail', 'shell', 'concha', 'bug'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('shC', 0, 0),
      triFrom('shBL', { x: -1.5, y: -H }, 0),
      rhombFrom('shW1', { x: -2.5, y: -H }, 0, 60),
      rhombFrom('shW2', { x: -2, y: 0 }, 0, 60),
      rhombFrom('shW3', { x: -1.5, y: H }, 0, 60),
      triFrom('shT', { x: -0.5, y: H }, 0),
      tileAt('shRTrap', 'trap', 0.875, 1.25 * H, 300),
      triFrom('shRTri', { x: 1, y: 0 }, 0),
      rhombFrom('shBR', { x: 0.5, y: -H }, 0, 60),
      tileAt('nkRed', 'trap', -3, -H / 2, 180),
      sq('nkSq', -3.5, 0.5),
      tileAt('head', 'hex', -3.5, 1 + H, 0),
      rhombFrom('antL', { x: -4, y: 1 + 2 * H }, 90, 120),
      rhombFrom('antR', { x: -3, y: 1 + 2 * H }, 60, 90),
    ],
  },
  {
    id: 'p-spiral-flower',
    category: 'plants',
    rating: 2,
    en: 'spiral flower',
    enArticle: 'a spiral flower',
    es: 'flor espiral',
    esArticle: 'una flor espiral',
    keywords: ['flor', 'flower', 'spiral', 'pinwheel', 'garden'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const sfStemTop = { x: 0.1, y: -2 * H };
      const sfMid = addPt(sfStemTop, addPt(unitVec(270), unitVec(300)));
      const sfBot = addPt(sfMid, addPt(unitVec(270), unitVec(300)));
      return [
        hexL('core', 0, 0),
        ...radial6(rhombFrom('pet', { x: -0.5, y: H }, 0, 60)),
        rhombFrom('st1', sfStemTop, 270, 300),
        rhombFrom('st2', sfMid, 270, 300),
        rhombFrom('lfL', sfBot, 120, 180),
        rhombFrom('lfR', sfMid, 330, 390),
      ];
    })(),
  },
  {
    id: 'p-tiny-bird',
    category: 'animals',
    categories: ['animals', 'sky'],
    rating: 2,
    en: 'flutter bird',
    enArticle: 'a flutter bird',
    es: 'pajarito',
    esArticle: 'un pajarito',
    keywords: ['pajaro', 'pajarito', 'bird', 'wings', 'sky'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      triFrom('ftL', { x: -0.5, y: -H }, 240),
      triFrom('ftR', { x: 0.5, y: -H }, 240),
      ...sym(rhombFrom('wg1', { x: 0.5, y: H }, 0, 30)),
      ...sym(rhombFrom('wg2', { x: 0.5, y: H }, 330, 360)),
      triFrom('colL', { x: 0, y: H }, 90),
      triFrom('colR', { x: 0, y: H }, 30),
      rhombFrom('hdL', { x: 0, y: H + 1 }, 90, 150),
      rhombFrom('hdR', { x: 0, y: H + 1 }, 30, 90),
    ],
  },
  {
    id: 'p-easter-egg',
    category: 'home',
    categories: ['home', 'foods'],
    rating: 3,
    en: 'easter egg',
    enArticle: 'an easter egg',
    es: 'huevo de pascua',
    esArticle: 'un huevo de pascua',
    keywords: ['huevo', 'pascua', 'easter egg', 'mosaic'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('b1', -1.5, 0),
      sq('b2', -0.5, 0),
      sq('b3', 0.5, 0),
      sq('b4', 1.5, 0),
      triFrom('tGL', { x: -2, y: 0.5 }, 0),
      triFrom('tGR', { x: 1, y: 0.5 }, 0),
      tileAt('tRC', 'trap', 0, 0.5 + H / 2, 0),
      rhombFrom('tBL', { x: -1, y: 0.5 }, 60, 120),
      rhombFrom('tBR', { x: 1, y: 0.5 }, 60, 120),
      tileAt('tCap', 'trap', 0, 0.5 + 1.5 * H, 180),
      triFrom('bGL', { x: -2, y: -0.5 }, 300),
      triFrom('bGR', { x: 1, y: -0.5 }, 300),
      tileAt('bRC', 'trap', 0, -0.5 - H / 2, 180),
      rhombFrom('bBL', { x: -1, y: -0.5 }, 240, 300),
      rhombFrom('bBR', { x: 1, y: -0.5 }, 240, 300),
      tileAt('bCap', 'trap', 0, -0.5 - 1.5 * H, 0),
    ],
  },
  {
    id: 'p-lamb',
    category: 'animals',
    rating: 2,
    en: 'lamb',
    enArticle: 'a lamb',
    es: 'cordero',
    esArticle: 'un cordero',
    keywords: ['cordero', 'oveja', 'lamb', 'sheep', 'spring'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      tileAt('chT', 'trap', -1.5, H / 2, 180),
      rhombFrom('chB', { x: -1, y: 0 }, 180, 240),
      triFrom('bkT', { x: 0.5, y: H }, 300),
      triFrom('bkB', { x: 0.5, y: -H }, 0),
      rhombFrom('rpR', { x: 1, y: 0 }, 0, 60),
      tileAt('legL', 'trap', -1.375, -1.75 * H, 60),
      tileAt('legR', 'trap', 1.375, -1.75 * H, 300),
      rhombFrom('tail', { x: 2, y: 0 }, 300, 330),
      tileAt('head', 'hex', -1.5, 2 * H, 0),
      rhombFrom('earL', { x: -2, y: 3 * H }, 210, 240),
      rhombFrom('earR', { x: -1, y: 3 * H }, 300, 330),
    ],
  },
  {
    id: 'p-hatching-chick',
    category: 'animals',
    rating: 1,
    en: 'hatching chick',
    enArticle: 'a hatching chick',
    es: 'pollito en huevo',
    esArticle: 'un pollito en huevo',
    keywords: ['pollito', 'chick', 'egg', 'huevo', 'easter'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('bHex', 'hex', 0, 1, 30),
      tileAt('hHex', 'hex', 0, 3, 30),
      triFrom('beak', { x: H, y: 2.5 }, 30),
      rhombFrom('egC', { x: 0, y: 0 }, 240, 300),
      rhombFrom('egL', { x: 0, y: 0 }, 150, 210),
      rhombFrom('egR', { x: 0, y: 0 }, -30, 30),
      triFrom('egBL', { x: -0.5, y: -H }, 150),
      triFrom('egBR', { x: 0.5, y: -H }, 330),
    ],
  },
  {
    id: 'p-walking-chick',
    category: 'animals',
    rating: 1,
    en: 'little chick',
    enArticle: 'a little chick',
    es: 'pollito',
    esArticle: 'un pollito',
    keywords: ['pollito', 'chick', 'bird', 'easter', 'yellow'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('head', 'hex', -1.5, 2 * H, 0),
      triFrom('beak', { x: -2.5, y: 2 * H }, 120),
      hexL('bodyF', 0, 0),
      hexL('bodyB', 4, 0),
      rhombFrom('wing', { x: 0.5, y: H }, 0, 60),
      rhombFrom('tail', { x: 2.5, y: H }, 0, 60),
      triFrom('leg', { x: 0.5, y: -H }, 240),
      rhombFrom('foot', { x: 0, y: -2 * H }, 180, 210),
    ],
  },
  {
    id: 'p-tall-bunny',
    category: 'animals',
    rating: 2,
    en: 'easter bunny',
    enArticle: 'an easter bunny',
    es: 'conejito',
    esArticle: 'un conejito',
    keywords: ['conejo', 'conejito', 'bunny', 'rabbit', 'easter'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      tileAt('hipL', 'trap', -1.125, -0.75 * H, 300),
      tileAt('hipR', 'trap', 1.125, -0.75 * H, 60),
      triFrom('shL', { x: -1, y: 0 }, 60),
      triFrom('shR', { x: 1, y: 0 }, 60),
      tileAt('neck', 'trap', 0, 1.5 * H, 0),
      tileAt('head', 'hex', 0, 3 * H, 0),
      tileAt('earL', 'trap', -0.875, 4.75 * H, 300),
      tileAt('earR', 'trap', 0.875, 4.75 * H, 60),
    ],
  },
  {
    id: 'p-bunny',
    category: 'animals',
    rating: 2,
    en: 'hopping bunny',
    enArticle: 'a hopping bunny',
    es: 'conejo saltando',
    esArticle: 'un conejo saltando',
    keywords: ['conejo', 'bunny', 'rabbit', 'hopping', 'animal'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('b1', 0, 0),
      tileAt('b2', 'hex', 1.5, H, 0),
      sq('tail', -1.5, -0.5),
      rhombFrom('sh1', { x: -0.5, y: H }, 0, 60),
      tileAt('hd', 'trap', 2.5, 2.5 * H, 0),
      rhombFrom('ear1', { x: 2.0, y: 3 * H }, 120, 150),
      rhombFrom('ear2', { x: 2.0, y: 3 * H }, 150, 180),
      triFrom('btL', { x: 0.5, y: -H }, 0),
      tileAt('btR', 'trap', 2.5, -0.5 * H, 0),
    ],
  },
  {
    id: 'p-palm-branch',
    category: 'plants',
    categories: ['plants', 'beach'],
    rating: 2,
    en: 'palm branch',
    enArticle: 'a palm branch',
    es: 'rama de palma',
    esArticle: 'una rama de palma',
    keywords: ['palma', 'rama', 'palm', 'fern', 'leaf', 'branch'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const pb1 = addPt({ x: 0, y: 0 }, addPt(unitVec(30), unitVec(60)));
      const pb2 = addPt(pb1, addPt(unitVec(30), unitVec(60)));
      return [
        rhombFrom('s1', { x: 0, y: 0 }, 30, 60),
        rhombFrom('s2', pb1, 30, 60),
        rhombFrom('s3', pb2, 30, 60),
        triFrom('l1a', unitVec(60), 120),
        triFrom('l1b', addPt(unitVec(60), unitVec(120)), 120),
        triFrom('r1a', unitVec(30), 330),
        triFrom('r1b', addPt(unitVec(30), unitVec(330)), 330),
        triFrom('l2a', addPt(pb1, unitVec(60)), 120),
        triFrom('l2b', addPt(addPt(pb1, unitVec(60)), unitVec(120)), 120),
        triFrom('r2a', addPt(pb1, unitVec(30)), 330),
        triFrom('r2b', addPt(addPt(pb1, unitVec(30)), unitVec(330)), 330),
      ];
    })(),
  },
  {
    id: 'p-elephant',
    category: 'animals',
    rating: 3,
    en: 'elephant',
    enArticle: 'an elephant',
    es: 'elefante',
    esArticle: 'un elefante',
    keywords: ['elefante', 'elephant', 'safari', 'trunk', 'zoo'],
    preferredOrientation: 'landscape',
    recipe: [
      sq('legB', -1.0, 0.5 - H),
      sq('legF', 1.0, 0.5 - H),
      tileAt('bB', 'trap', 0, 1 - H / 2, 180),
      triFrom('bBL', { x: -2, y: 1 }, 300),
      rhombFrom('bBR', { x: 2, y: 1 }, 180, 240),
      sq('m1', -1.5, 1.5),
      sq('m2', -0.5, 1.5),
      sq('m3', 0.5, 1.5),
      sq('m4', 1.5, 1.5),
      rhombFrom('tail', { x: -2, y: 2 }, 210, 240),
      tileAt('bT', 'trap', 0, 2 + H / 2, 0),
      rhombFrom('tBL', { x: -2, y: 2 }, 0, 60),
      rhombFrom('tBR', { x: 2, y: 2 }, 120, 180),
      tileAt('head', 'hex', 2.5, 2 + H, 0),
      rhombFrom('tk1', { x: 3, y: 2 }, 330, 30),
      rhombFrom('tk2', { x: 3 + H, y: 2.5 }, 0, 60),
      triFrom('tkTip', { x: 4.5 + H, y: 2.5 + H }, 120),
    ],
  },
  {
    id: 'p-lion',
    category: 'animals',
    rating: 2,
    en: 'lion',
    enArticle: 'a lion',
    es: 'león',
    esArticle: 'un león',
    keywords: ['leon', 'lion', 'safari', 'mane', 'zoo'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('bT', 'trap', 0, 1.5 * H, 180),
      tileAt('bB', 'trap', 0, 0.5 * H, 0),
      tileAt('bL', 'trap', -1.125, 0.75 * H, 240),
      rhombFrom('legB', { x: -1, y: 0 }, 180, 240),
      rhombFrom('legF', { x: 0, y: 0 }, 300, 360),
      rhombFrom('tail', { x: -1, y: 2 * H }, 120, 150),
      triFrom('mT', { x: 0.5, y: H }, 0),
      triFrom('mB', { x: 0.5, y: H }, 300),
      tileAt('face', 'hex', 2.5, H, 0),
      triFrom('mM1', { x: 1, y: 2 * H }, 300),
      triFrom('mM2', { x: 1, y: 0 }, 0),
      rhombFrom('maneT', { x: 1, y: 2 * H }, 0, 60),
      rhombFrom('maneB', { x: 1, y: 0 }, 300, 360),
    ],
  },
  {
    id: 'p-giraffe',
    category: 'animals',
    rating: 2,
    en: 'giraffe',
    enArticle: 'a giraffe',
    es: 'jirafa',
    esArticle: 'una jirafa',
    keywords: ['jirafa', 'giraffe', 'safari', 'tall', 'zoo'],
    preferredOrientation: 'landscape',
    recipe: [
      hexL('body', 0, 0),
      triFrom('sh', { x: -1.5, y: H }, 300),
      triFrom('rpT', { x: 0.5, y: H }, 300),
      tileAt('rpB', 'trap', 1.375, -0.25 * H, 240),
      rhombFrom('tail', { x: 1.5, y: H }, 300, 330),
      rhombFrom('legB', { x: -0.5, y: -H }, 255, 285),
      rhombFrom('legF', { x: 0.5, y: -H }, 255, 285),
      sq('nk1', -1.5, H + 0.5),
      sq('nk2', -1.5, H + 1.5),
      sq('nk3', -1.5, H + 2.5),
      triFrom('hdT', { x: -2, y: H + 3 }, 0),
      tileAt('snout', 'square', -1.75 - 0.5 * H, H + 3 + H / 2 + 0.25, 60),
    ],
  },
  {
    id: 'p-hound',
    category: 'animals',
    categories: ['animals', 'home'],
    rating: 3,
    en: 'hound',
    enArticle: 'a hound',
    es: 'sabueso',
    esArticle: 'un sabueso',
    keywords: ['sabueso', 'perro', 'hound', 'dog', 'terrier'],
    preferredOrientation: 'landscape',
    recipe: [
      rhombFrom('legB', { x: -0.5, y: 0 }, 180, 240),
      rhombFrom('legF', { x: 0.5, y: 0 }, 300, 360),
      tileAt('bL', 'trap', -1, H / 2, 180),
      triFrom('bC', { x: -0.5, y: 0 }, 0),
      tileAt('bR', 'trap', 1, H / 2, 180),
      triFrom('g0', { x: -2, y: H }, 0),
      triFrom('g1', { x: -1.5, y: 2 * H }, 300),
      triFrom('g2', { x: -1, y: H }, 0),
      triFrom('g3', { x: -0.5, y: 2 * H }, 300),
      triFrom('g4', { x: 0, y: H }, 0),
      triFrom('g5', { x: 0.5, y: 2 * H }, 300),
      triFrom('g6', { x: 1, y: H }, 0),
      rhombFrom('tail', { x: -2.0, y: H }, 210, 240),
      tileAt('head', 'hex', 2, 3 * H, 0),
      triFrom('earL', { x: 1.5, y: 4 * H }, 120),
      triFrom('earR', { x: 2.5, y: 4 * H }, 0),
    ],
  },
  {
    id: 'p-monkey',
    category: 'animals',
    rating: 2,
    en: 'monkey',
    enArticle: 'a monkey',
    es: 'mono',
    esArticle: 'un mono',
    keywords: ['mono', 'chango', 'monkey', 'safari', 'jungle'],
    preferredOrientation: 'landscape',
    recipe: [
      tileAt('chL', 'trap', -H / 2, 1.5, 90),
      tileAt('chR', 'trap', H / 2, 1.5, 270),
      triFrom('hpL', { x: -H, y: 1 }, 270),
      triFrom('hpC', { x: 0, y: 0.5 }, 240),
      triFrom('hpR', { x: H, y: 1 }, 210),
      rhombFrom('legL', { x: -0.5, y: 0.5 - H }, 180, 240),
      rhombFrom('legR', { x: 0.5, y: 0.5 - H }, 300, 360),
      rhombFrom('armL', { x: -H, y: 2 }, 150, 210),
      rhombFrom('armR', { x: H, y: 2 }, 330, 390),
      sq('hdL', -0.5, 3),
      sq('hdR', 0.5, 3),
      sq('earL', -1.5, 3),
      sq('earR', 1.5, 3),
      rhombFrom('tail1', { x: H, y: 1 }, 330, 360),
    ],
  },
  {
    id: 'p-rhino',
    category: 'animals',
    rating: 2,
    en: 'rhino',
    enArticle: 'a rhino',
    es: 'rinoceronte',
    esArticle: 'un rinoceronte',
    keywords: ['rinoceronte', 'rhino', 'safari', 'horn', 'zoo'],
    preferredOrientation: 'landscape',
    recipe: (() => {
      const rNeckC = { x: 1.25 + 0.5 * H, y: 1 + 0.5 * H + 0.25 };
      const rSnoutOrig = { x: 1.5 + H, y: 1 + 0.5 };
      return [
        sq('legB', -1, 0.5),
        sq('legF', 1, 0.5),
        tileAt('bBL', 'trap', -0.5, 1 + H / 2, 0),
        triFrom('bBR', { x: 0.5, y: 1 }, 0),
        tileAt('bTL', 'trap', -0.5, 1 + 1.5 * H, 180),
        triFrom('bTR', { x: 0.5, y: 1 + 2 * H }, 300),
        rhombFrom('bTopL', { x: -1.5, y: 1 + 2 * H }, 0, 60),
        rhombFrom('bTopR', { x: -0.5, y: 1 + 2 * H }, 0, 60),
        rhombFrom('tail', { x: -1.5, y: 1 + H }, 210, 240),
        tileAt('neck', 'square', rNeckC.x, rNeckC.y, 30),
        rhombFrom('snout', rSnoutOrig, 0, 60),
        triFrom('horn1', addPt(rSnoutOrig, unitVec(60)), 0),
        triFrom('horn2', addPt(rSnoutOrig, addPt(unitVec(0), unitVec(60))), 0),
      ];
    })(),
  },
];
