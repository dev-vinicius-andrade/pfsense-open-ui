import { createTheme, type Theme, type ThemeOptions } from '@mui/material/styles';
import { lightPalette, darkPalette } from './palette';
import { typography, resolveFontFamily, type FontFamily } from './typography';
import { components } from './components';
import { colorSchemes } from './schemes';
import { getLayoutOverrides, type LayoutPresetConfig } from './presets';
import { applyFontScale } from './typographyScale';
import type { PanelDefaults, PaletteOverrides, CustomTheme } from '@/config/schema';
import { defaultPanelDefaults } from '@/config/defaults';

/** Deep-merges palette overrides onto a base palette. Only defined keys override. */
function applyPaletteOverrides(
  base: Record<string, unknown>,
  overrides?: PaletteOverrides,
): Record<string, unknown> {
  if (!overrides) return base;
  const result = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    if (typeof value === 'object' && value !== null && typeof result[key] === 'object' && result[key] !== null) {
      result[key] = { ...(result[key] as Record<string, unknown>), ...value };
    } else {
      result[key] = value;
    }
  }
  return result;
}

/** Resolves a custom theme's overrides for the given mode against its base scheme. */
export function resolveCustomThemePalette(
  customTheme: CustomTheme,
  mode: 'light' | 'dark',
): Record<string, unknown> | undefined {
  const baseScheme = colorSchemes[customTheme.baseScheme];
  if (!baseScheme) return undefined;
  const basePalette = mode === 'light' ? baseScheme.light : baseScheme.dark;
  if (!basePalette) return undefined;
  const overrides = mode === 'light' ? customTheme.lightOverrides : customTheme.darkOverrides;
  return applyPaletteOverrides(basePalette as Record<string, unknown>, overrides);
}

export interface LayoutOverrides {
  sidebarWidth?: number;
  density?: 'compact' | 'comfortable';
  fontScale?: number;
}

export interface ResolvedPanelStyle {
  padding: number;
  fontSize: number;
  letterSpacing: number;
  shadowDepth: number;
  borderRadius: number;
  opacity: number;
  elevation: number;
}

/**
 * Resolves a panel's style by merging global defaults with optional per-panel overrides.
 * Per-panel overrides take precedence over global defaults.
 */
export function resolvePanelStyle(
  globalDefaults?: Partial<PanelDefaults>,
  perPanelOverrides?: Partial<PanelDefaults>,
): ResolvedPanelStyle {
  const merged = { ...defaultPanelDefaults, ...globalDefaults, ...perPanelOverrides };
  return {
    padding: merged.padding,
    fontSize: merged.fontSize,
    letterSpacing: merged.letterSpacing,
    shadowDepth: merged.shadowDepth,
    borderRadius: merged.borderRadius,
    opacity: merged.opacity,
    elevation: Math.round(merged.shadowDepth / 2),
  };
}

export function getTheme(
  mode: 'light' | 'dark',
  schemeName?: string,
  layoutOverrides?: LayoutOverrides,
  layoutPreset?: string,
  customLayoutOptions?: Partial<LayoutPresetConfig>,
  panelDefaults?: Partial<PanelDefaults>,
  customThemes?: CustomTheme[],
  fontFamily?: FontFamily,
) {
  const resolvedScheme = schemeName ?? 'default-teal';

  // Check if the selected scheme is a custom theme
  const customTheme = customThemes?.find((t) => t.id === resolvedScheme);
  let palette: Record<string, unknown>;

  if (customTheme) {
    // Custom theme: resolve base scheme + apply overrides
    const resolved = resolveCustomThemePalette(customTheme, mode);
    if (resolved) {
      palette = resolved;
    } else {
      console.warn(
        `Custom theme "${resolvedScheme}" base scheme "${customTheme.baseScheme}" unavailable for mode "${mode}"; falling back to default-teal.`,
      );
      palette = (mode === 'light' ? lightPalette : darkPalette) as unknown as Record<string, unknown>;
    }
  } else {
    // Built-in scheme resolution (unchanged behavior)
    const scheme = colorSchemes[resolvedScheme];

    if (scheme) {
      const requestedVariant = mode === 'light' ? scheme.light : scheme.dark;

      if (requestedVariant) {
        palette = requestedVariant as unknown as Record<string, unknown>;
      } else if (mode === 'light' && scheme.dark) {
        console.warn(
          `Color scheme "${resolvedScheme}" has no light variant; falling back to dark.`,
        );
        palette = scheme.dark as unknown as Record<string, unknown>;
      } else if (mode === 'dark' && scheme.light) {
        console.warn(
          `Color scheme "${resolvedScheme}" has no dark variant; falling back to light.`,
        );
        palette = scheme.light as unknown as Record<string, unknown>;
      } else {
        console.warn(
          `Color scheme "${resolvedScheme}" has no palette for mode "${mode}"; using default-teal.`,
        );
        palette = (mode === 'light' ? lightPalette : darkPalette) as unknown as Record<string, unknown>;
      }
    } else {
      console.warn(
        `Unknown color scheme "${resolvedScheme}"; falling back to default-teal.`,
      );
      palette = (mode === 'light' ? lightPalette : darkPalette) as unknown as Record<string, unknown>;
    }
  }

  // Resolve layout preset overrides
  const resolvedPreset = layoutPreset ?? 'enterprise';
  const layoutResult = getLayoutOverrides(resolvedPreset, customLayoutOptions);

  // Merge base components with layout preset components
  const mergedComponents = {
    ...components,
    ...layoutResult.components,
  };

  // Apply font scale from preset or legacy layoutOverrides
  const fontScale = layoutOverrides?.fontScale ?? layoutResult.spacing.fontScale ?? 1.0;
  const scaledTypography = {
    ...typography,
    fontFamily: resolveFontFamily(fontFamily),
    fontSize: applyFontScale(14, fontScale),
  };

  // Resolve panel defaults for theme-level shape and shadow
  const resolvedPanel = resolvePanelStyle(panelDefaults);

  const themeOptions: ThemeOptions = {
    palette,
    typography: scaledTypography,
    components: mergedComponents,
    shape: {
      borderRadius: resolvedPanel.borderRadius,
    },
  };

  const theme = createTheme(themeOptions);

  // Store resolved panel defaults on the theme for component access
  (theme as Theme & { panelDefaults?: ResolvedPanelStyle }).panelDefaults = resolvedPanel;

  return theme;
}

export const lightTheme = getTheme('light');
export const darkTheme = getTheme('dark');