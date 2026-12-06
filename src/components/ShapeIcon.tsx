import { LOCAL_VERTICES } from '../engine/geometry';
import type { ShapeId } from '../types';

interface ShapeIconProps {
  shape: ShapeId;
  color: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function ShapeIcon({
  shape,
  color,
  size = 24,
  strokeWidth = 1.6,
  className,
}: ShapeIconProps) {
  const verts = LOCAL_VERTICES[shape];
  // Compute tight viewBox centered on (0,0) with breathing room
  const pad = 1.25;
  const scale = (size * 0.44) / pad;
  const cx = size / 2;
  const cy = size / 2;
  const pts = verts
    .map((v) => `${(cx + v.x * scale).toFixed(2)},${(cy - v.y * scale).toFixed(2)}`)
    .join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      aria-hidden="true"
    >
      <polygon
        points={pts}
        fill={color}
        stroke="#1E1D1B"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
}
