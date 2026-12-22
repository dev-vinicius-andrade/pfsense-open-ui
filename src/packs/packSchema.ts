import { z } from 'zod';
import {
  customPageSchema,
  customWidgetSchema,
  sharedFontSchema,
  panelShapeSchema,
  customScenesSchema,
  sceneRefSchema,
  loginSchema,
  brandSchema,
  fontScaleSchema,
  layoutDensitySchema,
  layoutPresetSchema,
  navPositionSchema,
  panelDefaultsSchema,
  tabOrientationSchema,
} from '@/config/schema';
import { MAX_SHAPES_PER_PACK, customPanelShapeSchema } from '@/config/panelShapeSchema';
import { CUSTOM_PAGE_PREFIX, PACK_FORMAT_VERSION } from '@/layout/contracts';
import { MAX_VIEW_NAME_LENGTH } from '@/layout/layoutViews';

export const MAX_WIDGETS_PER_PACK = 20;
export const MAX_PACK_BYTES = 512 * 1024;
export const MAX_PAGES_PER_PACK = 100;
export const MAX_PANELS_PER_PAGE = 200;

const PAGE_ID_PATTERN = new RegExp(`^(${CUSTOM_PAGE_PREFIX})?[a-z0-9][a-z0-9_-]{0,63}$`);

export const isValidPageId = (id: string): boolean => PAGE_ID_PATTERN.test(id);

const panelLayoutSchema = z.looseObject({
  id: z.string().min(1).max(128),
  x: z.number(),
  y: z.number(),
  width: z.union([z.number(), z.string().max(16)]),
  height: z.number(),
  visible: z.boolean().default(true),
  componentConfig: z.record(z.string(), z.unknown()).optional(),
});

const pageLayoutSchema = z.looseObject({
  pageId: z.string(),
  version: z.number().int().default(2),
  canvasWidth: z.number().positive().default(1200),
  canvasHeight: z.number().positive().default(800),
  snapGridSize: z.number().positive().default(16),
  panels: z.array(panelLayoutSchema).max(MAX_PANELS_PER_PAGE),
  updatedAt: z.number().default(0),
});

const themeSchema = z.object({
  scheme: z.string().min(1).max(64),
  mode: z.enum(['light', 'dark', 'auto']),
  custom: z.record(z.string(), z.union([z.string().max(256), z.number()])).optional(),
});

// --- Starter extras: preferences and saved views (src/packs/starters/types.ts) ---

export const MAX_VIEWS_PER_PAGE = 20;
export const MAX_MENU_ITEMS = 200;
export const MAX_MENU_ID_LENGTH = 64;
export const MAX_COMPONENT_CONFIG_KEYS = 500;

const menuIdSchema = z.string().min(1).max(MAX_MENU_ID_LENGTH);
const menuIdListSchema = z.array(menuIdSchema).max(MAX_MENU_ITEMS);

/**
 * Subset of AppConfig a pack may set. Same bounds as src/config/schema.ts, without its defaults
 * (a key the pack leaves out must stay out). Unknown keys are dropped, as elsewhere in a pack.
 */
export const packPreferencesSchema = z.object({
  layout: z
    .object({
      preset: layoutPresetSchema.optional(),
      density: layoutDensitySchema.optional(),
      fontScale: fontScaleSchema.optional(),
      tabOrientation: tabOrientationSchema.optional(),
      navPosition: navPositionSchema.optional(),
      fontFamily: sharedFontSchema.optional(),
      panelShape: panelShapeSchema.optional(),
      backdrop: sceneRefSchema.optional(),
      panelDefaults: panelDefaultsSchema.optional(),
      componentConfigs: z
        .record(z.string().min(1).max(200), z.record(z.string().max(128), z.unknown()))
        .refine((c) => Object.keys(c).length <= MAX_COMPONENT_CONFIG_KEYS, {
          message: `at most ${MAX_COMPONENT_CONFIG_KEYS} component defaults`,
        })
        .optional(),
    })
    .optional(),
  login: loginSchema.optional(),
  brand: brandSchema.optional(),
  menu: z
    .object({
      order: menuIdListSchema.optional(),
      hidden: menuIdListSchema.optional(),
      favorites: menuIdListSchema.optional(),
      customLabels: z
        .record(menuIdSchema, z.string().max(80))
        .refine((l) => Object.keys(l).length <= MAX_MENU_ITEMS, {
          message: `at most ${MAX_MENU_ITEMS} custom labels`,
        })
        .optional(),
    })
    .optional(),
});

