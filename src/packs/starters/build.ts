/**
 * Small builders that keep the starter definitions readable: a page layout is written as rows
 * of cells ({ panelId, widthPct, height }), and a custom page as one tab container.
 *
 * Output is deterministic (updatedAt is 0, no random ids) so a starter is the same data on every
 * load, and contains no `undefined` values so it serialises to TOML unchanged.
 */
import {
  DEFAULT_CANVAS_WIDTH,
  DEFAULT_PANEL_GAP,
  DEFAULT_SNAP_GRID_SIZE,
  MIN_CANVAS_HEIGHT,
} from '@/layout/canvasConstants';
import { customPageId, TAB_CONTAINER_REF, type TabContainerConfig } from '@/layout/contracts';
import { currentDefaultsVersion } from '@/layout/layoutDefaultsVersion';
import type { PageLayout, PanelInstance, PanelLayout } from '@/layout/types';
import type { CustomPage, CustomPageParent } from '@/config/schema';

/** One panel in a row: its share of the canvas width in percent, and its height in px. */
export interface Cell {
  panelId: string;
  widthPct: number;
  height: number;
  componentConfig?: Record<string, unknown>;
}

/** Panels side by side, left to right. A row's widths add up to at most 100. */
export type Row = Cell[];

export interface PageLayoutOptions {
  /** Rows placed below the visible ones with `visible: false`, so unhiding a panel never overlaps another. */
  hidden?: Row[];
  /** Panel instances (see src/layout/panelInstances.ts); each needs its own cell keyed by the instance id. */
  instances?: PanelInstance[];
}

const PCT_EPSILON = 0.01;

function cellLayout(cell: Cell, xPct: number, y: number, visible: boolean): PanelLayout {
  return {
    id: cell.panelId,
    x: 0,
    ...(xPct > 0 ? { xPct } : {}),
    y,
    width: `${cell.widthPct}%`,
    height: cell.height,
    visible,
    ...(cell.componentConfig ? { componentConfig: cell.componentConfig } : {}),
  };
}

/** Lays rows out top to bottom with the default gap; cells flow left to right in percent columns. */
function layoutRows(rows: Row[], startY: number, visible: boolean): { panels: PanelLayout[]; bottom: number } {
  const panels: PanelLayout[] = [];
  let y = startY;
  let bottom = startY;
  for (const row of rows) {
    const total = row.reduce((sum, cell) => sum + cell.widthPct, 0);
    if (total > 100 + PCT_EPSILON) {
      throw new Error(`Starter row ${row.map((c) => c.panelId).join(', ')} is ${total}% wide`);
    }
    let xPct = 0;
    let rowHeight = 0;
    for (const cell of row) {
      panels.push(cellLayout(cell, xPct, y, visible));
      xPct += cell.widthPct;
      rowHeight = Math.max(rowHeight, cell.height);
    }
    bottom = y + rowHeight;
    y = bottom + DEFAULT_PANEL_GAP;
  }
  return { panels, bottom };
}

/** A page layout from rows of cells. Hidden rows go below the visible ones. */
export function pageLayout(pageId: string, rows: Row[], options: PageLayoutOptions = {}): PageLayout {
  const visible = layoutRows(rows, 0, true);
  const hiddenRows = options.hidden ?? [];
  const hidden = hiddenRows.length > 0 ? layoutRows(hiddenRows, visible.bottom + DEFAULT_PANEL_GAP, false) : undefined;
  return {
    pageId,
    version: 2,
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: Math.max(visible.bottom + DEFAULT_PANEL_GAP, MIN_CANVAS_HEIGHT),
    snapGridSize: DEFAULT_SNAP_GRID_SIZE,
    panels: [...visible.panels, ...(hidden?.panels ?? [])],
    updatedAt: 0,
    defaultsVersion: currentDefaultsVersion(pageId),
    ...(options.instances && options.instances.length > 0 ? { instances: options.instances } : {}),
  };
}

/** One column of stacked cells; `widthPct` is the column's share of the canvas, cells take its full width. */
export interface Column {
  widthPct: number;
  cells: { panelId: string; height: number; componentConfig?: Record<string, unknown> }[];
}

/**
 * A page layout from side-by-side columns, each stacking its own cells. Unlike rows this allows a tall
 * panel next to a stack of short ones. Hidden rows go below the tallest column, as in `pageLayout`.
 */
export function columnsLayout(pageId: string, columns: Column[], options: PageLayoutOptions = {}): PageLayout {
  const total = columns.reduce((sum, column) => sum + column.widthPct, 0);
  if (total > 100 + PCT_EPSILON) throw new Error(`Starter columns of ${pageId} are ${total}% wide`);
  const panels: PanelLayout[] = [];
  let xPct = 0;
  let bottom = 0;
  for (const column of columns) {
    let y = 0;
    for (const cell of column.cells) {
      panels.push(cellLayout({ ...cell, widthPct: column.widthPct }, xPct, y, true));
      y += cell.height + DEFAULT_PANEL_GAP;
    }
    bottom = Math.max(bottom, y - DEFAULT_PANEL_GAP);
    xPct += column.widthPct;
  }
  const hiddenRows = options.hidden ?? [];
  const hidden = hiddenRows.length > 0 ? layoutRows(hiddenRows, bottom + DEFAULT_PANEL_GAP, false) : undefined;
  return {
    pageId,
    version: 2,
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: Math.max(bottom + DEFAULT_PANEL_GAP, MIN_CANVAS_HEIGHT),
    snapGridSize: DEFAULT_SNAP_GRID_SIZE,
    panels: [...panels, ...(hidden?.panels ?? [])],
    updatedAt: 0,
    defaultsVersion: currentDefaultsVersion(pageId),
    ...(options.instances && options.instances.length > 0 ? { instances: options.instances } : {}),
  };
}

export interface TabPageSpec {
  id: string;
  title: string;
  icon: string;
  slug: string;
  parent?: CustomPageParent;
  /** Header of the tab container panel. */
  containerTitle: string;
  orientation: TabContainerConfig['orientation'];
  tabs: TabContainerConfig['tabs'];
  height: number;
}

/**
 * A custom page holding one full-width tab container. The container is a panel instance of
 * `core:tab-container` (custom pages have no registered panels), stored under `custom:<id>`.
 */
export function tabContainerPage(spec: TabPageSpec): { page: CustomPage; pageId: string; layout: PageLayout } {
  const pageId = customPageId(spec.id);
  const instanceId = `inst-${spec.id}`;
  const config: TabContainerConfig = { orientation: spec.orientation, tabs: spec.tabs };
  const page: CustomPage = {
    id: spec.id,
    title: spec.title,
    icon: spec.icon,
    slug: spec.slug,
    ...(spec.parent ? { parent: spec.parent } : {}),
  };
  const layout = pageLayout(
    pageId,
    [[{ panelId: instanceId, widthPct: 100, height: spec.height, componentConfig: { ...config } }]],
    { instances: [{ id: instanceId, ref: TAB_CONTAINER_REF, title: spec.containerTitle }] },
  );
  return { page, pageId, layout };
}
