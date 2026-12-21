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

/**
 * Merges overrides over the base and validates the result. If the overrides are
 * corrupt or no longer valid (e.g. written by an older schema), they are dropped
 * and the base is returned unchanged rather than breaking startup.
 */
export function applyOverrides(base: AppConfig, overrides: ConfigOverrides | undefined): AppConfig {
  if (!overrides || Object.keys(overrides).length === 0) return base;
  const safe = Object.fromEntries(Object.entries(overrides).filter(([k]) => !NON_OVERRIDABLE_KEYS.includes(k)));
  if (Object.keys(safe).length === 0) return base;
  const parsed = configSchema.safeParse(merge(base, safe));
  if (!parsed.success) {
    console.warn('Ignoring invalid saved preferences:', parsed.error.issues[0]?.message);
    return base;
  }
  return parsed.data;
}
