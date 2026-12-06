import {
  addPt,
  hexL,
  radial6,
  rhombFrom,
  sq,
  sym,
  tileAt,
  triFrom,
  unitVec,
} from '../data/lattice';
import { H, centerTiles, compileRecipe, normalizeAngle, tilesOverlap } from './geometry';
import type {
  ActiveDesign,
  AiProvider,
  AiSettings,
  ComplexityLevel,
  RecipeTile,
  ResolvedSubject,
  ShapeId,
  SubjectCategory,
  Tile,
} from '../types';

export const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-5',
};

const COMPLEXITY_GUIDANCE: Record<ComplexityLevel, string> = {
  1: 'Level 1 (Very simple for a 4-year-old): 5 to 7 tiles total. Iconic, immediately recognizable silhouette.',
  2: 'Level 2 (Simple): 9 to 13 tiles total. Clear silhouette with key features (ears, tail, wings, fins, wheels).',
  3: 'Level 3 (Medium): 15 to 20 tiles total. Rich, recognizable proportions with playful geometric details.',
  4: 'Level 4 (Detailed): 22 to 29 tiles total. Big, layered illustration with symmetrical details.',
  5: 'Level 5 (Grand collaborative build): 30 to 40 tiles total. Impressive, colorful mosaic while staying recognizable.',
};

/**
 * Generates the exact prompt used by BOTH direct API calls and the 1-click No-API Copy-Paste Bridge!
 */
export function buildAiPrompt(subjectPrompt: string, complexity: ComplexityLevel): string {
  return `You are a Montessori pattern-block designer creating a geometric puzzle illustration for a 4-year-old child.

Design a recognizable, charming pattern-block illustration of: "${subjectPrompt}"
Target complexity: ${COMPLEXITY_GUIDANCE[complexity]}

Use ONLY the 6 standard unit-edge pattern block shapes:
- "hex": regular hexagon (6 edges of length 1; at rot 0 flat top & bottom. Edges CCW: 0=bottom, 1=bottom-right, 2=top-right, 3=top, 4=top-left, 5=bottom-left)
- "trap": isosceles trapezoid (half-hexagon; at rot 0 long base length 2 at bottom. Edges CCW: 0=bottom long base length 2 [supports slide -0.5 or +0.5], 1=right slanted, 2=top short base length 1, 3=left slanted)
- "tri": equilateral triangle (at rot 0 flat bottom, apex up. Edges CCW: 0=bottom, 1=right, 2=left)
- "wide": 60°/120° wide rhombus (edges CCW: 0=bottom-left, 1=bottom-right, 2=top-right, 3=top-left)
- "thin": 30°/150° thin rhombus (slender accent/whisker/antenna/ray/fin. Edges CCW: 0=bottom, 1=right, 2=top, 3=left)
- "square": unit square (edges CCW: 0=bottom, 1=right, 2=top, 3=left)

HOW TO PLACE TILES SO THEY NEVER OVERLAP AND SNAP FLUSH:
Option A (Preferred — Edge Attachment):
- Place tile 0 at { "id": "t0", "shape": "hex", "x": 0, "y": 0, "rot": 0 }
- Attach each subsequent tile flush to an existing tile's edge:
  { "id": "t1", "shape": "tri", "attachTo": "t0", "parentEdge": 3, "myEdge": 0 }
  (Optional: "slide": -0.5 or 0.5 when attaching to trapezoid edge 0; optional "gap": 0.2 for floating elements like sun rays or bubbles.)

Option B (Triangular Lattice — Zero-Overlap Grid):
- Every unit triangle cell has integer (u, r): UP if (u+r) odd, DOWN if (u+r) even.
- You may use { "id": "t1", "lattice": "hex" | "trapUp" | "trapDown" | "tri" | "wideR" | "wideL" | "wideV", "u": int, "r": int }
  - "hex" (u+r even) occupies [u-1..u+1] on rows r & r-1
  - "trapUp" (u+r even) or "trapDown" (u+r odd) occupies [u-1..u+1] on row r
  - "wideR" (u+r odd) occupies (u,r) & (u+1,r); "wideL" occupies (u-1,r) & (u,r); "wideV" occupies (u,r) & (u,r-1)
  - "tri" occupies single cell (u,r)

Return ONLY valid JSON (no markdown commentary) with this exact schema:
{
  "en": "english noun (lowercase, e.g. dinosaur)",
  "enArticle": "the",
  "es": "spanish noun with proper accents (lowercase, e.g. dinosaurio)",
  "esArticle": "el or la",
  "category": "animals | vehicles | plants | foods | sea | sky | beach | mountain",
  "tiles": [ ... ]
}`;
}

const VALID_SHAPES = new Set<ShapeId>(['hex', 'trap', 'tri', 'wide', 'thin', 'square']);
const VALID_CATEGORIES = new Set<SubjectCategory>([
  'animals',
  'vehicles',
  'plants',
  'foods',
  'sea',
  'sky',
  'beach',
  'mountain',
  'home',
  'abc',
  'numbers',
]);

interface RawAiTile {
  id?: string;
  shape?: string;
  lattice?: string;
  u?: number;
  r?: number;
  x?: number;
  y?: number;
  rot?: number;
  attachTo?: string;
  parentEdge?: number;
  myEdge?: number;
  slide?: number;
  gap?: number;
}

