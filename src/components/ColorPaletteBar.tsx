import { useEffect, useRef, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import {
  PALETTE_PRESETS,
  QUICK_SWATCHES,
  SHAPE_META,
  SHAPE_ORDER,
} from '../data/palettes';
import type { ShapeId, TilePalette } from '../types';
import { ShapeIcon } from './ShapeIcon';

interface ColorPaletteBarProps {
  palette: TilePalette;
  onChangeColor: (shape: ShapeId, hex: string) => void;
  onApplyPreset: (colors: TilePalette) => void;
  onOpenBoxSettings: () => void;
}

export function ColorPaletteBar({
  palette,
  onChangeColor,
  onApplyPreset,
  onOpenBoxSettings,
}: ColorPaletteBarProps) {
  const [openShape, setOpenShape] = useState<ShapeId | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openShape) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenShape(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenShape(null);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openShape]);

  const activePresetId = PALETTE_PRESETS.find((p) =>
    SHAPE_ORDER.every((s) => p.colors[s].toLowerCase() === palette[s].toLowerCase())
  )?.id;

  return (
    <div className="palette-bar" ref={containerRef}>
      <span className="palette-bar-label">Tile colours</span>
      <div className="palette-chips" role="group" aria-label="Customize pattern block colours">
        {SHAPE_ORDER.map((shape) => {
          const meta = SHAPE_META[shape];
          const isOpen = openShape === shape;
          return (
            <button
              key={shape}
              id={`palette-chip-${shape}`}
              type="button"
              className={`palette-chip ${isOpen ? 'is-active' : ''}`}
              onClick={() => setOpenShape(isOpen ? null : shape)}
              title={`${meta.en} / ${meta.es} — click to change colour`}
              aria-expanded={isOpen}
            >
              <ShapeIcon shape={shape} color={palette[shape]} size={24} strokeWidth={1.5} />
            </button>
          );
        })}
      </div>

      {openShape && (
        <div className="palette-popover" role="dialog" aria-label="Choose tile colour">
          <div className="popover-header">
            <div className="popover-shape-title">
              <ShapeIcon shape={openShape} color={palette[openShape]} size={26} />
              <div>
                <div className="popover-en">{SHAPE_META[openShape].en}</div>
                <div className="popover-es">{SHAPE_META[openShape].es}</div>
              </div>
            </div>
            <label className="custom-color-trigger" title="Pick any custom colour">
              <span
                className="custom-color-dot"
                style={{ backgroundColor: palette[openShape] }}
              />
              <span className="custom-color-hex">{palette[openShape].toUpperCase()}</span>
              <input
                type="color"
                value={palette[openShape]}
                onChange={(e) => onChangeColor(openShape, e.target.value)}
                aria-label={`Custom colour for ${SHAPE_META[openShape].en}`}
              />
            </label>
          </div>

          <div className="swatch-grid">
            {QUICK_SWATCHES.map((hex) => {
              const selected = palette[openShape].toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  className={`swatch-btn ${selected ? 'is-selected' : ''}`}
                  style={{ backgroundColor: hex }}
                  onClick={() => onChangeColor(openShape, hex)}
                  aria-label={`Set ${SHAPE_META[openShape].en} to ${hex}`}
                >
                  {selected && <Check size={13} strokeWidth={3} color={hex === '#F5DA1B' || hex === '#E4C39A' ? '#1E1D1B' : '#FFFFFF'} />}
                </button>
              );
            })}
          </div>

          <div className="popover-divider" />

          <div className="preset-section">
            <div className="preset-heading">Brand colour presets</div>
            <div className="preset-list">
              {PALETTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-row ${activePresetId === preset.id ? 'is-active' : ''}`}
                  onClick={() => onApplyPreset(preset.colors)}
                >
                  <span className="preset-name">{preset.name}</span>
                  <span className="preset-dots">
                    {SHAPE_ORDER.map((s) => (
                      <span
                        key={s}
                        className="preset-dot"
                        style={{ backgroundColor: preset.colors[s] }}
                      />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="popover-footer-link"
            onClick={() => {
              setOpenShape(null);
              onOpenBoxSettings();
            }}
          >
            <SlidersHorizontal size={13} />
            <span>Configure tile size (mm) &amp; 155-piece box limits</span>
          </button>
        </div>
      )}
    </div>
  );
}
