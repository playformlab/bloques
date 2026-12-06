import { H, centerTiles, compileRecipe, normalizeAngle, tilesOverlap } from './geometry';
import type {
  ActiveDesign,
  AiProvider,
  AiSettings,
  ComplexityLevel,
  RecipeTile,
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
