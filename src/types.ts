export type ShapeId = 'hex' | 'trap' | 'tri' | 'wide' | 'thin' | 'square';

export type CategoryId =
  | 'all'
  | 'animals'
  | 'vehicles'
  | 'plants'
  | 'foods'
  | 'sea'
  | 'sky'
  | 'beach'
  | 'mountain'
  | 'home'
  | 'abc'
  | 'numbers';

export type SubjectCategory = Exclude<CategoryId, 'all'>;

export type ComplexityLevel = 1 | 2 | 3 | 4 | 5;
export type ComplexityFilter = 'all' | ComplexityLevel;
export type VisualStyle = 'color' | 'outline' | 'silhouette';
export type ScaleMode = 'true-size' | 'fit';
export type PaperSize = 'a4' | 'letter';
export type Orientation = 'portrait' | 'landscape';
export type WordCase = 'upper' | 'lower';
export type AiProvider = 'gemini' | 'openai' | 'anthropic';
export type UiMode = 'atelier' | 'playroom' | 'workshop';

export interface Point {
  x: number;
  y: number;
}

export interface Tile {
  id: string;
  shape: ShapeId;
  x: number; // world coordinates in unit edge lengths (+x right, +y up)
  y: number;
  rot: number; // degrees CCW (multiples of 30 or 15 for radial/arch accents)
}

export interface RecipeTile {
  id: string;
  shape: ShapeId;
  x?: number;
  y?: number;
  rot?: number;
  attachTo?: string;
  parentEdge?: number;
  myEdge?: number;
  slide?: number;
  gap?: number;
  /** Optional level filtering for legacy/AI compilation */
  minLevel?: ComplexityLevel;
  maxLevel?: ComplexityLevel;
}

export interface PatternSubject {
  id: string;
  category: SubjectCategory;
  /** Optional additional default categories */
  categories?: SubjectCategory[];
  /** Fixed difficulty rating (1 = very easy, 5 = big challenge) */
  rating: ComplexityLevel;
  en: string;
  enArticle: string;
  es: string;
  esArticle: string;
  keywords?: string[];
  preferredOrientation?: Orientation;
  recipe: RecipeTile[];
}

/** User-edited metadata overrides persisted per library illustration */
export interface SubjectOverride {
  categories?: SubjectCategory[];
  en?: string;
  enArticle?: string;
  es?: string;
  esArticle?: string;
  rating?: ComplexityLevel;
}

export type SubjectOverridesMap = Record<string, SubjectOverride>;

/** Library illustration with any user overrides applied */
export interface ResolvedSubject extends PatternSubject {
  categories: SubjectCategory[];
  hasOverride: boolean;
}

export interface ActiveDesign {
  id: string;
  source: 'library' | 'ai' | 'pasted' | 'custom';
  category: SubjectCategory;
  categories: SubjectCategory[];
  en: string;
  enArticle: string;
  es: string;
  esArticle: string;
  complexity: ComplexityLevel;
  tiles: Tile[];
}

export type TilePalette = Record<ShapeId, string>;
export type BoxLimits = Record<ShapeId, number>;

export interface PalettePreset {
  id: string;
  name: string;
  description: string;
  colors: TilePalette;
}

export interface SheetSettings {
  visualStyle: VisualStyle;
  scaleMode: ScaleMode;
  paperSize: PaperSize;
  orientation: Orientation;
  tileEdgeMm: number;
  wordCase: WordCase;
  showArticles: boolean;
  showRuler: boolean;
  showPieceCounts: boolean;
  checkBoxLimits: boolean;
}

export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  model: string;
}
