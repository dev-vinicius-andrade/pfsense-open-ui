import { DEFAULT_PANEL_GAP, DEFAULT_CANVAS_WIDTH, MIN_CANVAS_HEIGHT } from './canvasConstants';
import type { PageLayout, PanelDefinition, PanelLayout } from './types';

/**
 * Pure helpers behind Settings > Dashboard: the page's panels as an ordered list, with
 * visibility toggles and up/down moves written back as canvas positions.
 *
 * Order is reading order: top to bottom (`y`), then left to right. Ties keep the array order,
 * which is how hidden panels (they take no space) remember their place in the list.
 */

function percentOf(width: number | string): number | null {
  return typeof width === 'string' && width.endsWith('%') ? parseFloat(width) : null;
}

/** Left edge in canvas px, whether the panel is placed in px (`x`) or as a percentage (`xPct`). */
function leftEdge(layout: PanelLayout, canvasWidth: number): number {
  return layout.xPct != null ? (canvasWidth * layout.xPct) / 100 : layout.x;
}

function defaultEntry(def: PanelDefinition): PanelLayout {
  return {
    id: def.id,
    x: def.defaultLayout.x,
    y: def.defaultLayout.y,
    width: def.defaultLayout.width,
    height: def.defaultLayout.height,
    minWidth: def.minWidth,
    minHeight: def.minHeight,
    maxWidth: def.maxWidth,
    maxHeight: def.maxHeight,
    visible: true,
    ...(def.defaultStyle ?? {}),
  };
}

/**
 * The page's registered panels in their current order. Panels missing from the stored layout get
 * a default entry (as `usePagePanels` does); stored entries for unregistered panels are dropped.
 */
export function orderPanels(layout: PageLayout, definitions: PanelDefinition[]): PanelLayout[] {
  const canvasWidth = layout.canvasWidth || DEFAULT_CANVAS_WIDTH;
  const known = new Set(definitions.map((d) => d.id));
  const stored = layout.panels.filter((p) => known.has(p.id));
  const storedIds = new Set(stored.map((p) => p.id));
  const missing = definitions.filter((d) => !storedIds.has(d.id)).map(defaultEntry);
  return [...stored, ...missing]
    .map((panel, index) => ({ panel, index }))
    .sort(
      (a, b) =>
        a.panel.y - b.panel.y ||
        leftEdge(a.panel, canvasWidth) - leftEdge(b.panel, canvasWidth) ||
        a.index - b.index,
    )
    .map(({ panel }) => panel);
}

/**
 * Lays panels out in the given order, keeping each panel's width and height: rows fill left to
 * right and wrap when the next panel does not fit (the same flow as the built-in default layout,
 * so two 50% panels share a row). Hidden panels take no space; they sit at the cursor so the
 * order survives a reload. Returns the panels in the same order with new `x`/`xPct`/`y`.
 */
export function reflowPanels(ordered: PanelLayout[], canvasWidth: number): { panels: PanelLayout[]; height: number } {
  const GAP = DEFAULT_PANEL_GAP;
  const width = canvasWidth || DEFAULT_CANVAS_WIDTH;
  let x = 0;
  let pct = 0;
  let pctRow = false;
  let y = 0;
  let rowHeight = 0;

  const panels = ordered.map((panel) => {
    const panelPct = percentOf(panel.width);
    if (!panel.visible) {
      return pctRow ? place(panel, 0, pct > 0 ? pct : undefined, y) : place(panel, x, undefined, y);
    }
    const w = panelPct != null ? (width * panelPct) / 100 : typeof panel.width === 'number' ? panel.width : width;
    const modeChange = (panelPct != null) !== pctRow && (x > 0 || pct > 0);
    const overflows = panelPct != null ? pct + panelPct > 100.01 && pct > 0 : x + w > width && x > 0;
    if (modeChange || overflows) {
      x = 0;
      pct = 0;
      y += rowHeight + GAP;
      rowHeight = 0;
    }
    pctRow = panelPct != null;
    const placed = panelPct != null ? place(panel, 0, pct > 0 ? pct : undefined, y) : place(panel, x, undefined, y);
    if (panelPct != null) pct += panelPct;
    else x += w + GAP;
    rowHeight = Math.max(rowHeight, panel.height);
    return placed;
  });

  return { panels, height: Math.max(y + rowHeight + GAP, MIN_CANVAS_HEIGHT) };
}

function place(panel: PanelLayout, x: number, xPct: number | undefined, y: number): PanelLayout {
  const next: PanelLayout = { ...panel, x, y };
  if (xPct != null) next.xPct = xPct;
  else delete next.xPct;
  return next;
}

function withOrder(layout: PageLayout, ordered: PanelLayout[]): PageLayout {
  const { panels, height } = reflowPanels(ordered, layout.canvasWidth);
  return { ...layout, panels, canvasHeight: height, updatedAt: Date.now() };
}

/** Moves a panel one step up (-1) or down (+1) in the order. Out-of-range moves return the layout unchanged. */
export function movePanel(
  layout: PageLayout,
  definitions: PanelDefinition[],
  panelId: string,
  direction: -1 | 1,
): PageLayout {
  const ordered = orderPanels(layout, definitions);
  const index = ordered.findIndex((p) => p.id === panelId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ordered.length) return layout;
  const next = [...ordered];
  [next[index], next[target]] = [next[target], next[index]];
  return withOrder(layout, next);
}

/** Shows or hides a panel; the remaining visible panels close up (or open a slot) in order. */
export function setPanelVisible(
  layout: PageLayout,
  definitions: PanelDefinition[],
  panelId: string,
  visible: boolean,
): PageLayout {
  const ordered = orderPanels(layout, definitions);
  if (!ordered.some((p) => p.id === panelId)) return layout;
  return withOrder(
    layout,
    ordered.map((p) => (p.id === panelId ? { ...p, visible } : p)),
  );
}
