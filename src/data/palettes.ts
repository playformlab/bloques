import type { BoxLimits, CategoryId, PalettePreset, ShapeId, TilePalette } from '../types';

export interface ShapeMeta {
  id: ShapeId;
  en: string;
  es: string;
  shortEn: string;
  sides: number;
  defaultLimit: number;
}

export const SHAPE_ORDER: ShapeId[] = ['hex', 'trap', 'tri', 'wide', 'thin', 'square'];

export const SHAPE_META: Record<ShapeId, ShapeMeta> = {
  hex: {
    id: 'hex',
    en: 'Hexagon',
    es: 'Hexágono',
    shortEn: 'Hex',
    sides: 6,
    defaultLimit: 15,
  },
  trap: {
    id: 'trap',
    en: 'Trapezoid',
    es: 'Trapecio',
    shortEn: 'Trap',
    sides: 4,
    defaultLimit: 25,
  },
  tri: {
    id: 'tri',
    en: 'Triangle',
    es: 'Triángulo',
    shortEn: 'Tri',
    sides: 3,
    defaultLimit: 35,
  },
  wide: {
    id: 'wide',
    en: 'Wide Rhombus',
    es: 'Rombo ancho',
    shortEn: 'Wide',
    sides: 4,
    defaultLimit: 25,
  },
  thin: {
    id: 'thin',
    en: 'Thin Rhombus',
    es: 'Rombo fino',
    shortEn: 'Thin',
    sides: 4,
    defaultLimit: 30,
  },
  square: {
    id: 'square',
    en: 'Square',
    es: 'Cuadrado',
    shortEn: 'Square',
    sides: 4,
    defaultLimit: 25,
  },
};

/** Exact colors from the user's 155-piece wooden Pattern Blocks set */
export const DEFAULT_PALETTE: TilePalette = {
  hex: '#E63B2E',    // Red hexagon
  trap: '#F5DA1B',   // Yellow trapezoid
  tri: '#F27420',    // Orange triangle
  wide: '#68B22E',   // Green wide rhombus
  thin: '#12B3D6',   // Turquoise/blue thin rhombus
  square: '#8B5EA8', // Purple square
};

export const DEFAULT_BOX_LIMITS: BoxLimits = {
  hex: 15,
  trap: 25,
  tri: 35,
  wide: 25,
  thin: 30,
  square: 25,
};

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'our-155',
    name: 'Our 155-pc Set',
    description: 'Red hex, yellow trap, orange tri, green wide, turquoise thin, purple square',
    colors: { ...DEFAULT_PALETTE },
  },
  {
    id: 'classic',
    name: 'Classic Classroom',
    description: 'Yellow hex, red trap, green tri, blue wide, tan thin, orange square',
    colors: {
      hex: '#F6D32D',
      trap: '#E03E36',
      tri: '#4FA64F',
      wide: '#2E78C9',
      thin: '#E4C39A',
      square: '#F08024',
    },
  },
  {
    id: 'montessori',
    name: 'Warm Montessori',
    description: 'Muted terracotta, ochre, sage, slate blue, natural birch, plum',
    colors: {
      hex: '#C85A44',
      trap: '#E0B44C',
      tri: '#D98548',
      wide: '#6D9468',
      thin: '#5C98A8',
      square: '#7D6891',
    },
  },
  {
    id: 'pastel',
    name: 'Soft Pastel',
    description: 'Gentle low-ink watercolor hues',
    colors: {
      hex: '#F28B82',
      trap: '#FDE293',
      tri: '#FCAD70',
      wide: '#A8DAB5',
      thin: '#8ED6E8',
      square: '#C5A3DF',
    },
  },
];

export const QUICK_SWATCHES: string[] = [
  '#E63B2E', // Red
  '#F27420', // Orange
  '#F5DA1B', // Yellow
  '#68B22E', // Green
  '#12B3D6', // Turquoise
  '#2E78C9', // Cobalt Blue
  '#8B5EA8', // Purple
  '#E46C9B', // Pink
  '#E4C39A', // Natural Tan/Wood
  '#9C6644', // Warm Brown
  '#5A6270', // Slate
  '#1E1D1B', // Charcoal
];

export interface CategoryMeta {
  id: CategoryId;
  en: string;
  es: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', en: 'All', es: 'Todo' },
  { id: 'animals', en: 'Animals', es: 'Animales' },
  { id: 'vehicles', en: 'Vehicles', es: 'Vehículos' },
  { id: 'plants', en: 'Plants', es: 'Plantas' },
  { id: 'foods', en: 'Foods', es: 'Comida' },
  { id: 'sea', en: 'Under the Sea', es: 'Mar' },
  { id: 'sky', en: 'Sky', es: 'Cielo' },
  { id: 'beach', en: 'Beach', es: 'Playa' },
  { id: 'mountain', en: 'Mountain', es: 'Montaña' },
  { id: 'home', en: 'Home & Shapes', es: 'Casa y Formas' },
  { id: 'abc', en: 'ABC', es: 'ABC' },
  { id: 'numbers', en: 'Numbers', es: 'Números' },
];

export const PAPER_MM = {
  a4: { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
} as const;
