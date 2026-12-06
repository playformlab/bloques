import { useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Star } from 'lucide-react';
import { CATEGORIES, SHAPE_ORDER } from '../data/palettes';
import {
  countShapes,
  getWorldVertices,
  LOCAL_VERTICES,
  snapTilePosition,
} from '../engine/geometry';
import { computeSheetLayout } from '../engine/layout';
import type {
  ActiveDesign,
  ComplexityLevel,
  Point,
  SheetSettings,
  SubjectCategory,
  Tile,
  TilePalette,
} from '../types';

const EDITABLE_CATEGORIES = CATEGORIES.filter(
  (c): c is { id: SubjectCategory; en: string; es: string } => c.id !== 'all'
);

interface SheetPreviewProps {
  design: ActiveDesign;
  palette: TilePalette;
  settings: SheetSettings;
  editMode: boolean;
  editingWords: boolean;
  editingCategories: boolean;
  hasMetaOverride: boolean;
  selectedTileId: string | null;
  onSelectTile: (id: string | null) => void;
  onPreviewTileMove: (id: string, x: number, y: number) => void;
  onCommitTileMove: (id: string, x: number, y: number) => void;
  onQuickRotateTile: (id: string) => void;
  onUpdateWords: (fields: Partial<Pick<ActiveDesign, 'en' | 'enArticle' | 'es' | 'esArticle'>>) => void;
  onToggleCategory: (category: SubjectCategory) => void;
  onUpdateRating: (rating: ComplexityLevel) => void;
  onResetMeta: () => void;
  onCloseWordEditor: () => void;
  onCloseCategoryEditor: () => void;
  hideFloatingEditors?: boolean;
}