const packViewSchema = z.object({
  name: z.string().trim().min(1, 'view name is required').max(MAX_VIEW_NAME_LENGTH),
  layout: pageLayoutSchema,
});

const packViewListSchema = z
  .array(packViewSchema)
  .max(MAX_VIEWS_PER_PAGE)
  .superRefine((views, ctx) => {
    const seen = new Set<string>();
    views.forEach((view, index) => {
      const key = view.name.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({ code: 'custom', message: `duplicate view name "${view.name}"`, path: [index, 'name'] });
      }
      seen.add(key);
    });
  });

export const packSchema = z.object({
  pack: z.object({
    formatVersion: z.literal(PACK_FORMAT_VERSION),
    name: z.string().trim().min(1, 'pack name is required').max(80),
    author: z.string().max(80).optional(),
    description: z.string().max(500).optional(),
  }),
  customPages: z.array(customPageSchema).max(MAX_PAGES_PER_PACK).optional(),
  /** Custom widgets the layouts place as `widget:<id>` instances. */
  widgets: z.array(customWidgetSchema).max(MAX_WIDGETS_PER_PACK).optional(),
  /** Panel shapes, for `preferences.layout.panelShape = "custom:<id>"`. */
  customShapes: z.array(customPanelShapeSchema).max(MAX_SHAPES_PER_PACK).optional(),
  /** User-defined scenes, which `preferences` can use as `custom:<id>`. */
  scenes: customScenesSchema.optional(),
  layouts: z
    .record(z.string().regex(PAGE_ID_PATTERN, 'invalid page id'), pageLayoutSchema)
    .refine((layouts) => Object.keys(layouts).length <= MAX_PAGES_PER_PACK, {
      message: `a pack may contain at most ${MAX_PAGES_PER_PACK} page layouts`,
    }),
  theme: themeSchema.optional(),
  preferences: packPreferencesSchema.optional(),
  views: z
    .record(z.string().regex(PAGE_ID_PATTERN, 'invalid page id'), packViewListSchema)
    .refine((views) => Object.keys(views).length <= MAX_PAGES_PER_PACK, {
      message: `a pack may contain views for at most ${MAX_PAGES_PER_PACK} pages`,
    })
    .optional(),
});

export type LayoutPackValidated = z.infer<typeof packSchema>;

export interface PackValidationResult {
  ok: boolean;
  pack?: LayoutPackValidated;
  error?: string;
}

export const galleryEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/),
  name: z.string().min(1).max(80),
  author: z.string().min(1).max(80),
  description: z.string().max(500),
  path: z.string().min(1).max(200),
  tags: z.array(z.string().max(32)).max(10).optional(),
});

export const galleryIndexHeaderSchema = z.object({
  formatVersion: z.number().int(),
  packs: z.array(z.unknown()).max(1000),
});

/**
 * Validates a parsed object as a LayoutPack.
 * Checks formatVersion matches current PACK_FORMAT_VERSION.
 */
export function validatePack(data: unknown): PackValidationResult {
  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'Pack data is not an object' };
  }

  const obj = data as Record<string, unknown>;
  const packMeta = obj.pack as Record<string, unknown> | undefined;

  if (!packMeta || typeof packMeta.formatVersion !== 'number') {
    return { ok: false, error: 'Missing or invalid pack.formatVersion' };
  }

  if (packMeta.formatVersion !== PACK_FORMAT_VERSION) {
    return {
      ok: false,
      error: `Unsupported pack format version ${packMeta.formatVersion}. Expected ${PACK_FORMAT_VERSION}.`,
    };
  }

  const result = packSchema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path?.join('.') ?? 'unknown';
    const message = firstIssue?.message ?? 'Validation failed';
    return { ok: false, error: `${message} (at ${path})` };
  }

  return { ok: true, pack: result.data };
}

/**
 * Checks whether raw text is within the size limit for a pack.
 */
export function checkPackSizeLimit(text: string): { ok: boolean; error?: string } {
  const byteLength = new TextEncoder().encode(text).byteLength;
  if (byteLength > MAX_PACK_BYTES) {
    const kb = Math.round(byteLength / 1024);
    return {
      ok: false,
      error: `Pack exceeds size limit: ${kb} KB (max ${MAX_PACK_BYTES / 1024} KB)`,
    };
  }
  return { ok: true };
}
