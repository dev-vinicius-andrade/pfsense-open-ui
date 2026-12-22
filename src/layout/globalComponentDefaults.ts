import { getAllRegisteredPageIds, getPanelsForPage } from './panelRegistry';
import { legacyPanelKeys } from './legacyPageIds';
import type { PanelDefinition, PanelLayout } from './types';

export type ComponentConfigDefaults = Record<string, Record<string, unknown>>;

/**
 * Key under which global component defaults are stored. Panel ids are only
 * unique per page (e.g. `gateways` exists on Dashboard and Monitoring with
 * different schemas), so the key is `pageId:panelId`. A panel instance uses the key of the
 * built-in panel it copies, so global defaults apply to every copy.
 */
export function globalDefaultsKey(definition: PanelDefinition): string {
  if (definition.source) return `${definition.source.pageId}:${definition.source.panelId}`;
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
  const key = globalDefaultsKey(definition);
  // Defaults saved before a page was split (e.g. `vpn:wireguard`) apply until the
  // new key (`vpn-wireguard:wireguard`) is saved.
  const forPanel = globals?.[key] ?? legacyPanelKeys(key).map((k) => globals?.[k]).find(Boolean);
  if (!forPanel || Object.keys(forPanel).length === 0) return layout;
  return { ...layout, componentConfig: { ...forPanel, ...(layout.componentConfig ?? {}) } };
}
