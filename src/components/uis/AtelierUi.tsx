import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  ImageDown,
  Loader2,
  Maximize2,
  PackageCheck,
  Pencil,
  Printer,
  RectangleHorizontal,
  RectangleVertical,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { CATEGORIES, SHAPE_META, SHAPE_ORDER } from '../../data/palettes';
import type { StudioController } from '../../studioTypes';
import type { ComplexityFilter } from '../../types';
import { ColorPaletteBar } from '../ColorPaletteBar';
import { MiniThumb } from '../MiniThumb';
import { ShapeIcon } from '../ShapeIcon';
import { SheetPreview } from '../SheetPreview';
import { UiSwitcher } from '../UiSwitcher';

const RATING_LABELS: Record<ComplexityFilter, string> = {
  all: 'All levels',
  1: 'Very easy',
  2: 'Easy',
  3: 'Medium',
  4: 'Tricky',
  5: 'Big build',
};

function formatCardLabel(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function AtelierUi({ s }: { s: StudioController }) {
  const [showRemoved, setShowRemoved] = useState(false);
  const [copiedRemoved, setCopiedRemoved] = useState(false);

  const handleCopyRemoved = async () => {
    const text = s.hiddenSubjects.map((h) => `${h.en} (${h.id})`).join(', ');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRemoved(true);
      window.setTimeout(() => setCopiedRemoved(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const trimmedQuery = s.query.trim();
  const navDisabled =
    s.filteredSubjects.length === 0 || (s.filteredSubjects.length === 1 && s.navIndex === 0);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) return;
    const exact = s.visibleSubjects.find(
      (subj) =>
        subj.en.toLowerCase() === trimmedQuery.toLowerCase() ||
        subj.es.toLowerCase() === trimmedQuery.toLowerCase()
    );
    if (exact) {
      s.onSelectSubject(exact);
    } else {
      s.onPromptSubmit(trimmedQuery);
    }
  };

  const canSaveMeta = s.design.source === 'library';
  const canRemove = s.design.source === 'library' && s.visibleSubjects.length > 1;
  const isFav = s.favouritesSet.has(s.design.id);

  return (
    <div className="app-shell ui-atelier">
      <header className="top-bar no-print">
        <div className="top-bar-left">
          <div className="brand">
            <div className="brand-mark">
              <ShapeIcon shape="hex" color={s.palette.hex} size={24} strokeWidth={1.6} />
            </div>
            <div className="brand-copy">
              <h1 className="brand-title">Bloques</h1>
              <span className="brand-sub">Atelier</span>
            </div>
          </div>
          <UiSwitcher uiMode={s.uiMode} onChangeUiMode={s.onChangeUiMode} />
        </div>

        <ColorPaletteBar
          palette={s.palette}
          onChangeColor={s.onChangeColor}
          onApplyPreset={s.onApplyPreset}
          onOpenBoxSettings={() => s.onOpenAiModal('box')}
        />

        <div className="header-actions">
          <button
            id="open-ai-settings-btn"
            type="button"
            className="header-btn"
            onClick={() =>
              s.onOpenAiModal(s.hasApiKey ? 'api' : 'bridge', trimmedQuery)
            }
            title="AI Prompting, Copy-Paste Bridge & Box Setup"
          >
            <Sparkles size={15} />
            <span>AI &amp; Setup</span>
            {s.hasApiKey && <span className="status-dot" aria-label="API connected" />}
          </button>

          <button
            id="download-png-btn"
            type="button"
            className="header-btn"
            disabled={s.exportingPng}
            onClick={s.onDownloadPng}
            title="Save high-resolution PNG image (300 DPI)"
          >
            <ImageDown size={15} />
            <span>{s.exportingPng ? 'Saving…' : 'PNG'}</span>
          </button>

          <button
            id="download-pdf-btn"
            type="button"
            className="header-btn is-primary"
            onClick={s.onDownloadPdf}
            title="Save exact 1:1 scale vector PDF for printing"
          >
            <Download size={15} />
            <span>Save PDF</span>
          </button>

          <button
            id="print-sheet-btn"
            type="button"
            className="header-btn is-icon-only"
            onClick={s.onPrint}
            title="Print directly"
            aria-label="Print sheet"
          >
            <Printer size={16} />
          </button>
        </div>
      </header>

      <main className="atelier-workspace">
        {/* Left: Full-height Curated Library Browser */}
        <aside className="atelier-sidebar no-print" aria-label="Pattern library">
          <div className="atelier-sidebar-top">
            <form className="prompt-form" onSubmit={handleFormSubmit}>
              <div className="prompt-input-wrap">
                <Search size={15} className="prompt-icon" />
                <input
                  id="subject-prompt-input"
                  type="text"
                  className="prompt-input"
                  placeholder={`Search ${s.visibleSubjects.length} patterns or invent with AI…`}
                  value={s.query}
                  onChange={(e) => s.onQueryChange(e.target.value)}
                  autoComplete="off"
                />
                {s.query && (
                  <button
                    type="button"
                    className="prompt-clear"
                    onClick={() => s.onQueryChange('')}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {trimmedQuery && (
                <div className="prompt-ai-row">
                  <button
                    id="generate-ai-btn"
                    type="submit"
                    className="ai-generate-btn"
                    disabled={s.isGenerating}
                  >
                    {s.isGenerating ? (
                      <>
                        <Loader2 size={14} className="spin" />
                        <span>Building “{trimmedQuery}”…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} />
                        <span>
                          {s.hasApiKey
                            ? `Create “${trimmedQuery}” with AI`
                            : `Create “${trimmedQuery}” (AI / Copy-Paste)`}
                        </span>
                      </>
                    )}
                  </button>
                  {s.hasApiKey && !s.isGenerating && (
                    <button
                      type="button"
                      className="bridge-inline-link"
                      onClick={() => s.onOpenAiModal('bridge', trimmedQuery)}
                    >
                      or use no-API copy-paste
                    </button>
                  )}
                </div>
              )}

              {s.aiError && <p className="inline-error">{s.aiError}</p>}
            </form>

            {/* Wrapped Categories (All themes visible without horizontal scroll) */}
            <div className="atelier-filter-block">
              <div className="atelier-filter-head">
                <span className="section-label">Themes</span>
                <div className="atelier-head-chips">
                  <button
                    id="filter-fits-box-btn"
                    type="button"
                    className={`mini-chip-btn ${s.fitsBoxOnly ? 'is-active' : ''}`}
                    onClick={s.onToggleFitsBoxOnly}
                    aria-pressed={s.fitsBoxOnly}
                    title="Show only illustrations that fit within your configured box piece counts"
                  >
                    <PackageCheck size={12} />
                    <span>Fits box</span>
                  </button>
                  <button
                    id="filter-favourites-btn"
                    type="button"
                    className={`fav-filter-btn ${s.favouritesOnly ? 'is-active' : ''}`}
                    onClick={s.onToggleFavouritesOnly}
                    aria-pressed={s.favouritesOnly}
                  >
                    <Heart size={11} fill={s.favouritesOnly ? 'currentColor' : 'none'} strokeWidth={2.2} />
                    <span>Saved</span>
                    {s.visibleFavouritesCount > 0 && (
                      <span className="fav-count">{s.visibleFavouritesCount}</span>
                    )}
                  </button>
                  <button
                    id="toggle-editor-mode-btn"
                    type="button"
                    className={`mini-chip-btn is-editor-chip ${s.editorMode ? 'is-active' : ''}`}
                    onClick={s.onToggleEditorMode}
                    aria-pressed={s.editorMode}
                    title="Editor mode: show Remove button on every card"
                  >
                    <Trash2 size={11} />
                    <span>{s.editorMode ? 'Editor ON' : 'Editor'}</span>
                  </button>
                </div>
              </div>

              <div className="atelier-category-wrap" role="tablist" aria-label="Pattern themes">
                {CATEGORIES.map((cat) => {
                  const count = s.categoryCounts[cat.id] ?? 0;
                  const active = s.activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      id={`cat-tab-${cat.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`atelier-cat-pill ${active ? 'is-active' : ''}`}
                      onClick={() => s.onCategoryChange(cat.id)}
                    >
                      <span>{cat.en}</span>
                      <span className="atelier-cat-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty Filter */}
            <div className="atelier-filter-block">
              <div className="atelier-filter-head">
                <span className="section-label">Difficulty</span>
                <span className="section-meta">
                  {s.difficultyFilter === 'all'
                    ? `${s.filteredSubjects.length} shown · ${s.design.tiles.length} pcs`
                    : `${RATING_LABELS[s.difficultyFilter]} (${s.filteredSubjects.length})`}
                </span>
              </div>
              <div
                className="difficulty-filter-group"
                role="group"
                aria-label="Filter library by difficulty level"
              >
                {(['all', 1, 2, 3, 4, 5] as ComplexityFilter[]).map((lv) => (
                  <button
                    key={lv}
                    id={`difficulty-${lv}`}
                    type="button"
                    className={`complexity-btn ${s.difficultyFilter === lv ? 'is-active' : ''}`}
                    onClick={() => s.onDifficultyFilterChange(lv)}
                    aria-pressed={s.difficultyFilter === lv}
                    title={RATING_LABELS[lv]}
                  >
                    {lv === 'all' ? 'All' : lv}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Full-Height Horizontal Pattern Grid */}
          <div className="atelier-grid-scroll">
            <div className={`atelier-library-grid ${s.editorMode ? 'is-editor-mode' : ''}`}>
              {s.filteredSubjects.map((subject) => {
                const isSelected = s.design.id === subject.id;
                const isCardFav = s.favouritesSet.has(subject.id);
                const fits = s.subjectFitsBoxMap[subject.id] ?? true;
                const labelEn = formatCardLabel(subject.en);
                return (
                  <div key={subject.id} className="subject-tile-wrap">
                    <button
                      id={`subject-card-${subject.id}`}
                      type="button"
                      className={`subject-tile is-horizontal ${isSelected ? 'is-active' : ''} ${
                        !fits ? 'is-over-box' : ''
                      }`}
                      onClick={() => s.onSelectSubject(subject)}
                      title={`${labelEn} / ${subject.es}${
                        !fits ? ' (exceeds box limits)' : ''
                      }`}
                    >
                      <MiniThumb subject={subject} palette={s.palette} size={46} />
                      <span className="subject-en">{labelEn}</span>
                    </button>
                    <div className="subject-tile-actions">
                      {s.visibleSubjects.length > 1 && (
                        <button
                          id={`remove-card-${subject.id}`}
                          type="button"
                          className={`subject-remove-btn ${
                            s.editorMode ? 'is-editor-visible' : ''
                          }`}
                          onClick={() => s.onRemoveSubject(subject.id)}
                          aria-label={`Remove ${labelEn}`}
                          title={`Remove ${labelEn}`}
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                      <button
                        id={`fav-card-${subject.id}`}
                        type="button"
                        className={`subject-fav-btn ${isCardFav ? 'is-fav' : ''}`}
                        onClick={() => s.onToggleFavourite(subject.id)}
                        aria-label={
                          isCardFav
                            ? `Remove ${labelEn} from favourites`
                            : `Add ${labelEn} to favourites`
                        }
                        aria-pressed={isCardFav}
                      >
                        <Heart
                          size={11}
                          fill={isCardFav ? 'currentColor' : 'none'}
                          strokeWidth={2.2}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
              {s.filteredSubjects.length === 0 && (
                <div className="library-empty">
                  {s.favouritesOnly ? (
                    s.visibleFavouritesCount === 0 ? (
                      'No favourites yet. Tap the heart on any illustration to save it here.'
                    ) : (
                      <>
                        <span>No saved items match these filters.</span>
                        <button
                          type="button"
                          className="library-empty-action"
                          onClick={s.onShowAllFavourites}
                        >
                          Show all {s.visibleFavouritesCount} favourites
                        </button>
                      </>
                    )
                  ) : trimmedQuery ? (
                    `No built-in match for “${trimmedQuery}”. Press Enter above to create it with AI or Copy-Paste.`
                  ) : (
                    'No designs match these filters. Try resetting difficulty or box filter.'
                  )}
                </div>
              )}
            </div>
          </div>

          {s.hiddenSubjects.length > 0 && (
            <div className="atelier-removed-bar">
              <div className="removed-footer-row">
                <span className="removed-count">{s.hiddenSubjects.length} removed</span>
                <div className="removed-actions">
                  <button
                    id="copy-removed-list-btn"
                    type="button"
                    className="removed-link"
                    onClick={() => void handleCopyRemoved()}
                    title="Copy removed card names to paste for permanent deletion"
                  >
                    {copiedRemoved ? (
                      <>
                        <Check size={11} /> Copied!
                      </>
                    ) : (
                      'Copy list'
                    )}
                  </button>
                  <span className="removed-dot" aria-hidden="true">
                    ·
                  </span>
                  <button
                    id="toggle-removed-drawer-btn"
                    type="button"
                    className="removed-link"
                    onClick={() => setShowRemoved((v) => !v)}
                  >
                    {showRemoved ? 'Hide' : 'Manage'}
                  </button>
                  <span className="removed-dot" aria-hidden="true">
                    ·
                  </span>
                  <button
                    id="restore-all-removed-btn"
                    type="button"
                    className="removed-link"
                    onClick={() => {
                      s.onRestoreAllSubjects();
                      setShowRemoved(false);
                    }}
                  >
                    Restore all
                  </button>
                </div>
              </div>
              {showRemoved && (
                <div className="removed-chips" role="list" aria-label="Removed illustrations">
                  {s.hiddenSubjects.map((subj) => (
                    <button
                      key={subj.id}
                      id={`restore-subject-${subj.id}`}
                      type="button"
                      className="removed-chip"
                      onClick={() => s.onRestoreSubject(subj.id)}
                    >
                      <RotateCcw size={11} />
                      <span>{formatCardLabel(subj.en)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Right: Calm Paper Stage + Dedicated Bottom Sheet Dock */}
        <section className="atelier-stage" aria-label="Printable sheet preview">
          {/* Clean Top Stage Bar */}
          <div className="atelier-stage-header no-print">
            <div className="stage-bar-left">
              <div className="nav-stepper" role="group" aria-label="Browse illustrations">
                <button
                  id="prev-illustration-btn"
                  type="button"
                  className="nav-step-btn"
                  disabled={navDisabled}
                  onClick={() => s.onStepDesign(-1)}
                  title="Previous illustration (←)"
                  aria-label="Previous illustration"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="nav-step-count" aria-live="polite">
                  {s.filteredSubjects.length === 0
                    ? '0 / 0'
                    : s.navIndex >= 0
                      ? `${s.navIndex + 1} / ${s.filteredSubjects.length}`
                      : `– / ${s.filteredSubjects.length}`}
                </span>
                <button
                  id="next-illustration-btn"
                  type="button"
                  className="nav-step-btn"
                  disabled={navDisabled}
                  onClick={() => s.onStepDesign(1)}
                  title="Next illustration (→)"
                  aria-label="Next illustration"
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              {canSaveMeta && (
                <button
                  id="toggle-favourite-btn"
                  type="button"
                  className={`pill-btn ${isFav ? 'is-fav' : ''}`}
                  onClick={() => s.onToggleFavourite(s.design.id)}
                  aria-pressed={isFav}
                >
                  <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
                  <span>{isFav ? 'Saved' : 'Save'}</span>
                </button>
              )}
            </div>

            <div className="stage-bar-right">
              <div className="atelier-mode-pills">
                <button
                  id="toggle-edit-tiles"
                  type="button"
                  className={`pill-btn ${s.editMode ? 'is-active' : ''}`}
                  onClick={s.onToggleEditMode}
                >
                  <Pencil size={13} />
                  <span>{s.editMode ? 'Done tiles' : 'Edit tiles'}</span>
                </button>

                <button
                  id="toggle-edit-words"
                  type="button"
                  className={`pill-btn ${s.editingWords ? 'is-active' : ''}`}
                  onClick={s.onToggleEditingWords}
                >
                  <Type size={13} />
                  <span>Words</span>
                </button>

                {canSaveMeta && (
                  <button
                    id="toggle-edit-categories"
                    type="button"
                    className={`pill-btn ${s.editingCategories ? 'is-active' : ''}`}
                    onClick={s.onToggleEditingCategories}
                  >
                    <Tag size={13} />
                    <span>Tags</span>
                  </button>
                )}

                {canSaveMeta && !s.editMode && (
                  <button
                    id="remove-illustration-btn"
                    type="button"
                    className="pill-btn is-remove"
                    disabled={!canRemove}
                    onClick={s.onRemoveActiveDesign}
                    title="Hide from library (undoable)"
                    aria-label="Hide illustration from library"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Dedicated Tile Editor Tray (only visible when Edit Tiles is active) */}
          {s.editMode && (
            <div className="atelier-tile-tray no-print" role="toolbar" aria-label="Tile editor">
              <div className="add-shape-group" role="group" aria-label="Add tile to canvas">
                <span className="tray-label">Add:</span>
                {SHAPE_ORDER.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    className="icon-shape-btn"
                    onClick={() => s.onAddTile(shape)}
                    title={`Add ${SHAPE_META[shape].en}`}
                  >
                    <ShapeIcon shape={shape} color={s.palette[shape]} size={20} strokeWidth={1.5} />
                  </button>
                ))}
              </div>
              <span className="toolbar-sep" />
              <div className="editor-tools">
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!s.selectedTileId}
                  onClick={() => s.onRotateSelected(30)}
                  title="Rotate CCW 30° (Shift+R)"
                  aria-label="Rotate left 30 degrees"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!s.selectedTileId}
                  onClick={() => s.onRotateSelected(-30)}
                  title="Rotate CW 30° (R)"
                  aria-label="Rotate right 30 degrees"
                >
                  <RotateCw size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!s.selectedTileId}
                  onClick={s.onDuplicateSelected}
                  title="Duplicate selected tile"
                  aria-label="Duplicate selected tile"
                >
                  <Copy size={14} />
                </button>
                <button
                  type="button"
                  className="icon-btn is-danger"
                  disabled={!s.selectedTileId}
                  onClick={s.onDeleteSelected}
                  title="Delete selected tile (Backspace)"
                  aria-label="Delete selected tile"
                >
                  <Trash2 size={14} />
                </button>
                <span className="toolbar-sep" />
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!s.canUndo}
                  onClick={s.onUndo}
                  title="Undo"
                  aria-label="Undo"
                >
                  <Undo2 size={14} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={!s.canRedo}
                  onClick={s.onRedo}
                  title="Redo"
                  aria-label="Redo"
                >
                  <Redo2 size={14} />
                </button>
                {s.isModified && (
                  <button type="button" className="text-btn" onClick={s.onReset}>
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Status Chips / Undo Banner */}
          {(s.layout.overflowedTrueSize || s.boxLimitWarnings.length > 0 || s.lastRemoved) && (
            <div className="atelier-status-row no-print">
              {s.lastRemoved && (
                <div className="undo-banner" role="status" aria-live="polite">
                  <span>Removed “{s.lastRemoved.label}”</span>
                  <button
                    id="undo-remove-btn"
                    type="button"
                    className="undo-banner-btn"
                    onClick={s.onUndoRemove}
                  >
                    <RotateCcw size={12} />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    className="undo-banner-close"
                    onClick={s.onDismissLastRemoved}
                    aria-label="Dismiss notification"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {s.layout.overflowedTrueSize && (
                <div className="status-chip is-info">
                  <Maximize2 size={13} />
                  <span>Scaled to {s.layout.scalePercent}% to fit page</span>
                  <button
                    type="button"
                    className="chip-action"
                    onClick={() =>
                      s.onUpdateSettings({
                        orientation:
                          s.sheetSettings.orientation === 'portrait' ? 'landscape' : 'portrait',
                      })
                    }
                  >
                    Rotate page
                  </button>
                  <button
                    type="button"
                    className="chip-action"
                    onClick={() => s.onUpdateSettings({ scaleMode: 'fit' })}
                  >
                    Fit mode
                  </button>
                </div>
              )}

              {s.boxLimitWarnings.length > 0 && (
                <div
                  className="status-chip is-warn"
                  title={s.boxLimitWarnings
                    .map((w) => `${SHAPE_META[w.shape].en}: needs ${w.used} (box has ${w.limit})`)
                    .join(' · ')}
                >
                  <AlertTriangle size={13} />
                  <span>
                    Exceeds box:{' '}
                    {s.boxLimitWarnings
                      .map((w) => `${SHAPE_META[w.shape].shortEn} ${w.used}/${w.limit}`)
                      .join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Printable Paper Sheet */}
          <div className="atelier-sheet-scroll">
            <SheetPreview
              design={s.design}
              palette={s.palette}
              settings={s.sheetSettings}
              editMode={s.editMode}
              editingWords={s.editingWords}
              editingCategories={s.editingCategories && canSaveMeta}
              hasMetaOverride={s.activeHasMetaOverride}
              selectedTileId={s.selectedTileId}
              onSelectTile={s.onSelectTile}
              onPreviewTileMove={s.onPreviewTileMove}
              onCommitTileMove={s.onCommitTileMove}
              onQuickRotateTile={s.onQuickRotateTile}
              onUpdateWords={s.onUpdateWords}
              onToggleCategory={s.onToggleCategory}
              onUpdateRating={s.onUpdateRating}
              onResetMeta={s.onResetMeta}
              onCloseWordEditor={s.onCloseWordEditor}
              onCloseCategoryEditor={s.onCloseCategoryEditor}
            />
          </div>

          {/* Bottom Floating Sheet Dock (Sheet & Print Controls right beneath the paper) */}
          <div className="atelier-sheet-dock no-print" role="region" aria-label="Sheet print options">
            <div className="dock-group">
              <div className="seg-control">
                {(
                  [
                    ['color', 'Colour'],
                    ['outline', 'Outlines'],
                    ['silhouette', 'Silhouette'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    id={`style-${val}`}
                    type="button"
                    className={`seg-btn ${s.sheetSettings.visualStyle === val ? 'is-active' : ''}`}
                    onClick={() => s.onUpdateSettings({ visualStyle: val })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="dock-group">
              <div className="seg-control">
                <button
                  id="scale-true-size"
                  type="button"
                  className={`seg-btn ${s.sheetSettings.scaleMode === 'true-size' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ scaleMode: 'true-size' })}
                >
                  1:1 ({s.sheetSettings.tileEdgeMm}mm)
                </button>
                <button
                  id="scale-fit"
                  type="button"
                  className={`seg-btn ${s.sheetSettings.scaleMode === 'fit' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ scaleMode: 'fit' })}
                >
                  Fit
                </button>
              </div>
            </div>

            <div className="dock-group">
              <div className="seg-control">
                <button
                  type="button"
                  className={`seg-btn ${s.sheetSettings.paperSize === 'a4' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ paperSize: 'a4' })}
                >
                  A4
                </button>
                <button
                  type="button"
                  className={`seg-btn ${s.sheetSettings.paperSize === 'letter' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ paperSize: 'letter' })}
                >
                  Letter
                </button>
              </div>

              <div className="seg-control is-compact">
                <button
                  type="button"
                  className={`seg-btn ${s.sheetSettings.orientation === 'portrait' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ orientation: 'portrait' })}
                  title="Portrait"
                  aria-label="Portrait"
                >
                  <RectangleVertical size={14} />
                </button>
                <button
                  type="button"
                  className={`seg-btn ${s.sheetSettings.orientation === 'landscape' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ orientation: 'landscape' })}
                  title="Landscape"
                  aria-label="Landscape"
                >
                  <RectangleHorizontal size={14} />
                </button>
              </div>
            </div>

            <div className="dock-group">
              <button
                id="toggle-word-case"
                type="button"
                className={`mini-toggle ${s.sheetSettings.wordCase === 'upper' ? 'is-active' : ''}`}
                onClick={() =>
                  s.onUpdateSettings({
                    wordCase: s.sheetSettings.wordCase === 'upper' ? 'lower' : 'upper',
                  })
                }
                title="Toggle UPPERCASE / lowercase"
              >
                {s.sheetSettings.wordCase === 'upper' ? 'ABC' : 'abc'}
              </button>
              <button
                id="toggle-articles"
                type="button"
                className={`mini-toggle ${s.sheetSettings.showArticles ? 'is-active' : ''}`}
                onClick={() => s.onUpdateSettings({ showArticles: !s.sheetSettings.showArticles })}
                title="Show English & Spanish articles (the / el, la)"
              >
                el / la
              </button>
              <button
                id="toggle-piece-counts"
                type="button"
                className={`mini-toggle ${s.sheetSettings.showPieceCounts ? 'is-active' : ''}`}
                onClick={() =>
                  s.onUpdateSettings({ showPieceCounts: !s.sheetSettings.showPieceCounts })
                }
                title="Show piece counts on sheet"
              >
                <Check size={11} style={{ marginRight: 3 }} />
                Counts
              </button>
              <button
                id="toggle-ruler"
                type="button"
                className={`mini-toggle ${s.sheetSettings.showRuler ? 'is-active' : ''}`}
                onClick={() => s.onUpdateSettings({ showRuler: !s.sheetSettings.showRuler })}
                title="Show 1:1 scale check bar"
              >
                Ruler
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
