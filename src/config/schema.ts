import { z } from 'zod';

/** Palette color overrides for a single MUI palette group (primary, secondary, etc.) */
const paletteColorGroupSchema = z.object({
  main: z.string().optional(),
  light: z.string().optional(),
  dark: z.string().optional(),
  contrastText: z.string().optional(),
});

/** Full palette overrides for one mode (light or dark). All fields optional — only overridden keys apply. */
const paletteOverridesSchema = z.object({
  primary: paletteColorGroupSchema.optional(),
  secondary: paletteColorGroupSchema.optional(),
  error: paletteColorGroupSchema.optional(),
  warning: paletteColorGroupSchema.optional(),
  info: paletteColorGroupSchema.optional(),
  success: paletteColorGroupSchema.optional(),
  background: z.object({ default: z.string().optional(), paper: z.string().optional() }).optional(),
  text: z.object({ primary: z.string().optional(), secondary: z.string().optional() }).optional(),
  divider: z.string().optional(),
});

export type PaletteOverrides = z.infer<typeof paletteOverridesSchema>;
export type PaletteColorGroup = z.infer<typeof paletteColorGroupSchema>;

/** A user-created custom theme based on an existing scheme with palette overrides. */
export const customThemeSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/),
  name: z.string().min(1).max(64),
  baseScheme: z.string(),
  lightOverrides: paletteOverridesSchema.optional(),
  darkOverrides: paletteOverridesSchema.optional(),
});

export type CustomTheme = z.infer<typeof customThemeSchema>;

const themeSchema = z.object({
  scheme: z.string().default('default-teal'),
  mode: z.enum(['light', 'dark', 'auto']).default('auto'),
  custom: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});

export const panelDefaultsSchema = z.object({
  padding: z.number().min(0).max(64).optional(),
  fontSize: z.number().min(10).max(32).optional(),
  letterSpacing: z.number().min(-0.1).max(1.0).optional(),
  shadowDepth: z.number().min(0).max(24).optional(),
  borderRadius: z.number().min(0).max(32).optional(),
  opacity: z.number().min(0.1).max(1.0).optional(),
});

export type PanelDefaults = z.infer<typeof panelDefaultsSchema>;

// Field schemas shared with layout packs (src/packs/packSchema.ts), so both validate the same bounds.
export const layoutPresetSchema = z.enum(['enterprise', 'relaxed', 'custom']);
export const layoutDensitySchema = z.enum(['compact', 'comfortable']);
export const fontScaleSchema = z.number().min(0.8).max(1.4);
export const tabOrientationSchema = z.enum(['top', 'bottom', 'left', 'right']);
/** Where the main navigation sits on desktop: a side rail, a bar under the header, or a floating dock. */
export const navPositionSchema = z.enum(['left', 'right', 'top', 'bottom']);
/** System font stacks only (no web fonts: the box may have no internet). */
export const fontFamilySchema = z.enum(['sans', 'mono', 'serif', 'rounded']);
/** Outline of every panel card. Cut shapes are clipped with CSS; elbow and leaf use uneven corner radii. */
export const panelShapeSchema = z.enum(['rounded', 'chamfer', 'hex', 'tab', 'slant', 'elbow', 'leaf', 'arrow', 'ticket', 'scoop', 'canopy', 'steps']);
export type PanelShape = z.infer<typeof panelShapeSchema>;

const layoutSchema = z.object({
  preset: layoutPresetSchema.default('enterprise'),
  sidebarWidth: z.number().min(200).max(400).optional(),
  density: layoutDensitySchema.optional(),
  fontScale: fontScaleSchema.optional(),
  tabOrientation: tabOrientationSchema.default('top'),
  navPosition: navPositionSchema.optional(),
  fontFamily: fontFamilySchema.optional(),
  panelShape: panelShapeSchema.optional(),
  panelDefaults: panelDefaultsSchema.optional(),
  componentConfigs: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
});

const customMenuItemSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  icon: z.string().optional(),
});

const menuSchema = z.object({
  order: z.array(z.string()).optional(),
  hidden: z.array(z.string()).optional(),
  favorites: z.array(z.string()).optional(),
  customLabels: z.record(z.string(), z.string()).optional(),
  customIcons: z.record(z.string(), z.string()).optional(),
  customItems: z.array(customMenuItemSchema).optional(),
});

// Base fields shared by all custom widgets
const customWidgetBaseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  refreshInterval: z.number().min(5).max(300).default(30),
  accentColor: z.string().optional(),
});

