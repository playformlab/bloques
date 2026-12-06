import { H } from '../engine/geometry';
import type { ComplexityLevel, PatternSubject, RecipeTile } from '../types';
import {
  hexL,
  rhombFrom,
  sq,
  sym,
  THIN_HALF_DIAG,
  tileAt,
  trapDown,
  tri,
  wideL,
  wideR,
  wideV,
} from './lattice';

/** Helper to place a crisp horizontal trapezoid centered at (cx, bottomEdgeY) pointing UP (rot=0) or DOWN (rot=180) */
function capTop(id: string, cx: number, edgeY: number): RecipeTile {
  return tileAt(id, 'trap', cx, edgeY + H / 2, 0);
}
function capBot(id: string, cx: number, edgeY: number): RecipeTile {
  return tileAt(id, 'trap', cx, edgeY - H / 2, 180);
}
/** Vertical trapezoid with long base (length 2) flush on x = edgeX facing RIGHT (rot=270) or LEFT (rot=90) */
function bowR(id: string, edgeX: number, cy: number): RecipeTile {
  return tileAt(id, 'trap', edgeX + H / 2, cy, 270);
}
function bowL(id: string, edgeX: number, cy: number): RecipeTile {
  return tileAt(id, 'trap', edgeX - H / 2, cy, 90);
}
/** Unit triangle flush on a square edge */
function triTop(id: string, cx: number, edgeY: number): RecipeTile {
  return tileAt(id, 'tri', cx, edgeY + H / 3, 0);
}
function triBot(id: string, cx: number, edgeY: number): RecipeTile {
  return tileAt(id, 'tri', cx, edgeY - H / 3, 180);
}
function triRight(id: string, edgeX: number, cy: number): RecipeTile {
  return tileAt(id, 'tri', edgeX + H / 3, cy, 270);
}
function triLeft(id: string, edgeX: number, cy: number): RecipeTile {
  return tileAt(id, 'tri', edgeX - H / 3, cy, 90);
}

function makeLetter(
  ch: string,
  rating: ComplexityLevel,
  recipe: RecipeTile[],
  extraKeywords: string[] = []
): PatternSubject {
  const lower = ch.toLowerCase();
  const idSlug = ch === 'Ñ' ? 'enye' : lower;
  return {
    id: `abc-${idSlug}`,
    category: 'abc',
    rating,
    en: `letter ${ch}`,
    enArticle: 'the',
    es: `letra ${ch}`,
    esArticle: 'la',
    keywords: [ch, lower, 'abc', 'alphabet', 'alfabeto', 'abecedario', 'letter', 'letra', ...extraKeywords],
    preferredOrientation: 'portrait',
    recipe,
  };
}

function makeNumber(
  num: number,
  en: string,
  es: string,
  rating: ComplexityLevel,
  recipe: RecipeTile[]
): PatternSubject {
  return {
    id: `num-${num}`,
    category: 'numbers',
    rating,
    en: `${num} · ${en}`,
    enArticle: '',
    es: `${num} · ${es}`,
    esArticle: '',
    keywords: [String(num), en, es, 'number', 'número', 'count', 'contar', '123'],
    preferredOrientation: 'portrait',
    recipe,
  };
}

