import { PAPER_MM } from '../data/palettes';
import type { ActiveDesign, SheetSettings } from '../types';
import { getBoundingBox } from './geometry';

export interface SheetLayout {
  pageWidthMm: number;
  pageHeightMm: number;
  marginMm: number;
  headerTopMm: number;
  headerHeightMm: number;
  footerHeightMm: number;
  /** Printable art zone box in mm */
  artX: number;
  artY: number;
  artW: number;
  artH: number;
  /** Effective unit edge length in mm (equals settings.tileEdgeMm when 1:1 fits!) */
  unitMm: number;
  /** Center of tiles bounding box placed at (artCenterX, artCenterY) in mm */
  artCenterX: number;
  artCenterY: number;
  /** Bounding box center in math tile units */
  bbCx: number;
  bbCy: number;
  /** True if 1:1 requested size exceeded page art box and had to shrink to fit */
  overflowedTrueSize: boolean;
  /** Percentage of requested 1:1 physical tile size actually rendered (100 = exact 1:1) */
  scalePercent: number;
  /** Formatted display words */
  enLabel: string;
  esLabel: string;
}

export function formatWord(
  word: string,
  article: string,
  wordCase: SheetSettings['wordCase'],
  showArticles: boolean
): string {
  const cleanWord = word.trim();
  const cleanArticle = article.trim();
  const raw = showArticles && cleanArticle ? `${cleanArticle} ${cleanWord}` : cleanWord;
  return wordCase === 'upper' ? raw.toLocaleUpperCase('es-ES') : raw.toLocaleLowerCase('es-ES');
}

export function computeSheetLayout(
  design: ActiveDesign,
  settings: SheetSettings
): SheetLayout {
  const base = PAPER_MM[settings.paperSize];
  const pageWidthMm = settings.orientation === 'portrait' ? base.width : base.height;
  const pageHeightMm = settings.orientation === 'portrait' ? base.height : base.width;

  const marginMm = 14;
  const headerTopMm = 14;
  const headerHeightMm = settings.orientation === 'portrait' ? 36 : 30;
  const footerHeightMm = settings.showPieceCounts ? 24 : settings.showRuler ? 14 : 8;

  const artX = marginMm;
  const artY = headerTopMm + headerHeightMm + 4;
  const artW = pageWidthMm - marginMm * 2;
  const artH = pageHeightMm - artY - footerHeightMm - marginMm;

  const bb = getBoundingBox(design.tiles);
  // Leave gentle visual breathing room (~0.25 unit padding on each side)
  const paddedW = Math.max(bb.width + 0.35, 1.5);
  const paddedH = Math.max(bb.height + 0.35, 1.5);

  const fitUnitMm = Math.min(artW / paddedW, artH / paddedH);

  let unitMm: number;
  let overflowedTrueSize = false;

  if (settings.scaleMode === 'true-size') {
    if (settings.tileEdgeMm <= fitUnitMm + 0.05) {
      unitMm = settings.tileEdgeMm;
    } else {
      unitMm = fitUnitMm;
      overflowedTrueSize = true;
    }
  } else {
    // Fit-to-page caps giant zoom on tiny 4-piece designs so tiles still look balanced
    unitMm = Math.min(fitUnitMm, 44);
  }

  const scalePercent = Math.round((unitMm / settings.tileEdgeMm) * 100);

  return {
    pageWidthMm,
    pageHeightMm,
    marginMm,
    headerTopMm,
    headerHeightMm,
    footerHeightMm,
    artX,
    artY,
    artW,
    artH,
    unitMm,
    artCenterX: artX + artW / 2,
    artCenterY: artY + artH / 2,
    bbCx: bb.cx,
    bbCy: bb.cy,
    overflowedTrueSize,
    scalePercent,
    enLabel: formatWord(design.en, design.enArticle, settings.wordCase, settings.showArticles),
    esLabel: formatWord(design.es, design.esArticle, settings.wordCase, settings.showArticles),
  };
}