function latticeTileToRecipe(raw: RawAiTile, idx: number): RecipeTile | null {
  const id = raw.id || `t${idx}`;
  const u = Number(raw.u ?? 0);
  const r = Number(raw.r ?? 0);
  if (!Number.isFinite(u) || !Number.isFinite(r)) return null;

  switch (raw.lattice) {
    case 'hex':
      return { id, shape: 'hex', x: u / 2, y: r * H, rot: 0 };
    case 'trapUp':
      return { id, shape: 'trap', x: u / 2, y: (r + 0.5) * H, rot: 0 };
    case 'trapDown':
      return { id, shape: 'trap', x: u / 2, y: (r + 0.5) * H, rot: 180 };
    case 'wideR':
      return { id, shape: 'wide', x: (u + 0.5) / 2, y: (r + 0.5) * H, rot: 30 };
    case 'wideL':
      return { id, shape: 'wide', x: (u - 0.5) / 2, y: (r + 0.5) * H, rot: 150 };
    case 'wideV':
      return { id, shape: 'wide', x: u / 2, y: r * H, rot: 90 };
    case 'tri': {
      const isOdd = (((Math.round(u) + Math.round(r)) % 2) + 2) % 2 === 1;
      return isOdd
        ? { id, shape: 'tri', x: u / 2, y: (r + 1 / 3) * H, rot: 0 }
        : { id, shape: 'tri', x: u / 2, y: (r + 2 / 3) * H, rot: 180 };
    }
    default:
      return null;
  }
}

function normalizeShapeName(s?: string): ShapeId | null {
  if (!s) return null;
  const k = s.toLowerCase().trim();
  if (VALID_SHAPES.has(k as ShapeId)) return k as ShapeId;
  if (k.startsWith('hex')) return 'hex';
  if (k.startsWith('trap')) return 'trap';
  if (k.startsWith('tri')) return 'tri';
  if (k.includes('thin') || k.includes('narrow') || k.includes('tan') || k.includes('diag'))
    return 'thin';
  if (k.includes('wide') || k.includes('rhomb') || k.includes('diam')) return 'wide';
  if (k.startsWith('sq')) return 'square';
  return null;
}

/**
 * Extract and parse AI JSON response cleanly (tolerating markdown fences or surrounding text),
 * compile edge-attachments & lattice placements, and automatically resolve any collisions.
 */
export function parseAiDesignResponse(
  rawText: string,
  fallbackSubject: string,
  complexity: ComplexityLevel,
  source: 'ai' | 'pasted'
): ActiveDesign {
  // Strip ```json fences and extract outermost {...} object
  const stripped = rawText.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Could not find a JSON object in the response. Please paste the full JSON output.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
  } catch {
    throw new Error('Invalid JSON format. Make sure you copied the entire JSON block from the AI.');
  }

  const rawTiles = Array.isArray(parsed.tiles) ? (parsed.tiles as RawAiTile[]) : [];
  if (rawTiles.length === 0) {
    throw new Error('The JSON did not contain any pattern block tiles.');
  }

  const recipe: RecipeTile[] = [];
  rawTiles.forEach((rt, idx) => {
    if (rt.lattice) {
      const converted = latticeTileToRecipe(rt, idx);
      if (converted) recipe.push(converted);
      return;
    }
    const shape = normalizeShapeName(rt.shape);
    if (!shape) return;
    const id = typeof rt.id === 'string' && rt.id.trim() ? rt.id.trim() : `t${idx}`;
    if (typeof rt.attachTo === 'string' && rt.attachTo.trim()) {
      recipe.push({
        id,
        shape,
        attachTo: rt.attachTo.trim(),
        parentEdge: Number.isFinite(Number(rt.parentEdge)) ? Math.round(Number(rt.parentEdge)) : 0,
        myEdge: Number.isFinite(Number(rt.myEdge)) ? Math.round(Number(rt.myEdge)) : 0,
        slide: Number.isFinite(Number(rt.slide)) ? Number(rt.slide) : 0,
        gap: Number.isFinite(Number(rt.gap)) ? Number(rt.gap) : 0,
      });
    } else {
      recipe.push({
        id,
        shape,
        x: Number.isFinite(Number(rt.x)) ? Number(rt.x) : 0,
        y: Number.isFinite(Number(rt.y)) ? Number(rt.y) : 0,
        rot: normalizeAngle(Number.isFinite(Number(rt.rot)) ? Number(rt.rot) : 0),
      });
    }
  });

  // Compile with automatic SAT collision resolution
  let tiles: Tile[] = compileRecipe(recipe, complexity, { skipOverlaps: true });

  // Safety fallback if raw tiles all collided at (0,0)
  if (tiles.length === 0 && recipe.length > 0) {
    const rescued: Tile[] = [];
    for (const r of recipe) {
      const cand: Tile = {
        id: r.id,
        shape: r.shape,
        x: r.x ?? rescued.length * 1.5,
        y: r.y ?? 0,
        rot: normalizeAngle(r.rot ?? 0),
      };
      if (!rescued.some((o) => tilesOverlap(o, cand, 3e-3))) {
        rescued.push(cand);
      }
    }
    tiles = centerTiles(rescued);
  }

  if (tiles.length === 0) {
    throw new Error('No valid pattern block tiles could be placed from this response.');
  }

  const en =
    typeof parsed.en === 'string' && parsed.en.trim()
      ? parsed.en.trim()
      : fallbackSubject.trim() || 'creation';
  const es =
    typeof parsed.es === 'string' && parsed.es.trim() ? parsed.es.trim() : en;
  const enArticle = typeof parsed.enArticle === 'string' ? parsed.enArticle.trim() : 'the';
  const esArticle = typeof parsed.esArticle === 'string' ? parsed.esArticle.trim() : 'el';
  const rawCat = typeof parsed.category === 'string' ? parsed.category.trim().toLowerCase() : 'animals';
  const category: SubjectCategory = VALID_CATEGORIES.has(rawCat as SubjectCategory)
    ? (rawCat as SubjectCategory)
    : 'animals';

  return {
    id: `${source}-${Date.now()}`,
    source,
    category,
    categories: [category],
    en,
    enArticle,
    es,
    esArticle,
    complexity,
    tiles,
  };
}

