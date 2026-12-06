import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiModal, type ModalTab } from './components/AiModal';
import { AtelierUi } from './components/uis/AtelierUi';
import { PlayroomUi } from './components/uis/PlayroomUi';
import { WorkshopUi } from './components/uis/WorkshopUi';
import { LIBRARY_SUBJECTS } from './data/library';
import {
  CATEGORIES,
  DEFAULT_BOX_LIMITS,
  DEFAULT_PALETTE,
  PAPER_MM,
  SHAPE_ORDER,
} from './data/palettes';
import {
  DEFAULT_MODELS,
  generateDesignWithApi,
  generateInstantDesign,
  parseAiDesignResponse,
} from './engine/ai';
import { downloadPdf, downloadPng } from './engine/export';
import { compileRecipe, countShapes, getBoundingBox, normalizeAngle } from './engine/geometry';
import { computeSheetLayout } from './engine/layout';
import type { StudioController } from './studioTypes';
import type {
  ActiveDesign,
  AiSettings,
  BoxLimits,
  CategoryId,
  ComplexityFilter,
  ComplexityLevel,
  PatternSubject,
  ResolvedSubject,
  ShapeId,
  SheetSettings,
  SubjectCategory,
  SubjectOverride,
  SubjectOverridesMap,
  Tile,
  TilePalette,
  UiMode,
} from './types';

const STORAGE_KEYS = {
  palette: 'bloques_palette_v1',
  limits: 'bloques_box_limits_v1',
  sheet: 'bloques_sheet_settings_v3',
  ai: 'bloques_ai_settings_v1',
  favourites: 'bloques_favourites_v1',
  overrides: 'bloques_subject_overrides_v1',
  hidden: 'bloques_hidden_subjects_v1',
  uiMode: 'bloques_ui_mode_v2',
} as const;

const VALID_UI_MODES: readonly UiMode[] = ['playroom', 'atelier', 'workshop'];

function getInitialUiMode(): UiMode {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('ui');
    if (q && (VALID_UI_MODES as readonly string[]).includes(q)) {
      return q as UiMode;
    }
    const stored = localStorage.getItem(STORAGE_KEYS.uiMode);
    if (stored && (VALID_UI_MODES as readonly string[]).includes(stored)) {
      return stored as UiMode;
    }
  } catch {
    // ignore storage/URL errors
  }
  return 'playroom';
}

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadStorageStringList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    return [];
  }
}

function loadOverrides(key: string): SubjectOverridesMap {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as SubjectOverridesMap;
  } catch {
    return {};
  }
}

function saveStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors in restricted iframes
  }
}

const DEFAULT_SHEET_SETTINGS: SheetSettings = {
  visualStyle: 'color',
  scaleMode: 'true-size',
  paperSize: 'a4',
  orientation: 'landscape',
  tileEdgeMm: 25,
  wordCase: 'upper',
  showArticles: false,
  showRuler: true,
  showPieceCounts: true,
  checkBoxLimits: true,
};

const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: 'gemini',
  apiKey: '',
  model: DEFAULT_MODELS.gemini,
};

function resolveSubject(base: PatternSubject, override?: SubjectOverride): ResolvedSubject {
  const defaultCats: SubjectCategory[] =
    base.categories && base.categories.length > 0 ? base.categories : [base.category];
  const categories: SubjectCategory[] =
    override?.categories && override.categories.length > 0 ? override.categories : defaultCats;
  const hasOverride = Boolean(override && Object.keys(override).length > 0);
  return {
    ...base,
    category: categories[0],
    categories,
    en: override?.en ?? base.en,
    enArticle: override?.enArticle ?? base.enArticle,
    es: override?.es ?? base.es,
    esArticle: override?.esArticle ?? base.esArticle,
    rating: override?.rating ?? base.rating,
    hasOverride,
  };
}

function buildLibraryDesign(subject: ResolvedSubject): ActiveDesign {
  return {
    id: subject.id,
    source: 'library',
    category: subject.categories[0],
    categories: [...subject.categories],
    en: subject.en,
    enArticle: subject.enArticle,
    es: subject.es,
    esArticle: subject.esArticle,
    complexity: subject.rating,
    tiles: compileRecipe(subject.recipe, 5, { skipOverlaps: false }),
  };
}

