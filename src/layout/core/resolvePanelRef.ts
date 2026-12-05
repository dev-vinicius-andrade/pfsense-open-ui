import { TAB_CONTAINER_REF, type CatalogEntry, type GetPanelCatalog, type ResolveCatalogRef } from '../contracts';
import { getAllRegisteredPageIds, getPanelsForPage } from '../panelRegistry';

/** Split `<sourcePageId>:<panelId>` on the first ':' only. */
export function splitPanelRef(ref: string): { sourcePageId: string; panelId: string } | undefined {
  const separator = ref.indexOf(':');
  if (separator <= 0 || separator === ref.length - 1) return undefined;
  return { sourcePageId: ref.slice(0, separator), panelId: ref.slice(separator + 1) };
}

function localResolveCatalogRef(ref: string): CatalogEntry | undefined {
  const parts = splitPanelRef(ref);
  if (!parts) return undefined;
  const definition = getPanelsForPage(parts.sourcePageId).find((panel) => panel.id === parts.panelId);
  return definition ? { ref, sourcePageId: parts.sourcePageId, definition } : undefined;
}

function localGetPanelCatalog(): CatalogEntry[] {
  return getAllRegisteredPageIds().flatMap((sourcePageId) =>
    getPanelsForPage(sourcePageId).map((definition) => ({
      ref: `${sourcePageId}:${definition.id}`,
      sourcePageId,
      definition,
    })),
  );
}

/**
 * Integration point: once src/layout/panelCatalog.ts lands, replace the
 * right-hand side with `resolveCatalogRef` imported from '../panelCatalog'.
 */
export const resolvePanelRef: ResolveCatalogRef = localResolveCatalogRef;

/** Panels that can be placed in a tab. The tab container itself is never offered. */
export const listPanelCatalog: GetPanelCatalog = () =>
  localGetPanelCatalog().filter((entry) => entry.ref !== TAB_CONTAINER_REF);
