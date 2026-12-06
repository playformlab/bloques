import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Expand,
  Heart,
  ImageDown,
  Loader2,
  Maximize2,
  Minimize2,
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

const PLAYROOM_LEVELS: Array<{ id: ComplexityFilter; label: string; short: string }> = [
  { id: 'all', label: 'All block sizes', short: 'All' },
  { id: 1, label: 'Very easy (few blocks)', short: 'Very easy' },
  { id: 2, label: 'Easy', short: 'Easy' },
  { id: 3, label: 'Medium', short: 'Medium' },
  { id: 4, label: 'Tricky', short: 'Tricky' },
  { id: 5, label: 'Big build (many blocks)', short: 'Big build' },
];

function formatTitle(text: string): string {
  const t = text.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

export function PlayroomUi({ s }: { s: StudioController }) {
  const [matExpanded, setMatExpanded] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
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
    <div className="app-shell ui-playroom">
      <header className="playroom-header no-print">
        <div className="top-bar-left">
          <div className="brand">
            <div className="brand-mark playroom-mark">
              <ShapeIcon shape="hex" color={s.palette.hex} size={24} strokeWidth={1.6} />
            </div>
            <div className="brand-copy">
              <h1 className="brand-title">Bloques</h1>
              <span className="playroom-badge">Playroom</span>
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
            className="playroom-btn"
            onClick={() => s.onOpenAiModal(s.hasApiKey ? 'api' : 'bridge', trimmedQuery)}
          >
            <Sparkles size={15} />
            <span>AI Maker</span>
            {s.hasApiKey && <span className="status-dot" aria-label="API connected" />}
          </button>

          <button
            id="download-png-btn"
            type="button"
            className="playroom-btn"
            disabled={s.exportingPng}
            onClick={s.onDownloadPng}
          >
            <ImageDown size={15} />
            <span>{s.exportingPng ? 'Saving…' : 'PNG'}</span>
          </button>

          <button
            id="download-pdf-btn"
            type="button"
            className="playroom-btn is-primary"
            onClick={s.onDownloadPdf}
          >
            <Download size={15} />
            <span>Print PDF</span>
          </button>

          <button
            id="print-sheet-btn"
            type="button"
            className="playroom-btn is-icon"
            onClick={s.onPrint}
            aria-label="Print directly"
            title="Print directly"
          >
            <Printer size={16} />
          </button>
        </div>
      </header>

      <main className={`playroom-main ${matExpanded ? 'is-mat-expanded' : ''}`}>
        {/* Left: Picture-Book Discovery Deck */}
        {!matExpanded && (
          <section className="playroom-gallery no-print" aria-label="Picture book catalog">
            <div className="playroom-search-hero">
              <form className="playroom-search-form" onSubmit={handleFormSubmit}>
                <div className="playroom-search-wrap">
                  <Search size={17} className="playroom-search-icon" />
                  <input
                    id="subject-prompt-input"
                    type="text"
                    className="playroom-search-input"
                    placeholder="What shall we build? (e.g. cat, mariposa, rocket…)"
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
                  <button
                    id="generate-ai-btn"
                    type="submit"
                    className="playroom-ai-cta"
                    disabled={s.isGenerating}
                  >
                    {s.isGenerating ? (
                      <>
                        <Loader2 size={15} className="spin" />
                        <span>Building “{trimmedQuery}”…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} />
                        <span>Invent “{trimmedQuery}”</span>
                      </>
                    )}
                  </button>
                )}
              </form>
              {s.aiError && <p className="inline-error">{s.aiError}</p>}

              {/* Clear Difficulty Level Pills */}
              <div className="playroom-levels" role="group" aria-label="Filter by build difficulty">
                {PLAYROOM_LEVELS.map((lv) => {
                  const active = s.difficultyFilter === lv.id;
                  return (
                    <button
                      key={lv.id}
                      id={`difficulty-${lv.id}`}
                      type="button"
                      className={`playroom-level-pill ${active ? 'is-active' : ''}`}
                      onClick={() => s.onDifficultyFilterChange(lv.id)}
                      aria-pressed={active}
                      title={lv.label}
                    >
                      {lv.short}
                    </button>
                  );
                })}
                <button
                  id="filter-favourites-btn"
                  type="button"
                  className={`playroom-level-pill is-fav-pill ${
                    s.favouritesOnly ? 'is-active' : ''
                  }`}
                  onClick={s.onToggleFavouritesOnly}
                  aria-pressed={s.favouritesOnly}
                >
                  <Heart size={12} fill={s.favouritesOnly ? 'currentColor' : 'none'} />
                  <span>Saved ({s.visibleFavouritesCount})</span>
                </button>
                <button
                  id="toggle-editor-mode-btn"
                  type="button"
                  className={`playroom-level-pill is-editor-pill ${
                    s.editorMode ? 'is-active' : ''
                  }`}
                  onClick={s.onToggleEditorMode}
                  aria-pressed={s.editorMode}
                  title="Editor mode: show quick Remove buttons on every card"
                >
                  <Trash2 size={12} />
                  <span>{s.editorMode ? 'Editor ON' : 'Editor'}</span>
                </button>
              </div>

              {/* Theme Shelf (English only) */}
              <div className="playroom-themes" role="tablist" aria-label="Themes">
                {CATEGORIES.map((cat) => {
                  const active = s.activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      id={`cat-tab-${cat.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`playroom-theme-chip ${active ? 'is-active' : ''}`}
                      onClick={() => s.onCategoryChange(cat.id)}
                    >
                      <span>{cat.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Horizontal Illustration Cards */}
            <div className="playroom-cards-scroll">
              <div
                className={`playroom-cards-grid ${s.editorMode ? 'is-editor-mode' : ''}`}
              >
                {s.filteredSubjects.map((subject) => {
                  const active = s.design.id === subject.id;
                  const cardFav = s.favouritesSet.has(subject.id);
                  const labelEn = formatTitle(subject.en);
                  const canDeleteThis = s.visibleSubjects.length > 1;
                  return (
                    <div key={subject.id} className="playroom-card-wrap">
                      <button
                        id={`subject-card-${subject.id}`}
                        type="button"
                        className={`playroom-card ${active ? 'is-active' : ''}`}
                        onClick={() => s.onSelectSubject(subject)}
                        title={`${labelEn} / ${subject.es}`}
                      >
                        <div className="playroom-card-art">
                          <MiniThumb subject={subject} palette={s.palette} size={60} />
                        </div>
                        <span className="playroom-word-en">{labelEn}</span>
                      </button>
                      <div className="playroom-card-actions">
                        {canDeleteThis && (
                          <button
                            id={`remove-card-${subject.id}`}
                            type="button"
                            className={`playroom-card-remove ${
                              s.editorMode ? 'is-editor-visible' : ''
                            }`}
                            onClick={() => s.onRemoveSubject(subject.id)}
                            aria-label={`Remove ${labelEn}`}
                            title={`Remove ${labelEn}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                        <button
                          id={`fav-card-${subject.id}`}
                          type="button"
                          className={`playroom-card-heart ${cardFav ? 'is-fav' : ''}`}
                          onClick={() => s.onToggleFavourite(subject.id)}
                          aria-label={
                            cardFav
                              ? `Remove ${labelEn} from favourites`
                              : `Add ${labelEn} to favourites`
                          }
                          aria-pressed={cardFav}
                        >
                          <Heart size={14} fill={cardFav ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {s.filteredSubjects.length === 0 && (
                  <div className="library-empty">
                    {s.favouritesOnly ? (
                      s.visibleFavouritesCount === 0 ? (
                        'No saved favourites yet. Tap the heart on any card!'
                      ) : (
                        <>
                          <span>No saved cards match these filters.</span>
                          <button
                            type="button"
                            className="library-empty-action"
                            onClick={s.onShowAllFavourites}
                          >
                            Show all {s.visibleFavouritesCount} saved
                          </button>
                        </>
                      )
                    ) : trimmedQuery ? (
                      `No built-in card for “${trimmedQuery}”. Tap “Invent” above to build it with AI!`
                    ) : (
                      'No cards in this theme & difficulty yet. Try “All levels” above.'
                    )}
                  </div>
                )}
              </div>

              {s.hiddenSubjects.length > 0 && (
                <div className="playroom-removed-bar">
                  <div className="removed-footer-row">
                    <span className="removed-count">
                      {s.hiddenSubjects.length} removed
                    </span>
                    <div className="removed-actions">
                      <button
                        id="copy-removed-list-btn"
                        type="button"
                        className="removed-link"
                        onClick={() => void handleCopyRemoved()}
                        title="Copy removed card names so you can paste them to delete permanently"
                      >
                        {copiedRemoved ? (
                          <>
                            <Check size={11} /> Copied!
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
                        {showRemoved ? 'Hide' : 'Show'}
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
                        Restore all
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
                          title="Click to restore"
                        >
                          <RotateCcw size={11} />
                          <span>{formatTitle(subj.en)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Right: Sticky Playmat Preview & Gentle Controls */}
        <section className="playroom-mat-stage" aria-label="Printable build mat">
          <div className="playroom-mat-bar no-print">
            <div className="stage-bar-left">
              <div className="nav-stepper" role="group" aria-label="Browse cards">
                <button
                  id="prev-illustration-btn"
                  type="button"
                  className="nav-step-btn"
                  disabled={navDisabled}
                  onClick={() => s.onStepDesign(-1)}
                  aria-label="Previous illustration"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="nav-step-count">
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
                >
                  <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                  <span>{isFav ? 'Saved' : 'Save'}</span>
                </button>
              )}

              {canSaveMeta && (
                <button
                  id="mat-remove-btn"
                  type="button"
                  className="pill-btn is-remove"
                  disabled={!canRemove}
                  onClick={s.onRemoveActiveDesign}
                  title="Remove this card from the library"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="stage-bar-right">
              <button
                type="button"
                className={`pill-btn ${customizeOpen || s.editMode || s.editingWords || s.editingCategories ? 'is-active' : ''}`}
                onClick={() => setCustomizeOpen((v) => !v)}
              >
                <Pencil size={13} />
                <span>Customize</span>
                {customizeOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              <button
                type="button"
                className="pill-btn"
                onClick={() => setMatExpanded((v) => !v)}
                title={matExpanded ? 'Show card gallery' : 'Focus on print mat'}
              >
                {matExpanded ? <Minimize2 size={13} /> : <Expand size={13} />}
                <span>{matExpanded ? 'Show cards' : 'Focus mat'}</span>
              </button>
            </div>
          </div>

          {/* Progressive Disclosure Customize Drawer */}
          {(customizeOpen || s.editMode || s.editingWords || s.editingCategories) && (
            <div className="playroom-customize-drawer no-print">
              <div className="playroom-customize-row">
                <button
                  id="toggle-edit-tiles"
                  type="button"
                  className={`pill-btn ${s.editMode ? 'is-active' : ''}`}
                  onClick={s.onToggleEditMode}
                >
                  <Pencil size={13} />
                  <span>{s.editMode ? 'Done moving tiles' : 'Move / add tiles'}</span>
                </button>
                <button
                  id="toggle-edit-words"
                  type="button"
                  className={`pill-btn ${s.editingWords ? 'is-active' : ''}`}
                  onClick={s.onToggleEditingWords}
                >
                  <Type size={13} />
                  <span>Edit words</span>
                </button>
                {canSaveMeta && (
                  <button
                    id="toggle-edit-categories"
                    type="button"
                    className={`pill-btn ${s.editingCategories ? 'is-active' : ''}`}
                    onClick={s.onToggleEditingCategories}
                  >
                    <Tag size={13} />
                    <span>Themes &amp; Difficulty</span>
                  </button>
                )}
                {canSaveMeta && (
                  <button
                    id="remove-illustration-btn"
                    type="button"
                    className="pill-btn is-remove"
                    disabled={!canRemove}
                    onClick={s.onRemoveActiveDesign}
                  >
                    <Trash2 size={13} />
                    <span>Remove card</span>
                  </button>
                )}
              </div>

              {s.editMode && (
                <div className="playroom-tile-tools">
                  <div className="add-shape-group">
                    {SHAPE_ORDER.map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        className="icon-shape-btn"
                        onClick={() => s.onAddTile(shape)}
                        title={`Add ${SHAPE_META[shape].en}`}
                      >
                        <ShapeIcon shape={shape} color={s.palette[shape]} size={20} />
                      </button>
                    ))}
                  </div>
                  <span className="toolbar-sep" />
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.selectedTileId}
                    onClick={() => s.onRotateSelected(30)}
                    title="Rotate left"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.selectedTileId}
                    onClick={() => s.onRotateSelected(-30)}
                    title="Rotate right"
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
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn is-danger"
                    disabled={!s.selectedTileId}
                    onClick={s.onDeleteSelected}
                    title="Delete"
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
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={!s.canRedo}
                    onClick={s.onRedo}
                    title="Redo"
                  >
                    <Redo2 size={14} />
                  </button>
                  {s.isModified && (
                    <button type="button" className="text-btn" onClick={s.onReset}>
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Friendly Status Warnings */}
          {s.lastRemoved && (
            <div className="undo-banner no-print" role="status">
              <span>Hid “{s.lastRemoved.label}”</span>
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

          {(s.layout.overflowedTrueSize || s.boxLimitWarnings.length > 0) && (
            <div className="playroom-warnings no-print">
              {s.layout.overflowedTrueSize && (
                <div className="status-chip is-info">
                  <Maximize2 size={13} />
                  <span>Scaled to {s.layout.scalePercent}%</span>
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
                    Turn page
                  </button>
                  <button
                    type="button"
                    className="chip-action"
                    onClick={() => s.onUpdateSettings({ scaleMode: 'fit' })}
                  >
                    Fit
                  </button>
                </div>
              )}
              {s.boxLimitWarnings.length > 0 && (
                <div className="status-chip is-warn">
                  <AlertTriangle size={13} />
                  <span>
                    Needs extra:{' '}
                    {s.boxLimitWarnings
                      .map((w) => `${SHAPE_META[w.shape].shortEn} ${w.used}/${w.limit}`)
                      .join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Sheet Preview */}
          <div className="playroom-sheet-wrap">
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

          {/* Friendly Mat Options Strip */}
          <div className="playroom-mat-options no-print">
            <div className="playroom-style-cards" role="group" aria-label="Sheet style">
              {(
                [
                  { id: 'color', label: 'Colour', desc: 'Full blocks' },
                  { id: 'outline', label: 'Colouring', desc: 'Line puzzle' },
                  { id: 'silhouette', label: 'Shadow', desc: 'Mystery outline' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  id={`style-${opt.id}`}
                  type="button"
                  className={`playroom-style-btn ${
                    s.sheetSettings.visualStyle === opt.id ? 'is-active' : ''
                  }`}
                  onClick={() => s.onUpdateSettings({ visualStyle: opt.id })}
                >
                  <span className={`style-swatch is-${opt.id}`} aria-hidden="true" />
                  <span className="style-btn-text">
                    <strong>{opt.label}</strong>
                    <small>{opt.desc}</small>
                  </span>
                </button>
              ))}
            </div>

            <div className="playroom-quick-toggles">
              <div className="seg-control">
                <button
                  id="scale-true-size"
                  type="button"
                  className={`seg-btn ${s.sheetSettings.scaleMode === 'true-size' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ scaleMode: 'true-size' })}
                >
                  1:1 Real ({s.sheetSettings.tileEdgeMm}mm)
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
                  <RectangleVertical size={14} />
                </button>
                <button
                  type="button"
                  className={`seg-btn ${s.sheetSettings.orientation === 'landscape' ? 'is-active' : ''}`}
                  onClick={() => s.onUpdateSettings({ orientation: 'landscape' })}
                  aria-label="Landscape"
                >
                  <RectangleHorizontal size={14} />
                </button>
              </div>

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
      </main>
    </div>
  );
}