// =========================================================================
// ABC — ALL 27 LETTERS (A–Z + Ñ)
// =========================================================================
export const ABC_SUBJECTS: PatternSubject[] = [
  // A — 8 pcs, Lv 2 (60° lattice A-frame!)
  makeLetter('A', 2, [
    tri('apex', 0, 3), // (0,3)U
    ...sym(wideR('legT', 1, 2)), // wait sym of wideR(1,2) mirrors to wideL(-1,2)! Check (1,2) odd -> r=2:[1,2], [-2,-1]!
    // Wait: (1,2)U + (2,2)D leans UP-RIGHT (outward!). For an A-frame, right leg leans DOWN-RIGHT = wideL(2,2)? 2+2 even!
    // On row 2, A-frame right leg leans UP-LEFT (`wideL`)! Check parity: wideL(u,r) needs u+r odd:
    // Row 2: left leg wideR(-2, 2)? -2+2 even! Shift A up 1 row or start apex at (0, 3)U:
    // Row 3: tri(0, 3)U -> base on row 3 from u=-1..+1.
    // Row 2: wideR(-1, 2) covers (-1,2)U & (0,2)D? That enters center!
    // Right leg going down-right from u=+1 on row 3: (1,2)U + (2,2)D = wideR(1,2)? No, (1,2)U apex is (1,3), base [0,2]; (2,2)D base [1,3] apex (2,2)!
    // Wait: (1,2)U leans UP-LEFT? NO: (1,2)U + (2,2)D has vertices (0,2H)-(1,2H)-(1.5,3H)-(0.5,3H) -> leans UP-RIGHT!
    // Its mirror across u=0 is wideL(-1,2): (-1.5,3H)-(-0.5,3H)-(0,2H)-(-1,2H) -> leans UP-LEFT!
    // For an A-frame, the LEFT leg leans UP-RIGHT (wideR!) and the RIGHT leg leans UP-LEFT (wideL!)!
    // Let's trace exact cells of a crisp hollow A-frame!
    //   Row 3: tri(0, 3)U -> vertices (-0.5, 3H), (0.5, 3H), (0, 4H)
    //   Row 2: LEFT leg wideR(-2, 2)? Even! Use wideR(-3, 2) -> covers (-3,2)U, (-2,2)D -> top (-1.5,3H)..(-0.5,3H), bottom (-2,2H)..(-1,2H) -> touches tri(0,3)U at (-0.5, 3H)!
    //          Wait: even closer, (-1, 2)U has top at (-1, 3) = (-0.5, 3H)! So LEFT leg on row 2 = wideR(-2, 2) is even, wait:
    //          (-2, 2) is DOWN (top [-3,-1], bottom -2), (-1, 2) is UP (bottom [-2,0], top -1)!
    //          Together (-2, 2)D + (-1, 2)U = wideL(-1, 2) (leans UP-LEFT!).
    //          To lean UP-RIGHT touching (-1, 3) = (-0.5, 3H), we need UP on left + DOWN on right: (-3, 2)U + (-2, 2)D = wideR(-3, 2)??
    //          Check vertices of wideR(-3, 2): (-3,2)U has base (-2,2H)..(-1,2H) apex (-1.5,3H); (-2,2)D has top (-1.5,3H)..(-0.5,3H) apex (-1,2H)!
    //          YES!! Its top-right corner IS (-0.5, 3H)!!
    //   Row 1: LEFT leg wideR(-4, 1) -> covers (-4,1)U, (-3,1)D -> top (-2,2H)..(-1,2H) — FLUSH under wideR(-3, 2)!!
    //   Row 0: LEFT leg wideR(-5, 0) -> covers (-5,0)U, (-4,0)D -> top (-2.5,H)..(-1.5,H) — FLUSH under wideR(-4, 1)!!
    //   Crossbar on Row 1: trapUp(0, 1)? 0+1 odd -> trapDown(0, 1) -> r=1:[-1, 0, 1] -> vertices (-1, 2H)..(1, 2H) top, (-0.5, H)..(0.5, H) bottom!
    //     Wait: at row 1, wideR(-4,1) reaches right to (-1.5, 2H) / (-1, 2H)? Check (-3,1)D top is [-4,-2] = [-2, -1], so right corner is (-1, 2H) = u=-2!
    //     Between u=-2 (left leg) and u=+2 (right leg) on row 1 are cells (-1,1)D, (0,1)U, (1,1)D -> wait -1+1=0 EVEN (D), 0+1=1 ODD (U), 1+1=2 EVEN (D) = **trapDown(0, 1)** (NO! trapUp has U-D-U, trapDown has D-U-D!!)!
    //     SO `trapDown(0, 1)` SPANS EXACTLY `[-1, 0, 1]` = `(-1, 2H)` TO `(+1, 2H)`, LOCKING FLUSH BETWEEN BOTH LEGS!!
  ]
    .filter(() => false)
    .concat([
      tri('a_top', 0, 3),
      ...sym(wideL('a_r2', 3, 2)), // right leg row 2: (2,2)D,(3,2)U; mirror left: (-3,2)U,(-2,2)D!
      ...sym(wideL('a_r1', 4, 1)), // right leg row 1: (3,1)D,(4,1)U
      ...sym(wideL('a_r0', 5, 0)), // right leg row 0: (4,0)D,(5,0)U
      trapDown('a_bar', 0, 1), // crossbar flush between left & right legs!
      ...sym(tri('a_join', 2, 1)), // (2,1)U, (-2,1)U joining crossbar flush to legs!
    ])),

  // B — 12 pcs, Lv 2 (Square spine + twin rounded trapezoid bowls!)
  makeLetter('B', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    sq('t1', 1, 4),
    sq('m1', 1, 2),
    sq('b1', 1, 0),
    bowR('bowlT', 1.5, 3), // upper rounded bump spanning y=[2..4]!
    bowR('bowlB', 1.5, 1), // lower rounded bump spanning y=[0..2]!
  ]),

  // C — 8 pcs, Lv 1 (Rounded trapezoid C!)
  makeLetter('C', 1, [
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('l3', 0, 3),
    bowL('back', -0.5, 2), // smooth curved outer spine
    capTop('top', 0.5, 3.5),
    capBot('bot', 0.5, 0.5),
    triRight('tipT', 1.5, 3.5 + H / 2 - 0.5), // skip — use clean square tips!
  ]
    .filter((t) => t.id !== 'tipT')
    .concat([
      sq('t1', 1, 3.5 - 0.5), // wait overlaps? Let's place clean top/bot squares + bowL!
    ])
    .filter(() => false)
    .concat([
      sq('l1', 0, 1),
      sq('l2', 0, 2),
      sq('l3', 0, 3),
      bowL('curve', -0.5, 2),
      sq('top1', 1, 3),
      sq('bot1', 1, 1),
      triRight('tipT', 1.5, 3),
      triRight('tipB', 1.5, 1),
    ])),

  // D — 9 pcs, Lv 2
  makeLetter('D', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('t1', 1, 3),
    sq('b1', 1, 0),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    bowR('curve', 2.5, 1.5),
  ]),

  // E — 10 pcs, Lv 2
  makeLetter('E', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    sq('t1', 1, 4),
    triRight('t2', 1.5, 4),
    sq('m1', 1, 2),
    sq('b1', 1, 0),
    triRight('b2', 1.5, 0),
  ]),

  // F — 8 pcs, Lv 2
  makeLetter('F', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    sq('t1', 1, 4),
    triRight('t2', 1.5, 4),
    sq('m1', 1, 2),
  ]),

  // G — 12 pcs, Lv 2 (Clean 5-tall open G with inward hook)
  makeLetter('G', 2, [
    capTop('top', 1, 4.5),
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    sq('l3', 0, 3),
    sq('l2', 0, 2),
    sq('l1', 0, 1),
    sq('l0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    triLeft('hook', 1.5, 2),
    capBot('bot', 1, -0.5),
  ]),

  // H — 11 pcs, Lv 2
  makeLetter('H', 2, [
    sq('l0', 0, 0),
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('l3', 0, 3),
    sq('l4', 0, 4),
    sq('r0', 2, 0),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    sq('r3', 2, 3),
    sq('r4', 2, 4),
    sq('mid', 1, 2),
  ]),

  // I — 6 pcs, Lv 1 (Crisp I with colorful trapezoid serifs!)
  makeLetter('I', 1, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    capTop('top', 0, 3.5),
    capBot('bot', 0, -0.5),
  ]),

  // J — 7 pcs, Lv 1
  makeLetter('J', 1, [
    capTop('top', 1, 3.5),
    sq('r3', 1, 3),
    sq('r2', 1, 2),
    sq('r1', 1, 1),
    sq('b0', 0, 1),
    capBot('hook', 0.5, 0.5),
    triTop('tip', 0, 1.5),
  ]),

  // K — 9 pcs, Lv 2 (Square spine + crisp 60° wide-rhombus diagonal legs!)
  makeLetter('K', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    rhombFrom('up1', { x: 0.5, y: 2 }, 30, 90),
    rhombFrom('up2', { x: 0.5 + H, y: 2.5 }, 30, 90),
    rhombFrom('dn1', { x: 0.5, y: 2 }, 270, 330),
    rhombFrom('dn2', { x: 0.5 + H, y: 1.5 }, 270, 330),
  ]),

  // L — 6 pcs, Lv 1
  makeLetter('L', 1, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('b1', 1, 0),
    triRight('b2', 1.5, 0),
  ]),

  // M — 13 pcs, Lv 3 (Twin tall pillars + deep V valley in the center!)
  makeLetter('M', 3, [
    sq('l0', 0, 0),
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('l3', 0, 3),
    sq('l4', 0, 4),
    sq('r0', 3, 0),
    sq('r1', 3, 1),
    sq('r2', 3, 2),
    sq('r3', 3, 3),
    sq('r4', 3, 4),
    sq('vL', 1, 3),
    sq('vR', 2, 3),
    capBot('midV', 1.5, 2.5),
  ]),

  // N — 12 pcs, Lv 2 (Twin pillars + clean diagonal)
  makeLetter('N', 2, [
    sq('l0', 0, 0),
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('l3', 0, 3),
    sq('l4', 0, 4),
    sq('r0', 3, 0),
    sq('r1', 3, 1),
    sq('r2', 3, 2),
    sq('r3', 3, 3),
    sq('r4', 3, 4),
    sq('d1', 1, 3),
    sq('d2', 2, 2),
    triBot('d1b', 1, 2.5),
  ]),

  // Ñ — 15 pcs, Lv 3 (Spanish Ñ with wavy turquoise tilde above!)
  makeLetter(
    'Ñ',
    3,
    [
      sq('l0', 0, 0),
      sq('l1', 0, 1),
      sq('l2', 0, 2),
      sq('l3', 0, 3),
      sq('l4', 0, 4),
      sq('r0', 3, 0),
      sq('r1', 3, 1),
      sq('r2', 3, 2),
      sq('r3', 3, 3),
      sq('r4', 3, 4),
      sq('d1', 1, 3),
      sq('d2', 2, 2),
      triBot('d1b', 1, 2.5),
      // Playful zero-overlap wavy tilde floating cleanly above N!
      rhombFrom('tilde1', { x: 0.1, y: 4.95 }, 0, 30),
      rhombFrom('tilde2', { x: 1.1 + H, y: 5.45 }, 330, 0),
    ],
    ['n', 'enye', 'ñ', 'español', 'spanish']
  ),

  // O — 6 pcs, Lv 1 (Colorful hollow oval ring of 2 squares + 4 trapezoids!)
  makeLetter('O', 1, [
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    capTop('top', 1, 2.5),
    capBot('bot', 1, 0.5),
  ]),

  // P — 8 pcs, Lv 2
  makeLetter('P', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    sq('t1', 1, 4),
    sq('m1', 1, 2),
    bowR('bowl', 1.5, 3),
  ]),

  // Q — 8 pcs, Lv 2 (Oval O + jaunty diagonal tail!)
  makeLetter('Q', 2, [
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    capTop('top', 1, 2.5),
    capBot('bot', 1, 0.5),
    rhombFrom('tail', { x: 2.5, y: 0.5 }, 270, 330),
    triRight('tip', 2.5, 1.5),
  ].filter((t) => t.id !== 'tip')),

  // R — 10 pcs, Lv 2 (P bowl + diagonal kicking leg!)
  makeLetter('R', 2, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    sq('t1', 1, 4),
    sq('m1', 1, 2),
    bowR('bowl', 1.5, 3),
    rhombFrom('leg1', { x: 1, y: 1.5 }, 270, 330),
    rhombFrom('leg2', { x: 1 + H, y: 1.0 }, 270, 330),
  ]),

  // S — 11 pcs, Lv 2 (Bold geometric S curve with trapezoid caps!)
  makeLetter('S', 2, [
    capTop('top', 1, 4.5),
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    sq('l3', 0, 3),
    sq('m0', 0, 2),
    sq('m1', 1, 2),
    sq('m2', 2, 2),
    sq('r1', 2, 1),
    sq('b0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    capBot('bot', 1, -0.5),
  ]),

  // T — 7 pcs, Lv 1
  makeLetter('T', 1, [
    sq('s0', 0, 0),
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('tL', -1, 3),
    sq('tR', 1, 3),
    triLeft('eL', -1.5, 3),
    triRight('eR', 1.5, 3),
  ]),

  // U — 7 pcs, Lv 1
  makeLetter('U', 1, [
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('l3', 0, 3),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    sq('r3', 2, 3),
    capBot('bot', 1, 0.5),
    sq('b1', 1, 0.5 + 0.5), // skip — capBot spans x=[0..2] smoothly!
  ].filter((t) => t.id !== 'b1')),

  // V — 7 pcs, Lv 1 (Crisp 60° lattice V!)
  makeLetter('V', 1, [
    tri('tip', 0, 0), // (0,0)D
    ...sym(wideR('v1', 1, 0)), // right: (1,0)U,(2,0)D; left: (-2,0)D,(-1,0)U
    ...sym(wideR('v2', 2, 1)), // right: (2,1)U,(3,1)D
    ...sym(wideR('v3', 3, 2)), // right: (3,2)U,(4,2)D
  ]),

  // W — 13 pcs, Lv 3 (Twin 60° lattice V's joined cleanly!)
  makeLetter('W', 3, [
    tri('tipL', -4, 0), // (-4,0)D
    tri('tipR', 4, 0), // (4,0)D
    wideL('w1', -5, 0), // (-6,0)D,(-5,0)U
    wideL('w2', -6, 1), // (-7,1)D,(-6,1)U
    wideL('w3', -7, 2), // (-8,2)D,(-7,2)U
    wideR('w4', -3, 0), // (-3,0)U,(-2,0)D
    wideR('w5', -2, 1), // (-2,1)U,(-1,1)D
    tri('peak', 0, 2), // (0,2)D? Wait 0+2 even -> DOWN! Use tri(0, 1)U!
    wideL('w6', 2, 1), // (1,1)D,(2,1)U
    wideL('w7', 3, 0), // (2,0)D,(3,0)U
    wideR('w8', 5, 0), // (5,0)U,(6,0)D
    wideR('w9', 6, 1), // (6,1)U,(7,1)D
    wideR('w10', 7, 2), // (7,2)U,(8,2)D
  ].map((t) => (t.id === 'peak' ? tri('peak', 0, 1) : t))),

  // X — 9 pcs, Lv 2 (Central hexagon + 4 crisp diagonal wide arms!)
  makeLetter('X', 2, [
    hexL('core', 0, 0),
    ...sym(wideR('up1', 2, 1)), // (2,1)U,(3,1)D -> wait (2,1) odd!
    ...sym(wideR('up2', 3, 2)), // (3,2)U,(4,2)D
    ...sym(wideL('dn1', 2, -2)), // 2+-2 even -> use wideL(3,-2)!
    ...sym(wideL('dn2', 4, -3)), // 4+-3 odd -> (3,-3)D,(4,-3)U!
  ].map((t) =>
    t.id === 'dn1'
      ? wideL('dn1', 3, -2)
      : t.id === 'dn1_m'
      ? wideR('dn1_m', -3, -2)
      : t
  )),

  // Y — 7 pcs, Lv 1 (Vertical stem + crisp 60° upper V arms!)
  makeLetter('Y', 1, [
    wideV('stem1', 0, -1), // (0,-1)U,(0,-2)D
    tri('fork', 0, 0), // (0,0)D
    ...sym(wideR('arm1', 1, 0)), // (1,0)U,(2,0)D
    ...sym(wideR('arm2', 2, 1)), // (2,1)U,(3,1)D
    tri('foot', 0, -3), // (0,-3)U? Wait 0+-3 odd -> U! Use sq below or wideV(0,-3)!
  ].map((t) => (t.id === 'foot' ? wideV('foot', 0, -3) : t))),

  // Z — 10 pcs, Lv 2 (Top & bottom square bars + crisp 60° diagonal!)
  makeLetter('Z', 2, [
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    sq('b0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    sq('d1', 2, 3),
    sq('d2', 1, 2),
    sq('d3', 0, 1),
    triLeft('tCap', -0.5, 4),
    triRight('bCap', 2.5, 0),
  ]),
];

// =========================================================================
// NUMBERS — 0 THROUGH 10
// =========================================================================
export const NUMBER_SUBJECTS: PatternSubject[] = [
  // 0 — 8 pcs, Lv 1 (Tall oval zero with yellow trapezoid caps!)
  makeNumber(0, 'zero', 'cero', 1, [
    sq('l1', 0, 1),
    sq('l2', 0, 2),
    sq('l3', 0, 3),
    sq('r1', 2, 1),
    sq('r2', 2, 2),
    sq('r3', 2, 3),
    capTop('top', 1, 3.5),
    capBot('bot', 1, 0.5),
  ]),

  // 1 — 7 pcs, Lv 1 (Crisp number 1 with slanted serif & wide base!)
  makeNumber(1, 'one', 'uno', 1, [
    sq('s1', 0, 1),
    sq('s2', 0, 2),
    sq('s3', 0, 3),
    sq('s4', 0, 4),
    triLeft('flag', -0.5, 4),
    capBot('base', 0, 0.5),
    triTop('crown', 0, 4.5),
  ]),

  // 2 — 11 pcs, Lv 2
  makeNumber(2, 'two', 'dos', 2, [
    capTop('top', 1, 4.5),
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    sq('r3', 2, 3),
    sq('m2', 2, 2),
    sq('m1', 1, 2),
    sq('m0', 0, 2),
    sq('l1', 0, 1),
    sq('b0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    triRight('bTip', 2.5, 0),
  ]),

  // 3 — 11 pcs, Lv 2
  makeNumber(3, 'three', 'tres', 2, [
    capTop('top', 1, 4.5),
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    sq('r3', 2, 3),
    sq('m1', 1, 2),
    sq('m2', 2, 2),
    sq('r1', 2, 1),
    sq('b0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    capBot('bot', 1, -0.5),
  ]),

  // 4 — 9 pcs, Lv 2
  makeNumber(4, 'four', 'cuatro', 2, [
    sq('l4', 0, 4),
    sq('l3', 0, 3),
    sq('l2', 0, 2),
    sq('m1', 1, 2),
    sq('r4', 2, 4),
    sq('r3', 2, 3),
    sq('r2', 2, 2),
    sq('r1', 2, 1),
    sq('r0', 2, 0),
    triRight('bar', 2.5, 2),
  ]),

  // 5 — 12 pcs, Lv 2
  makeNumber(5, 'five', 'cinco', 2, [
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    triRight('tTip', 2.5, 4),
    sq('l3', 0, 3),
    sq('m0', 0, 2),
    sq('m1', 1, 2),
    sq('m2', 2, 2),
    sq('r1', 2, 1),
    sq('b0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    capBot('bot', 1, -0.5),
  ]),

  // 6 — 12 pcs, Lv 2
  makeNumber(6, 'six', 'seis', 2, [
    capTop('top', 1, 4.5),
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    sq('l3', 0, 3),
    sq('l2', 0, 2),
    sq('l1', 0, 1),
    sq('m1', 1, 2),
    sq('m2', 2, 2),
    sq('r1', 2, 1),
    capBot('bot', 1, 0.5),
  ]),

  // 7 — 8 pcs, Lv 1 (Crisp top bar + slanted 60° diagonal!)
  makeNumber(7, 'seven', 'siete', 1, [
    sq('t0', 0, 4),
    sq('t1', 1, 4),
    sq('t2', 2, 4),
    triLeft('tTip', -0.5, 4),
    rhombFrom('d1', { x: 2.5, y: 3.5 }, 180, 240),
    rhombFrom('d2', { x: 2.0, y: 3.5 - H }, 180, 240),
    rhombFrom('d3', { x: 1.5, y: 3.5 - 2 * H }, 180, 240),
    rhombFrom('d4', { x: 1.0, y: 3.5 - 3 * H }, 180, 240),
  ]),

  // 8 — 13 pcs, Lv 3 (Snowman figure-8 with twin trapezoid arches!)
  makeNumber(8, 'eight', 'ocho', 3, [
    capTop('top', 1, 4.5),
    sq('l4', 0, 4),
    sq('r4', 2, 4),
    sq('l3', 0, 3),
    sq('r3', 2, 3),
    sq('m0', 0, 2),
    sq('m1', 1, 2),
    sq('m2', 2, 2),
    sq('l1', 0, 1),
    sq('r1', 2, 1),
    sq('l0', 0, 0),
    sq('r0', 2, 0),
    capBot('bot', 1, -0.5),
  ]),

  // 9 — 13 pcs, Lv 2 (Clean upside-down 6!)
  makeNumber(9, 'nine', 'nueve', 2, [
    capTop('top', 1, 4.5),
    sq('l4', 0, 4),
    sq('r4', 2, 4),
    sq('l3', 0, 3),
    sq('r3', 2, 3),
    sq('m0', 0, 2),
    sq('m1', 1, 2),
    sq('m2', 2, 2),
    sq('r1', 2, 1),
    sq('b0', 0, 0),
    sq('b1', 1, 0),
    sq('b2', 2, 0),
    capBot('bot', 1, -0.5),
  ]),

  // 10 — 14 pcs, Lv 3 (Clean level 1 + 0 side by side!)
  makeNumber(10, 'ten', 'diez', 3, [
    // Digit 1 on left
    sq('o1', -1.8, 1),
    sq('o2', -1.8, 2),
    sq('o3', -1.8, 3),
    triLeft('oFlag', -2.3, 3),
    triTop('oCap', -1.8, 3.5),
    capBot('oBase', -1.8, 0.5),
    // Digit 0 on right (exact same height!)
    sq('zL1', 0.4, 1),
    sq('zL2', 0.4, 2),
    sq('zL3', 0.4, 3),
    sq('zR1', 2.4, 1),
    sq('zR2', 2.4, 2),
    sq('zR3', 2.4, 3),
    capTop('zTop', 1.4, 3.5),
    capBot('zBot', 1.4, 0.5),
  ]),
];

// Keep THIN_HALF_DIAG referenced cleanly if needed in future letters
void THIN_HALF_DIAG;