export function SheetPreview({
  design,
  palette,
  settings,
  editMode,
  editingWords,
  editingCategories,
  hasMetaOverride,
  selectedTileId,
  onSelectTile,
  onPreviewTileMove,
  onCommitTileMove,
  onQuickRotateTile,
  onUpdateWords,
  onToggleCategory,
  onUpdateRating,
  onResetMeta,
  onCloseWordEditor,
  onCloseCategoryEditor,
  hideFloatingEditors = false,
}: SheetPreviewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [snapGuideMm, setSnapGuideMm] = useState<[Point, Point] | null>(null);

  const dragRef = useRef<{
    tileId: string;
    pointerOffsetX: number;
    pointerOffsetY: number;
    moved: boolean;
    lastX: number;
    lastY: number;
    /** Freeze layout mapping during active drag so bounding-box center doesn't jump mid-drag */
    unitMm: number;
    artCenterX: number;
    artCenterY: number;
    bbCx: number;
    bbCy: number;
  } | null>(null);

  const layout = useMemo(() => computeSheetLayout(design, settings), [design, settings]);
  const counts = useMemo(() => countShapes(design.tiles), [design.tiles]);
  const usedShapes = useMemo(() => SHAPE_ORDER.filter((s) => counts[s] > 0), [counts]);

  const toSheetMm = (
    vx: number,
    vy: number,
    ref: { artCenterX: number; artCenterY: number; bbCx: number; bbCy: number; unitMm: number } = layout
  ): [number, number] => [
    ref.artCenterX + (vx - ref.bbCx) * ref.unitMm,
    ref.artCenterY - (vy - ref.bbCy) * ref.unitMm,
  ];

  const clientToTileMath = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const drag = dragRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const mmX = ((clientX - rect.left) / rect.width) * layout.pageWidthMm;
    const mmY = ((clientY - rect.top) / rect.height) * layout.pageHeightMm;
    const ref = drag ?? layout;
    return {
      x: (mmX - ref.artCenterX) / ref.unitMm + ref.bbCx,
      y: -(mmY - ref.artCenterY) / ref.unitMm + ref.bbCy,
    };
  };

  const handleTilePointerDown = (e: React.PointerEvent<SVGPolygonElement>, tile: Tile) => {
    if (!editMode) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    onSelectTile(tile.id);

    const pt = clientToTileMath(e.clientX, e.clientY);
    dragRef.current = {
      tileId: tile.id,
      pointerOffsetX: tile.x - pt.x,
      pointerOffsetY: tile.y - pt.y,
      moved: false,
      lastX: tile.x,
      lastY: tile.y,
      unitMm: layout.unitMm,
      artCenterX: layout.artCenterX,
      artCenterY: layout.artCenterY,
      bbCx: layout.bbCx,
      bbCy: layout.bbCy,
    };
  };

  const handleTilePointerMove = (e: React.PointerEvent<SVGPolygonElement>, tile: Tile) => {
    const drag = dragRef.current;
    if (!editMode || !drag || drag.tileId !== tile.id) return;
    const pt = clientToTileMath(e.clientX, e.clientY);
    const rawX = pt.x + drag.pointerOffsetX;
    const rawY = pt.y + drag.pointerOffsetY;

    const others = design.tiles.filter((t) => t.id !== tile.id);
    const snapped = snapTilePosition({ ...tile, x: rawX, y: rawY }, others, 0.34);

    if (Math.hypot(snapped.x - drag.lastX, snapped.y - drag.lastY) > 1e-4) {
      drag.moved = true;
      drag.lastX = snapped.x;
      drag.lastY = snapped.y;
      if (snapped.snapEdge) {
        const [x1, y1] = toSheetMm(snapped.snapEdge[0].x, snapped.snapEdge[0].y, drag);
        const [x2, y2] = toSheetMm(snapped.snapEdge[1].x, snapped.snapEdge[1].y, drag);
        setSnapGuideMm([
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ]);
      } else {
        setSnapGuideMm(null);
      }
      onPreviewTileMove(tile.id, snapped.x, snapped.y);
    }
  };

  const handleTilePointerUp = (e: React.PointerEvent<SVGPolygonElement>, tile: Tile) => {
    const drag = dragRef.current;
    if (!drag || drag.tileId !== tile.id) return;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    if (drag.moved) {
      onCommitTileMove(tile.id, drag.lastX, drag.lastY);
    }
    dragRef.current = null;
    setSnapGuideMm(null);
  };

  const strokeMm = Math.max(0.42, Math.min(0.85, layout.unitMm * 0.025));

  const enFontSizeMm = settings.orientation === 'portrait' ? 11.2 : 9.8;
  const esFontSizeMm = settings.orientation === 'portrait' ? 8.2 : 7.4;
  const enBaselineMm = layout.headerTopMm + 11.5;
  const esBaselineMm = layout.headerTopMm + (settings.orientation === 'portrait' ? 23.5 : 21.5);
  const dividerY = layout.headerTopMm + layout.headerHeightMm - 3;
  const footerBaseY = layout.pageHeightMm - layout.marginMm - 6;

  // Footer piece strip layout
  const itemSpacingMm = 23;
  const totalStripMm = usedShapes.length * itemSpacingMm - 5;
  const stripStartX = (layout.pageWidthMm - totalStripMm) / 2;
  const iconScaleMm = 4.2;

  const isPortrait = settings.orientation === 'portrait';

  return (
    <div className="sheet-stage-inner">
      {!hideFloatingEditors && editingWords && (
        <div className="word-editor-bar no-print" role="region" aria-label="Edit bilingual words">
          <div className="word-editor-field">
            <label htmlFor="edit-en-art">EN article</label>
            <input
              id="edit-en-art"
              type="text"
              className="word-input is-short"
              value={design.enArticle}
              placeholder="the"
              onChange={(e) => onUpdateWords({ enArticle: e.target.value })}
            />
          </div>
          <div className="word-editor-field">
            <label htmlFor="edit-en-word">English word</label>
            <input
              id="edit-en-word"
              type="text"
              className="word-input"
              value={design.en}
              onChange={(e) => onUpdateWords({ en: e.target.value })}
            />
          </div>
          <div className="word-editor-field">
            <label htmlFor="edit-es-art">ES article</label>
            <input
              id="edit-es-art"
              type="text"
              className="word-input is-short"
              value={design.esArticle}
              placeholder="el / la"
              onChange={(e) => onUpdateWords({ esArticle: e.target.value })}
            />
          </div>
          <div className="word-editor-field">
            <label htmlFor="edit-es-word">Spanish word</label>
            <input
              id="edit-es-word"
              type="text"
              className="word-input"
              value={design.es}
              onChange={(e) => onUpdateWords({ es: e.target.value })}
            />
          </div>
          {hasMetaOverride && (
            <button
              type="button"
              className="word-reset-btn"
              onClick={onResetMeta}
              title="Reset words, categories & rating to default"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}
          <button type="button" className="word-done-btn" onClick={onCloseWordEditor}>
            Done
          </button>
        </div>
      )}

      {!hideFloatingEditors && editingCategories && (
        <div
          className="category-editor-bar no-print"
          role="region"
          aria-label="Edit illustration categories and difficulty"
        >
          <div className="category-editor-head">
            <div className="category-editor-title">
              <span className="category-editor-label">Categories</span>
              <span className="category-editor-hint">Pick one or more themes</span>
            </div>
            <div className="category-editor-right">
              <div className="rating-editor-group" role="group" aria-label="Edit difficulty rating">
                <span className="rating-editor-label">Rating</span>
                {([1, 2, 3, 4, 5] as ComplexityLevel[]).map((lv) => (
                  <button
                    key={lv}
                    id={`edit-rating-${lv}`}
                    type="button"
                    className={`rating-chip ${design.complexity === lv ? 'is-active' : ''}`}
                    onClick={() => onUpdateRating(lv)}
                    aria-pressed={design.complexity === lv}
                    title={`Set difficulty to ${lv} star${lv > 1 ? 's' : ''}`}
                  >
                    <Star size={10} fill="currentColor" strokeWidth={0} />
                    <span>{lv}</span>
                  </button>
                ))}
              </div>
              {hasMetaOverride && (
                <button
                  id="reset-meta-btn"
                  type="button"
                  className="word-reset-btn"
                  onClick={onResetMeta}
                  title="Reset categories, words & rating to default"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                className="word-done-btn"
                onClick={onCloseCategoryEditor}
              >
                Done
              </button>
            </div>
          </div>

          <div className="category-editor-pills" role="group" aria-label="Assign categories">
            {EDITABLE_CATEGORIES.map((cat) => {
              const active = design.categories.includes(cat.id);
              const isOnlyOne = active && design.categories.length === 1;
              return (
                <button
                  key={cat.id}
                  id={`assign-cat-${cat.id}`}
                  type="button"
                  className={`cat-assign-pill ${active ? 'is-active' : ''}`}
                  onClick={() => onToggleCategory(cat.id)}
                  aria-pressed={active}
                  title={
                    isOnlyOne
                      ? 'Select another theme first before removing this one'
                      : active
                        ? `Remove from ${cat.en}`
                        : `Add to ${cat.en}`
                  }
                >
                  {active && <Check size={12} strokeWidth={2.5} />}
                  <span>{cat.en}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={`paper-frame ${isPortrait ? 'is-portrait' : 'is-landscape'} ${
          editMode ? 'is-editing' : ''
        }`}
        style={{
          aspectRatio: `${layout.pageWidthMm} / ${layout.pageHeightMm}`,
        }}
      >
        <svg
          ref={svgRef}
          id="printable-sheet-svg"
          className="paper-svg"
          viewBox={`0 0 ${layout.pageWidthMm} ${layout.pageHeightMm}`}
          xmlns="http://www.w3.org/2000/svg"
          onPointerDown={() => {
            if (editMode) onSelectTile(null);
          }}
        >
          {/* Crisp white paper background */}
          <rect
            x="0"
            y="0"
            width={layout.pageWidthMm}
            height={layout.pageHeightMm}
            fill="#FFFFFF"
          />

          {/* Subtle print-hidden editing boundary hint when Edit Mode is active */}
          {editMode && (
            <rect
              className="no-print"
              x={layout.artX}
              y={layout.artY}
              width={layout.artW}
              height={layout.artH}
              rx="2.5"
              fill="none"
              stroke="#E2DDD3"
              strokeWidth="0.4"
              strokeDasharray="2 2"
            />
          )}

          {/* Header: English & Spanish words in ultra-clear rounded literacy type */}
          <text
            x={layout.pageWidthMm / 2}
            y={enBaselineMm}
            textAnchor="middle"
            className="sheet-word-en"
            fontSize={enFontSizeMm}
          >
            {layout.enLabel}
          </text>
          <text
            x={layout.pageWidthMm / 2}
            y={esBaselineMm}
            textAnchor="middle"
            className="sheet-word-es"
            fontSize={esFontSizeMm}
          >
            {layout.esLabel}
          </text>
          <line
            x1={layout.marginMm + 18}
            y1={dividerY}
            x2={layout.pageWidthMm - layout.marginMm - 18}
            y2={dividerY}
            stroke="#E5E0D6"
            strokeWidth="0.3"
          />

          {/* Pattern Block Illustration */}
          {settings.visualStyle === 'silhouette' ? (
            <g>
              {/* Pass 1: Bold outer perimeter silhouette */}
              {design.tiles.map((tile) => {
                const pts = getWorldVertices(tile)
                  .map((v) => {
                    const [mx, my] = toSheetMm(v.x, v.y);
                    return `${mx.toFixed(2)},${my.toFixed(2)}`;
                  })
                  .join(' ');
                return (
                  <polygon
                    key={`sil-bg-${tile.id}`}
                    points={pts}
                    fill="#1E1D1B"
                    stroke="#1E1D1B"
                    strokeWidth={strokeMm * 2.5}
                    strokeLinejoin="round"
                  />
                );
              })}
              {/* Pass 2: White interior knock-out eliminating inner seams */}
              {design.tiles.map((tile) => {
                const pts = getWorldVertices(tile)
                  .map((v) => {
                    const [mx, my] = toSheetMm(v.x, v.y);
                    return `${mx.toFixed(2)},${my.toFixed(2)}`;
                  })
                  .join(' ');
                const isSelected = editMode && selectedTileId === tile.id;
                return (
                  <polygon
                    key={tile.id}
                    points={pts}
                    fill="#FFFFFF"
                    stroke={isSelected ? '#D97706' : '#FFFFFF'}
                    strokeWidth={isSelected ? 0.8 : 0.25}
                    strokeLinejoin="round"
                    className={editMode ? 'tile-interactive' : undefined}
                    onPointerDown={(e) => handleTilePointerDown(e, tile)}
                    onPointerMove={(e) => handleTilePointerMove(e, tile)}
                    onPointerUp={(e) => handleTilePointerUp(e, tile)}
                    onDoubleClick={(e) => {
                      if (!editMode) return;
                      e.stopPropagation();
                      onQuickRotateTile(tile.id);
                    }}
                  />
                );
              })}
            </g>
          ) : (
            <g>
              {design.tiles.map((tile) => {
                const pts = getWorldVertices(tile)
                  .map((v) => {
                    const [mx, my] = toSheetMm(v.x, v.y);
                    return `${mx.toFixed(2)},${my.toFixed(2)}`;
                  })
                  .join(' ');
                const isSelected = editMode && selectedTileId === tile.id;
                const fill =
                  settings.visualStyle === 'color' ? palette[tile.shape] : '#FFFFFF';
                return (
                  <polygon
                    key={tile.id}
                    points={pts}
                    fill={fill}
                    stroke="#1E1D1B"
                    strokeWidth={strokeMm}
                    strokeLinejoin="round"
                    className={editMode ? 'tile-interactive' : undefined}
                    style={
                      isSelected
                        ? { filter: 'drop-shadow(0 0 1.4px rgba(30,29,27,0.45))' }
                        : undefined
                    }
                    onPointerDown={(e) => handleTilePointerDown(e, tile)}
                    onPointerMove={(e) => handleTilePointerMove(e, tile)}
                    onPointerUp={(e) => handleTilePointerUp(e, tile)}
                    onDoubleClick={(e) => {
                      if (!editMode) return;
                      e.stopPropagation();
                      onQuickRotateTile(tile.id);
                    }}
                  />
                );
              })}
              {/* Crisp dashed selection ring on top of selected tile in Edit Mode */}
              {editMode &&
                selectedTileId &&
                (() => {
                  const sel = design.tiles.find((t) => t.id === selectedTileId);
                  if (!sel) return null;
                  const pts = getWorldVertices(sel)
                    .map((v) => {
                      const [mx, my] = toSheetMm(v.x, v.y);
                      return `${mx.toFixed(2)},${my.toFixed(2)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      className="no-print"
                      points={pts}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={strokeMm * 1.4}
                      strokeDasharray="2 1.6"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  );
                })()}
            </g>
          )}

          {/* Magnetic Snap Edge Feedback Line (edit mode only) */}
          {editMode && snapGuideMm && (
            <line
              className="no-print"
              x1={snapGuideMm[0].x}
              y1={snapGuideMm[0].y}
              x2={snapGuideMm[1].x}
              y2={snapGuideMm[1].y}
              stroke="#F59E0B"
              strokeWidth="1.2"
              strokeLinecap="round"
              pointerEvents="none"
            />
          )}

          {/* Footer: Visual Piece-Count Bar */}
          {settings.showPieceCounts && usedShapes.length > 0 && (
            <g>
              <line
                x1={layout.marginMm + 18}
                y1={footerBaseY - 9}
                x2={layout.pageWidthMm - layout.marginMm - 18}
                y2={footerBaseY - 9}
                stroke="#EAE5DC"
                strokeWidth="0.25"
              />
              {usedShapes.map((shape, idx) => {
                const cxMm = stripStartX + idx * itemSpacingMm + 4.5;
                const cyMm = footerBaseY - 1;
                const pts = LOCAL_VERTICES[shape]
                  .map(
                    (v) =>
                      `${(cxMm + v.x * iconScaleMm).toFixed(2)},${(cyMm - v.y * iconScaleMm).toFixed(2)}`
                  )
                  .join(' ');
                return (
                  <g key={shape}>
                    <polygon
                      points={pts}
                      fill={settings.visualStyle === 'outline' ? '#FFFFFF' : palette[shape]}
                      stroke="#1E1D1B"
                      strokeWidth="0.35"
                      strokeLinejoin="round"
                    />
                    <text
                      x={cxMm + 6.0}
                      y={cyMm + 1.35}
                      className="sheet-count-text"
                      fontSize="3.9"
                    >
                      ×{counts[shape]}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Crisp 5-Star Difficulty Rating & Piece Count (Bottom Left) */}
          <g>
            {[0, 1, 2, 3, 4].map((idx) => {
              const cx = layout.marginMm + 1.4 + idx * 3.4;
              const cy = layout.pageHeightMm - 7.5;
              const filled = idx < design.complexity;
              const pts: string[] = [];
              for (let k = 0; k < 10; k++) {
                const r = k % 2 === 0 ? 1.35 : 0.56;
                const a = (-90 + k * 36) * (Math.PI / 180);
                pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
              }
              return (
                <polygon
                  key={idx}
                  points={pts.join(' ')}
                  fill={filled ? '#4A463F' : 'none'}
                  stroke="#7B756B"
                  strokeWidth="0.25"
                  strokeLinejoin="round"
                />
              );
            })}
            <text
              x={layout.marginMm + 19.2}
              y={layout.pageHeightMm - 6.5}
              className="sheet-meta-text"
              fontSize="2.8"
            >
              · {design.tiles.length} pcs
            </text>
          </g>

          {/* Optional 1:1 Calibration Check Bar (Bottom Right) */}
          {settings.showRuler &&
            settings.scaleMode === 'true-size' &&
            !layout.overflowedTrueSize && (() => {
              const rRight = layout.pageWidthMm - layout.marginMm;
              const rLeft = rRight - settings.tileEdgeMm;
              const rY = layout.pageHeightMm - 8.5;
              return (
                <g>
                  <line x1={rLeft} y1={rY} x2={rRight} y2={rY} stroke="#736E66" strokeWidth="0.3" />
                  <line x1={rLeft} y1={rY - 1.8} x2={rLeft} y2={rY + 1.8} stroke="#736E66" strokeWidth="0.3" />
                  <line x1={rRight} y1={rY - 1.8} x2={rRight} y2={rY + 1.8} stroke="#736E66" strokeWidth="0.3" />
                  <text
                    x={rRight}
                    y={rY - 2.4}
                    textAnchor="end"
                    className="sheet-meta-text"
                    fontSize="2.6"
                  >
                    1:1 ({settings.tileEdgeMm} mm)
                  </text>
                </g>
              );
            })()}
        </svg>
      </div>

      {editMode && (
        <p className="editor-hint no-print">
          Drag tiles to magnetically snap edges · Double-click or press <kbd>R</kbd> to rotate 30° ·{' '}
          <kbd>Backspace</kbd> to remove
        </p>
      )}
    </div>
  );
}
