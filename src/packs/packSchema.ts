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
