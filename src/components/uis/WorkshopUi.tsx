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
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { CATEGORIES, PALETTE_PRESETS, SHAPE_META, SHAPE_ORDER } from '../../data/palettes';
import type { StudioController } from '../../studioTypes';
import type { ComplexityFilter, ComplexityLevel, SubjectCategory } from '../../types';
import { MiniThumb } from '../MiniThumb';
import { ShapeIcon } from '../ShapeIcon';
import { SheetPreview } from '../SheetPreview';
import { UiSwitcher } from '../UiSwitcher';

const EDITABLE_CATEGORIES = CATEGORIES.filter(
  (c): c is { id: SubjectCategory; en: string; es: string } => c.id !== 'all'
);

function formatTitle(text: string): string {
  const t = text.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

export function WorkshopUi({ s }: { s: StudioController }) {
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

  const activePresetId =
    PALETTE_PRESETS.find((p) =>
      SHAPE_ORDER.every((sh) => p.colors[sh].toLowerCase() === s.palette[sh].toLowerCase())
    )?.id ?? 'custom';

  const totalBoxLimit = SHAPE_ORDER.reduce((acc, sh) => acc + s.boxLimits[sh], 0);

  return (
    <div className="app-shell ui-workshop">
      {/* Top Precision Bar */}
      <header className="workshop-header no-print">
        <div className="top-bar-left">
          <div className="brand">
            <div className="brand-mark workshop-mark">
              <ShapeIcon shape="hex" color={s.palette.hex} size={22} strokeWidth={1.6} />
            </div>
            <div className="brand-copy">
              <h1 className="brand-title">Bloques</h1>
              <span className="workshop-tag">Workshop</span>
            </div>
          </div>
          <UiSwitcher uiMode={s.uiMode} onChangeUiMode={s.onChangeUiMode} />
        </div>

        <div className="workshop-breadcrumb">
          <div className="nav-stepper" role="group" aria-label="Step illustrations">
            <button
              id="prev-illustration-btn"
              type="button"
              className="nav-step-btn"
              disabled={navDisabled}
              onClick={() => s.onStepDesign(-1)}
              aria-label="Previous illustration"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="nav-step-count mono">
              {s.filteredSubjects.length === 0
                ? '0/0'
                : s.navIndex >= 0
                  ? `${s.navIndex + 1}/${s.filteredSubjects.length}`
                  : `–/${s.filteredSubjects.length}`}
            </span>
            <button
              id="next-illustration-btn"
              type="button"
              className="nav-step-btn"
              disabled={navDisabled}
              onClick={() => s.onStepDesign(1)}
              aria-label="Next illustration"
            >
              <ChevronRight size={14} />
            </button>
          </div>
          <span className="workshop-crumb-title">
            {formatTitle(s.design.en)} <span className="crumb-sep">/</span> {s.design.es}
          </span>
          <span className="workshop-crumb-spec mono">
            {s.design.tiles.length} pcs · {s.layout.scalePercent}% (
            {s.layout.unitMm.toFixed(1)}mm)
          </span>
        </div>

        <div className="header-actions">
          <button
            id="open-ai-settings-btn"
            type="button"
            className="header-btn"
            onClick={() => s.onOpenAiModal(s.hasApiKey ? 'api' : 'bridge', trimmedQuery)}
          >
            <Sparkles size={14} />
            <span>AI &amp; Box</span>
            {s.hasApiKey && <span className="status-dot" aria-label="API connected" />}
          </button>
          <button
            id="download-png-btn"
            type="button"
            className="header-btn"
            disabled={s.exportingPng}
            onClick={s.onDownloadPng}
          >
            <ImageDown size={14} />
            <span>{s.exportingPng ? 'Saving…' : 'PNG'}</span>
          </button>
          <button
            id="download-pdf-btn"
            type="button"
            className="header-btn is-workshop-primary"
            onClick={s.onDownloadPdf}
          >
            <Download size={14} />
            <span>Export PDF</span>
          </button>
          <button
            id="print-sheet-btn"
            type="button"
            className="header-btn is-icon-only"
            onClick={s.onPrint}
            aria-label="Print sheet"
          >
            <Printer size={15} />
          </button>
        </div>
      </header>

      {/* 3-Pane Studio Workbench */}
      <main className="workshop-grid">
        {/* Left Rail: Search, Vertical Theme Index, Filters & Compact Catalog */}
        <aside className="workshop-left no-print" aria-label="Catalog rail">
          <div className="workshop-left-head">
            <form className="prompt-form" onSubmit={handleFormSubmit}>
              <div className="prompt-input-wrap">
                <Search size={14} className="prompt-icon" />
                <input
                  id="subject-prompt-input"
                  type="text"
                  className="prompt-input is-compact"
                  placeholder="Filter or prompt AI…"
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
                    <X size={13} />
                  </button>
                )}
              </div>

              {trimmedQuery && (
                <button
                  id="generate-ai-btn"
                  type="submit"
                  className="ai-generate-btn is-workshop"
                  disabled={s.isGenerating}
                >
                  {s.isGenerating ? (
                    <>
                      <Loader2 size={13} className="spin" />
                      <span>Building…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} />
                      <span>Create “{trimmedQuery}”</span>
                    </>
                  )}
                </button>
              )}
              {s.aiError && <p className="inline-error">{s.aiError}</p>}
            </form>

            <div className="workshop-quick-filters">
              <button
                id="filter-favourites-btn"
                type="button"
                className={`mini-chip-btn ${s.favouritesOnly ? 'is-fav-active' : ''}`}
                onClick={s.onToggleFavouritesOnly}
              >
                <Heart size={11} fill={s.favouritesOnly ? 'currentColor' : 'none'} />
                <span>Saved ({s.visibleFavouritesCount})</span>
              </button>
              <button
                id="filter-fits-box-btn"
                type="button"
                className={`mini-chip-btn ${s.fitsBoxOnly ? 'is-active' : ''}`}
                onClick={s.onToggleFitsBoxOnly}
                title="Only show designs that fit within your box piece limits"
              >
                <PackageCheck size={11} />
                <span>Fits box</span>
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

            <div className="difficulty-filter-group is-compact">
              {(['all', 1, 2, 3, 4, 5] as ComplexityFilter[]).map((lv) => (
                <button
                  key={lv}
                  id={`difficulty-${lv}`}
                  type="button"
                  className={`complexity-btn is-compact ${
                    s.difficultyFilter === lv ? 'is-active' : ''
                  }`}
                  onClick={() => s.onDifficultyFilterChange(lv)}
                >
                  {lv === 'all' ? 'All' : lv}
                </button>
              ))}
            </div>
          </div>

          {/* Vertical Category Index (Scannable, zero horizontal scrolling) */}
          <div className="workshop-cat-list" role="tablist" aria-label="Categories">
            {CATEGORIES.map((cat) => {
              const active = s.activeCategory === cat.id;
              const count = s.categoryCounts[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  id={`cat-tab-${cat.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`workshop-cat-row ${active ? 'is-active' : ''}`}
                  onClick={() => s.onCategoryChange(cat.id)}
                >
                  <span>{cat.en}</span>
                  <span className="workshop-cat-num mono">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Horizontal Row Catalog */}
          <div className="workshop-catalog-scroll">
            <div className={`workshop-catalog-grid ${s.editorMode ? 'is-editor-mode' : ''}`}>
              {s.filteredSubjects.map((subject) => {
                const active = s.design.id === subject.id;
                const fits = s.subjectFitsBoxMap[subject.id] ?? true;
                const labelEn = formatTitle(subject.en);
                return (
                  <div key={subject.id} className="workshop-item-wrap">
                    <button
                      id={`subject-card-${subject.id}`}
                      type="button"
                      className={`workshop-item ${active ? 'is-active' : ''} ${
                        !fits ? 'is-over-box' : ''
                      }`}
                      onClick={() => s.onSelectSubject(subject)}
                      title={`${labelEn} / ${subject.es}`}
                    >
                      <MiniThumb subject={subject} palette={s.palette} size={46} />
                      <span className="workshop-item-en">{labelEn}</span>
                    </button>
                    {s.visibleSubjects.length > 1 && (
                      <button
                        id={`remove-card-${subject.id}`}
                        type="button"
                        className={`workshop-item-remove ${
                          s.editorMode ? 'is-editor-visible' : ''
                        }`}
                        onClick={() => s.onRemoveSubject(subject.id)}
                        aria-label={`Remove ${labelEn}`}
                        title={`Remove ${labelEn}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                );
              })}

              {s.filteredSubjects.length === 0 && (
                <div className="library-empty">
                  <span>No matching patterns.</span>
                  {s.favouritesOnly && s.visibleFavouritesCount > 0 && (
                    <button
                      type="button"
                      className="library-empty-action"
                      onClick={s.onShowAllFavourites}
                    >
                      Show all saved
                    </button>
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
                        <Check size={10} /> Copied!
                      </>
                    ) : (
                      'Copy list'
                    )}
                  </button>
                  <span className="removed-dot">·</span>
                  <button
                    type="button"
                    className="removed-link"
                    onClick={() => setShowRemoved((v) => !v)}
                  >
                    {showRemoved ? 'Hide' : 'Restore'}
                  </button>
                  <span className="removed-dot">·</span>
                  <button
                    type="button"
                    className="removed-link"
                    onClick={() => {
                      s.onRestoreAllSubjects();
                      setShowRemoved(false);
                    }}
                  >
                    All
                  </button>
                </div>
              </div>
              {showRemoved && (
                <div className="removed-chips">
                  {s.hiddenSubjects.map((subj) => (
                    <button
                      key={subj.id}
                      type="button"
                      className="removed-chip"
                      onClick={() => s.onRestoreSubject(subj.id)}
                    >
                      <RotateCcw size={10} />
                      <span>{formatTitle(subj.en)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Center Viewport: Drafting Canvas + Tile Toolbar + Live Box Inventory */}
        <section className="workshop-canvas" aria-label="Drafting canvas">
          <div className="workshop-canvas-bar no-print">
            <div className="stage-bar-left">
              <button
                id="toggle-edit-tiles"
                type="button"
                className={`pill-btn ${s.editMode ? 'is-workshop-active' : ''}`}
                onClick={s.onToggleEditMode}
              >
                <Pencil size={13} />
                <span>{s.editMode ? 'Editing tiles' : 'Edit geometry'}</span>
              </button>

              {s.editMode && (
                <div className="editor-tools">
                  <span className="toolbar-sep" />
                  {SHAPE_ORDER.map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      className="icon-shape-btn"
                      onClick={() => s.onAddTile(shape)}
                      title={`Add ${SHAPE_META[shape].en}`}
                    >
                      <ShapeIcon shape={shape} color={s.palette[shape]} size={18} />
                    </button>
                  ))}
                  <span className="toolbar-sep" />
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.selectedTileId}
                    onClick={() => s.onRotateSelected(30)}
                    title="Rotate CCW 30°"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.selectedTileId}
                    onClick={() => s.onRotateSelected(-30)}
                    title="Rotate CW 30°"
                  >
                    <RotateCw size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.selectedTileId}
                    onClick={s.onDuplicateSelected}
                    title="Duplicate"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn is-danger"
                    disabled={!s.selectedTileId}
                    onClick={s.onDeleteSelected}
                    title="Delete"
                  >
                    <Trash2 size={13} />
                  </button>
                  <span className="toolbar-sep" />
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.canUndo}
                    onClick={s.onUndo}
                    title="Undo"
                  >
                    <Undo2 size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.canRedo}
                    onClick={s.onRedo}
                    title="Redo"
                  >
                    <Redo2 size={13} />
                  </button>
                  {s.isModified && (
                    <button type="button" className="text-btn" onClick={s.onReset}>
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="stage-bar-right">
              {s.layout.overflowedTrueSize && (
                <div className="status-chip is-info">
                  <Maximize2 size={12} />
                  <span>{s.layout.scalePercent}% fit</span>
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
                    Rotate
                  </button>
                </div>
              )}
            </div>
          </div>

          {s.lastRemoved && (
            <div className="undo-banner no-print" role="status">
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
                aria-label="Dismiss"
              >
                <X size={13} />
              </button>
            </div>
          )}

          <div className="workshop-sheet-scroll">
            <SheetPreview
              design={s.design}
              palette={s.palette}
              settings={s.sheetSettings}
              editMode={s.editMode}
              editingWords={false}
              editingCategories={false}
              hideFloatingEditors={true}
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

          {/* Live Piece Inventory vs Box Strip */}
          <div className="workshop-inventory-bar no-print" aria-label="Piece inventory vs box">
            <div className="inventory-total mono">
              <span>Total:</span>
              <strong>
                {s.design.tiles.length} / {totalBoxLimit}
              </strong>
            </div>
            <div className="inventory-items">
              {SHAPE_ORDER.map((shape) => {
                const used = s.shapeCounts[shape];
                const limit = s.boxLimits[shape];
                const over = s.sheetSettings.checkBoxLimits && used > limit;
                return (
                  <div
                    key={shape}
                    className={`inventory-pill ${over ? 'is-over' : ''} ${
                      used === 0 ? 'is-zero' : ''
                    }`}
                    title={`${SHAPE_META[shape].en}: ${used} used of ${limit} in box`}
                  >
                    <ShapeIcon shape={shape} color={s.palette[shape]} size={15} strokeWidth={1.5} />
                    <span className="mono">
                      {used}/{limit}
                    </span>
                    {over && <AlertTriangle size={11} />}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className="inventory-config-btn"
              onClick={() => s.onOpenAiModal('box')}
              title="Configure box piece limits"
            >
              <SlidersHorizontal size={12} />
              <span>Box</span>
            </button>
          </div>
        </section>

        {/* Right Inspector: Words, Metadata, Tile Colors, Calibration & Print Spec */}
        <aside className="workshop-inspector no-print" aria-label="Properties inspector">
          {/* Card 1: Bilingual Words & Classification */}
          <section className="inspector-card">
            <div className="inspector-head">
              <span className="section-label">Bilingual Label &amp; Level</span>
              <div className="inspector-head-actions">
                {canSaveMeta && (
                  <button
                    id="toggle-favourite-btn"
                    type="button"
                    className={`inspector-icon-btn ${isFav ? 'is-fav' : ''}`}
                    onClick={() => s.onToggleFavourite(s.design.id)}
                    title={isFav ? 'Remove favourite' : 'Save favourite'}
                    aria-label="Toggle favourite"
                  >
                    <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                )}
                {canSaveMeta && (
                  <button
                    id="remove-illustration-btn"
                    type="button"
                    className="inspector-icon-btn is-danger"
                    disabled={!canRemove}
                    onClick={s.onRemoveActiveDesign}
                    title="Hide illustration from library"
                    aria-label="Hide illustration"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>

            <div className="inspector-word-grid">
              <label className="inspector-field is-art">
                <span>EN art</span>
                <input
                  id="edit-en-art"
                  type="text"
                  value={s.design.enArticle}
                  placeholder="the"
                  onChange={(e) => s.onUpdateWords({ enArticle: e.target.value })}
                />
              </label>
              <label className="inspector-field">
                <span>English word</span>
                <input
                  id="edit-en-word"
                  type="text"
                  value={s.design.en}
                  onChange={(e) => s.onUpdateWords({ en: e.target.value })}
                />
              </label>
              <label className="inspector-field is-art">
                <span>ES art</span>
                <input
                  id="edit-es-art"
                  type="text"
                  value={s.design.esArticle}
                  placeholder="el/la"
                  onChange={(e) => s.onUpdateWords({ esArticle: e.target.value })}
                />
              </label>
              <label className="inspector-field">
                <span>Spanish word</span>
                <input
                  id="edit-es-word"
                  type="text"
                  value={s.design.es}
                  onChange={(e) => s.onUpdateWords({ es: e.target.value })}
                />
              </label>
            </div>

            <div className="inspector-subrow">
              <span className="inspector-sublabel">Difficulty</span>
              <div className="rating-editor-group">
                {([1, 2, 3, 4, 5] as ComplexityLevel[]).map((lv) => (
                  <button
                    key={lv}
                    id={`edit-rating-${lv}`}
                    type="button"
                    className={`rating-chip ${s.design.complexity === lv ? 'is-active' : ''}`}
                    onClick={() => s.onUpdateRating(lv)}
                    title={`Difficulty level ${lv} of 5`}
                  >
                    <span>{lv}</span>
                  </button>
                ))}
              </div>
            </div>

            {canSaveMeta && (
              <>
                <div className="inspector-cats">
                  {EDITABLE_CATEGORIES.map((cat) => {
                    const active = s.design.categories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        id={`assign-cat-${cat.id}`}
                        type="button"
                        className={`workshop-cat-tag ${active ? 'is-active' : ''}`}
                        onClick={() => s.onToggleCategory(cat.id)}
                      >
                        {active && <Check size={10} strokeWidth={2.5} />}
                        <span>{cat.en}</span>
                      </button>
                    );
                  })}
                </div>
                {s.activeHasMetaOverride && (
                  <button
                    id="reset-meta-btn"
                    type="button"
                    className="inspector-reset-link"
                    onClick={s.onResetMeta}
                  >
                    <RotateCcw size={11} />
                    <span>Reset metadata to default</span>
                  </button>
                )}
              </>
            )}
          </section>

          {/* Card 2: Tile Palette & Physical Calibration */}
          <section className="inspector-card">
            <div className="inspector-head">
              <span className="section-label">Tiles &amp; Calibration</span>
              <select
                aria-label="Palette preset"
                className="inspector-preset-select"
                value={activePresetId}
                onChange={(e) => {
                  const found = PALETTE_PRESETS.find((p) => p.id === e.target.value);
                  if (found) s.onApplyPreset({ ...found.colors });
                }}
              >
                {PALETTE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                {activePresetId === 'custom' && <option value="custom">Custom colours</option>}
              </select>
            </div>

            <div className="inspector-swatch-row">
              {SHAPE_ORDER.map((shape) => (
                <label
                  key={shape}
                  className="inspector-color-chip"
                  title={`${SHAPE_META[shape].en} (${s.palette[shape].toUpperCase()})`}
                >
                  <ShapeIcon shape={shape} color={s.palette[shape]} size={22} strokeWidth={1.5} />
                  <input
                    type="color"
                    value={s.palette[shape]}
                    onChange={(e) => s.onChangeColor(shape, e.target.value)}
                    aria-label={`${SHAPE_META[shape].en} colour`}
                  />
                </label>
              ))}
            </div>

            <div className="inspector-mm-row">
              <span className="inspector-sublabel">Tile edge</span>
              <input
                type="range"
                min={16}
                max={32}
                step={0.5}
                value={s.sheetSettings.tileEdgeMm}
                onChange={(e) =>
                  s.onUpdateSettings({ tileEdgeMm: parseFloat(e.target.value) })
                }
                aria-label="Tile edge in millimetres"
              />
              <span className="inspector-mm-badge mono">{s.sheetSettings.tileEdgeMm} mm</span>
            </div>
          </section>

          {/* Card 3: Print & Sheet Specification */}
          <section className="inspector-card">
            <div className="inspector-head">
              <span className="section-label">Print Sheet Spec</span>
            </div>

            <div className="option-row">
              <span className="option-name">Style</span>
              <div className="seg-control">
                {(
                  [
                    ['color', 'Colour'],
                    ['outline', 'Lines'],
                    ['silhouette', 'Shadow'],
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

            <div className="option-row">
              <span className="option-name">Scale</span>
              <div className="seg-control">
                <button
                  id="scale-true-size"
                  type="button"
                  className={`seg-btn ${s.sheetSettings.scaleMode === 'true-size' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ scaleMode: 'true-size' })}
                >
                  1:1 Exact
                </button>
                <button
                  id="scale-fit"
                  type="button"
                  className={`seg-btn ${s.sheetSettings.scaleMode === 'fit' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ scaleMode: 'fit' })}
                >
                  Fit Page
                </button>
              </div>
            </div>

            <div className="option-row">
              <span className="option-name">Paper</span>
              <div className="option-inline-pair">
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
                    aria-label="Portrait"
                  >
                    <RectangleVertical size={13} />
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${s.sheetSettings.orientation === 'landscape' ? 'is-active' : ''}`}
                    onClick={() => s.onUpdateSettings({ orientation: 'landscape' })}
                    aria-label="Landscape"
                  >
                    <RectangleHorizontal size={13} />
                  </button>
                </div>
              </div>
            </div>

            <div className="option-row">
              <span className="option-name">Labels</span>
              <div className="chip-toggles">
                <button
                  id="toggle-word-case"
                  type="button"
                  className={`mini-toggle ${s.sheetSettings.wordCase === 'upper' ? 'is-active' : ''}`}
                  onClick={() =>
                    s.onUpdateSettings({
                      wordCase: s.sheetSettings.wordCase === 'upper' ? 'lower' : 'upper',
                    })
                  }
                >
                  {s.sheetSettings.wordCase === 'upper' ? 'ABC' : 'abc'}
                </button>
                <button
                  id="toggle-articles"
                  type="button"
                  className={`mini-toggle ${s.sheetSettings.showArticles ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ showArticles: !s.sheetSettings.showArticles })}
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
                >
                  Counts
                </button>
                <button
                  id="toggle-ruler"
                  type="button"
                  className={`mini-toggle ${s.sheetSettings.showRuler ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ showRuler: !s.sheetSettings.showRuler })}
                >
                  Ruler
                </button>
              </div>
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}
