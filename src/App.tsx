import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImageDown, Printer, RotateCcw, Sparkles, X } from 'lucide-react';
import { AiModal, type ModalTab } from './components/AiModal';
import { ColorPaletteBar } from './components/ColorPaletteBar';
import { EditorToolbar } from './components/EditorToolbar';
import { ShapeIcon } from './components/ShapeIcon';
import { SheetPreview } from './components/SheetPreview';
import { Sidebar } from './components/Sidebar';
import { LIBRARY_SUBJECTS } from './data/library';
import { DEFAULT_BOX_LIMITS, DEFAULT_PALETTE, PAPER_MM, SHAPE_ORDER } from './data/palettes';
import { DEFAULT_MODELS, generateDesignWithApi, parseAiDesignResponse } from './engine/ai';
import { downloadPdf, downloadPng } from './engine/export';
import { compileRecipe, countShapes, getBoundingBox, normalizeAngle } from './engine/geometry';
import { computeSheetLayout } from './engine/layout';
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
} from './types';

const STORAGE_KEYS = {
  palette: 'bloques_palette_v1',
  limits: 'bloques_box_limits_v1',
  sheet: 'bloques_sheet_settings_v1',
  ai: 'bloques_ai_settings_v1',
  favourites: 'bloques_favourites_v1',
  overrides: 'bloques_subject_overrides_v1',
  hidden: 'bloques_hidden_subjects_v1',
} as const;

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

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<ComplexityFilter>('all');
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  const filteredSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const needle = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return visibleSubjects.filter((s) => {
      if (favouritesOnly && !favouritesSet.has(s.id)) return false;
      if (activeCategory !== 'all' && !s.categories.includes(activeCategory)) return false;
      if (difficultyFilter !== 'all' && s.rating !== difficultyFilter) return false;
      if (!needle) return true;
      const hay = [s.en, s.es, ...s.categories, ...(s.keywords ?? [])]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return hay.includes(needle);
    });
  }, [visibleSubjects, favouritesSet, favouritesOnly, query, activeCategory, difficultyFilter]);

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
  const [editingWords, setEditingWords] = useState(false);
  const [editingCategories, setEditingCategories] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);

  // AI & Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>('bridge');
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

  const boxLimitWarnings = useMemo(() => {
    if (!sheetSettings.checkBoxLimits) return [];
    const used = countShapes(design.tiles);
    return SHAPE_ORDER.filter((s) => used[s] > boxLimits[s]).map((shape) => ({
      shape,
      used: used[shape],
      limit: boxLimits[shape],
    }));
  }, [design.tiles, boxLimits, sheetSettings.checkBoxLimits]);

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
    if (subject.preferredOrientation) {
      setSheetSettings((s) => ({ ...s, orientation: subject.preferredOrientation! }));
    }
  }, []);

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
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'Failed to generate illustration.');
      } finally {
        setIsGenerating(false);
      }
    },
    [aiSettings]
  );

  const handlePromptSubmit = useCallback(
    (promptText: string) => {
      if (aiSettings.apiKey.trim()) {
        void handleGenerateWithApi(promptText, targetAiComplexity);
      } else {
        setModalPrompt(promptText);
        setModalTab('bridge');
        setModalOpen(true);
      }
    },
    [aiSettings.apiKey, handleGenerateWithApi, targetAiComplexity]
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
        if (current.length <= 1) return; // keep at least one category assigned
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

  const handleRemoveActiveDesign = useCallback(() => {
    if (design.source !== 'library' || visibleSubjects.length <= 1) return;
    const removedId = design.id;
    const trimmed = design.en.trim();
    const label = trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : 'Illustration';

    // Advance cleanly to the next illustration in the current filtered view (or overall visible list)
    let nextSubject: ResolvedSubject | undefined;
    const fIdx = filteredSubjects.findIndex((s) => s.id === removedId);
    if (fIdx !== -1 && filteredSubjects.length > 1) {
      nextSubject = filteredSubjects[fIdx + 1] ?? filteredSubjects[fIdx - 1];
    }
    if (!nextSubject) {
      const vIdx = visibleSubjects.findIndex((s) => s.id === removedId);
      nextSubject = visibleSubjects[vIdx + 1] ?? visibleSubjects[vIdx - 1];
    }

    setHiddenIds((prev) => (prev.includes(removedId) ? prev : [...prev, removedId]));
    setLastRemoved({ id: removedId, label });
    setEditingWords(false);
    setEditingCategories(false);
    setEditMode(false);
    setSelectedTileId(null);
    setUndoStack([]);
    setRedoStack([]);
    setIsModified(false);

    if (nextSubject) {
      setDesign(buildLibraryDesign(nextSubject));
      if (nextSubject.preferredOrientation) {
        setSheetSettings((s) => ({ ...s, orientation: nextSubject.preferredOrientation! }));
      }
    }
  }, [design.en, design.id, design.source, filteredSubjects, visibleSubjects]);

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
        if (subj.preferredOrientation) {
          setSheetSettings((s) => ({ ...s, orientation: subj.preferredOrientation! }));
        }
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

  // Left/Right arrow keys browse through the current filtered library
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

  // Keyboard shortcuts when Edit Mode is active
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editMode, handleDeleteSelected, handleRedo, handleRotateSelected, handleUndo, selectedTileId]);

  const handleDownloadPdf = () => {
    downloadPdf(design, palette, sheetSettings);
  };

  const handleDownloadPng = async () => {
    setExportingPng(true);
    try {
      await downloadPng(design, palette, sheetSettings);
    } finally {
      setExportingPng(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="app-shell">
      <header className="top-bar no-print">
        <div className="brand">
          <div className="brand-mark">
            <ShapeIcon shape="hex" color={palette.hex} size={26} strokeWidth={1.6} />
          </div>
          <div className="brand-copy">
            <h1 className="brand-title">Bloques</h1>
            <span className="brand-sub">Pattern Block Studio</span>
          </div>
        </div>

        <ColorPaletteBar
          palette={palette}
          onChangeColor={(shape, hex) => setPalette((p) => ({ ...p, [shape]: hex }))}
          onApplyPreset={(colors) => setPalette({ ...colors })}
          onOpenBoxSettings={() => {
            setModalTab('box');
            setModalOpen(true);
          }}
        />

        <div className="header-actions">
          <button
            id="open-ai-settings-btn"
            type="button"
            className="header-btn"
            onClick={() => {
              setModalPrompt(query.trim());
              setModalTab(aiSettings.apiKey.trim() ? 'api' : 'bridge');
              setModalOpen(true);
            }}
            title="AI Prompting, Copy-Paste Bridge & Box Setup"
          >
            <Sparkles size={15} />
            <span>AI &amp; Setup</span>
            {aiSettings.apiKey.trim() && <span className="status-dot" aria-label="API connected" />}
          </button>

          <button
            id="download-png-btn"
            type="button"
            className="header-btn"
            disabled={exportingPng}
            onClick={handleDownloadPng}
            title="Save high-resolution PNG image (300 DPI)"
          >
            <ImageDown size={15} />
            <span>{exportingPng ? 'Saving…' : 'PNG'}</span>
          </button>

          <button
            id="download-pdf-btn"
            type="button"
            className="header-btn is-primary"
            onClick={handleDownloadPdf}
            title="Save exact 1:1 scale vector PDF for printing"
          >
            <Download size={15} />
            <span>Save PDF</span>
          </button>

          <button
            id="print-sheet-btn"
            type="button"
            className="header-btn is-icon-only"
            onClick={handlePrint}
            title="Print directly"
            aria-label="Print sheet"
          >
            <Printer size={16} />
          </button>
        </div>
      </header>

      <main className="workspace">
        <Sidebar
          subjects={visibleSubjects}
          filteredSubjects={filteredSubjects}
          hiddenSubjects={hiddenSubjects}
          favourites={favouritesSet}
          visibleFavouritesCount={visibleFavouritesCount}
          favouritesOnly={favouritesOnly}
          onToggleFavouritesOnly={() => setFavouritesOnly((v) => !v)}
          onToggleFavourite={handleToggleFavourite}
          onShowAllFavourites={() => {
            setActiveCategory('all');
            setDifficultyFilter('all');
            setQuery('');
          }}
          onRestoreSubject={handleRestoreSubject}
          onRestoreAllSubjects={handleRestoreAllSubjects}
          query={query}
          onQueryChange={setQuery}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          difficultyFilter={difficultyFilter}
          onDifficultyFilterChange={setDifficultyFilter}
          activeSubjectId={design.id}
          activeRating={design.complexity}
          tileCount={design.tiles.length}
          palette={palette}
          settings={sheetSettings}
          hasApiKey={Boolean(aiSettings.apiKey.trim())}
          isGenerating={isGenerating}
          aiError={aiError}
          onSelectSubject={handleSelectSubject}
          onUpdateSettings={(patch) => setSheetSettings((s) => ({ ...s, ...patch }))}
          onPromptSubmit={handlePromptSubmit}
          onOpenAiBridge={(promptText) => {
            setModalPrompt(promptText);
            setModalTab('bridge');
            setModalOpen(true);
          }}
        />

        <section className="stage" aria-label="Printable sheet preview">
          <EditorToolbar
            navIndex={navIndex}
            navTotal={filteredSubjects.length}
            onPrevDesign={() => handleStepDesign(-1)}
            onNextDesign={() => handleStepDesign(1)}
            canSaveMeta={design.source === 'library'}
            canRemove={design.source === 'library' && visibleSubjects.length > 1}
            isFavourite={favouritesSet.has(design.id)}
            onToggleFavourite={() => handleToggleFavourite(design.id)}
            onRemoveDesign={handleRemoveActiveDesign}
            editMode={editMode}
            onToggleEditMode={() => {
              setEditMode((v) => !v);
              setSelectedTileId(null);
            }}
            editingWords={editingWords}
            onToggleEditingWords={() => {
              setEditingWords((v) => !v);
              setEditingCategories(false);
            }}
            editingCategories={editingCategories}
            onToggleEditingCategories={() => {
              setEditingCategories((v) => !v);
              setEditingWords(false);
            }}
            selectedTileId={selectedTileId}
            palette={palette}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            isModified={isModified}
            overflowedTrueSize={layout.overflowedTrueSize}
            scalePercent={layout.scalePercent}
            boxLimitWarnings={boxLimitWarnings}
            onAddTile={handleAddTile}
            onRotateSelected={handleRotateSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleReset}
            onSwitchToFit={() => setSheetSettings((s) => ({ ...s, scaleMode: 'fit' }))}
            onSwitchOrientation={() =>
              setSheetSettings((s) => ({
                ...s,
                orientation: s.orientation === 'portrait' ? 'landscape' : 'portrait',
              }))
            }
          />

          {lastRemoved && (
            <div className="undo-banner no-print" role="status" aria-live="polite">
              <span>Removed “{lastRemoved.label}” from library</span>
              <button
                id="undo-remove-btn"
                type="button"
                className="undo-banner-btn"
                onClick={handleUndoRemove}
              >
                <RotateCcw size={12} />
                <span>Undo</span>
              </button>
              <button
                type="button"
                className="undo-banner-close"
                onClick={() => setLastRemoved(null)}
                aria-label="Dismiss notification"
              >
                <X size={13} />
              </button>
            </div>
          )}

          <SheetPreview
            design={design}
            palette={palette}
            settings={sheetSettings}
            editMode={editMode}
            editingWords={editingWords}
            editingCategories={editingCategories && design.source === 'library'}
            hasMetaOverride={activeHasMetaOverride}
            selectedTileId={selectedTileId}
            onSelectTile={setSelectedTileId}
            onPreviewTileMove={handlePreviewTileMove}
            onCommitTileMove={handleCommitTileMove}
            onQuickRotateTile={handleQuickRotateTile}
            onUpdateWords={handleUpdateWords}
            onToggleCategory={handleToggleCategory}
            onUpdateRating={handleUpdateRating}
            onResetMeta={handleResetMeta}
            onCloseWordEditor={() => setEditingWords(false)}
            onCloseCategoryEditor={() => setEditingCategories(false)}
          />
        </section>
      </main>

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
          onGenerateWithApi={handleGenerateWithApi}
          onImportPastedJson={handleImportPastedJson}
        />
      )}
    </div>
  );
}
