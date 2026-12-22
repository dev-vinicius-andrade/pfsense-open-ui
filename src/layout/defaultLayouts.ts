import { currentDefaultsVersion } from './layoutDefaultsVersion';
import type { PanelDefinition, PanelLayout, PageLayout } from './types';
import {
  DEFAULT_PANEL_GAP,
  DEFAULT_CANVAS_WIDTH,
  DEFAULT_SNAP_GRID_SIZE,
  MIN_CANVAS_HEIGHT,
} from './canvasConstants';

export function computeDefaultLayout(pageId: string, panels: PanelDefinition[]): PageLayout {
  const GAP = DEFAULT_PANEL_GAP;
  let currentX = 0;
  let currentY = 0;
  let rowMaxHeight = 0;
  const CANVAS_WIDTH = DEFAULT_CANVAS_WIDTH;

  // Percent-width panels flow in columns measured in % of the canvas; others in pixels.
  let currentPct = 0;
  let pctRow = false;

  const panelLayouts: PanelLayout[] = panels.map((panel) => {
    const width = panel.defaultLayout.width;
    const pct = typeof width === 'string' && width.endsWith('%') ? parseFloat(width) : null;
    const w = pct != null ? (CANVAS_WIDTH * pct) / 100 : typeof width === 'number' ? width : CANVAS_WIDTH;
    const h = panel.defaultLayout.height;

    // Wrap to next row if panel doesn't fit, or when switching between % and px flow
    const modeChange = (pct != null) !== pctRow && (currentX > 0 || currentPct > 0);
    const overflows = pct != null ? currentPct + pct > 100.01 && currentPct > 0 : currentX + w > CANVAS_WIDTH && currentX > 0;
    if (modeChange || overflows) {
      currentX = 0;
      currentPct = 0;
      currentY += rowMaxHeight + GAP;
      rowMaxHeight = 0;
    }
    pctRow = pct != null;

    const layout: PanelLayout = {
      id: panel.id,
      x: pct != null ? 0 : panel.defaultLayout.x || currentX,
      ...(pct != null && currentPct > 0 ? { xPct: currentPct } : {}),
      y: panel.defaultLayout.y || currentY,
      width: panel.defaultLayout.width,
      height: panel.defaultLayout.height,
      minWidth: panel.minWidth,
      minHeight: panel.minHeight,
      maxWidth: panel.maxWidth,
      maxHeight: panel.maxHeight,
      visible: true,
    };

    if (pct != null) currentPct += pct;
    else currentX += w + GAP;
    rowMaxHeight = Math.max(rowMaxHeight, h);

    return layout;
  });

  return {
    pageId,
    version: 2,
    canvasWidth: CANVAS_WIDTH,
    canvasHeight: Math.max(currentY + rowMaxHeight + GAP, MIN_CANVAS_HEIGHT),
    snapGridSize: DEFAULT_SNAP_GRID_SIZE,
    panels: panelLayouts,
    updatedAt: Date.now(),
    defaultsVersion: currentDefaultsVersion(pageId),
  };
}