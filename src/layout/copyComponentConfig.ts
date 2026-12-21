import { getAllRegisteredPageIds, getPanelsForPage } from './panelRegistry';
import { loadPageLayout } from './layoutStorage';
import { globalDefaultsKey, type ComponentConfigDefaults } from './globalComponentDefaults';
import { resolveComponentConfig } from './resolveComponentConfig';
import type { ComponentConfigField, PanelDefinition, PanelLayout } from './types';

export interface CopySource {
  /** `pageId:panelId` */
  key: string;
  label: string;
  /** Resolved values of the source, restricted to keys the target can accept. */
  values: Record<string, unknown>;
}

function acceptValue(field: ComponentConfigField, value: unknown): { ok: boolean; value?: unknown } {
  switch (field.type) {
    case 'boolean':
      return typeof value === 'boolean' ? { ok: true, value } : { ok: false };
    case 'text':
      return typeof value === 'string' ? { ok: true, value } : { ok: false };
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false };
      let v = value;
      if (field.min != null) v = Math.max(field.min, v);
      if (field.max != null) v = Math.min(field.max, v);
      return { ok: true, value: v };
    }
    case 'select':
      return field.options?.some((o) => o.value === value) ? { ok: true, value } : { ok: false };
    default:
      return { ok: false };
  }
}

/**
 * Pick the values from `source` that the target schema can accept: same key,
 * same field type, value valid for the target (select option / number range).
 */
export function compatibleConfigValues(
  source: Record<string, unknown>,
  sourceSchema: ComponentConfigField[] | undefined,
  targetSchema: ComponentConfigField[] | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!sourceSchema || !targetSchema) return out;
  for (const target of targetSchema) {
    const src = sourceSchema.find((f) => f.key === target.key && f.type === target.type);
    if (!src || !(target.key in source)) continue;
    const accepted = acceptValue(target, source[target.key]);
    if (accepted.ok) out[target.key] = accepted.value;
  }
  return out;
}

/**
 * Other panels (on any registered page) whose config shares at least one
 * compatible field with `target`. Values are what each source currently shows
 * (instance overrides over global defaults over schema defaults).
 */
export function listCopySources(
  target: { pageId: string; definition: PanelDefinition },
  pageLayouts: Record<string, PanelLayout[]> | undefined,
  globals: ComponentConfigDefaults | undefined,
): CopySource[] {
  const sources: CopySource[] = [];
  for (const pageId of getAllRegisteredPageIds()) {
    const panels = getPanelsForPage(pageId);
    const layouts = pageLayouts?.[pageId] ?? loadPageLayout(pageId, panels).panels;
    for (const def of panels) {
      if (pageId === target.pageId && def.id === target.definition.id) continue;
      if (!def.componentConfigSchema?.length) continue;
      const layout = layouts.find((l) => l.id === def.id) ?? ({ id: def.id } as PanelLayout);
      const resolved = resolveComponentConfig(def.id, layout, def, {
        componentConfigs: { [def.id]: globals?.[globalDefaultsKey(def)] ?? {} },
      });
      const values = compatibleConfigValues(
        resolved,
        def.componentConfigSchema,
        target.definition.componentConfigSchema,
      );
      if (Object.keys(values).length === 0) continue;
      sources.push({ key: `${pageId}:${def.id}`, label: `${def.title} (${pageId})`, values });
    }
  }
  return sources;
}
