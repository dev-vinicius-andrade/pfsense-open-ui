import { parse } from 'smol-toml';
import { configSchema, type AppConfig } from './schema';
import { defaultConfig } from './defaults';
import { resolveIncludes, type IncludeReport } from './includes';

export type ConfigLoadReport = IncludeReport;

let lastReport: ConfigLoadReport = { files: [] };

/** What happened to the files config.toml included, as of the last `loadConfig()`. */
export function getConfigLoadReport(): ConfigLoadReport {
  return lastReport;
}

/** A body that is an HTML page is a server's SPA/login fallback, not the TOML file. */
const HTML_BODY = /^\s*<(!doctype|html)/i;

/** Fetches a file included from config.toml; the path is already validated relative to BASE_URL. */
async function fetchIncludeText(path: string): Promise<string | null> {
  const response = await fetch(`${import.meta.env.BASE_URL}${path}`, { cache: 'no-cache' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = response.headers?.get?.('content-type') ?? '';
  const text = await response.text();
  if (contentType.includes('text/html') || HTML_BODY.test(text)) return null;
  return text;
}

function validateConfig(merged: Record<string, unknown>): string | null {
  const result = configSchema.safeParse(merged);
  if (result.success) return null;
  const issue = result.error.issues[0];
  return issue ? `${issue.path.join('.') || '(root)'}: ${issue.message}` : 'invalid configuration';
}

export async function loadConfig(): Promise<AppConfig> {
  lastReport = { files: [] };
  // Demo builds (GitHub Pages) ship no config.toml; skip the fetch to avoid a guaranteed 404.
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    return defaultConfig;
  }
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}config.toml`);
    if (!response.ok) {
      console.warn('Config file not found, using defaults');
      return defaultConfig;
    }
    const text = await response.text();
    // Fast path: no `include` key, so nothing else to fetch.
    const parsed = parse(text);
    if (!Object.hasOwn(parsed, 'include')) {
      return configSchema.parse(parsed);
    }
    const { merged, report } = await resolveIncludes(text, fetchIncludeText, { validate: validateConfig });
    lastReport = report;
    for (const file of report.files) {
      if (file.status !== 'loaded') console.warn(`config include ${file.path}: ${file.status} (${file.message ?? ''})`);
    }
    return configSchema.parse(merged);
  } catch (error) {
    console.error('Failed to load config:', error);
    return defaultConfig;
  }
}
