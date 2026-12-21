/**
 * Export / import of designer templates as a self-contained JSON file.
 *
 * Imported files are untrusted: they are size-capped, validated, and checked
 * against `customWidgetSchema` (the same schema the saved config must satisfy,
 * otherwise the layered config would reject every saved preference at startup).
 * Templates only ever run inside a sandboxed iframe without `allow-same-origin`.
 */
import { z } from 'zod';
import { customWidgetSchema } from '@/config/schema';
import type { CustomPanelTemplate } from './types';

export const TEMPLATE_FILE_FORMAT = 'pfsense-open-ui-template';
export const TEMPLATE_FILE_VERSION = 1;
export const MAX_TEMPLATE_FILE_CHARS = 256 * 1024;

// Limits mirror templateWidgetSchema in src/config/schema.ts; the designer enforces the same ones.
export const TEMPLATE_LIMITS = { html: 10240, css: 5120, dataSources: 5 } as const;

/** Human-readable problems that would stop a template from being stored; empty when it fits. */
export function templateLimitErrors(t: { html: string; css: string; dataSourceCount: number }): string[] {
  const errors: string[] = [];
  if (t.html.length > TEMPLATE_LIMITS.html) {
    errors.push(`HTML is ${t.html.length} characters; the limit is ${TEMPLATE_LIMITS.html}.`);
  }
  if (t.css.length > TEMPLATE_LIMITS.css) {
    errors.push(`CSS is ${t.css.length} characters; the limit is ${TEMPLATE_LIMITS.css}.`);
  }
  if (t.dataSourceCount > TEMPLATE_LIMITS.dataSources) {
    errors.push(`Uses ${t.dataSourceCount} data sources; the limit is ${TEMPLATE_LIMITS.dataSources}.`);
  }
  return errors;
}

const bindingDetailSchema = z.object({
  variableName: z.string().max(64),
  jsonPath: z.string().max(256),
  dataSourceId: z.string().max(256).default(''),
  fallback: z.string().max(256).optional(),
});

const templateBodySchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().max(500).optional(),
  html: z.string().min(1).max(TEMPLATE_LIMITS.html),
  css: z.string().max(TEMPLATE_LIMITS.css).default(''),
  bindings: z.record(z.string().max(64), z.string().max(256)).default({}),
  bindingDetails: z.array(bindingDetailSchema).max(50).default([]),
  designerMeta: z
    .object({
      version: z.number().default(1),
      dataSources: z.array(z.string().max(256)).max(TEMPLATE_LIMITS.dataSources).default([]),
      cssVariables: z.record(z.string().max(64), z.string().max(256)).default({}),
    })
    .default({ version: 1, dataSources: [], cssVariables: {} }),
  refreshInterval: z.number().min(5).max(300).default(30),
  accentColor: z.string().max(32).optional(),
});

const templateFileSchema = z.object({
  format: z.literal(TEMPLATE_FILE_FORMAT),
  version: z.number().int().min(1).max(TEMPLATE_FILE_VERSION),
  template: templateBodySchema,
});

export type TemplateImportResult =
  | { ok: true; template: CustomPanelTemplate }
  | { ok: false; error: string };

export function newTemplateId(): string {
  return `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Serializes a template to the portable file format. The id is not exported. */
export function serializeTemplate(template: CustomPanelTemplate): string {
  const file = {
    format: TEMPLATE_FILE_FORMAT,
    version: TEMPLATE_FILE_VERSION,
    template: {
      title: template.title,
      description: template.description,
      html: template.html,
      css: template.css,
      bindings: template.bindings,
      bindingDetails: template.bindingDetails,
      designerMeta: {
        version: template.designerMeta.version,
        dataSources: template.designerMeta.dataSources,
        cssVariables: template.designerMeta.cssVariables,
      },
      refreshInterval: template.refreshInterval,
      accentColor: template.accentColor,
    },
  };
  return JSON.stringify(file, null, 2);
}

/** Parses and validates a template file. Never throws; a fresh id is always assigned. */
export function parseTemplateFile(text: string): TemplateImportResult {
  if (text.length > MAX_TEMPLATE_FILE_CHARS) {
    return { ok: false, error: `File is too large (limit ${MAX_TEMPLATE_FILE_CHARS / 1024} KB).` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Not a valid JSON file.' };
  }
  const parsed = templateFileSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? ` (${issue.path.join('.')})` : '';
    return { ok: false, error: `Not a pfSense Open UI template file: ${issue?.message ?? 'invalid'}${where}.` };
  }

  const t = parsed.data.template;
  const template: CustomPanelTemplate = {
    id: newTemplateId(),
    title: t.title,
    description: t.description?.trim() || undefined,
    html: t.html,
    css: t.css,
    bindings: t.bindings,
    bindingDetails: t.bindingDetails,
    designerMeta: { ...t.designerMeta, lastEdited: new Date().toISOString() },
    refreshInterval: t.refreshInterval,
    accentColor: t.accentColor,
  };

  // Final guard: it must be storable as a custom widget without invalidating the config.
  const asWidget = customWidgetSchema.safeParse({
    id: template.id,
    type: 'template',
    title: template.title,
    description: template.description,
    template: template.html,
    css: template.css || undefined,
    refreshInterval: template.refreshInterval,
    accentColor: template.accentColor,
    apiEndpoints: template.designerMeta.dataSources.length > 0 ? template.designerMeta.dataSources : undefined,
    bindings: Object.keys(template.bindings).length > 0 ? template.bindings : undefined,
    designerMeta: template.designerMeta,
  });
  if (!asWidget.success) {
    return { ok: false, error: `Template cannot be saved: ${asWidget.error.issues[0]?.message ?? 'invalid'}.` };
  }
  return { ok: true, template };
}

export function templateFileName(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return `${slug || 'template'}.template.json`;
}

/** Triggers a browser download of the template file. */
export function downloadTemplate(template: CustomPanelTemplate): void {
  const blob = new Blob([serializeTemplate(template)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = templateFileName(template.title);
  a.click();
  URL.revokeObjectURL(url);
}
