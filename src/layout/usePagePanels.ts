import { useMemo } from 'react';
import { useConfigStore } from '@/stores/configStore';
import { getPanelsForPage } from './panelRegistry';
import { loadPageLayout } from './layoutStorage';
import { DEFAULT_CANVAS_WIDTH } from './canvasConstants';
import { getPagePanelDefinitions, resolvePanels, type ResolvedPanel } from './pagePanels';
import type { PanelDefinition, PageLayout } from './types';

export type { ResolvedPanel } from './pagePanels';

/**
 * Resolves a page's panels (registered panels plus the panel instances stored in its layout)
 * against the stored canvas layout. Merges stored positions with panel definitions, applies
 * defaults for new panels. Returns sorted array of resolved panels (visible ones first, sorted by position).
 */
export function usePagePanels(pageId: string, _version?: number): {
  resolvedPanels: ResolvedPanel[];
  pageLayout: PageLayout;
  /** Every panel on the page, instances included. */
  panels: PanelDefinition[];
} {
  const registered = useMemo(() => getPanelsForPage(pageId), [pageId]);
  // Instance titles and the "Widget removed" state follow the custom widgets in config.
  const customWidgets = useConfigStore((s) => s.config.dashboard.customWidgets);

  return useMemo(() => {
    const storedLayout = loadPageLayout(pageId, registered);
    const panels = getPagePanelDefinitions(pageId, storedLayout, customWidgets ?? []);

    if (panels.length === 0) {
      return {
        resolvedPanels: [],
        pageLayout: {
          pageId,
          version: 2,
          canvasWidth: DEFAULT_CANVAS_WIDTH,
          canvasHeight: 600,
          snapGridSize: 16,
          panels: [],
          updatedAt: 0,
        },
        panels: [],
      };
    }

    return { resolvedPanels: resolvePanels(panels, storedLayout), pageLayout: storedLayout, panels };
    // _version is included so the parent can force a re-read from localStorage after saves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, registered, customWidgets, _version]);
}
