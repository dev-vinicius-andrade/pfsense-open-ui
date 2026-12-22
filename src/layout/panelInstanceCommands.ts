import { createContext, useContext } from 'react';
import type { PanelInstance } from './types';

/**
 * Add/remove panel instances on the page a LayoutBuilder shows. Each call saves the layout,
 * re-renders the page and, in edit mode, is one undo step (Cancel discards it with the rest).
 */
export interface PanelInstanceCommands {
  /**
   * Places a new instance of `ref` (`<sourcePageId>:<panelId>` or `widget:<customWidgetId>`) below
   * the other panels and selects it. Returns the instance, or undefined when `ref` points at nothing.
   */
  addInstance: (ref: string, title?: string) => PanelInstance | undefined;
  /** Takes an instance and its layout entry off the page. False when there is no such instance. */
  removeInstance: (instanceId: string) => boolean;
  /** Turns edit mode on and opens the Add widget gallery (e.g. from an empty page). */
  openGallery?: () => void;
}

export const PanelInstanceCommandsContext = createContext<PanelInstanceCommands | null>(null);

/** The commands of the enclosing LayoutBuilder, or null outside one. */
export function usePanelInstanceCommands(): PanelInstanceCommands | null {
  return useContext(PanelInstanceCommandsContext);
}
