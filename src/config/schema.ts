import { z } from 'zod';
import { customPanelShapesSchema, panelShapeSchema } from './panelShapeSchema';

export { panelShapeSchema };
export type { CustomPanelShape, PanelShape } from './panelShapeSchema';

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
/** System font stacks: whatever the device has installed. */
export const systemFontSchema = z.enum(['sans', 'mono', 'serif', 'rounded']);
/** Fonts shipped with the app under public/fonts/ (see src/theme/fonts/catalog.ts); never fetched from elsewhere. */
export const bundledFontSchema = z.enum(['inter', 'atkinson-hyperlegible', 'space-grotesk', 'jetbrains-mono', 'fira-code', 'hack']);
export type BundledFont = z.infer<typeof bundledFontSchema>;
/** Fonts every install has, so a layout pack may ask for them. */
export const sharedFontSchema = z.enum([...systemFontSchema.options, ...bundledFontSchema.options]);
export type SharedFont = z.infer<typeof sharedFontSchema>;
/** App font. `custom` is the font the user uploaded; it exists in that browser only, elsewhere the default shows. */
export const fontFamilySchema = z.enum([...sharedFontSchema.options, 'custom']);

/**
 * Built-in scenes: original artwork drawn with CSS and SVG (no image files, nothing fetched). A scene can
 * dress the sign-in screen (`login.scene`) and sit behind the whole app (`layout.backdrop`).
 */
export const sceneSchema = z.enum(['starfield', 'purple-door', 'pub']);
export type SceneId = z.infer<typeof sceneSchema>;

/** Scenes the sign-in screen can use: the built-in ones plus `image`, the user's own picture (`login.image`). */
export const loginSceneSchema = z.enum([...sceneSchema.options, 'image']);
export type LoginSceneId = z.infer<typeof loginSceneSchema>;

/** `#rrggbb`. */
export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a #rrggbb colour');

/** An image the sign-in screen may show: a data URL of a raster image (what the uploader writes) or an http(s) / same-site path. No SVG, so it can never carry script. */
export const loginImageSchema = z
  .string()
  .max(900_000)
  .refine((v) => /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) || /^(https?:\/\/|\/)[^\s"'()<>]+$/.test(v), 'Use an uploaded image or an http(s) address');

/** Text, scene, colour and picture of the sign-in screen. Every field is optional; a missing one keeps the plain default. */
export const loginSchema = z.object({
  scene: loginSceneSchema.optional(),
  /** Main colour of the scene: crawl and button (deep space), door (purple door), neon (corner pub). */
  accent: hexColorSchema.optional(),
  /** Picture behind the form when `scene` is `image`. */
  image: loginImageSchema.optional(),
  title: z.string().max(60).optional(),
  subtitle: z.string().max(120).optional(),
  usernameLabel: z.string().max(30).optional(),
  passwordLabel: z.string().max(30).optional(),
  buttonLabel: z.string().max(30).optional(),
  /** Text that rolls up the screen on the starfield scene. */
  crawl: z.string().max(500).optional(),
});
export type LoginConfig = z.infer<typeof loginSchema>;

/** The name the app calls itself in the header, the menu, the sign-in screen and the browser tab. */
export const brandSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
});
export type BrandConfig = z.infer<typeof brandSchema>;

const layoutSchema = z.object({
  preset: layoutPresetSchema.default('enterprise'),
  sidebarWidth: z.number().min(200).max(400).optional(),
  density: layoutDensitySchema.optional(),
  fontScale: fontScaleSchema.optional(),
  tabOrientation: tabOrientationSchema.default('top'),
  navPosition: navPositionSchema.optional(),
  fontFamily: fontFamilySchema.optional(),
  panelShape: panelShapeSchema.optional(),
  /** A scene drawn behind the whole app, visible in the gaps between panels. */
  backdrop: sceneSchema.optional(),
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
  /** Panel outlines made by the user, an admin or a pack; `layout.panelShape = "custom:<id>"` uses one. */
  customShapes: customPanelShapesSchema.optional(),
  shortcuts: shortcutsSchema.optional(),
  login: loginSchema.optional(),
  brand: brandSchema.optional(),
});

export type CustomPage = z.infer<typeof customPageSchema>;

export type AppConfig = z.infer<typeof configSchema>;