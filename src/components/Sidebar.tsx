import { useMemo, useState } from 'react';
import {
  Heart,
  Loader2,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/palettes';
import {
  compileRecipe,
  getBoundingBox,
  getWorldVertices,
  toSvgPoints,
} from '../engine/geometry';
import type {
  CategoryId,
  ComplexityFilter,
  ComplexityLevel,
  ResolvedSubject,
  SheetSettings,
  TilePalette,
} from '../types';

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

interface SidebarProps {
  subjects: ResolvedSubject[];
  filteredSubjects: ResolvedSubject[];
  hiddenSubjects: ResolvedSubject[];
  favourites: Set<string>;
  visibleFavouritesCount: number;
  favouritesOnly: boolean;
  onToggleFavouritesOnly: () => void;
  onToggleFavourite: (subjectId: string) => void;
  onShowAllFavourites: () => void;
  onRestoreSubject: (subjectId: string) => void;
  onRestoreAllSubjects: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  activeCategory: CategoryId;
  onCategoryChange: (cat: CategoryId) => void;
  difficultyFilter: ComplexityFilter;
  onDifficultyFilterChange: (f: ComplexityFilter) => void;
  activeSubjectId: string;
  activeRating: ComplexityLevel;
  tileCount: number;
  palette: TilePalette;
  settings: SheetSettings;
  hasApiKey: boolean;
  isGenerating: boolean;
  aiError: string | null;
  onSelectSubject: (subject: ResolvedSubject) => void;
  onUpdateSettings: (patch: Partial<SheetSettings>) => void;
  onPromptSubmit: (promptText: string) => void;
  onOpenAiBridge: (promptText: string) => void;
}

function MiniThumb({ subject, palette }: { subject: ResolvedSubject; palette: TilePalette }) {
  const tiles = useMemo(
    () => compileRecipe(subject.recipe, 5, { skipOverlaps: false }),
    [subject.recipe]
  );
  const bb = useMemo(() => getBoundingBox(tiles), [tiles]);
  const size = 60;
  const pad = 0.35;
  const scale = (size - 8) / Math.max(bb.width + pad * 2, bb.height + pad * 2, 2);
  const ox = size / 2 - bb.cx * scale;
  const oy = size / 2 + bb.cy * scale;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {tiles.map((t) => (
        <polygon
          key={t.id}
          points={toSvgPoints(getWorldVertices(t), scale, ox, oy)}
          fill={palette[t.shape]}
          stroke="#1E1D1B"
          strokeWidth="1.0"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export function Sidebar({
  subjects,
  filteredSubjects,
  hiddenSubjects,
  favourites,
  visibleFavouritesCount,
  favouritesOnly,
  onToggleFavouritesOnly,
  onToggleFavourite,
  onShowAllFavourites,
  onRestoreSubject,
  onRestoreAllSubjects,
  query,
  onQueryChange,
  activeCategory,
  onCategoryChange,
  difficultyFilter,
  onDifficultyFilterChange,
  activeSubjectId,
  activeRating,
  tileCount,
  palette,
  settings,
  hasApiKey,
  isGenerating,
  aiError,
  onSelectSubject,
  onUpdateSettings,
  onPromptSubmit,
  onOpenAiBridge,
}: SidebarProps) {
  const [showRemoved, setShowRemoved] = useState(false);

  const trimmedQuery = query.trim();

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) return;
    const exact = subjects.find(
      (s) =>
        s.en.toLowerCase() === trimmedQuery.toLowerCase() ||
        s.es.toLowerCase() === trimmedQuery.toLowerCase()
    );
    if (exact) {
      onSelectSubject(exact);
    } else {
      onPromptSubmit(trimmedQuery);
    }
  };

  return (
    <aside className="sidebar no-print" aria-label="Pattern controls">
      {/* Prompt & Search */}
      <section className="control-section">
        <form className="prompt-form" onSubmit={handleFormSubmit}>
          <div className="prompt-input-wrap">
            <Search size={15} className="prompt-icon" />
            <input
              id="subject-prompt-input"
              type="text"
              className="prompt-input"
              placeholder="Search or prompt an animal or thing…"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="prompt-clear"
                onClick={() => onQueryChange('')}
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
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    <span>Building “{trimmedQuery}”…</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>
                      {hasApiKey
                        ? `Create “${trimmedQuery}” with AI`
                        : `Create “${trimmedQuery}” (AI / Copy-Paste)`}
                    </span>
                  </>
                )}
              </button>
              {hasApiKey && !isGenerating && (
                <button
                  type="button"
                  className="bridge-inline-link"
                  onClick={() => onOpenAiBridge(trimmedQuery)}
                >
                  or use no-API copy-paste
                </button>
              )}
            </div>
          )}

          {aiError && <p className="inline-error">{aiError}</p>}
        </form>
      </section>

      {/* Difficulty Rating Filter (All / 1–5) */}
      <section className="control-section">
        <div className="section-head">
          <span className="section-label">Difficulty</span>
          <span className="section-meta">
            {difficultyFilter === 'all'
              ? `Current: ★${activeRating} · ${tileCount} pcs`
              : `${RATING_LABELS[difficultyFilter]} (★${difficultyFilter})`}
          </span>
        </div>
        <div className="difficulty-filter-group" role="group" aria-label="Filter library by difficulty rating">
          {(['all', 1, 2, 3, 4, 5] as ComplexityFilter[]).map((lv) => (
            <button
              key={lv}
              id={`difficulty-${lv}`}
              type="button"
              className={`complexity-btn ${difficultyFilter === lv ? 'is-active' : ''}`}
              onClick={() => onDifficultyFilterChange(lv)}
              aria-pressed={difficultyFilter === lv}
              title={RATING_LABELS[lv]}
            >
              {lv === 'all' ? 'All' : lv}
            </button>
          ))}
        </div>
      </section>

      {/* Built-in 11-Category Library (89 single-rating designs) */}
      <section className="control-section library-section">
        <div className="section-head library-head">
          <div className="section-head-left">
            <span className="section-label">Library</span>
            <span className="section-meta">{filteredSubjects.length}</span>
          </div>
          <button
            id="filter-favourites-btn"
            type="button"
            className={`fav-filter-btn ${favouritesOnly ? 'is-active' : ''}`}
            onClick={onToggleFavouritesOnly}
            aria-pressed={favouritesOnly}
            title={favouritesOnly ? 'Show all illustrations' : 'Show favourites only'}
          >
            <Heart size={12} fill={favouritesOnly ? 'currentColor' : 'none'} strokeWidth={2.2} />
            <span>Favourites</span>
            {visibleFavouritesCount > 0 && (
              <span className="fav-count">{visibleFavouritesCount}</span>
            )}
          </button>
        </div>

        <div className="category-strip" role="tablist" aria-label="Pattern themes">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              id={`cat-tab-${cat.id}`}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.id}
              className={`cat-pill ${activeCategory === cat.id ? 'is-active' : ''}`}
              onClick={() => onCategoryChange(cat.id)}
            >
              {cat.en}
            </button>
          ))}
        </div>

        <div className="library-grid">
          {filteredSubjects.map((subject) => {
            const isSelected = activeSubjectId === subject.id;
            const isFav = favourites.has(subject.id);
            const labelEn = formatCardLabel(subject.en);
            return (
              <div key={subject.id} className="subject-tile-wrap">
                <button
                  id={`subject-card-${subject.id}`}
                  type="button"
                  className={`subject-tile ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectSubject(subject)}
                  title={`${labelEn} / ${subject.es} — Difficulty ${subject.rating}/5`}
                >
                  <span className="subject-rating-badge" aria-label={`Difficulty ${subject.rating} of 5`}>
                    <Star size={9} fill="currentColor" strokeWidth={0} />
                    {subject.rating}
                  </span>
                  <MiniThumb subject={subject} palette={palette} />
                  <span className="subject-en">{labelEn}</span>
                  <span className="subject-es">{subject.es}</span>
                </button>
                <button
                  id={`fav-card-${subject.id}`}
                  type="button"
                  className={`subject-fav-btn ${isFav ? 'is-fav' : ''}`}
                  onClick={() => onToggleFavourite(subject.id)}
                  aria-label={
                    isFav ? `Remove ${labelEn} from favourites` : `Add ${labelEn} to favourites`
                  }
                  aria-pressed={isFav}
                  title={isFav ? 'Remove from favourites' : 'Add to favourites'}
                >
                  <Heart size={11} fill={isFav ? 'currentColor' : 'none'} strokeWidth={2.2} />
                </button>
              </div>
            );
          })}
          {filteredSubjects.length === 0 && (
            <div className="library-empty">
              {favouritesOnly ? (
                visibleFavouritesCount === 0 ? (
                  'No favourites yet. Tap the heart on any illustration to save it here.'
                ) : (
                  <>
                    <span>No favourites match these filters.</span>
                    <button
                      type="button"
                      className="library-empty-action"
                      onClick={onShowAllFavourites}
                    >
                      Show all {visibleFavouritesCount} favourites
                    </button>
                  </>
                )
              ) : trimmedQuery ? (
                `No built-in match for “${trimmedQuery}”. Press Enter above to create it with AI or Copy-Paste.`
              ) : (
                'No designs in this theme at this difficulty. Try “All” above.'
              )}
            </div>
          )}
        </div>

        {hiddenSubjects.length > 0 && (
          <div className="removed-footer">
            <div className="removed-footer-row">
              <span className="removed-count">{hiddenSubjects.length} removed</span>
              <div className="removed-actions">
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
                    onRestoreAllSubjects();
                    setShowRemoved(false);
                  }}
                >
                  Restore all
                </button>
              </div>
            </div>
            {showRemoved && (
              <div className="removed-chips" role="list" aria-label="Removed illustrations">
                {hiddenSubjects.map((s) => (
                  <button
                    key={s.id}
                    id={`restore-subject-${s.id}`}
                    type="button"
                    className="removed-chip"
                    onClick={() => onRestoreSubject(s.id)}
                    title={`Restore ${formatCardLabel(s.en)} to library`}
                  >
                    <RotateCcw size={11} />
                    <span>{formatCardLabel(s.en)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Clean Sheet & Print Options */}
      <section className="control-section sheet-options-section">
        <div className="section-head">
          <span className="section-label">Sheet</span>
        </div>

        <div className="option-row">
          <span className="option-name">Style</span>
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
                className={`seg-btn ${settings.visualStyle === val ? 'is-active' : ''}`}
                onClick={() => onUpdateSettings({ visualStyle: val })}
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
              className={`seg-btn ${settings.scaleMode === 'true-size' ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ scaleMode: 'true-size' })}
            >
              1:1 ({settings.tileEdgeMm}mm)
            </button>
            <button
              id="scale-fit"
              type="button"
              className={`seg-btn ${settings.scaleMode === 'fit' ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ scaleMode: 'fit' })}
            >
              Fit page
            </button>
          </div>
        </div>

        <div className="option-row">
          <span className="option-name">Paper</span>
          <div className="option-inline-pair">
            <div className="seg-control">
              <button
                type="button"
                className={`seg-btn ${settings.paperSize === 'a4' ? 'is-active' : ''}`}
                onClick={() => onUpdateSettings({ paperSize: 'a4' })}
              >
                A4
              </button>
              <button
                type="button"
                className={`seg-btn ${settings.paperSize === 'letter' ? 'is-active' : ''}`}
                onClick={() => onUpdateSettings({ paperSize: 'letter' })}
              >
                Letter
              </button>
            </div>
            <div className="seg-control is-compact">
              <button
                type="button"
                className={`seg-btn ${settings.orientation === 'portrait' ? 'is-active' : ''}`}
                onClick={() => onUpdateSettings({ orientation: 'portrait' })}
                title="Portrait orientation"
                aria-label="Portrait"
              >
                <RectangleVertical size={14} />
              </button>
              <button
                type="button"
                className={`seg-btn ${settings.orientation === 'landscape' ? 'is-active' : ''}`}
                onClick={() => onUpdateSettings({ orientation: 'landscape' })}
                title="Landscape orientation"
                aria-label="Landscape"
              >
                <RectangleHorizontal size={14} />
              </button>
            </div>
          </div>
        </div>

        <div className="option-row">
          <span className="option-name">Words</span>
          <div className="chip-toggles">
            <button
              id="toggle-word-case"
              type="button"
              className={`mini-toggle ${settings.wordCase === 'upper' ? 'is-active' : ''}`}
              onClick={() =>
                onUpdateSettings({ wordCase: settings.wordCase === 'upper' ? 'lower' : 'upper' })
              }
              title="Toggle UPPERCASE / lowercase"
            >
              {settings.wordCase === 'upper' ? 'ABC' : 'abc'}
            </button>
            <button
              id="toggle-articles"
              type="button"
              className={`mini-toggle ${settings.showArticles ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ showArticles: !settings.showArticles })}
              title="Show English & Spanish articles (the / el, la)"
            >
              el / la
            </button>
            <button
              id="toggle-piece-counts"
              type="button"
              className={`mini-toggle ${settings.showPieceCounts ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ showPieceCounts: !settings.showPieceCounts })}
              title="Show piece counts at bottom of sheet"
            >
              Counts
            </button>
            <button
              id="toggle-ruler"
              type="button"
              className={`mini-toggle ${settings.showRuler ? 'is-active' : ''}`}
              onClick={() => onUpdateSettings({ showRuler: !settings.showRuler })}
              title="Show subtle 1:1 scale check mark"
            >
              Ruler
            </button>
          </div>
        </div>
      </section>
    </aside>
  );
}