export default function App() {
  const [uiMode, setUiMode] = useState<UiMode>(getInitialUiMode);

  const handleChangeUiMode = useCallback((mode: UiMode) => {
    setUiMode(mode);
    try {
      localStorage.setItem(STORAGE_KEYS.uiMode, mode);
      const url = new URL(window.location.href);
      url.searchParams.set('ui', mode);
      window.history.replaceState(null, '', url.toString());
    } catch {
      // ignore URL/storage errors
    }
  }, []);

  const [palette, setPalette] = useState<TilePalette>(() =>
    loadStorage(STORAGE_KEYS.palette, DEFAULT_PALETTE)
  );
  const [boxLimits, setBoxLimits] = useState<BoxLimits>(() =>
    loadStorage(STORAGE_KEYS.limits, DEFAULT_BOX_LIMITS)
  );
  const [sheetSettings, setSheetSettings] = useState<SheetSettings>(() =>
    loadStorage(STORAGE_KEYS.sheet, DEFAULT_SHEET_SETTINGS)
  );
  const [aiSettings, setAiSettings] = useState<AiSettings>(() =>
    loadStorage(STORAGE_KEYS.ai, DEFAULT_AI_SETTINGS)
  );
  const [favouriteIds, setFavouriteIds] = useState<string[]>(() =>
    loadStorageStringList(STORAGE_KEYS.favourites)
  );
  const [subjectOverrides, setSubjectOverrides] = useState<SubjectOverridesMap>(() =>
    loadOverrides(STORAGE_KEYS.overrides)
  );
  const [hiddenIds, setHiddenIds] = useState<string[]>(() =>
    loadStorageStringList(STORAGE_KEYS.hidden)
  );
  const [lastRemoved, setLastRemoved] = useState<{ id: string; label: string } | null>(null);

  const favouritesSet = useMemo(() => new Set(favouriteIds), [favouriteIds]);
  const hiddenSet = useMemo(() => new Set(hiddenIds), [hiddenIds]);
  const resolvedSubjects = useMemo(
    () => LIBRARY_SUBJECTS.map((s) => resolveSubject(s, subjectOverrides[s.id])),
    [subjectOverrides]
  );
  const visibleSubjects = useMemo(
    () => resolvedSubjects.filter((s) => !hiddenSet.has(s.id)),
    [resolvedSubjects, hiddenSet]
  );
  const hiddenSubjects = useMemo(
    () => resolvedSubjects.filter((s) => hiddenSet.has(s.id)),
    [resolvedSubjects, hiddenSet]
  );
  const visibleFavouritesCount = useMemo(
    () => visibleSubjects.filter((s) => favouritesSet.has(s.id)).length,
    [visibleSubjects, favouritesSet]
  );

  // Precompute whether each subject fits within the user's physical box piece limits
  const subjectShapeCountsMap = useMemo(() => {
    const map: Record<string, Record<ShapeId, number>> = {};
    for (const subj of LIBRARY_SUBJECTS) {
      map[subj.id] = countShapes(compileRecipe(subj.recipe, 5, { skipOverlaps: false }));
    }
    return map;
  }, []);

  const subjectFitsBoxMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const subj of LIBRARY_SUBJECTS) {
      const used = subjectShapeCountsMap[subj.id];
      map[subj.id] = SHAPE_ORDER.every((shape) => used[shape] <= boxLimits[shape]);
    }
    return map;
  }, [subjectShapeCountsMap, boxLimits]);

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<ComplexityFilter>('all');
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [fitsBoxOnly, setFitsBoxOnly] = useState(false);

  const baseMatchingSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const needle = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return visibleSubjects.filter((s) => {
      if (favouritesOnly && !favouritesSet.has(s.id)) return false;
      if (fitsBoxOnly && !subjectFitsBoxMap[s.id]) return false;
      if (difficultyFilter !== 'all' && s.rating !== difficultyFilter) return false;
      if (!needle) return true;
      const hay = [s.en, s.es, ...s.categories, ...(s.keywords ?? [])]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return hay.includes(needle);
    });
  }, [
    visibleSubjects,
    favouritesSet,
    favouritesOnly,
    fitsBoxOnly,
    subjectFitsBoxMap,
    query,
    difficultyFilter,
  ]);

  const categoryCounts = useMemo(() => {
    const counts = {} as Record<CategoryId, number>;
    for (const cat of CATEGORIES) {
      counts[cat.id] = 0;
    }
    counts.all = baseMatchingSubjects.length;
    for (const s of baseMatchingSubjects) {
      for (const c of s.categories) {
        counts[c] = (counts[c] ?? 0) + 1;
      }
    }
    return counts;
  }, [baseMatchingSubjects]);

  const filteredSubjects = useMemo(() => {
    if (activeCategory === 'all') return baseMatchingSubjects;
    return baseMatchingSubjects.filter((s) => s.categories.includes(activeCategory));
  }, [baseMatchingSubjects, activeCategory]);

  const [design, setDesign] = useState<ActiveDesign>(() => {
    const initialOverrides = loadOverrides(STORAGE_KEYS.overrides);
    const initialHidden = new Set(loadStorageStringList(STORAGE_KEYS.hidden));
    const baseFirst =
      LIBRARY_SUBJECTS.find((s) => !initialHidden.has(s.id)) ?? LIBRARY_SUBJECTS[0];
    const first = resolveSubject(baseFirst, initialOverrides[baseFirst.id]);
    return buildLibraryDesign(first);
  });

  // Undo / Redo history for canvas tile edits
  const [undoStack, setUndoStack] = useState<Tile[][]>([]);
  const [redoStack, setRedoStack] = useState<Tile[][]>([]);
  const [isModified, setIsModified] = useState(false);

  // Editor state (OFF by default so interface stays minimal & calm)
  const [editMode, setEditMode] = useState(false);
  const [editorMode, setEditorMode] = useState(false);
  const [editingWords, setEditingWords] = useState(false);
  const [editingCategories, setEditingCategories] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);

  // AI & Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>('create');
  const [modalPrompt, setModalPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => saveStorage(STORAGE_KEYS.palette, palette), [palette]);
  useEffect(() => saveStorage(STORAGE_KEYS.limits, boxLimits), [boxLimits]);
  useEffect(() => saveStorage(STORAGE_KEYS.sheet, sheetSettings), [sheetSettings]);
  useEffect(() => saveStorage(STORAGE_KEYS.ai, aiSettings), [aiSettings]);
  useEffect(() => saveStorage(STORAGE_KEYS.favourites, favouriteIds), [favouriteIds]);
  useEffect(() => saveStorage(STORAGE_KEYS.overrides, subjectOverrides), [subjectOverrides]);
  useEffect(() => saveStorage(STORAGE_KEYS.hidden, hiddenIds), [hiddenIds]);

  // Keep @page exact paper size synced for browser Print
  useEffect(() => {
    const base = PAPER_MM[sheetSettings.paperSize];
    const w = sheetSettings.orientation === 'portrait' ? base.width : base.height;
    const h = sheetSettings.orientation === 'portrait' ? base.height : base.width;
    let styleEl = document.getElementById('dynamic-print-page') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-print-page';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@media print { @page { size: ${w}mm ${h}mm; margin: 0; } }`;
  }, [sheetSettings.paperSize, sheetSettings.orientation]);

  const layout = useMemo(
    () => computeSheetLayout(design, sheetSettings),
    [design, sheetSettings]
  );

  const shapeCounts = useMemo(() => countShapes(design.tiles), [design.tiles]);

  const boxLimitWarnings = useMemo(() => {
    if (!sheetSettings.checkBoxLimits) return [];
    return SHAPE_ORDER.filter((s) => shapeCounts[s] > boxLimits[s]).map((shape) => ({
      shape,
      used: shapeCounts[shape],
      limit: boxLimits[shape],
    }));
  }, [shapeCounts, boxLimits, sheetSettings.checkBoxLimits]);

  const targetAiComplexity: ComplexityLevel =
    difficultyFilter === 'all' ? design.complexity : difficultyFilter;

  const pushTilesChange = useCallback(
    (nextTiles: Tile[]) => {
      setUndoStack((prev) => [...prev.slice(-30), design.tiles]);
      setRedoStack([]);
      setDesign((d) => ({ ...d, tiles: nextTiles }));
      setIsModified(true);
    },
    [design.tiles]
  );

  const handleSelectSubject = useCallback((subject: ResolvedSubject) => {
    setAiError(null);
    setSelectedTileId(null);
    setUndoStack([]);
    setRedoStack([]);
    setIsModified(false);
    setDesign(buildLibraryDesign(subject));
  }, []);

  const handleGenerateInstant = useCallback(
    (promptText: string, lv: ComplexityLevel) => {
      const generated = generateInstantDesign(promptText, lv, resolvedSubjects);
      setDesign(generated);
      setSelectedTileId(null);
      setUndoStack([]);
      setRedoStack([]);
      setIsModified(false);
      setAiError(null);
      setModalOpen(false);
    },
    [resolvedSubjects]
  );

  const handleGenerateWithApi = useCallback(
    async (promptText: string, lv: ComplexityLevel) => {
      setIsGenerating(true);
      setAiError(null);
      try {
        const generated = await generateDesignWithApi(promptText, lv, aiSettings);
        setDesign(generated);
        setSelectedTileId(null);
        setUndoStack([]);
        setRedoStack([]);
        setIsModified(false);
        setModalOpen(false);
      } catch {
        // Gracefully fall back to the built-in instant generator so the illustration still arrives automatically
        handleGenerateInstant(promptText, lv);
      } finally {
        setIsGenerating(false);
      }
    },
    [aiSettings, handleGenerateInstant]
  );

  const handlePromptSubmit = useCallback(
    (promptText: string) => {
      if (aiSettings.apiKey.trim()) {
        void handleGenerateWithApi(promptText, targetAiComplexity);
      } else {
        handleGenerateInstant(promptText, targetAiComplexity);
      }
    },
    [aiSettings.apiKey, handleGenerateInstant, handleGenerateWithApi, targetAiComplexity]
  );

  const handleImportPastedJson = useCallback(
    (jsonText: string, subjectName: string, lv: ComplexityLevel) => {
      const parsed = parseAiDesignResponse(jsonText, subjectName, lv, 'pasted');
      setDesign(parsed);
      setSelectedTileId(null);
      setUndoStack([]);
      setRedoStack([]);
      setIsModified(false);
      setAiError(null);
    },
    []
  );

  // Live preview move during pointer drag (without spamming undo history)
  const dragStartTilesRef = useRef<Tile[] | null>(null);

  const handlePreviewTileMove = useCallback((id: string, x: number, y: number) => {
    setDesign((d) => {
      if (!dragStartTilesRef.current) {
        dragStartTilesRef.current = d.tiles;
      }
      return {
        ...d,
        tiles: d.tiles.map((t) => (t.id === id ? { ...t, x, y } : t)),
      };
    });
  }, []);

  const handleCommitTileMove = useCallback((id: string, x: number, y: number) => {
    const before = dragStartTilesRef.current;
    dragStartTilesRef.current = null;
    if (before) {
      setUndoStack((prev) => [...prev.slice(-30), before]);
      setRedoStack([]);
      setIsModified(true);
    }
    setDesign((d) => ({
      ...d,
      tiles: d.tiles.map((t) => (t.id === id ? { ...t, x, y } : t)),
    }));
  }, []);

  const handleAddTile = useCallback(
    (shape: ShapeId) => {
      const bb = getBoundingBox(design.tiles);
      const newTile: Tile = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        shape,
        x: bb.maxX + 1.15,
        y: bb.cy,
        rot: 0,
      };
      pushTilesChange([...design.tiles, newTile]);
      setSelectedTileId(newTile.id);
    },
    [design.tiles, pushTilesChange]
  );

  const handleRotateSelected = useCallback(
    (deltaDeg: number) => {
      if (!selectedTileId) return;
      const next = design.tiles.map((t) =>
        t.id === selectedTileId ? { ...t, rot: normalizeAngle(t.rot + deltaDeg) } : t
      );
      pushTilesChange(next);
    },
    [design.tiles, pushTilesChange, selectedTileId]
  );

  const handleNudgeSelected = useCallback(
    (dx: number, dy: number) => {
      if (!selectedTileId) return;
      const next = design.tiles.map((t) =>
        t.id === selectedTileId ? { ...t, x: t.x + dx, y: t.y + dy } : t
      );
      pushTilesChange(next);
    },
    [design.tiles, pushTilesChange, selectedTileId]
  );

  const handleQuickRotateTile = useCallback(
    (id: string) => {
      const next = design.tiles.map((t) =>
        t.id === id ? { ...t, rot: normalizeAngle(t.rot - 30) } : t
      );
      pushTilesChange(next);
    },
    [design.tiles, pushTilesChange]
  );

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedTileId) return;
    const src = design.tiles.find((t) => t.id === selectedTileId);
    if (!src) return;
    const copy: Tile = {
      ...src,
      id: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      x: src.x + 1.1,
      y: src.y - 0.5,
    };
    pushTilesChange([...design.tiles, copy]);
    setSelectedTileId(copy.id);
  }, [design.tiles, pushTilesChange, selectedTileId]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedTileId) return;
    const next = design.tiles.filter((t) => t.id !== selectedTileId);
    if (next.length === 0) return;
    pushTilesChange(next);
    setSelectedTileId(null);
  }, [design.tiles, pushTilesChange, selectedTileId]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, design.tiles]);
    setDesign((d) => ({ ...d, tiles: prev }));
  }, [design.tiles, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, design.tiles]);
    setDesign((d) => ({ ...d, tiles: next }));
  }, [design.tiles, redoStack]);

  const handleReset = useCallback(() => {
    if (design.source === 'library') {
      const subj = resolvedSubjects.find((s) => s.id === design.id);
      if (subj) {
        setDesign(buildLibraryDesign(subj));
        setUndoStack([]);
        setRedoStack([]);
        setSelectedTileId(null);
        setIsModified(false);
      }
    }
  }, [design.id, design.source, resolvedSubjects]);

  const handleToggleFavourite = useCallback((subjectId: string) => {
    setFavouriteIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  }, []);

  const persistLibraryOverride = useCallback(
    (subjectId: string, patch: Partial<SubjectOverride>) => {
      const base = LIBRARY_SUBJECTS.find((s) => s.id === subjectId);
      if (!base) return;
      const defaultCats: SubjectCategory[] =
        base.categories && base.categories.length > 0 ? base.categories : [base.category];

      setSubjectOverrides((prev) => {
        const merged: SubjectOverride = { ...(prev[subjectId] ?? {}), ...patch };
        if (merged.en !== undefined && merged.en === base.en) delete merged.en;
        if (merged.enArticle !== undefined && merged.enArticle === base.enArticle)
          delete merged.enArticle;
        if (merged.es !== undefined && merged.es === base.es) delete merged.es;
        if (merged.esArticle !== undefined && merged.esArticle === base.esArticle)
          delete merged.esArticle;
        if (merged.rating !== undefined && merged.rating === base.rating) delete merged.rating;
        if (
          merged.categories !== undefined &&
          merged.categories.length === defaultCats.length &&
          merged.categories.every((c, i) => c === defaultCats[i])
        ) {
          delete merged.categories;
        }
        const next = { ...prev };
        if (Object.keys(merged).length === 0) {
          delete next[subjectId];
        } else {
          next[subjectId] = merged;
        }
        return next;
      });
    },
    []
  );

  const handleUpdateWords = useCallback(
    (fields: Partial<Pick<ActiveDesign, 'en' | 'enArticle' | 'es' | 'esArticle'>>) => {
      setDesign((d) => ({ ...d, ...fields }));
      if (design.source === 'library') {
        persistLibraryOverride(design.id, fields);
      }
    },
    [design.id, design.source, persistLibraryOverride]
  );

  const handleToggleCategory = useCallback(
    (category: SubjectCategory) => {
      const current = design.categories.length > 0 ? design.categories : [design.category];
      let nextCats: SubjectCategory[];
      if (current.includes(category)) {
        if (current.length <= 1) return;
        nextCats = current.filter((c) => c !== category);
      } else {
        nextCats = [...current, category];
      }
      setDesign((d) => ({ ...d, category: nextCats[0], categories: nextCats }));
      if (design.source === 'library') {
        persistLibraryOverride(design.id, { categories: nextCats });
      }
    },
    [design.categories, design.category, design.id, design.source, persistLibraryOverride]
  );

  const handleUpdateRating = useCallback(
    (rating: ComplexityLevel) => {
      setDesign((d) => ({ ...d, complexity: rating }));
      if (design.source === 'library') {
        persistLibraryOverride(design.id, { rating });
      }
    },
    [design.id, design.source, persistLibraryOverride]
  );

  const handleResetMeta = useCallback(() => {
    if (design.source !== 'library') return;
    const base = LIBRARY_SUBJECTS.find((s) => s.id === design.id);
    if (!base) return;
    const defaultCats: SubjectCategory[] =
      base.categories && base.categories.length > 0 ? base.categories : [base.category];
    setSubjectOverrides((prev) => {
      const next = { ...prev };
      delete next[design.id];
      return next;
    });
    setDesign((d) => ({
      ...d,
      category: defaultCats[0],
      categories: defaultCats,
      en: base.en,
      enArticle: base.enArticle,
      es: base.es,
      esArticle: base.esArticle,
      complexity: base.rating,
    }));
  }, [design.id, design.source]);

  const activeHasMetaOverride =
    design.source === 'library' && Boolean(subjectOverrides[design.id]);

  const handleRemoveSubject = useCallback(
    (subjectId: string) => {
      if (visibleSubjects.length <= 1) return;
      const target = resolvedSubjects.find((s) => s.id === subjectId);
      const trimmed = target?.en.trim() ?? '';
      const label = trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : 'Card';

      setHiddenIds((prev) => (prev.includes(subjectId) ? prev : [...prev, subjectId]));
      setLastRemoved({ id: subjectId, label });

      if (design.source === 'library' && design.id === subjectId) {
        let nextSubject: ResolvedSubject | undefined;
        const fIdx = filteredSubjects.findIndex((s) => s.id === subjectId);
        if (fIdx !== -1 && filteredSubjects.length > 1) {
          nextSubject = filteredSubjects[fIdx + 1] ?? filteredSubjects[fIdx - 1];
        }
        if (!nextSubject) {
          const vIdx = visibleSubjects.findIndex((s) => s.id === subjectId);
          nextSubject = visibleSubjects[vIdx + 1] ?? visibleSubjects[vIdx - 1];
        }
        setEditingWords(false);
        setEditingCategories(false);
        setEditMode(false);
        setSelectedTileId(null);
        setUndoStack([]);
        setRedoStack([]);
        setIsModified(false);
        if (nextSubject) {
          setDesign(buildLibraryDesign(nextSubject));
        }
      }
    },
    [design.id, design.source, filteredSubjects, resolvedSubjects, visibleSubjects]
  );

  const handleRemoveActiveDesign = useCallback(() => {
    if (design.source !== 'library') return;
    handleRemoveSubject(design.id);
  }, [design.id, design.source, handleRemoveSubject]);

  const handleRestoreSubject = useCallback(
    (subjectId: string) => {
      setHiddenIds((prev) => prev.filter((id) => id !== subjectId));
      setLastRemoved((prev) => (prev?.id === subjectId ? null : prev));
      const subj = resolvedSubjects.find((s) => s.id === subjectId);
      if (subj) {
        setAiError(null);
        setSelectedTileId(null);
        setUndoStack([]);
        setRedoStack([]);
        setIsModified(false);
        setDesign(buildLibraryDesign(subj));
      }
    },
    [resolvedSubjects]
  );

  const handleUndoRemove = useCallback(() => {
    if (!lastRemoved) return;
    handleRestoreSubject(lastRemoved.id);
  }, [handleRestoreSubject, lastRemoved]);

  const handleRestoreAllSubjects = useCallback(() => {
    setHiddenIds([]);
    setLastRemoved(null);
  }, []);

  const navIndex = useMemo(
    () => filteredSubjects.findIndex((s) => s.id === design.id),
    [filteredSubjects, design.id]
  );

  const handleStepDesign = useCallback(
    (delta: -1 | 1) => {
      const total = filteredSubjects.length;
      if (total === 0) return;
      let targetIdx: number;
      if (navIndex === -1) {
        targetIdx = delta > 0 ? 0 : total - 1;
      } else {
        if (total === 1) return;
        targetIdx = (navIndex + delta + total) % total;
      }
      const target = filteredSubjects[targetIdx];
      if (!target) return;
      handleSelectSubject(target);
      requestAnimationFrame(() => {
        document
          .getElementById(`subject-card-${target.id}`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    },
    [filteredSubjects, handleSelectSubject, navIndex]
  );

  // Left/Right arrow keys browse through the current filtered library when not editing tiles
  useEffect(() => {
    if (editMode || modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepDesign(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepDesign(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editMode, modalOpen, handleStepDesign]);

  // Keyboard shortcuts when Edit Mode is active (Undo/Redo, Rotate, Delete, Arrow Nudge)
  useEffect(() => {
    if (!editMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 'r' && selectedTileId) {
        e.preventDefault();
        handleRotateSelected(e.shiftKey ? 30 : -30);
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && selectedTileId) {
        e.preventDefault();
        handleDeleteSelected();
      } else if (e.key === 'Escape') {
        setSelectedTileId(null);
      } else if (selectedTileId && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 0.05 : 0.25;
        if (e.key === 'ArrowLeft') handleNudgeSelected(-step, 0);
        else if (e.key === 'ArrowRight') handleNudgeSelected(step, 0);
        else if (e.key === 'ArrowUp') handleNudgeSelected(0, step);
        else if (e.key === 'ArrowDown') handleNudgeSelected(0, -step);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    editMode,
    handleDeleteSelected,
    handleNudgeSelected,
    handleRedo,
    handleRotateSelected,
    handleUndo,
    selectedTileId,
  ]);

  const handleDownloadPdf = useCallback(() => {
    downloadPdf(design, palette, sheetSettings);
  }, [design, palette, sheetSettings]);

  const handleDownloadPng = useCallback(async () => {
    setExportingPng(true);
    try {
      await downloadPng(design, palette, sheetSettings);
    } finally {
      setExportingPng(false);
    }
  }, [design, palette, sheetSettings]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const studio: StudioController = {
    uiMode,
    onChangeUiMode: handleChangeUiMode,

    palette,
    boxLimits,
    sheetSettings,
    aiSettings,

    resolvedSubjects,
    visibleSubjects,
    filteredSubjects,
    hiddenSubjects,
    favouritesSet,
    visibleFavouritesCount,
    categoryCounts,
    subjectFitsBoxMap,

    query,
    activeCategory,
    difficultyFilter,
    favouritesOnly,
    fitsBoxOnly,

    design,
    layout,
    boxLimitWarnings,
    shapeCounts,
    navIndex,
    activeHasMetaOverride,
    lastRemoved,

    editMode,
    editorMode,
    editingWords,
    editingCategories,
    selectedTileId,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    isModified,

    hasApiKey: Boolean(aiSettings.apiKey.trim()),
    isGenerating,
    aiError,
    exportingPng,

    onQueryChange: setQuery,
    onCategoryChange: setActiveCategory,
    onDifficultyFilterChange: setDifficultyFilter,
    onToggleFavouritesOnly: () => setFavouritesOnly((v) => !v),
    onToggleFitsBoxOnly: () => setFitsBoxOnly((v) => !v),
    onShowAllFavourites: () => {
      setActiveCategory('all');
      setDifficultyFilter('all');
      setFitsBoxOnly(false);
      setQuery('');
    },

    onSelectSubject: handleSelectSubject,
    onStepDesign: handleStepDesign,
    onToggleFavourite: handleToggleFavourite,
    onToggleEditorMode: () => setEditorMode((v) => !v),
    onRemoveSubject: handleRemoveSubject,
    onRemoveActiveDesign: handleRemoveActiveDesign,
    onUndoRemove: handleUndoRemove,
    onDismissLastRemoved: () => setLastRemoved(null),
    onRestoreSubject: handleRestoreSubject,
    onRestoreAllSubjects: handleRestoreAllSubjects,

    onChangeColor: (shape, hex) => setPalette((p) => ({ ...p, [shape]: hex })),
    onApplyPreset: (colors) => setPalette({ ...colors }),
    onUpdateSettings: (patch) => setSheetSettings((s) => ({ ...s, ...patch })),
    onUpdateBoxLimit: (shape, count) => setBoxLimits((b) => ({ ...b, [shape]: count })),
    onResetBoxLimits: () => setBoxLimits({ ...DEFAULT_BOX_LIMITS }),

    onToggleEditMode: () => {
      setEditMode((v) => !v);
      setSelectedTileId(null);
    },
    onSetEditMode: (active) => {
      setEditMode(active);
      if (!active) setSelectedTileId(null);
    },
    onToggleEditingWords: () => {
      setEditingWords((v) => !v);
      setEditingCategories(false);
    },
    onToggleEditingCategories: () => {
      setEditingCategories((v) => !v);
      setEditingWords(false);
    },
    onCloseWordEditor: () => setEditingWords(false),
    onCloseCategoryEditor: () => setEditingCategories(false),

    onSelectTile: setSelectedTileId,
    onPreviewTileMove: handlePreviewTileMove,
    onCommitTileMove: handleCommitTileMove,
    onQuickRotateTile: handleQuickRotateTile,
    onAddTile: handleAddTile,
    onRotateSelected: handleRotateSelected,
    onDuplicateSelected: handleDuplicateSelected,
    onDeleteSelected: handleDeleteSelected,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onReset: handleReset,

    onUpdateWords: handleUpdateWords,
    onToggleCategory: handleToggleCategory,
    onUpdateRating: handleUpdateRating,
    onResetMeta: handleResetMeta,

    onPromptSubmit: handlePromptSubmit,
    onOpenAiModal: (tab, promptText = '') => {
      setModalPrompt(promptText);
      setModalTab(tab);
      setModalOpen(true);
    },

    onDownloadPdf: handleDownloadPdf,
    onDownloadPng: handleDownloadPng,
    onPrint: handlePrint,
  };

  return (
    <>
      {uiMode === 'atelier' && <AtelierUi s={studio} />}
      {uiMode === 'playroom' && <PlayroomUi s={studio} />}
      {uiMode === 'workshop' && <WorkshopUi s={studio} />}

      {modalOpen && (
        <AiModal
          open={modalOpen}
          initialTab={modalTab}
          initialPrompt={modalPrompt}
          complexity={targetAiComplexity}
          aiSettings={aiSettings}
          sheetSettings={sheetSettings}
          boxLimits={boxLimits}
          palette={palette}
          isGenerating={isGenerating}
          error={aiError}
          onClose={() => setModalOpen(false)}
          onUpdateAiSettings={(patch) => setAiSettings((a) => ({ ...a, ...patch }))}
          onUpdateSheetSettings={(patch) => setSheetSettings((s) => ({ ...s, ...patch }))}
          onUpdateBoxLimit={(shape, count) =>
            setBoxLimits((b) => ({ ...b, [shape]: count }))
          }
          onResetBoxLimits={() => setBoxLimits({ ...DEFAULT_BOX_LIMITS })}
          onGenerateInstant={handleGenerateInstant}
          onGenerateWithApi={handleGenerateWithApi}
          onImportPastedJson={handleImportPastedJson}
        />
      )}
    </>
  );
}
