import { DEFAULT_PANEL_GAP } from './canvasConstants';

/**
 * Pixel width for a panel width spec. Percent widths below 100% leave half a gap on each side,
 * so two 50% panels placed side by side (see `columnX`) are separated by exactly one gap.
 */
export function resolvePanelWidth(width: number | string, containerWidth: number): number | string {
  if (typeof width === 'string') {
    if (width.endsWith('%')) {
      const pct = parseFloat(width);
      const px = Math.round((containerWidth * pct) / 100);
      return pct < 100 ? Math.max(0, px - DEFAULT_PANEL_GAP / 2) : px;
    }
    return width;
  }
  return width;
}

/** Left edge in px for a panel stored as a percentage of the canvas (`xPct`), else its pixel `x`. */
export function resolvePanelX(x: number, xPct: number | undefined, containerWidth: number): number {
  if (xPct == null) return x;
  return Math.round((containerWidth * xPct) / 100 + DEFAULT_PANEL_GAP / 2);
}
