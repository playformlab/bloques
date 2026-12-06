import { useMemo } from 'react';
import {
  compileRecipe,
  getBoundingBox,
  getWorldVertices,
  toSvgPoints,
} from '../engine/geometry';
import type { ResolvedSubject, TilePalette } from '../types';

interface MiniThumbProps {
  subject: ResolvedSubject;
  palette: TilePalette;
  size?: number;
}

export function MiniThumb({ subject, palette, size = 60 }: MiniThumbProps) {
  const tiles = useMemo(
    () => compileRecipe(subject.recipe, 5, { skipOverlaps: false }),
    [subject.recipe]
  );
  const bb = useMemo(() => getBoundingBox(tiles), [tiles]);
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
          strokeWidth={size >= 80 ? '1.15' : '0.95'}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
