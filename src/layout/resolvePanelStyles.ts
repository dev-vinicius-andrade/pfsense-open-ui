import type { PanelLayout, PanelDefinition } from './types';

/**
 * Resolved style values after applying the full fallback chain:
 * layout[field] ?? definition.defaultStyle[field] ?? globalDefaults[field] ?? hardcodedDefault
 */
export interface ResolvedPanelStyle {
  padding: number;
  fontSize: number;
  letterSpacing: number;
  shadowDepth: number;
  opacity: number;
}

/** Hardcoded defaults used when no other source provides a value. */
const HARDCODED_DEFAULTS: ResolvedPanelStyle = {
  padding: 16,
  fontSize: 14,
  letterSpacing: 0,
  shadowDepth: 2,
  opacity: 1.0,
};

/**
 * Global panel style defaults (can be populated from app config in the future).
 * For now this is an empty partial — WP-2 will add a settings UI for it.
 */
export interface GlobalPanelDefaults {
  padding?: number;
  fontSize?: number;
  letterSpacing?: number;
  shadowDepth?: number;
  opacity?: number;
}

/**
 * Resolve per-panel visual style by walking the fallback chain:
 *   layout override → definition defaultStyle → global defaults → hardcoded default
 *
 * All five fields are guaranteed to be present on the returned object.
 */
export function resolvePanelStyle(
  layout: PanelLayout,
  definition: PanelDefinition,
  globalDefaults: GlobalPanelDefaults = {},
): ResolvedPanelStyle {
  return {
    padding:
      layout.padding ??
      definition.defaultStyle?.padding ??
      globalDefaults.padding ??
      HARDCODED_DEFAULTS.padding,
    fontSize:
      layout.fontSize ??
      definition.defaultStyle?.fontSize ??
      globalDefaults.fontSize ??
      HARDCODED_DEFAULTS.fontSize,
    letterSpacing:
      layout.letterSpacing ??
      definition.defaultStyle?.letterSpacing ??
      globalDefaults.letterSpacing ??
      HARDCODED_DEFAULTS.letterSpacing,
    shadowDepth:
      layout.shadowDepth ??
      definition.defaultStyle?.shadowDepth ??
      globalDefaults.shadowDepth ??
      HARDCODED_DEFAULTS.shadowDepth,
    opacity:
      layout.opacity ??
      definition.defaultStyle?.opacity ??
      globalDefaults.opacity ??
      HARDCODED_DEFAULTS.opacity,
  };
}