/**
 * Call user's configured personal AI API directly from the browser (BYOK).
 */
export async function generateDesignWithApi(
  subjectPrompt: string,
  complexity: ComplexityLevel,
  aiSettings: AiSettings
): Promise<ActiveDesign> {
  const apiKey = aiSettings.apiKey.trim();
  if (!apiKey) {
    throw new Error('Please add your personal API key in AI Settings, or use the free Copy-Paste Bridge.');
  }

  const prompt = buildAiPrompt(subjectPrompt, complexity);
  const model = aiSettings.model.trim() || DEFAULT_MODELS[aiSettings.provider];
  let responseText = '';

  if (aiSettings.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 180)}`);
    }
    const data = await res.json();
    responseText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  } else if (aiSettings.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You design geometrically valid pattern-block illustrations. Return valid JSON only.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errBody.slice(0, 180)}`);
    }
    const data = await res.json();
    responseText = data?.choices?.[0]?.message?.content ?? '';
  } else {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        temperature: 0.4,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Claude API error (${res.status}): ${errBody.slice(0, 180)}`);
    }
    const data = await res.json();
    responseText = data?.content?.[0]?.text ?? '';
  }

  return parseAiDesignResponse(responseText, subjectPrompt, complexity, 'ai');
}

interface BuiltInTemplate {
  category: SubjectCategory;
  en: string;
  enArticle: string;
  es: string;
  esArticle: string;
  aliases: string[];
  recipe: () => RecipeTile[];
}

const INSTANT_TEMPLATES: BuiltInTemplate[] = [
  {
    category: 'animals',
    en: 'dinosaur',
    enArticle: 'a',
    es: 'dinosaurio',
    esArticle: 'un',
    aliases: ['dino', 'dinosaur', 'dinosaurio', 't-rex', 'trex', 'brontosaurus', 'triceratops', 'stegosaurus', 'raptor', 'reptile'],
    recipe: () => [
      hexL('body', 0, 0),
      tileAt('back', 'trap', -1.5, H / 2, 180),
      rhombFrom('tail1', { x: -2.5, y: H }, 180, 210),
      rhombFrom('tail2', addPt({ x: -2.5, y: H }, addPt(unitVec(180), unitVec(210))), 180, 210),
      sq('legB', -0.5, -H - 0.5),
      sq('legF', 0.5, -H - 0.5),
      triFrom('sp1', { x: -0.5, y: H }, 0),
      triFrom('sp2', { x: -1.5, y: H }, 0),
      sq('nk1', 1.5, 0.5),
      sq('nk2', 1.5, 1.5),
      tileAt('head', 'hex', 2.0, 2 + H, 0),
      triFrom('jaw', { x: 2.5, y: 2 }, 0),
    ],
  },
  {
    category: 'animals',
    en: 'unicorn',
    enArticle: 'a',
    es: 'unicornio',
    esArticle: 'un',
    aliases: ['unicorn', 'unicornio', 'pegasus', 'alicorn', 'pony', 'poni'],
    recipe: () => [
      hexL('body', 0, 0),
      rhombFrom('chest', { x: 0.5, y: -H }, 0, 60),
      rhombFrom('tail', { x: -1.5, y: H }, 180, 240),
      rhombFrom('legB', { x: -0.5, y: -H }, 240, 300),
      rhombFrom('legF', { x: 0.5, y: -H }, 300, 360),
      sq('neck', 1.5, H + 0.5),
      tileAt('head', 'hex', 2.0, 1 + 2 * H, 0),
      rhombFrom('horn', { x: 2.0, y: 1 + 3 * H }, 60, 90),
      triFrom('ear', { x: 1.0, y: 1 + 3 * H }, 0),
    ],
  },
  {
    category: 'animals',
    en: 'dragon',
    enArticle: 'a',
    es: 'dragón',
    esArticle: 'un',
    aliases: ['dragon', 'dragón', 'wyvern', 'monster', 'monstruo'],
    recipe: () => {
      const dTailEnd = addPt({ x: -1, y: 0 }, addPt(unitVec(180), unitVec(210)));
      return [
        hexL('body', 0, 0),
        tileAt('wing1', 'trap', -0.5, 1.5 * H, 0),
        triFrom('wing2', { x: -1, y: 2 * H }, 0),
        rhombFrom('wing3', { x: -1.5, y: H }, 90, 150),
        rhombFrom('tail1', { x: -1, y: 0 }, 180, 210),
        triFrom('tailTip', dTailEnd, 150),
        sq('legB', -0.5, -H - 0.5),
        sq('legF', 0.5, -H - 0.5),
        sq('neck', 1.5, H + 0.5),
        tileAt('head', 'hex', 2.0, 1 + 2 * H, 0),
        rhombFrom('fire', { x: 3.0, y: 1 + 2 * H }, 0, 30),
        triFrom('ear', { x: 1.0, y: 1 + 3 * H }, 0),
      ];
    },
  },
  {
    category: 'sea',
    en: 'mermaid',
    enArticle: 'a',
    es: 'sirena',
    esArticle: 'una',
    aliases: ['mermaid', 'sirena', 'princess', 'princesa', 'fairy', 'hada'],
    recipe: () => [
      tileAt('head', 'hex', 0, 2.5 + 2 * H, 0),
      rhombFrom('hairL', { x: -0.5, y: 2.5 + 3 * H }, 180, 210),
      rhombFrom('hairR', { x: 0.5, y: 2.5 + 3 * H }, 330, 360),
      sq('torso', 0, 2 + H / 2),
      triFrom('armL', { x: -0.5, y: 2 + H / 2 }, 180),
      triFrom('armR', { x: 0.5, y: 2 + H / 2 }, 0),
      tileAt('hips', 'trap', 0, 1.5 - H / 2, 180),
      rhombFrom('tail', { x: 0, y: 1.5 - H }, 240, 300),
      triFrom('finL', { x: 0, y: 1.5 - 3 * H }, 180),
      triFrom('finR', { x: 0, y: 1.5 - 3 * H }, 300),
    ],
  },
  {
    category: 'animals',
    en: 'penguin',
    enArticle: 'a',
    es: 'pingüino',
    esArticle: 'un',
    aliases: ['penguin', 'pingüino', 'pinguino', 'puffin'],
    recipe: () => [
      hexL('belly', 0, 0),
      hexL('head', 0, 2),
      triFrom('beak', { x: 1, y: 2 * H }, 300),
      rhombFrom('wingL', { x: -1, y: 0 }, 210, 240),
      rhombFrom('wingR', { x: 1, y: 0 }, 300, 330),
      triFrom('footL', { x: -1.0, y: -H }, 240),
      triFrom('footR', { x: 0.0, y: -H }, 240),
    ],
  },
  {
    category: 'animals',
    en: 'frog',
    enArticle: 'a',
    es: 'rana',
    esArticle: 'una',
    aliases: ['frog', 'rana', 'toad', 'sapo', 'tadpole'],
    recipe: () => [
      hexL('body', 0, 0),
      sq('eyeL', -0.7, H + 0.5),
      sq('eyeR', 0.7, H + 0.5),
      triFrom('legL', { x: -1.5, y: -H }, 0),
      triFrom('legR', { x: 0.5, y: -H }, 0),
      rhombFrom('footL', { x: -1.5, y: -H }, 180, 210),
      rhombFrom('footR', { x: 1.5, y: -H }, 330, 360),
    ],
  },
  {
    category: 'sea',
    en: 'octopus',
    enArticle: 'an',
    es: 'pulpo',
    esArticle: 'un',
    aliases: ['octopus', 'pulpo', 'squid', 'calamar', 'jellyfish', 'medusa'],
    recipe: () => [
      hexL('head', 0, 1),
      tileAt('skirt', 'trap', 0, -H / 2, 180),
      rhombFrom('t1', { x: -1.0, y: 0 }, 180, 210),
      rhombFrom('t2', { x: -0.5, y: -H }, 210, 240),
      rhombFrom('t3', { x: 0, y: -H }, 240, 270),
      rhombFrom('t4', { x: 0, y: -H }, 270, 300),
      rhombFrom('t5', { x: 0.5, y: -H }, 300, 330),
      rhombFrom('t6', { x: 1.0, y: 0 }, 330, 360),
    ],
  },
  {
    category: 'sea',
    en: 'shark',
    enArticle: 'a',
    es: 'tiburón',
    esArticle: 'un',
    aliases: ['shark', 'tiburón', 'tiburon', 'orca'],
    recipe: () => [
      tileAt('body1', 'hex', -0.5, 0, 0),
      tileAt('body2', 'trap', 1.25, H / 2, 180),
      triFrom('finTop', { x: -1, y: H }, 0),
      triFrom('finBot', { x: -0.5, y: -H }, 240),
      triFrom('snout', { x: 2.25, y: H }, 300),
      rhombFrom('tailT', { x: -1.5, y: 0 }, 120, 150),
      rhombFrom('tailB', { x: -1.5, y: 0 }, 210, 240),
    ],
  },
  {
    category: 'sea',
    en: 'dolphin',
    enArticle: 'a',
    es: 'delfín',
    esArticle: 'un',
    aliases: ['dolphin', 'delfín', 'delfin', 'porpoise'],
    recipe: () => [
      tileAt('body', 'hex', 0, 0, 0),
      triFrom('dorsal', { x: -0.5, y: H }, 0),
      rhombFrom('snout', { x: 1.0, y: 0 }, 330, 360),
      rhombFrom('tail1', { x: -1.0, y: 0 }, 150, 210),
      triFrom('flukeT', { x: -1.0 - 2 * H, y: 0 }, 120),
      triFrom('flukeB', { x: -1.0 - 2 * H, y: 0 }, 240),
    ],
  },
  {
    category: 'animals',
    en: 'flamingo',
    enArticle: 'a',
    es: 'flamenco',
    esArticle: 'un',
    aliases: ['flamingo', 'flamenco', 'stork', 'cigüeña', 'heron', 'swan', 'cisne', 'peacock'],
    recipe: () => [
      hexL('body', 0, 0),
      rhombFrom('wing', { x: -0.5, y: H }, 0, 60),
      rhombFrom('tail', { x: -1.0, y: 0 }, 180, 210),
      rhombFrom('leg1', { x: 0, y: -H }, 270, 300),
      rhombFrom('leg2', { x: -0.5, y: -H - 1 }, 240, 270),
      sq('nk1', 1.5, H + 0.5),
      sq('nk2', 1.5, H + 1.5),
      tileAt('head', 'hex', 2.0, 2 + 2 * H, 0),
      triFrom('beak', { x: 3.0, y: 2 + 2 * H }, 300),
    ],
  },
  {
    category: 'foods',
    en: 'pizza',
    enArticle: 'a',
    es: 'pizza',
    esArticle: 'una',
    aliases: ['pizza', 'cheese', 'queso', 'pie', 'slice'],
    recipe: () => [
      triFrom('tip', { x: 0, y: 0 }, 60),
      tileAt('mid', 'trap', 0, 1.5 * H, 180),
      triFrom('pL', { x: -1, y: 2 * H }, 0),
      triFrom('pC', { x: -0.5, y: 3 * H }, 300),
      triFrom('pR', { x: 0, y: 2 * H }, 0),
      sq('cL', -1, 3 * H + 0.5),
      sq('cC', 0, 3 * H + 0.5),
      sq('cR', 1, 3 * H + 0.5),
    ],
  },
  {
    category: 'foods',
    en: 'cake',
    enArticle: 'a',
    es: 'pastel',
    esArticle: 'un',
    aliases: ['cake', 'pastel', 'torta', 'birthday', 'cumpleaños', 'tart', 'tarta'],
    recipe: () => {
      const cTopL = addPt({ x: -0.5, y: 1 + H }, addPt(unitVec(75), unitVec(105)));
      const cTopR = addPt({ x: 0.5, y: 1 + H }, addPt(unitVec(75), unitVec(105)));
      return [
        sq('b1', -1.5, 0.5),
        sq('b2', -0.5, 0.5),
        sq('b3', 0.5, 0.5),
        sq('b4', 1.5, 0.5),
        tileAt('top1', 'trap', -1.0, 1 + H / 2, 0),
        tileAt('top2', 'trap', 1.0, 1 + H / 2, 0),
        triFrom('topC', { x: -0.5, y: 1 + H }, 300),
        rhombFrom('cL', { x: -0.5, y: 1 + H }, 75, 105),
        rhombFrom('cR', { x: 0.5, y: 1 + H }, 75, 105),
        triFrom('flL', { x: cTopL.x - 0.5, y: cTopL.y }, 0),
        triFrom('flR', { x: cTopR.x - 0.5, y: cTopR.y }, 0),
      ];
    },
  },
  {
    category: 'home',
    en: 'castle',
    enArticle: 'a',
    es: 'castillo',
    esArticle: 'un',
    aliases: ['castle', 'castillo', 'fortress', 'palace', 'palacio', 'tower', 'torre'],
    recipe: () => [
      sq('w1', -1, 0.5),
      sq('w2', 0, 0.5),
      sq('w3', 1, 0.5),
      sq('tL1', -2, 0.5),
      sq('tL2', -2, 1.5),
      sq('tR1', 2, 0.5),
      sq('tR2', 2, 1.5),
      sq('tC', 0, 1.5),
      triFrom('rL', { x: -2.5, y: 2 }, 0),
      triFrom('rC', { x: -0.5, y: 2 }, 0),
      triFrom('rR', { x: 1.5, y: 2 }, 0),
    ],
  },
  {
    category: 'home',
    en: 'crown',
    enArticle: 'a',
    es: 'corona',
    esArticle: 'una',
    aliases: ['crown', 'corona', 'tiara', 'king', 'rey', 'queen', 'reina'],
    recipe: () => [
      sq('b1', -1.5, 0.5),
      sq('b2', -0.5, 0.5),
      sq('b3', 0.5, 0.5),
      sq('b4', 1.5, 0.5),
      triFrom('p1', { x: -2, y: 1 }, 0),
      triFrom('p2', { x: -1, y: 1 }, 0),
      triFrom('p3', { x: 0, y: 1 }, 0),
      triFrom('p4', { x: 1, y: 1 }, 0),
      rhombFrom('gem', { x: 0, y: 1 }, 60, 120),
    ],
  },
  {
    category: 'sky',
    en: 'spaceship',
    enArticle: 'a',
    es: 'nave espacial',
    esArticle: 'una',
    aliases: ['ufo', 'ovni', 'spaceship', 'nave', 'alien', 'extraterrestre', 'saucer'],
    recipe: () => [
      tileAt('dome', 'trap', 0, H / 2, 0),
      tileAt('saucer', 'trap', 0, -H / 2, 0),
      triFrom('rimL', { x: -2, y: 0 }, 300),
      triFrom('rimR', { x: 1, y: 0 }, 300),
      rhombFrom('beamL', { x: -0.5, y: -H }, 240, 270),
      rhombFrom('beamR', { x: 0.5, y: -H }, 270, 300),
    ],
  },
  {
    category: 'foods',
    en: 'pumpkin',
    enArticle: 'a',
    es: 'calabaza',
    esArticle: 'una',
    aliases: ['pumpkin', 'calabaza', 'halloween', 'jack-o-lantern', 'squash'],
    recipe: () => [
      hexL('core', 0, 0),
      tileAt('sideL', 'trap', -1.0 - H / 2, 0, 90),
      tileAt('sideR', 'trap', 1.0 + H / 2, 0, 270),
      rhombFrom('stem', { x: 0, y: H }, 75, 105),
      triFrom('leaf', { x: 0.15, y: H }, 60),
    ],
  },
  {
    category: 'mountain',
    en: 'snowman',
    enArticle: 'a',
    es: 'muñeco de nieve',
    esArticle: 'un',
    aliases: ['snowman', 'snow', 'nieve', 'muñeco', 'frosty', 'winter', 'invierno'],
    recipe: () => [
      hexL('bot', 0, 0),
      tileAt('mid', 'hex', 0, 2 * H, 0),
      tileAt('head', 'trap', 0, 3.5 * H, 0),
      sq('hat', 0, 4 * H + 0.5),
      rhombFrom('armL', { x: -1, y: 2 * H }, 150, 180),
      rhombFrom('armR', { x: 1, y: 2 * H }, 0, 30),
    ],
  },
  {
    category: 'home',
    en: 'ghost',
    enArticle: 'a',
    es: 'fantasma',
    esArticle: 'un',
    aliases: ['ghost', 'fantasma', 'spooky', 'boo', 'spirit'],
    recipe: () => [
      hexL('head', 0, 2),
      sq('b1', -0.5, 2 * H - 1 - 0.5),
      sq('b2', 0.5, 2 * H - 1 - 0.5),
      triFrom('h1', { x: -1, y: 2 * H - 2 }, 300),
      triFrom('h2', { x: 0, y: 2 * H - 2 }, 300),
      triFrom('armL', { x: -1, y: 2 * H - 1.5 }, 180),
      triFrom('armR', { x: 1, y: 2 * H - 1.5 }, 0),
    ],
  },
  {
    category: 'vehicles',
    en: 'tractor',
    enArticle: 'a',
    es: 'tractor',
    esArticle: 'un',
    aliases: ['tractor', 'bulldozer', 'excavator', 'digger', 'farm', 'granja'],
    recipe: () => [
      tileAt('wheelB', 'hex', -0.5, 0, 0),
      sq('cab', -0.5, H + 0.5),
      sq('hood', 1.0, 0.5),
      tileAt('roof', 'trap', -0.5, H + 1 + H / 2, 0),
      triFrom('wheelF', { x: 0.5, y: 0 }, 300),
      rhombFrom('pipe', { x: 0.8, y: 1 }, 75, 105),
    ],
  },
  {
    category: 'sea',
    en: 'submarine',
    enArticle: 'a',
    es: 'submarino',
    esArticle: 'un',
    aliases: ['submarine', 'submarino', 'sub'],
    recipe: () => [
      tileAt('mid', 'hex', 0, 0, 30),
      tileAt('front', 'trap', H + H / 2, 0, 90),
      tileAt('back', 'trap', -H - H / 2, 0, 270),
      sq('tower', 0, 1 + 0.5),
      rhombFrom('scope', { x: 0, y: 2 }, 60, 90),
      triFrom('propT', { x: -2 * H, y: 0.5 }, 150),
      triFrom('propB', { x: -2 * H, y: -0.5 }, 210),
    ],
  },
  {
    category: 'sky',
    en: 'star',
    enArticle: 'a',
    es: 'estrella',
    esArticle: 'una',
    aliases: ['star', 'estrella', 'comet', 'cometa', 'wand', 'magic'],
    recipe: () => [hexL('core', 0, 0), ...radial6(triFrom('pt', { x: -0.5, y: H }, 0))],
  },
  {
    category: 'home',
    en: 'gem',
    enArticle: 'a',
    es: 'diamante',
    esArticle: 'un',
    aliases: ['gem', 'diamond', 'diamante', 'gema', 'crystal', 'cristal', 'jewel', 'treasure'],
    recipe: () => [
      tileAt('top', 'trap', 0, H / 2, 0),
      triFrom('bL', { x: -1, y: 0 }, 300),
      triFrom('bM', { x: -0.5, y: -H }, 0),
      triFrom('bR', { x: 0, y: 0 }, 300),
      triFrom('bTip', { x: -0.5, y: -H }, 300),
    ],
  },
  {
    category: 'sky',
    en: 'kite',
    enArticle: 'a',
    es: 'cometa',
    esArticle: 'una',
    aliases: ['kite', 'cometa', 'papalote'],
    recipe: () => [
      rhombFrom('top', { x: 0, y: 0 }, 60, 120),
      triFrom('bot', { x: -0.5, y: 0 }, 300),
      rhombFrom('tail1', { x: 0, y: -H }, 240, 270),
      rhombFrom('tail2', addPt({ x: 0, y: -H }, addPt(unitVec(240), unitVec(270))), 270, 300),
    ],
  },
  {
    category: 'animals',
    en: 'ladybug',
    enArticle: 'a',
    es: 'mariquita',
    esArticle: 'una',
    aliases: ['ladybug', 'mariquita', 'beetle', 'escarabajo'],
    recipe: () => [
      hexL('body', 0, 0),
      tileAt('head', 'trap', 0, 1.5 * H, 0),
      ...sym(rhombFrom('ant', { x: 0.25, y: 2 * H }, 60, 90)),
      ...sym(rhombFrom('leg1', { x: 1, y: 0 }, 0, 30)),
      ...sym(rhombFrom('leg2', { x: 0.5, y: -H }, 300, 330)),
    ],
  },
];

const EXTRA_SPANISH_DICT: Record<string, { es: string; enArt: string; esArt: string; cat: SubjectCategory }> = {
  koala: { es: 'koala', enArt: 'a', esArt: 'un', cat: 'animals' },
  panda: { es: 'panda', enArt: 'a', esArt: 'un', cat: 'animals' },
  tiger: { es: 'tigre', enArt: 'a', esArt: 'un', cat: 'animals' },
  zebra: { es: 'cebra', enArt: 'a', esArt: 'una', cat: 'animals' },
  kangaroo: { es: 'canguro', enArt: 'a', esArt: 'un', cat: 'animals' },
  croc: { es: 'cocodrilo', enArt: 'a', esArt: 'un', cat: 'animals' },
  crocodile: { es: 'cocodrilo', enArt: 'a', esArt: 'un', cat: 'animals' },
  alligator: { es: 'caimán', enArt: 'an', esArt: 'un', cat: 'animals' },
  hippo: { es: 'hipopótamo', enArt: 'a', esArt: 'un', cat: 'animals' },
  hippopotamus: { es: 'hipopótamo', enArt: 'a', esArt: 'un', cat: 'animals' },
  banana: { es: 'plátano', enArt: 'a', esArt: 'un', cat: 'foods' },
  strawberry: { es: 'fresa', enArt: 'a', esArt: 'una', cat: 'foods' },
  donut: { es: 'dona', enArt: 'a', esArt: 'una', cat: 'foods' },
  taco: { es: 'taco', enArt: 'a', esArt: 'un', cat: 'foods' },
  cookie: { es: 'galleta', enArt: 'a', esArt: 'una', cat: 'foods' },
  volcano: { es: 'volcán', enArt: 'a', esArt: 'un', cat: 'mountain' },
  guitar: { es: 'guitarra', enArt: 'a', esArt: 'una', cat: 'home' },
  windmill: { es: 'molino', enArt: 'a', esArt: 'un', cat: 'home' },
  bicycle: { es: 'bicicleta', enArt: 'a', esArt: 'una', cat: 'vehicles' },
  bike: { es: 'bicicleta', enArt: 'a', esArt: 'una', cat: 'vehicles' },
  firetruck: { es: 'camión de bomberos', enArt: 'a', esArt: 'un', cat: 'vehicles' },
  ambulance: { es: 'ambulancia', enArt: 'an', esArt: 'una', cat: 'vehicles' },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildProceduralRecipe(seed: number, complexity: ComplexityLevel): RecipeTile[] {
  const variant = seed % 5;
  const want = Math.max(5, Math.min(20, complexity * 3 + 3));

  if (variant === 0) {
    // Symmetric winged/crested figure
    const r: RecipeTile[] = [
      hexL('core', 0, 0),
      tileAt('top', 'trap', 0, 1.5 * H, 0),
      ...sym(rhombFrom('wing', { x: 1.0, y: 0 }, 0, 30)),
      ...sym(triFrom('crest', { x: 0.5, y: 2 * H }, 0)),
    ];
    if (want >= 8) r.push(...sym(rhombFrom('foot', { x: 0.5, y: -H }, 270, 300)));
    if (want >= 11) r.push(...sym(rhombFrom('wing2', { x: 1.0, y: 0 }, 30, 60)));
    return r;
  }
  if (variant === 1) {
    // Radial botanical / star burst
    const r: RecipeTile[] = [
      hexL('core', 0, 0),
      ...radial6(rhombFrom('pet', { x: -0.5, y: H }, 0, 60)),
    ];
    if (want >= 12) r.push(...radial6(triFrom('tip', { x: 0.5, y: H }, 30)));
    return r;
  }
  if (variant === 2) {
    // Architectural stacked silhouette
    const r: RecipeTile[] = [
      sq('bL', -0.5, 0.5),
      sq('bR', 0.5, 0.5),
      tileAt('mid', 'trap', 0, 1 + H / 2, 0),
      triFrom('roof', { x: -0.5, y: 1 + H }, 0),
      ...sym(triFrom('side', { x: 1.0, y: 0 }, 0)),
    ];
    if (want >= 9) r.push(...sym(sq('wing', 1.5, 0.5)));
    return r;
  }
  if (variant === 3) {
    // Standing creature silhouette
    const r: RecipeTile[] = [
      hexL('body', 0, 0),
      tileAt('head', 'hex', 0, 2 * H, 0),
      ...sym(triFrom('ear', { x: 0.5, y: 3 * H }, 60)),
      ...sym(rhombFrom('arm', { x: 1.0, y: H }, 330, 360)),
      ...sym(triFrom('foot', { x: 0, y: -H }, 240)),
    ];
    return r;
  }
  // Rolling / gliding vehicle or sea creature silhouette
  return [
    hexL('mid', 0, 0),
    tileAt('front', 'trap', 1.25, 0, 90),
    rhombFrom('finTop', { x: -0.5, y: H }, 0, 60),
    triFrom('tailT', { x: -1.0, y: 0 }, 120),
    triFrom('tailB', { x: -1.0, y: 0 }, 240),
    rhombFrom('baseL', { x: -0.5, y: -H }, 210, 240),
    rhombFrom('baseR', { x: 0.5, y: -H }, 300, 330),
  ];
}

/**
 * Instantly creates a valid, zero-overlap bilingual pattern-block illustration
 * straight from a typed word (no API key or copy-paste required).
 */
export function generateInstantDesign(
  rawPrompt: string,
  complexity: ComplexityLevel,
  librarySubjects: ResolvedSubject[]
): ActiveDesign {
  const clean = rawPrompt.trim();
  const displayWord = clean || 'surprise';
  const norm = displayWord
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const tokens = norm.split(/[^a-z0-9]+/).filter(Boolean);

  // 1. Check dedicated instant templates first
  const matchedTemplate =
    INSTANT_TEMPLATES.find((t) => t.aliases.includes(norm)) ??
    INSTANT_TEMPLATES.find((t) =>
      tokens.some((tok) => t.aliases.some((a) => a === tok || (tok.length >= 4 && a.includes(tok))))
    );

  if (matchedTemplate) {
    const tiles = compileRecipe(matchedTemplate.recipe(), complexity, { skipOverlaps: true });
    const useOriginal = !matchedTemplate.aliases.includes(norm);
    return {
      id: `ai-instant-${Date.now()}`,
      source: 'ai',
      category: matchedTemplate.category,
      categories: [matchedTemplate.category],
      en: useOriginal ? displayWord : matchedTemplate.en,
      enArticle: matchedTemplate.enArticle,
      es: useOriginal ? EXTRA_SPANISH_DICT[norm]?.es ?? matchedTemplate.es : matchedTemplate.es,
      esArticle: matchedTemplate.esArticle,
      complexity,
      tiles,
    };
  }

  // 2. Check existing rich 141-design library for semantic/keyword matches
  const matchedLibrary =
    librarySubjects.find((s) => {
      const en = s.en.toLowerCase();
      const es = s.es.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return en === norm || es === norm;
    }) ??
    librarySubjects.find((s) => {
      const hay = [s.en, s.es, ...(s.keywords ?? [])]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return tokens.some((tok) => tok.length >= 3 && hay.includes(tok));
    });

  if (matchedLibrary) {
    const tiles = compileRecipe(matchedLibrary.recipe, complexity, { skipOverlaps: true });
    const dict = EXTRA_SPANISH_DICT[norm];
    const keepUserWord =
      matchedLibrary.en.toLowerCase() !== norm &&
      matchedLibrary.es.toLowerCase() !== displayWord.toLowerCase();
    return {
      id: `ai-instant-${Date.now()}`,
      source: 'ai',
      category: dict?.cat ?? matchedLibrary.categories[0],
      categories: [...matchedLibrary.categories],
      en: keepUserWord ? displayWord : matchedLibrary.en,
      enArticle: dict?.enArt ?? matchedLibrary.enArticle,
      es: keepUserWord ? dict?.es ?? displayWord : matchedLibrary.es,
      esArticle: dict?.esArt ?? matchedLibrary.esArticle,
      complexity,
      tiles,
    };
  }

  // 3. Procedural deterministic geometric composer for any completely novel word
  const dict = EXTRA_SPANISH_DICT[norm];
  const seed = hashSeed(norm);
  const recipe = buildProceduralRecipe(seed, complexity);
  const tiles = compileRecipe(recipe, complexity, { skipOverlaps: true });

  return {
    id: `ai-instant-${Date.now()}`,
    source: 'ai',
    category: dict?.cat ?? 'animals',
    categories: [dict?.cat ?? 'animals'],
    en: displayWord,
    enArticle: dict?.enArt ?? (/^[aeiou]/i.test(displayWord) ? 'an' : 'a'),
    es: dict?.es ?? displayWord,
    esArticle: dict?.esArt ?? 'un',
    complexity,
    tiles,
  };
}
