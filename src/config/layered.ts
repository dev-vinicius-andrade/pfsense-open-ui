import { configSchema, type AppConfig } from './schema';

/**
 * Layered config: `config.toml` (or built-in defaults) is the admin-owned base.
 * The user's changes are stored as a sparse override object and merged over the
 * base at startup, so keys the user never touched keep following the file.
 *
 * Override semantics:
 *  - plain objects merge recursively
 *  - arrays and scalars replace the base value whole
 *  - `null` means "the user removed this key" (TOML has no null, so it is free as a tombstone)
 */
export type ConfigOverrides = Record<string, unknown>;

/** Top-level keys the user cannot override. `layouts` has its own localStorage path. */
export const NON_OVERRIDABLE_KEYS: readonly string[] = ['layouts'];

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const deepEqual = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function diff(base: unknown, current: unknown): unknown {
  if (isPlainObject(base) && isPlainObject(current)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(current)) {
      if (current[key] === undefined) continue;
      if (!(key in base) || base[key] === undefined) out[key] = current[key];
      else {
        const d = diff(base[key], current[key]);
        if (d !== undefined) out[key] = d;
      }
    }
    for (const key of Object.keys(base)) {
      if (base[key] !== undefined && (!(key in current) || current[key] === undefined)) out[key] = null;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return deepEqual(base, current) ? undefined : current;
}

/** The smallest override object that turns `base` into `current`. */
export function diffConfig(base: AppConfig, current: AppConfig): ConfigOverrides {
  const strip = (c: AppConfig) =>
    Object.fromEntries(Object.entries(c).filter(([k]) => !NON_OVERRIDABLE_KEYS.includes(k)));
  return (diff(strip(base), strip(current)) as ConfigOverrides | undefined) ?? {};
}

function merge(base: unknown, overrides: unknown): unknown {
  if (isPlainObject(base) && isPlainObject(overrides)) {
    const out: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(overrides)) {
      if (value === null) delete out[key];
      else out[key] = merge(base[key], value);
    }
    return out;
  }
  return overrides;
}

type Path = (string | number)[];

/**
 * Removes from `overrides` (in place) the entry that produced the value at `path` of the merged config.
 * Arrays are replaced whole by an override, so an offending array element is spliced out on its own
 * and the rest of the user's list survives. Returns the path that was removed, or null when the value
 * does not come from the overrides (it is in the base), in which case nothing can be pruned.
 */
function pruneAt(overrides: Record<string, unknown>, path: Path): Path | null {
  let node: unknown = overrides;
  for (let i = 0; i < path.length; i++) {
    const key = path[i];
    if (Array.isArray(node)) {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= node.length) return null;
      node.splice(index, 1);
      return path.slice(0, i + 1);
    }
    if (!isPlainObject(node) || !(String(key) in node)) return null;
    if (i === path.length - 1) {
      delete node[String(key)];
      return path;
    }
    node = node[String(key)];
  }
  return null;
}

export interface ApplyResult {
  config: AppConfig;
  /** Paths (dot-joined) of saved values that were discarded because they no longer validate. */
  dropped: string[];
}

/**
 * Merges overrides over the base and validates the result. A saved value that fails validation
 * (an oversized template, a value from an older schema, a hand-edited file) is discarded on its
 * own: every other saved preference is kept. If the problem is not in the overrides at all, the
 * base is returned unchanged.
 */
export function applyOverridesDetailed(base: AppConfig, overrides: ConfigOverrides | undefined): ApplyResult {
  if (!overrides || Object.keys(overrides).length === 0) return { config: base, dropped: [] };
  const work = structuredClone(
    Object.fromEntries(Object.entries(overrides).filter(([k]) => !NON_OVERRIDABLE_KEYS.includes(k))),
  ) as Record<string, unknown>;
  if (Object.keys(work).length === 0) return { config: base, dropped: [] };

  const dropped: string[] = [];
  const maxPasses = 200; // each pass removes one offending value; bounds a pathological file
  for (let pass = 0; pass < maxPasses; pass++) {
    const parsed = configSchema.safeParse(merge(base, work));
    if (parsed.success) {
      if (dropped.length > 0) console.warn('Discarded invalid saved preferences:', dropped.join(', '));
      return { config: parsed.data, dropped };
    }
    const path = parsed.error.issues[0]?.path.filter((k): k is string | number => typeof k !== 'symbol') ?? [];
    const removed = path.length > 0 ? pruneAt(work, path) : null;
    if (!removed) break;
    dropped.push(removed.join('.'));
  }
  console.warn('Ignoring saved preferences; they could not be reconciled with the config:', dropped.join(', '));
  return { config: base, dropped };
}

/** Same as {@link applyOverridesDetailed} when only the resulting config is needed. */
export function applyOverrides(base: AppConfig, overrides: ConfigOverrides | undefined): AppConfig {
  return applyOverridesDetailed(base, overrides).config;
}
