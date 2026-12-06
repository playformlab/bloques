import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Maximize2,
  Pencil,
  Redo2,
  RotateCcw,
  RotateCw,
  Tag,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { SHAPE_META, SHAPE_ORDER } from '../data/palettes';
import type { ShapeId, TilePalette } from '../types';
import { ShapeIcon } from './ShapeIcon';

interface EditorToolbarProps {
  navIndex: number;
  navTotal: number;
  onPrevDesign: () => void;
  onNextDesign: () => void;
  canSaveMeta: boolean;
  canRemove: boolean;
  isFavourite: boolean;
  onToggleFavourite: () => void;
  onRemoveDesign: () => void;
  editMode: boolean;
  onToggleEditMode: () => void;
  editingWords: boolean;
  onToggleEditingWords: () => void;
  editingCategories: boolean;
  onToggleEditingCategories: () => void;
  selectedTileId: string | null;
  palette: TilePalette;
  canUndo: boolean;
  canRedo: boolean;
  isModified: boolean;
  overflowedTrueSize: boolean;
  scalePercent: number;
  boxLimitWarnings: Array<{ shape: ShapeId; used: number; limit: number }>;
  onAddTile: (shape: ShapeId) => void;
  onRotateSelected: (deltaDeg: number) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onSwitchToFit: () => void;
  onSwitchOrientation: () => void;
}

export function EditorToolbar({
  navIndex,
  navTotal,
  onPrevDesign,
  onNextDesign,
  canSaveMeta,
  canRemove,
  isFavourite,
  onToggleFavourite,
  onRemoveDesign,
  editMode,
  onToggleEditMode,
  editingWords,
  onToggleEditingWords,
  editingCategories,
  onToggleEditingCategories,
  selectedTileId,
  palette,
  canUndo,
  canRedo,
  isModified,
  overflowedTrueSize,
  scalePercent,
  boxLimitWarnings,
  onAddTile,
  onRotateSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onUndo,
  onRedo,
  onReset,
  onSwitchToFit,
  onSwitchOrientation,
}: EditorToolbarProps) {
  const navDisabled = navTotal === 0 || (navTotal === 1 && navIndex === 0);

  return (
    <div className="stage-bar no-print">
      <div className="stage-bar-left">
        <div className="nav-stepper" role="group" aria-label="Browse illustrations">
          <button
            id="prev-illustration-btn"
            type="button"
            className="nav-step-btn"
            disabled={navDisabled}
            onClick={onPrevDesign}
            title="Previous illustration (←)"
            aria-label="Previous illustration"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="nav-step-count" aria-live="polite">
            {navTotal === 0
              ? '0 / 0'
              : navIndex >= 0
                ? `${navIndex + 1} / ${navTotal}`
                : `– / ${navTotal}`}
          </span>
          <button
            id="next-illustration-btn"
            type="button"
            className="nav-step-btn"
            disabled={navDisabled}
            onClick={onNextDesign}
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
            className={`pill-btn ${isFavourite ? 'is-fav' : ''}`}
            onClick={onToggleFavourite}
            aria-pressed={isFavourite}
            title={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
          >
            <Heart size={14} fill={isFavourite ? 'currentColor' : 'none'} />
            <span>{isFavourite ? 'Favourited' : 'Favourite'}</span>
          </button>
        )}

        <button
          id="toggle-edit-tiles"
          type="button"
          className={`pill-btn ${editMode ? 'is-active' : ''}`}
          onClick={onToggleEditMode}
        >
          <Pencil size={14} />
          <span>{editMode ? 'Done editing' : 'Edit tiles'}</span>
        </button>

        <button
          id="toggle-edit-words"
          type="button"
          className={`pill-btn ${editingWords ? 'is-active' : ''}`}
          onClick={onToggleEditingWords}
        >
          <Type size={14} />
          <span>Edit words</span>
        </button>

        {canSaveMeta && (
          <button
            id="toggle-edit-categories"
            type="button"
            className={`pill-btn ${editingCategories ? 'is-active' : ''}`}
            onClick={onToggleEditingCategories}
          >
            <Tag size={14} />
            <span>Categories</span>
          </button>
        )}

        {canSaveMeta && !editMode && (
          <button
            id="remove-illustration-btn"
            type="button"
            className="pill-btn is-remove"
            disabled={!canRemove}
            onClick={onRemoveDesign}
            title={
              canRemove
                ? 'Remove this illustration from your library (can be undone)'
                : 'Keep at least one illustration in the library'
            }
          >
            <Trash2 size={14} />
            <span>Remove</span>
          </button>
        )}

        {editMode && (
          <div className="editor-tools">
            <span className="toolbar-sep" />
            <div className="add-shape-group" role="group" aria-label="Add tile to canvas">
              {SHAPE_ORDER.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  className="icon-shape-btn"
                  onClick={() => onAddTile(shape)}
                  title={`Add ${SHAPE_META[shape].en}`}
                >
                  <ShapeIcon shape={shape} color={palette[shape]} size={20} strokeWidth={1.5} />
                </button>
              ))}
            </div>

            <span className="toolbar-sep" />

            <button
              type="button"
              className="icon-btn"
              disabled={!selectedTileId}
              onClick={() => onRotateSelected(30)}
              title="Rotate counter-clockwise 30° (Shift+R)"
              aria-label="Rotate left 30 degrees"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={!selectedTileId}
              onClick={() => onRotateSelected(-30)}
              title="Rotate clockwise 30° (R)"
              aria-label="Rotate right 30 degrees"
            >
              <RotateCw size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={!selectedTileId}
              onClick={onDuplicateSelected}
              title="Duplicate selected tile"
              aria-label="Duplicate selected tile"
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              className="icon-btn is-danger"
              disabled={!selectedTileId}
              onClick={onDeleteSelected}
              title="Delete selected tile (Backspace)"
              aria-label="Delete selected tile"
            >
              <Trash2 size={14} />
            </button>

            <span className="toolbar-sep" />

            <button
              type="button"
              className="icon-btn"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo"
              aria-label="Redo"
            >
              <Redo2 size={14} />
            </button>
            {isModified && (
              <button type="button" className="text-btn" onClick={onReset}>
                Reset
              </button>
            )}
          </div>
        )}
      </div>

      <div className="stage-bar-right">
        {overflowedTrueSize && (
          <div className="status-chip is-info">
            <Maximize2 size={13} />
            <span>Scaled to {scalePercent}% to fit page</span>
            <button type="button" className="chip-action" onClick={onSwitchOrientation}>
              Rotate page
            </button>
            <button type="button" className="chip-action" onClick={onSwitchToFit}>
              Fit mode
            </button>
          </div>
        )}

        {boxLimitWarnings.length > 0 && (
          <div
            className="status-chip is-warn"
            title={boxLimitWarnings
              .map((w) => `${SHAPE_META[w.shape].en}: needs ${w.used} (box has ${w.limit})`)
              .join(' · ')}
          >
            <AlertTriangle size={13} />
            <span>
              Exceeds box:{' '}
              {boxLimitWarnings
                .map((w) => `${SHAPE_META[w.shape].shortEn} ${w.used}/${w.limit}`)
                .join(', ')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
