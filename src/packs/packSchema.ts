import { z } from 'zod';
import { PACK_FORMAT_VERSION } from '@/layout/contracts';

const MAX_PACK_TEXT_BYTES = 512 * 1024; // 512 KB

const panelLayoutSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.union([z.number(), z.string()]),
  height: z.number(),
  minWidth: z.number().optional(),
  minHeight: z.number().optional(),
  maxWidth: z.number().optional(),
  maxHeight: z.number().optional(),
  visible: z.boolean().default(true),
  zIndex: z.number().optional(),
  runtimeLocked: z.boolean().optional(),
  snapToGrid: z.boolean().optional(),
  resizeHandles: z.array(z.enum(['se', 'e', 's', 'n', 'w', 'ne', 'nw', 'sw'])).optional(),
  bgColor: z.string().optional(),
  borderColor: z.string().optional(),
  borderRadius: z.number().optional(),
  headerBgColor: z.string().optional(),
  textColor: z.string().optional(),
  tabOrientation: z.enum(['top', 'bottom', 'left', 'right']).optional(),
  padding: z.number().optional(),
  fontSize: z.number().optional(),
  letterSpacing: z.number().optional(),
  shadowDepth: z.number().optional(),
  opacity: z.number().optional(),
  componentConfig: z.record(z.string(), z.unknown()).optional(),
});

const pageLayoutSchema = z.object({
  pageId: z.string(),
  version: z.number(),
  canvasWidth: z.number(),
  canvasHeight: z.number(),
  snapGridSize: z.number(),
  panels: z.array(panelLayoutSchema),
  updatedAt: z.number().optional(),
});

const customPageSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/),
  title: z.string().min(1).max(64),
  icon: z.string().default('Dashboard'),
});

const themeSchema = z.object({
  scheme: z.string(),
  mode: z.enum(['light', 'dark', 'auto']),
  custom: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});

export const layoutPackSchema = z.object({
  pack: z.object({
    formatVersion: z.literal(PACK_FORMAT_VERSION),
    name: z.string().min(1).max(128),
    author: z.string().max(128).optional(),
    description: z.string().max(1024).optional(),
  }),
  customPages: z.array(customPageSchema).optional(),
  layouts: z.record(z.string(), pageLayoutSchema),
  theme: themeSchema.optional(),
});

export type LayoutPackValidated = z.infer<typeof layoutPackSchema>;

export interface PackValidationResult {
  ok: boolean;
  pack?: LayoutPackValidated;
  error?: string;
}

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

  const result = layoutPackSchema.safeParse(data);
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
  if (byteLength > MAX_PACK_TEXT_BYTES) {
    const kb = Math.round(byteLength / 1024);
    return {
      ok: false,
      error: `Pack exceeds size limit: ${kb} KB (max ${MAX_PACK_TEXT_BYTES / 1024} KB)`,
    };
  }
  return { ok: true };
}