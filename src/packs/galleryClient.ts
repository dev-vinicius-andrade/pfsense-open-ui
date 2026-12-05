import type { GalleryIndex, LayoutPack } from '@/layout/contracts';
import { parsePack } from './packImport';

const DEFAULT_GALLERY_REPO = 'dev-vinicius-andrade/pfsense-open-ui-gallery';
const FETCH_TIMEOUT_MS = 10_000;

function getGalleryRepo(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GALLERY_REPO) {
    return import.meta.env.VITE_GALLERY_REPO as string;
  }
  return DEFAULT_GALLERY_REPO;
}

function buildRawUrl(path: string): string {
  const repo = getGalleryRepo();
  return `https://raw.githubusercontent.com/${repo}/main/${path}`;
}

/**
 * Validates a pack path to prevent path traversal and injection attacks.
 * Rejects: '..', absolute URLs, non-.toml extensions, empty paths.
 */
export function validatePackPath(path: string): { ok: boolean; error?: string } {
  if (!path || typeof path !== 'string') {
    return { ok: false, error: 'Pack path is empty' };
  }

  // Reject absolute URLs
  if (/^https?:\/\//i.test(path) || path.startsWith('//')) {
    return { ok: false, error: 'Absolute URLs are not allowed in pack paths' };
  }

  // Reject path traversal
  if (path.includes('..')) {
    return { ok: false, error: 'Path traversal (..) is not allowed' };
  }

  // Must end with .toml
  if (!path.endsWith('.toml')) {
    return { ok: false, error: 'Pack path must have a .toml extension' };
  }

  // Reject leading slashes (absolute paths)
  if (path.startsWith('/')) {
    return { ok: false, error: 'Absolute paths are not allowed' };
  }

  // Only allow safe characters: alphanumeric, hyphens, underscores, dots, forward slashes
  if (!/^[a-zA-Z0-9._\-/]+$/.test(path)) {
    return { ok: false, error: 'Pack path contains invalid characters' };
  }

  return { ok: true };
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface GalleryFetchResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  errorType?: 'offline' | 'malformed-index' | 'invalid-pack' | 'network' | 'timeout';
}

/**
 * Fetches the gallery index.json from the configured repository.
 */
export async function fetchGalleryIndex(): Promise<GalleryFetchResult<GalleryIndex>> {
  const url = buildRawUrl('index.json');

  let response: Response;
  try {
    response = await fetchWithTimeout(url);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes('abort') || message.includes('timeout')) {
      return { ok: false, error: 'Request timed out', errorType: 'timeout' };
    }
    return { ok: false, error: 'Network error: unable to reach gallery', errorType: 'offline' };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: `Gallery index returned HTTP ${response.status}`,
      errorType: 'network',
    };
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    return { ok: false, error: 'Gallery index is not valid JSON', errorType: 'malformed-index' };
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as Record<string, unknown>).packs)) {
    return { ok: false, error: 'Gallery index has invalid structure', errorType: 'malformed-index' };
  }

  return { ok: true, data: parsed as GalleryIndex };
}

/**
 * Fetches and validates a single pack from the gallery by its path.
 */
export async function fetchGalleryPack(path: string): Promise<GalleryFetchResult<LayoutPack>> {
  const pathCheck = validatePackPath(path);
  if (!pathCheck.ok) {
    return { ok: false, error: pathCheck.error, errorType: 'invalid-pack' };
  }

  const url = buildRawUrl(path);

  let text: string;
  try {
    const response = await fetchWithTimeout(url);
    if (!response.ok) {
      return {
        ok: false,
        error: `Pack fetch returned HTTP ${response.status}`,
        errorType: 'network',
      };
    }
    text = await response.text();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes('abort') || message.includes('timeout')) {
      return { ok: false, error: 'Request timed out', errorType: 'timeout' };
    }
    return { ok: false, error: 'Network error: unable to fetch pack', errorType: 'offline' };
  }

  const result = parsePack(text);
  if (!result.ok || !result.pack) {
    return { ok: false, error: result.error, errorType: 'invalid-pack' };
  }

  return { ok: true, data: result.pack };
}