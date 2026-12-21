import { getAllRegisteredPageIds, getPanelsForPage } from './panelRegistry';
import { loadPageLayout } from './layoutStorage';
import { resolveComponentConfig } from './resolveComponentConfig';
import type { ComponentConfigDefaults } from './globalComponentDefaults';
import type { ComponentConfigField, PanelDefinition, PanelLayout } from './types';

/**
 * Component-config values from `source` that can be applied to a panel with
 * `targetSchema`. A key is copied only when the target declares it with the
 * same field type; select values must be valid options of the target, and
 * numbers are clamped to the target's min/max. Everything else is skipped so a
 * copy can never write a value the target panel cannot render.
 */
export function compatibleConfigValues(
  source: Record<string, unknown>,
  sourceSchema: ComponentConfigField[] | undefined,
  targetSchema: ComponentConfigField[] | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!sourceSchema || !targetSchema) return out;
  for (const target of targetSchema) {
    const src = sourceSchema.find((f) => f.key === target.key);
    if (!src || src.type !== target.type || !(target.key in source)) continue;
    const value = source[target.key];
    switch (target.type) {
      case 'boolean':
        if (typeof value === 'boolean') out[target.key] = value;
        break;
      case 'text':
        if (typeof value === 'string') out[target.key] = value;
        break;
      case 'number':
        if (typeof value === 'number' && Number.isFinite(value)) {
          let n = value;
          if (target.min != null) n = Math.max(target.min, n);
          if (target.max != null) n = Math.min(target.max, n);
          out[target.key] = n;
        }
        break;
      case 'select':
        if (target.options?.some((o) => o.value === value)) out[target.key] = value;
        break;
    }
  }
  return out;
}

export interface CopySource {
  /** `pageId:panelId` */
  key: string;
  pageId: string;
  title: string;
  /** Values that would be applied to the target. */
  values: Record<string, unknown>;
}

/**
 * Every other panel (any page) whose resolved component config shares at least
 * one compatible key with `target`. Panels on the target's own page come first.
 */
export function listCopySources(
  targetPageId: string,
  target: PanelDefinition,
  globals: ComponentConfigDefaults | undefined,
  globalKey: (pageId: string, def: PanelDefinition) => string = (p, d) => `${p}:${d.id}`,
): CopySource[] {
  const sources: CopySource[] = [];
  for (const pageId of getAllRegisteredPageIds()) {
    const panels = getPanelsForPage(pageId);
    if (panels.length === 0) continue;
    const stored = loadPageLayout(pageId, panels);
    for (const def of panels) {
      if (pageId === targetPageId && def.id === target.id) continue;
      if (!def.componentConfigSchema?.length) continue;
      const layout: PanelLayout =
        stored.panels.find((p) => p.id === def.id) ?? ({ id: def.id } as PanelLayout);
      const resolved = resolveComponentConfig(def.id, layout, def, {
        componentConfigs: { [def.id]: globals?.[globalKey(pageId, def)] ?? {} },
      });
      const values = compatibleConfigValues(
        resolved,
        def.componentConfigSchema,
        target.componentConfigSchema,
      );
      if (Object.keys(values).length === 0) continue;
      sources.push({ key: `${pageId}:${def.id}`, pageId, title: def.title, values });
    }
  }
  return sources.sort(
    (a, b) =>
      Number(b.pageId === targetPageId) - Number(a.pageId === targetPageId) ||
      a.pageId.localeCompare(b.pageId) ||
      a.title.localeCompare(b.title),
  );
}
