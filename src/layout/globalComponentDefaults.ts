import { getAllRegisteredPageIds, getPanelsForPage } from './panelRegistry';
import type { PanelDefinition, PanelLayout } from './types';

export type ComponentConfigDefaults = Record<string, Record<string, unknown>>;

/**
 * Key under which global component defaults are stored. Panel ids are only
 * unique per page (e.g. `gateways` exists on Dashboard and Monitoring with
 * different schemas), so the key is `pageId:panelId`.
 */
export function globalDefaultsKey(definition: PanelDefinition): string {
  for (const pageId of getAllRegisteredPageIds()) {
    if (getPanelsForPage(pageId).some((p) => p === definition)) {
      return `${pageId}:${definition.id}`;
    }
  }
  return definition.id;
}

/**
 * Returns `layout` with the global defaults for `definition` layered beneath
 * the per-instance overrides. Never persist the result: it is for rendering.
 */
export function withGlobalComponentDefaults(
  layout: PanelLayout,
  definition: PanelDefinition,
  globals: ComponentConfigDefaults | undefined,
): PanelLayout {
  const forPanel = globals?.[globalDefaultsKey(definition)];
  if (!forPanel || Object.keys(forPanel).length === 0) return layout;
  return { ...layout, componentConfig: { ...forPanel, ...(layout.componentConfig ?? {}) } };
}
