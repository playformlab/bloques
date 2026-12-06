import type { ModalTab } from './components/AiModal';
import type { SheetLayout } from './engine/layout';
import type {
  ActiveDesign,
  AiSettings,
  BoxLimits,
  CategoryId,
  ComplexityFilter,
  ComplexityLevel,
  ResolvedSubject,
  ShapeId,
  SheetSettings,
  SubjectCategory,
  TilePalette,
  UiMode,
} from './types';

export interface StudioController {
  uiMode: UiMode;
  onChangeUiMode: (mode: UiMode) => void;

  palette: TilePalette;
  boxLimits: BoxLimits;
  sheetSettings: SheetSettings;
  aiSettings: AiSettings;

  resolvedSubjects: ResolvedSubject[];
  visibleSubjects: ResolvedSubject[];
  filteredSubjects: ResolvedSubject[];
  hiddenSubjects: ResolvedSubject[];
  favouritesSet: Set<string>;
  visibleFavouritesCount: number;
  categoryCounts: Record<CategoryId, number>;
  subjectFitsBoxMap: Record<string, boolean>;

  query: string;
  activeCategory: CategoryId;
  difficultyFilter: ComplexityFilter;
  favouritesOnly: boolean;
  fitsBoxOnly: boolean;

  design: ActiveDesign;
  layout: SheetLayout;
  boxLimitWarnings: Array<{ shape: ShapeId; used: number; limit: number }>;
  shapeCounts: Record<ShapeId, number>;
  navIndex: number;
  activeHasMetaOverride: boolean;
  lastRemoved: { id: string; label: string } | null;

  editMode: boolean;
  editorMode: boolean;
  editingWords: boolean;
  editingCategories: boolean;
  selectedTileId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  isModified: boolean;

  hasApiKey: boolean;
  isGenerating: boolean;
  aiError: string | null;
  exportingPng: boolean;

  onQueryChange: (q: string) => void;
  onCategoryChange: (cat: CategoryId) => void;
  onDifficultyFilterChange: (f: ComplexityFilter) => void;
  onToggleFavouritesOnly: () => void;
  onToggleFitsBoxOnly: () => void;
  onShowAllFavourites: () => void;

  onSelectSubject: (subject: ResolvedSubject) => void;
  onStepDesign: (delta: -1 | 1) => void;
  onToggleFavourite: (subjectId: string) => void;
  onToggleEditorMode: () => void;
  onRemoveSubject: (subjectId: string) => void;
  onRemoveActiveDesign: () => void;
  onUndoRemove: () => void;
  onDismissLastRemoved: () => void;
  onRestoreSubject: (subjectId: string) => void;
  onRestoreAllSubjects: () => void;

  onChangeColor: (shape: ShapeId, hex: string) => void;
  onApplyPreset: (colors: TilePalette) => void;
  onUpdateSettings: (patch: Partial<SheetSettings>) => void;
  onUpdateBoxLimit: (shape: ShapeId, count: number) => void;
  onResetBoxLimits: () => void;

  onToggleEditMode: () => void;
  onSetEditMode: (active: boolean) => void;
  onToggleEditingWords: () => void;
  onToggleEditingCategories: () => void;
  onCloseWordEditor: () => void;
  onCloseCategoryEditor: () => void;

  onSelectTile: (id: string | null) => void;
  onPreviewTileMove: (id: string, x: number, y: number) => void;
  onCommitTileMove: (id: string, x: number, y: number) => void;
  onQuickRotateTile: (id: string) => void;
  onAddTile: (shape: ShapeId) => void;
  onRotateSelected: (deltaDeg: number) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;

  onUpdateWords: (fields: Partial<Pick<ActiveDesign, 'en' | 'enArticle' | 'es' | 'esArticle'>>) => void;
  onToggleCategory: (category: SubjectCategory) => void;
  onUpdateRating: (rating: ComplexityLevel) => void;
  onResetMeta: () => void;

  onPromptSubmit: (promptText: string) => void;
  onOpenAiModal: (tab: ModalTab, promptText?: string) => void;

  onDownloadPdf: () => void;
  onDownloadPng: () => void;
  onPrint: () => void;
}
