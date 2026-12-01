import type { PanelLayout, PanelDefinition } from './types';

/**
 * Global component config defaults keyed by panel definition id.
 * Sourced from app config (config.layout.componentConfigs).
 */
export interface GlobalComponentDefaults {
  componentConfigs?: Record<string, Record<string, unknown>>;
}

/**
 * Resolve per-component configuration by walking the fallback chain:
 *   layout.componentConfig → global defaults for this panelId → definition field defaults
 *
 * Returns a flat record of resolved key-value pairs.
 */
export function resolveComponentConfig(
  panelId: string,
  layout: PanelLayout,
  definition: PanelDefinition,
  globalDefaults: GlobalComponentDefaults = {},
): Record<string, unknown> {
  // Start with definition-level defaults extracted from the schema
  const definitionDefaults: Record<string, unknown> = {};
  if (definition.componentConfigSchema) {
    for (const field of definition.componentConfigSchema) {
      definitionDefaults[field.key] = field.defaultValue;
    }
  }

  // Layer: definition defaults < global defaults < per-instance overrides
  const globalForPanel = globalDefaults.componentConfigs?.[panelId] ?? {};
  const instanceOverrides = layout.componentConfig ?? {};

  return {
    ...definitionDefaults,
    ...globalForPanel,
    ...instanceOverrides,
  };
}