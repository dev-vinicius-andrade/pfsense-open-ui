import { resolvePanelX } from './resolveWidth';
import type { PanelLayout } from './types';

/** Width (px) of the docked panel style editor (PanelStyleEditor). */
export const PANEL_INSPECTOR_WIDTH = 320;

/** Below this canvas width the edit canvas renders as a stacked list without the style editor. */
export const EDIT_CANVAS_MOBILE_BREAKPOINT = 768;

interface InspectorReserveInput {
  editMode: boolean;
  /** A visible panel is selected, so the style editor is showing. */
  hasSelection: boolean;
  /** Viewport is below the theme `md` breakpoint (edit canvas renders as a stacked list). */
  isMobile: boolean;
  /** Full width of the layout area before any space is reserved. */
  containerWidth: number;
}

/**
 * Space (px) to reserve on the right of the layout area for the docked style editor.
 * Zero unless the editor is open and the canvas left over would still be wide enough
 * for the free-form canvas; otherwise reserving would flip the canvas into the stacked
 * mobile view (which hides the editor) and the two states would oscillate.
 */
export function inspectorReserve({ editMode, hasSelection, isMobile, containerWidth }: InspectorReserveInput): number {
  if (!editMode || !hasSelection || isMobile) return 0;
  if (containerWidth - PANEL_INSPECTOR_WIDTH < EDIT_CANVAS_MOBILE_BREAKPOINT) return 0;
  return PANEL_INSPECTOR_WIDTH;
}

/**
 * Layouts to persist after an edit. A panel placed as a percentage of the canvas (`xPct`)
 * keeps that placement while its left edge is where the percentage puts it, so the column
 * survives being saved at a narrower canvas (e.g. while the style editor is docked).
 * A panel whose left edge moved is stored in pixels, as before.
 */
export function preparePanelsForSave(
  updated: PanelLayout[],
  stored: PanelLayout[],
  canvasWidth: number,
): PanelLayout[] {
  const storedById = new Map(stored.map((p) => [p.id, p]));
  return updated.map((layout) => {
    const before = storedById.get(layout.id);
    if (before?.xPct != null && layout.x === resolvePanelX(before.x, before.xPct, canvasWidth)) {
      return { ...layout, x: before.x, xPct: before.xPct };
    }
    return { ...layout, xPct: undefined };
  });
}
