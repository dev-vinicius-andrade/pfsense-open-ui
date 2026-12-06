import { parse } from 'smol-toml';
import type { LayoutPack } from '@/layout/contracts';
import { useConfigStore } from '@/stores/configStore';
import { validatePack, checkPackSizeLimit } from './packSchema';

const LAYOUT_PREFIX = 'pfsense-layout-';

export interface ParseResult {
  ok: boolean;
  pack?: LayoutPack;
  error?: string;
}

/**
 * Parses and validates a TOML text as a LayoutPack.
 */
export function parsePack(text: string): ParseResult {
  const sizeCheck = checkPackSizeLimit(text);
  if (!sizeCheck.ok) {
    return { ok: false, error: sizeCheck.error };
  }

  let parsed: unknown;
  try {
    parsed = parse(text);
  } catch (e) {
    return {
      ok: false,
      error: `Invalid TOML: ${e instanceof Error ? e.message : String(e)}`,
    };
  }

  const validation = validatePack(parsed);
  if (!validation.ok || !validation.pack) {
    return { ok: false, error: validation.error };
  }

  return { ok: true, pack: validation.pack as LayoutPack };
}

export type ApplyMode = 'merge' | 'replace';

/**
 * Applies a validated LayoutPack to the current configuration.
 *
 * - merge: adds new pages/layouts without overwriting existing ones.
 * - replace: clears all matching keys and replaces with pack contents.
 */
export function applyPack(pack: LayoutPack, mode: ApplyMode): void {
  // Write layouts to localStorage
  if (mode === 'replace') {
    // Clear existing layout keys first
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(LAYOUT_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  }

  for (const [pageId, layout] of Object.entries(pack.layouts)) {
    if (mode === 'merge') {
      const existingKey = `${LAYOUT_PREFIX}${pageId}`;
      if (localStorage.getItem(existingKey)) {
        continue; // skip existing in merge mode
      }
    }
    localStorage.setItem(`${LAYOUT_PREFIX}${pageId}`, JSON.stringify(layout));
  }

  // Update config store
  const currentState = useConfigStore.getState();
  const currentConfig = currentState.config;

  let customPages = currentConfig.customPages ?? [];
  if (mode === 'replace') {
    customPages = pack.customPages ?? [];
  } else if (pack.customPages) {
    const existingIds = new Set(customPages.map((p) => p.id));
    for (const page of pack.customPages) {
      if (!existingIds.has(page.id)) {
        customPages = [...customPages, page];
      }
    }
  }

  const nextConfig = {
    ...currentConfig,
    customPages,
    ...(pack.theme && mode === 'replace' ? { theme: pack.theme } : {}),
    ...(pack.theme && mode === 'merge' ? { theme: { ...currentConfig.theme, ...pack.theme } } : {}),
  };

  useConfigStore.setState({ config: nextConfig });
}