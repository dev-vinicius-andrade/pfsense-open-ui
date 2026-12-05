import { z } from 'zod';
import { customPageSchema } from '@/config/schema';
import { CUSTOM_PAGE_PREFIX, PACK_FORMAT_VERSION } from '@/layout/contracts';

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

export const packSchema = z.object({
  pack: z.object({
    formatVersion: z.literal(PACK_FORMAT_VERSION),
    name: z.string().trim().min(1, 'pack name is required').max(80),
    author: z.string().max(80).optional(),
    description: z.string().max(500).optional(),
  }),
  customPages: z.array(customPageSchema).max(MAX_PAGES_PER_PACK).optional(),
  layouts: z
    .record(z.string().regex(PAGE_ID_PATTERN, 'invalid page id'), pageLayoutSchema)
    .refine((layouts) => Object.keys(layouts).length <= MAX_PAGES_PER_PACK, {
      message: `a pack may contain at most ${MAX_PAGES_PER_PACK} page layouts`,
    }),
  theme: themeSchema.optional(),
});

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
