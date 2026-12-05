import { getPanelsForPage } from '../panelRegistry';
import type { PanelDefinition } from '../types';

/**
 * Resolved panel reference from the local registry.
 * When src/layout/panelCatalog.ts lands, replace the body of resolvePanelRef
 * with a one-line call to resolveCatalogRef(ref) and return its .definition.
 */
export interface ResolvedPanelRef {
  definition: PanelDefinition;
}

/**
 * Local resolver: splits `<sourcePageId>:<panelId>` and looks up the panel
 * in the existing page registry. Returns undefined for unknown refs.
 */
export function resolvePanelRef(ref: string): ResolvedPanelRef | undefined {
  const colonIndex = ref.indexOf(':');
  if (colonIndex === -1) return undefined;

  const sourcePageId = ref.slice(0, colonIndex);
  const panelId = ref.slice(colonIndex + 1);
  if (!sourcePageId || !panelId) return undefined;

  const panels = getPanelsForPage(sourcePageId);
  const definition = panels.find((p) => p.id === panelId);
  if (!definition) return undefined;

  return { definition };
}