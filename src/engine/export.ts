import { SHAPE_ORDER } from '../data/palettes';
import type { ActiveDesign, SheetSettings, TilePalette } from '../types';
import { countShapes, getWorldVertices, LOCAL_VERTICES } from './geometry';
import { computeSheetLayout } from './layout';

const MM_TO_PT = 72 / 25.4;

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return [
    Number.isFinite(r) ? r : 0.2,
    Number.isFinite(g) ? g : 0.2,
    Number.isFinite(b) ? b : 0.2,
  ];
}

/**
 * Encode text into PDF literal string using WinAnsiEncoding (supports full Spanish accents!).
 */
const WIN_ANSI_EXT: Record<number, number> = {
  0x20ac: 0x80, // €
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x2022: 0x95, // •
  0x00d7: 0xd7, // ×
};

function pdfEncodeText(str: string): string {
  let out = '(';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      out += '\\' + str[i];
    } else if (code >= 0x20 && code <= 0x7e) {
      out += str[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else if (WIN_ANSI_EXT[code] !== undefined) {
      out += '\\' + WIN_ANSI_EXT[code].toString(8).padStart(3, '0');
    } else {
      // Safe ASCII fallback for uncommon characters
      const normalized = str[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      out += normalized || ' ';
    }
  }
  return out + ')';
}

/** Rough average Helvetica-Bold character width ratio for crisp horizontal centering */
function estimateTextWidthPt(text: string, fontSizePt: number, bold: boolean): number {
  let units = 0;
  for (const ch of text) {
    if ('iIlj1!|.,:;\' '.includes(ch)) units += 0.30;
    else if ('ftrJ()[]'.includes(ch)) units += 0.38;
    else if ('mwMW@'.includes(ch)) units += 0.88;
    else if (ch >= 'A' && ch <= 'Z') units += bold ? 0.72 : 0.68;
    else if (ch === '×') units += 0.58;
    else units += bold ? 0.58 : 0.54;
  }
  return units * fontSizePt;
}

function makeSafeFilename(name: string, complexity: number, ext: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'pattern';
  return `bloques-${slug}-lv${complexity}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Build a 100% vector PDF 1.4 document with exact physical millimeter dimensions
 * (e.g. A4 = 210x297mm, 25mm tiles = exactly 25.00mm on paper when printed at 100% scale).
 */
export function buildVectorPdfBytes(
  design: ActiveDesign,
  palette: TilePalette,
  settings: SheetSettings
): Uint8Array {
  const layout = computeSheetLayout(design, settings);
  const pw = layout.pageWidthMm * MM_TO_PT;
  const ph = layout.pageHeightMm * MM_TO_PT;

  // Helper converting top-down mm coordinates to PDF bottom-up points
  const px = (mmX: number) => (mmX * MM_TO_PT).toFixed(3);
  const py = (mmY: number) => ((layout.pageHeightMm - mmY) * MM_TO_PT).toFixed(3);

  const cmds: string[] = [];
  cmds.push('1 J 1 j'); // round line caps & round joins for crisp block corners

  // White page background
  cmds.push(`1 1 1 rg 0 0 ${pw.toFixed(3)} ${ph.toFixed(3)} re f`);

  // --- Header: Bilingual English + Spanish Typography ---
  const enSizePt = settings.orientation === 'portrait' ? 30 : 26;
  const esSizePt = settings.orientation === 'portrait' ? 23 : 20;

  const enW = estimateTextWidthPt(layout.enLabel, enSizePt, true);
  const esW = estimateTextWidthPt(layout.esLabel, esSizePt, false);

  const enBaselineMm = layout.headerTopMm + 11;
  const esBaselineMm = enBaselineMm + (settings.orientation === 'portrait' ? 12 : 10.5);

  // Subtle top rule below header
  const dividerY = layout.headerTopMm + layout.headerHeightMm - 3;

  // English primary word (deep charcoal)
  cmds.push('0.118 0.114 0.106 rg');
  cmds.push(
    `BT /F2 ${enSizePt} Tf ${(pw / 2 - enW / 2).toFixed(2)} ${py(enBaselineMm)} Td ${pdfEncodeText(layout.enLabel)} Tj ET`
  );

  // Spanish secondary word (warm slate charcoal)
  cmds.push('0.35 0.33 0.30 rg');
  cmds.push(
    `BT /F1 ${esSizePt} Tf ${(pw / 2 - esW / 2).toFixed(2)} ${py(esBaselineMm)} Td ${pdfEncodeText(layout.esLabel)} Tj ET`
  );

  // Subtle hairline rule separating title from pattern area
  cmds.push('0.88 0.86 0.82 RG 0.6 w');
  cmds.push(`${px(layout.marginMm + 18)} ${py(dividerY)} m ${px(layout.pageWidthMm - layout.marginMm - 18)} ${py(dividerY)} l S`);

  // --- Center Illustration: Exact Vector Pattern Blocks ---
  const mapVert = (vx: number, vy: number): [string, string] => {
    const mmX = layout.artCenterX + (vx - layout.bbCx) * layout.unitMm;
    const mmY = layout.artCenterY - (vy - layout.bbCy) * layout.unitMm;
    return [px(mmX), py(mmY)];
  };

  const drawPolygonPath = (verts: Array<{ x: number; y: number }>) => {
    const pts = verts.map((v) => mapVert(v.x, v.y));
    let s = `${pts[0][0]} ${pts[0][1]} m `;
    for (let i = 1; i < pts.length; i++) {
      s += `${pts[i][0]} ${pts[i][1]} l `;
    }
    return s + 'h';
  };

  const borderPt = Math.max(1.2, Math.min(2.2, layout.unitMm * 0.068));

  if (settings.visualStyle === 'silhouette') {
    // Pass 1: Bold dark outer outline on all polygons
    cmds.push(`0.118 0.114 0.106 RG 0.118 0.114 0.106 rg ${(borderPt * 2.4).toFixed(2)} w`);
    for (const tile of design.tiles) {
      cmds.push(`${drawPolygonPath(getWorldVertices(tile))} B`);
    }
    // Pass 2: Crisp white interior fill with tiny bleed so inner edges vanish completely
    cmds.push('1 1 1 RG 1 1 1 rg 0.65 w');
    for (const tile of design.tiles) {
      cmds.push(`${drawPolygonPath(getWorldVertices(tile))} B`);
    }
  } else {
    cmds.push(`0.118 0.114 0.106 RG ${borderPt.toFixed(2)} w`);
    for (const tile of design.tiles) {
      if (settings.visualStyle === 'color') {
        const [r, g, b] = hexToRgb01(palette[tile.shape]);
        cmds.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
      } else {
        cmds.push('1 1 1 rg');
      }
      cmds.push(`${drawPolygonPath(getWorldVertices(tile))} B`);
    }
  }

  // --- Footer: Piece Count Strip + Optional 1:1 Calibration Ruler ---
  const footerBaseY = layout.pageHeightMm - layout.marginMm - 6;

  if (settings.showPieceCounts) {
    const counts = countShapes(design.tiles);
    const usedShapes = SHAPE_ORDER.filter((s) => counts[s] > 0);
    const itemSpacingMm = 23;
    const totalStripMm = usedShapes.length * itemSpacingMm - 5;
    const startX = (layout.pageWidthMm - totalStripMm) / 2;
    const iconScaleMm = 4.2;

    // Subtle divider above footer
    cmds.push('0.90 0.88 0.84 RG 0.5 w');
    cmds.push(`${px(layout.marginMm + 18)} ${py(footerBaseY - 9)} m ${px(layout.pageWidthMm - layout.marginMm - 18)} ${py(footerBaseY - 9)} l S`);

    usedShapes.forEach((shape, idx) => {
      const cxMm = startX + idx * itemSpacingMm + 4.5;
      const cyMm = footerBaseY - 1;
      const verts = LOCAL_VERTICES[shape];
      const [r, g, b] =
        settings.visualStyle === 'outline'
          ? [1, 1, 1]
          : hexToRgb01(palette[shape]);

      cmds.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 0.118 0.114 0.106 RG 0.75 w`);
      let poly = '';
      verts.forEach((v, vi) => {
        const vx = px(cxMm + v.x * iconScaleMm);
        const vy = py(cyMm - v.y * iconScaleMm);
        poly += `${vx} ${vy} ${vi === 0 ? 'm' : 'l'} `;
      });
      cmds.push(`${poly}h B`);

      const countStr = `×${counts[shape]}`;
      cmds.push('0.22 0.21 0.19 rg');
      cmds.push(`BT /F2 10.5 Tf ${px(cxMm + 6.2)} ${py(cyMm + 1.3)} Td ${pdfEncodeText(countStr)} Tj ET`);
    });
  }

  // Subtle 1:1 scale check bar in bottom-right corner
  if (settings.showRuler && settings.scaleMode === 'true-size' && !layout.overflowedTrueSize) {
    const rulerLenMm = settings.tileEdgeMm;
    const rRightMm = layout.pageWidthMm - layout.marginMm;
    const rLeftMm = rRightMm - rulerLenMm;
    const rYMm = layout.pageHeightMm - 8.5;

    cmds.push('0.45 0.43 0.40 RG 0.7 w');
    cmds.push(`${px(rLeftMm)} ${py(rYMm)} m ${px(rRightMm)} ${py(rYMm)} l S`);
    cmds.push(`${px(rLeftMm)} ${py(rYMm - 1.8)} m ${px(rLeftMm)} ${py(rYMm + 1.8)} l S`);
    cmds.push(`${px(rRightMm)} ${py(rYMm - 1.8)} m ${px(rRightMm)} ${py(rYMm + 1.8)} l S`);

    const label = `1:1 (${settings.tileEdgeMm} mm)`;
    cmds.push('0.45 0.43 0.40 rg');
    cmds.push(`BT /F1 7.5 Tf ${px(rLeftMm)} ${py(rYMm - 3)} Td ${pdfEncodeText(label)} Tj ET`);
  }

  // Crisp 5-star difficulty rating + piece count bottom-left
  for (let idx = 0; idx < 5; idx++) {
    const scx = layout.marginMm + 1.4 + idx * 3.4;
    const scy = layout.pageHeightMm - 7.5;
    const filled = idx < design.complexity;
    let starPath = '';
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 1.35 : 0.56;
      const a = (-90 + k * 36) * (Math.PI / 180);
      const sx = px(scx + r * Math.cos(a));
      const sy = py(scy + r * Math.sin(a));
      starPath += `${sx} ${sy} ${k === 0 ? 'm' : 'l'} `;
    }
    cmds.push('0.48 0.46 0.42 RG 0.55 w');
    if (filled) {
      cmds.push(`0.29 0.27 0.25 rg ${starPath}h B`);
    } else {
      cmds.push(`${starPath}h S`);
    }
  }
  const stampText = `· ${design.tiles.length} pcs`;
  cmds.push('0.50 0.48 0.44 rg');
  cmds.push(`BT /F1 8 Tf ${px(layout.marginMm + 19.2)} ${py(layout.pageHeightMm - 6.5)} Td ${pdfEncodeText(stampText)} Tj ET`);

  const contentStream = cmds.join('\n');
  const streamBytes = new TextEncoder().encode(contentStream);

  // Assemble clean PDF 1.4 object table
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${offsets[i].toString().padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  // Encode byte-for-byte Latin-1 so binary comment & octal escapes stay intact
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function downloadPdf(
  design: ActiveDesign,
  palette: TilePalette,
  settings: SheetSettings
): void {
  const bytes = buildVectorPdfBytes(design, palette, settings);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  triggerDownload(blob, makeSafeFilename(design.en, design.complexity, 'pdf'));
}

/**
 * Render the exact printable sheet to a crisp 300-DPI PNG image and trigger download.
 */
export async function downloadPng(
  design: ActiveDesign,
  palette: TilePalette,
  settings: SheetSettings
): Promise<void> {
  const layout = computeSheetLayout(design, settings);
  const DPI = 300;
  const pxPerMm = DPI / 25.4;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.pageWidthMm * pxPerMm);
  canvas.height = Math.round(layout.pageHeightMm * pxPerMm);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const x = (mm: number) => mm * pxPerMm;
  const y = (mm: number) => mm * pxPerMm;

  // Crisp pure white page background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Kid-friendly rounded early-literacy font stack
  const fontFamily =
    '"Fredoka", "Nunito", "SF Pro Rounded", "Arial Rounded MT Bold", "Quicksand", ui-rounded, system-ui, sans-serif';

  // --- Bilingual Title ---
  const enPx = (settings.orientation === 'portrait' ? 11.2 : 9.8) * pxPerMm;
  const esPx = (settings.orientation === 'portrait' ? 8.2 : 7.4) * pxPerMm;
  const enBaseY = y(layout.headerTopMm + 11.5);
  const esBaseY = y(layout.headerTopMm + (settings.orientation === 'portrait' ? 23.5 : 21.5));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#1E1D1B';
  ctx.font = `700 ${enPx.toFixed(1)}px ${fontFamily}`;
  ctx.fillText(layout.enLabel, canvas.width / 2, enBaseY);

  ctx.fillStyle = '#5C574F';
  ctx.font = `600 ${esPx.toFixed(1)}px ${fontFamily}`;
  ctx.fillText(layout.esLabel, canvas.width / 2, esBaseY);

  // Subtle top rule
  const dividerY = y(layout.headerTopMm + layout.headerHeightMm - 3);
  ctx.strokeStyle = '#E5E0D6';
  ctx.lineWidth = Math.max(2, 0.25 * pxPerMm);
  ctx.beginPath();
  ctx.moveTo(x(layout.marginMm + 18), dividerY);
  ctx.lineTo(x(layout.pageWidthMm - layout.marginMm - 18), dividerY);
  ctx.stroke();

  // --- Pattern Blocks ---
  const traceTile = (verts: Array<{ x: number; y: number }>) => {
    ctx.beginPath();
    verts.forEach((v, i) => {
      const vx = x(layout.artCenterX + (v.x - layout.bbCx) * layout.unitMm);
      const vy = y(layout.artCenterY - (v.y - layout.bbCy) * layout.unitMm);
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.closePath();
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const strokeW = Math.max(3, Math.min(9, layout.unitMm * 0.028 * pxPerMm));

  if (settings.visualStyle === 'silhouette') {
    ctx.fillStyle = '#1E1D1B';
    ctx.strokeStyle = '#1E1D1B';
    ctx.lineWidth = strokeW * 2.5;
    for (const tile of design.tiles) {
      traceTile(getWorldVertices(tile));
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 0.22 * pxPerMm;
    for (const tile of design.tiles) {
      traceTile(getWorldVertices(tile));
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#1E1D1B';
    ctx.lineWidth = strokeW;
    for (const tile of design.tiles) {
      traceTile(getWorldVertices(tile));
      ctx.fillStyle = settings.visualStyle === 'color' ? palette[tile.shape] : '#FFFFFF';
      ctx.fill();
      ctx.stroke();
    }
  }

  // --- Footer Piece-Count Strip ---
  const footerBaseY = layout.pageHeightMm - layout.marginMm - 6;
  if (settings.showPieceCounts) {
    const counts = countShapes(design.tiles);
    const usedShapes = SHAPE_ORDER.filter((s) => counts[s] > 0);
    const itemSpacingMm = 23;
    const totalStripMm = usedShapes.length * itemSpacingMm - 5;
    const startX = (layout.pageWidthMm - totalStripMm) / 2;
    const iconScaleMm = 4.2;

    ctx.strokeStyle = '#EAE5DC';
    ctx.lineWidth = 0.22 * pxPerMm;
    ctx.beginPath();
    ctx.moveTo(x(layout.marginMm + 18), y(footerBaseY - 9));
    ctx.lineTo(x(layout.pageWidthMm - layout.marginMm - 18), y(footerBaseY - 9));
    ctx.stroke();

    usedShapes.forEach((shape, idx) => {
      const cxMm = startX + idx * itemSpacingMm + 4.5;
      const cyMm = footerBaseY - 1;
      const verts = LOCAL_VERTICES[shape];

      ctx.beginPath();
      verts.forEach((v, i) => {
        const vx = x(cxMm + v.x * iconScaleMm);
        const vy = y(cyMm - v.y * iconScaleMm);
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.closePath();
      ctx.fillStyle = settings.visualStyle === 'outline' ? '#FFFFFF' : palette[shape];
      ctx.strokeStyle = '#1E1D1B';
      ctx.lineWidth = 0.35 * pxPerMm;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#383530';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${(3.9 * pxPerMm).toFixed(1)}px ${fontFamily}`;
      ctx.fillText(`×${counts[shape]}`, x(cxMm + 6.0), y(cyMm + 0.2));
    });
  }

  // --- Optional 1:1 Calibration Check Ruler ---
  if (settings.showRuler && settings.scaleMode === 'true-size' && !layout.overflowedTrueSize) {
    const rRightMm = layout.pageWidthMm - layout.marginMm;
    const rLeftMm = rRightMm - settings.tileEdgeMm;
    const rYMm = layout.pageHeightMm - 8.5;

    ctx.strokeStyle = '#736E66';
    ctx.lineWidth = 0.28 * pxPerMm;
    ctx.beginPath();
    ctx.moveTo(x(rLeftMm), y(rYMm));
    ctx.lineTo(x(rRightMm), y(rYMm));
    ctx.moveTo(x(rLeftMm), y(rYMm - 1.8));
    ctx.lineTo(x(rLeftMm), y(rYMm + 1.8));
    ctx.moveTo(x(rRightMm), y(rYMm - 1.8));
    ctx.lineTo(x(rRightMm), y(rYMm + 1.8));
    ctx.stroke();

    ctx.fillStyle = '#736E66';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = `600 ${(2.6 * pxPerMm).toFixed(1)}px ${fontFamily}`;
    ctx.fillText(`1:1 (${settings.tileEdgeMm} mm)`, x(rRightMm), y(rYMm - 2.3));
  }

  // Crisp 5-star difficulty rating + piece count bottom-left
  for (let idx = 0; idx < 5; idx++) {
    const scx = x(layout.marginMm + 1.4 + idx * 3.4);
    const scy = y(layout.pageHeightMm - 7.5);
    const filled = idx < design.complexity;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = (k % 2 === 0 ? 1.35 : 0.56) * pxPerMm;
      const a = (-90 + k * 36) * (Math.PI / 180);
      const sx = scx + r * Math.cos(a);
      const sy = scy + r * Math.sin(a);
      if (k === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.strokeStyle = '#7B756B';
    ctx.lineWidth = 0.25 * pxPerMm;
    if (filled) {
      ctx.fillStyle = '#4A463F';
      ctx.fill();
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#7B756B';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.font = `600 ${(2.8 * pxPerMm).toFixed(1)}px ${fontFamily}`;
  ctx.fillText(
    `· ${design.tiles.length} pcs`,
    x(layout.marginMm + 19.2),
    y(layout.pageHeightMm - 6.3)
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (blob) {
    triggerDownload(blob, makeSafeFilename(design.en, design.complexity, 'png'));
  }
}