// Config-driven widget: selects a data source + display type
const configWidgetSchema = customWidgetBaseSchema.extend({
  type: z.literal('config'),
  dataSource: z.string().min(1),
  displayType: z.enum([
    'gauge',
    'stat-card',
    'line-chart',
    'bar-chart',
    'table',
    'list',
    'status-indicator',
  ]),
  fieldMapping: z.record(z.string(), z.string()).optional(),
  thresholds: z
    .array(
      z.object({
        value: z.number(),
        color: z.string(),
        label: z.string().optional(),
      }),
    )
    .optional(),
});

// Designer metadata for visual component designer (WP-3)
const designerMetaSchema = z.object({
  version: z.number().default(1),
  dataSources: z.array(z.string()).optional(),
  cssVariables: z.record(z.string(), z.string()).optional(),
  lastEdited: z.string().optional(),
});

// Template-based widget: user-provided HTML template
const templateWidgetSchema = customWidgetBaseSchema.extend({
  type: z.literal('template'),
  template: z.string().min(1).max(10240),
  css: z.string().max(5120).optional(),
  apiEndpoints: z.array(z.string()).max(5).optional(),
  // WP-3: Visual designer fields (all optional for backward compat)
  bindings: z.record(z.string(), z.string()).optional(),
  designerMeta: designerMetaSchema.optional(),
});

export const customWidgetSchema = z.discriminatedUnion('type', [
  configWidgetSchema,
  templateWidgetSchema,
]);

export type CustomWidget = z.infer<typeof customWidgetSchema>;
export type ConfigWidget = z.infer<typeof configWidgetSchema>;
export type TemplateWidget = z.infer<typeof templateWidgetSchema>;

// The old `dashboard.widgets` list (hardcoded ids that matched no panel) is gone: panel visibility
// and order live in the dashboard's page layout. z.object strips unknown keys, so a config.toml or
// saved override that still carries `widgets` parses fine and the key is dropped.
const dashboardSchema = z.object({
  customWidgets: z.array(customWidgetSchema).optional(),
});

const panelLayoutSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.union([z.number(), z.string()]),
  height: z.number(),
  visible: z.boolean().default(true),
});

const pageLayoutSchema = z.object({
  pageId: z.string(),
  version: z.number().default(2),
  canvasWidth: z.number().default(1200),
  canvasHeight: z.number().default(800),
  snapGridSize: z.number().default(16),
  panels: z.array(panelLayoutSchema),
});

/** Built-in sections a custom page can be placed under (`/<parent>/<slug>`). */
export const customPageParentSchema = z.enum(['vpn', 'firewall']);

/**
 * User-created page rendered by a generic LayoutBuilder route.
 * `id` is the stable internal key (its layout is stored under `custom:<id>`); `slug` is the
 * user-chosen URL segment. Pages saved before slugs existed have none and keep using their id
 * as the URL segment, so `/p/<id>` keeps working without a migration.
 * The URL is `/p/<slug>` at top level, or `/<parent>/<slug>` when placed under a section.
 */
export const customPageSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/),
  title: z.string().min(1).max(64),
  icon: z.string().default('Dashboard'),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(48).optional(),
  parent: customPageParentSchema.optional(),
});

export type CustomPageParent = z.infer<typeof customPageParentSchema>;

/**
 * Admin-set keyboard shortcuts (base for every user; a user's own changes win). Keys are shortcut
 * ids (see src/shortcuts/shortcutDefinitions.ts), values are bindings like `mod+k` or `g d`;
 * an empty string means no shortcut (TOML has no null).
 */
const shortcutsSchema = z.object({
  bindings: z.record(z.string(), z.string()).default(() => ({})),
});

const defaultsSchema = z.object({
  landingPage: z.string().default('/dashboard'),
});

export const configSchema = z.object({
  theme: themeSchema.default(() => ({ scheme: 'default-teal', mode: 'auto' as const })),
  layout: layoutSchema.default(() => ({ preset: 'enterprise' as const, tabOrientation: 'top' as const })),
  menu: menuSchema.default(() => ({})),
  dashboard: dashboardSchema.default(() => ({})),
  defaults: defaultsSchema.default(() => ({ landingPage: '/dashboard' })),
  layouts: z.record(z.string(), pageLayoutSchema).optional(),
  customPages: z.array(customPageSchema).optional(),
  customThemes: z.array(customThemeSchema).optional(),
  shortcuts: shortcutsSchema.optional(),
});

export type CustomPage = z.infer<typeof customPageSchema>;

export type AppConfig = z.infer<typeof configSchema>;