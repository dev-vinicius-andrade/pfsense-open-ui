import { parse } from 'smol-toml';

/**
 * `include` support for the admin-owned config.toml: the main file can pull in other TOML files
 * (e.g. `include = ["config.d/pages.toml", "config.d/theme.toml"]`) so one big file can be split
 * into sections.
 *
 * - Paths are relative to the including file, end in `.toml`, and may not leave BASE_URL (no `..`,
 *   no URL, no absolute path, no backslash). A rejected path is reported and never fetched.
 * - Includes apply in listed order, then the including file's own keys on top, so the main file
 *   always wins. Objects deep-merge; arrays of objects with an `id` merge by id (same id replaces,
 *   new ids append); every other array, and every scalar, is replaced.
 * - A missing, unreadable, non-TOML or oversize include is skipped and reported; the rest loads.
 */

export type IncludeFileStatus = 'loaded' | 'missing' | 'invalid' | 'skipped';

export interface IncludeFileReport {
  path: string;
  status: IncludeFileStatus;
  message?: string;
}

export interface IncludeReport {
  files: IncludeFileReport[];
}

/**
 * Reads a file by its path relative to BASE_URL. Resolves to null when the file does not exist;
 * throws when it cannot be read.
 */
export type FetchText = (path: string) => Promise<string | null>;

export interface ResolveIncludesOptions {
  /** Path of the main file (relative to BASE_URL), used for cycle detection and messages. */
  mainPath?: string;
  /**
   * Validates the merged result: null when it is valid, otherwise a short reason. When it fails,
   * includes are dropped (last-listed first) until it validates.
   */
  validate?: (merged: Record<string, unknown>) => string | null;
}

export const MAX_INCLUDE_FILES = 16;
export const MAX_INCLUDE_DEPTH = 3;
export const MAX_INCLUDE_BYTES = 256 * 1024;

type Data = Record<string, unknown>;

interface IncludeNode {
  path: string;
  /** The file's own keys, without `include`. */
  data: Data;
  children: IncludeNode[];
  parent: IncludeNode | null;
  /** Index of this file's entry in the report (-1 for the main file). */
  reportIndex: number;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/;
const URL_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/** smol-toml builds null-prototype objects; dates and other class instances are values, not tables. */
function isPlainObject(value: unknown): value is Data {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasId(value: unknown): boolean {
  return isPlainObject(value) && (typeof value.id === 'string' || typeof value.id === 'number');
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneValue);
  if (isPlainObject(value)) return mergeConfigLayers({}, value);
  return value;
}

/** Later entries replace earlier ones with the same id, in place; new ids are appended. */
function mergeById(base: unknown[], overlay: unknown[]): unknown[] {
  const result = base.map(cloneValue);
  const indexById = new Map<unknown, number>();
  result.forEach((item, i) => indexById.set((item as Data).id, i));
  for (const item of overlay) {
    const id = (item as Data).id;
    const existing = indexById.get(id);
    if (existing === undefined) {
      indexById.set(id, result.length);
      result.push(cloneValue(item));
    } else {
      result[existing] = cloneValue(item);
    }
  }
  return result;
}

function mergeArrays(base: unknown[], overlay: unknown[]): unknown[] {
  const byId = base.length > 0 && overlay.length > 0 && base.every(hasId) && overlay.every(hasId);
  return byId ? mergeById(base, overlay) : overlay.map(cloneValue);
}

/**
 * Merges `overlay` over `base` into a new object (neither input is changed). Keys that could
 * pollute prototypes (`__proto__`, `constructor`, `prototype`) are dropped at every level.
 */
export function mergeConfigLayers(base: Data, overlay: Data): Data {
  const result: Data = {};
  for (const [key, value] of Object.entries(base)) {
    if (!UNSAFE_KEYS.has(key)) result[key] = cloneValue(value);
  }
  for (const [key, value] of Object.entries(overlay)) {
    if (UNSAFE_KEYS.has(key)) continue;
    const current = result[key];
    if (isPlainObject(current) && isPlainObject(value)) result[key] = mergeConfigLayers(current, value);
    else if (Array.isArray(current) && Array.isArray(value)) result[key] = mergeArrays(current, value);
    else result[key] = cloneValue(value);
  }
  return result;
}

/**
 * Resolves `raw` (as written in the file at `fromPath`) to a path relative to BASE_URL, or explains
 * why it is not allowed.
 */
export function resolveIncludePath(fromPath: string, raw: string): { path: string } | { error: string } {
  if (raw.trim() === '') return { error: 'empty path' };
  if (URL_SCHEME.test(raw) || raw.startsWith('//')) {
    return { error: 'URLs are not allowed; use a path relative to this file' };
  }
  if (raw.startsWith('/')) return { error: 'absolute paths are not allowed; use a path relative to this file' };
  if (raw.includes('\\')) return { error: 'backslashes are not allowed; use /' };
  if (!raw.endsWith('.toml')) return { error: 'only .toml files can be included' };
  const segments: string[] = [];
  for (const segment of raw.split('/')) {
    if (segment === '..') return { error: 'parent folders (..) are not allowed' };
    if (segment === '') return { error: 'empty folder name in path' };
    if (segment === '.') continue;
    if (!SAFE_SEGMENT.test(segment)) {
      return { error: 'file and folder names may only use letters, digits, ".", "_" and "-"' };
    }
    segments.push(segment);
  }
  const dir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/') + 1) : '';
  return { path: dir + segments.join('/') };
}

function splitInclude(parsed: Data): { include: unknown; data: Data } {
  const data: Data = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key !== 'include' && !UNSAFE_KEYS.has(key)) data[key] = value;
  }
  return { include: Object.hasOwn(parsed, 'include') ? parsed.include : undefined, data };
}

function errorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.split('\n')[0].trim();
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function compose(node: IncludeNode, excluded: ReadonlySet<IncludeNode>): Data {
  let result: Data = {};
  for (const child of node.children) {
    if (!excluded.has(child)) result = mergeConfigLayers(result, compose(child, excluded));
  }
  return mergeConfigLayers(result, node.data);
}

function excludedAncestor(node: IncludeNode, excluded: ReadonlySet<IncludeNode>): IncludeNode | null {
  for (let p = node.parent; p; p = p.parent) if (excluded.has(p)) return p;
  return null;
}

/**
 * Parses `mainText`, loads its includes (recursively) through `fetchText`, and merges them. Throws
 * only when `mainText` itself is not valid TOML. The returned `merged` has no `include` keys.
 */
export async function resolveIncludes(
  mainText: string,
  fetchText: FetchText,
  options: ResolveIncludesOptions = {},
): Promise<{ merged: Data; report: IncludeReport }> {
  const mainPath = options.mainPath ?? 'config.toml';
  const validate = options.validate ?? (() => null);
  const files: IncludeFileReport[] = [];
  /** Every loaded include, in listed (depth-first) order. */
  const loaded: IncludeNode[] = [];
  let fetchCount = 0;

  const main = splitInclude(parse(mainText) as Data);
  const root: IncludeNode = { path: mainPath, data: main.data, children: [], parent: null, reportIndex: -1 };

  const loadIncludes = async (parent: IncludeNode, value: unknown, depth: number, chain: string[]) => {
    const entries = Array.isArray(value) ? value : [value];
    for (const raw of entries) {
      if (typeof raw !== 'string') {
        files.push({
          path: typeof raw === 'object' ? '(not a path)' : String(raw),
          status: 'skipped',
          message: `include in ${parent.path} must be a path or a list of paths`,
        });
        continue;
      }
      const resolved = resolveIncludePath(parent.path, raw);
      if ('error' in resolved) {
        files.push({ path: raw, status: 'skipped', message: `${resolved.error} (in ${parent.path})` });
        continue;
      }
      const { path } = resolved;
      if (chain.includes(path)) {
        files.push({ path, status: 'skipped', message: `include cycle: ${[...chain, path].join(' -> ')}` });
        continue;
      }
      if (depth > MAX_INCLUDE_DEPTH) {
        files.push({ path, status: 'skipped', message: `nested more than ${MAX_INCLUDE_DEPTH} levels deep` });
        continue;
      }
      if (fetchCount >= MAX_INCLUDE_FILES) {
        files.push({ path, status: 'skipped', message: `more than ${MAX_INCLUDE_FILES} included files` });
        continue;
      }
      fetchCount++;

      let text: string | null;
      try {
        text = await fetchText(path);
      } catch (error) {
        files.push({ path, status: 'missing', message: `could not be read: ${errorMessage(error)}` });
        continue;
      }
      if (text === null) {
        files.push({ path, status: 'missing', message: 'file not found' });
        continue;
      }
      if (byteLength(text) > MAX_INCLUDE_BYTES) {
        files.push({ path, status: 'invalid', message: `larger than ${MAX_INCLUDE_BYTES / 1024} KiB` });
        continue;
      }
      let parsed: Data;
      try {
        parsed = parse(text) as Data;
      } catch (error) {
        files.push({ path, status: 'invalid', message: `not valid TOML: ${errorMessage(error)}` });
        continue;
      }

      const { include, data } = splitInclude(parsed);
      const node: IncludeNode = { path, data, children: [], parent, reportIndex: files.length };
      files.push({ path, status: 'loaded' });
      parent.children.push(node);
      loaded.push(node);
      if (include !== undefined) await loadIncludes(node, include, depth + 1, [...chain, path]);
    }
  };

  if (main.include !== undefined) await loadIncludes(root, main.include, 1, [mainPath]);

  const excluded = new Set<IncludeNode>();
  let merged = compose(root, excluded);
  let error = validate(merged);
  if (error === null || loaded.length === 0) return { merged, report: { files } };

  // Drop includes one at a time, last-listed first, until the result validates.
  const reasons = new Map<IncludeNode, string>();
  const dropped: IncludeNode[] = [];
  for (let i = loaded.length - 1; i >= 0 && error !== null; i--) {
    reasons.set(loaded[i], error);
    excluded.add(loaded[i]);
    dropped.push(loaded[i]);
    merged = compose(root, excluded);
    error = validate(merged);
  }

  if (error !== null) {
    // Even config.toml on its own does not validate: the caller falls back to built-in defaults.
    for (const node of loaded) {
      files[node.reportIndex] = { path: node.path, status: 'skipped', message: `not applied: ${mainPath} itself is invalid` };
    }
    return { merged, report: { files } };
  }

  // Files listed after the offender were dropped with it; give each back (in listed order) when the
  // result still validates, so only the offending files stay out.
  for (const node of dropped.slice(0, -1).reverse()) {
    if (excludedAncestor(node, excluded)) continue;
    excluded.delete(node);
    const attempt = compose(root, excluded);
    const attemptError = validate(attempt);
    if (attemptError === null) {
      merged = attempt;
      reasons.delete(node);
    } else {
      excluded.add(node);
      reasons.set(node, attemptError);
    }
  }

  for (const node of excluded) {
    const ancestor = excludedAncestor(node, excluded);
    files[node.reportIndex] = ancestor
      ? { path: node.path, status: 'skipped', message: `not applied: ${ancestor.path} was dropped` }
      : {
          path: node.path,
          status: 'invalid',
          message: `dropped, the configuration does not validate with it: ${reasons.get(node) ?? 'invalid'}`,
        };
  }
  return { merged, report: { files } };
}
