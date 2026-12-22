/**
 * Every rebindable shortcut: a stable id, a default binding and how a user override is
 * resolved and checked for clashes. Pure logic (no React, no storage).
 *
 * The go-to shortcuts are two-step sequences: the go-to prefix (`g`) then a letter. The
 * prefix is its own row: a go-to shortcut the user has not changed is `<prefix> <letter>`,
 * so changing the prefix moves all of them at once. A go-to shortcut the user changed keeps
 * its own full binding.
 */
import {
  bindingSteps,
  formatBinding,
  isMacPlatform,
  isReservedChord,
  normalizeBinding,
  parseBinding,
  parseChord,
} from './bindings';

export interface GoTarget {
  key: string;
  label: string;
  path: string;
}

/** `g` then one of these keys navigates. Paths are the built-in routes (see navConfig). */
export const GO_TARGETS: GoTarget[] = [
  { key: 'd', label: 'Dashboard', path: '/dashboard' },
  { key: 'f', label: 'Firewall', path: '/firewall' },
  { key: 'n', label: 'NAT', path: '/nat' },
  { key: 'i', label: 'Interfaces', path: '/interfaces' },
  { key: 'v', label: 'VPN', path: '/vpn' },
  { key: 's', label: 'Services', path: '/services' },
  { key: 'm', label: 'Monitoring', path: '/monitoring' },
  { key: 'y', label: 'System', path: '/system' },
  { key: 'p', label: 'UI Preferences', path: '/ui-preferences' },
];

export type ShortcutGroupId = 'general' | 'customize' | 'go';

export const SHORTCUT_GROUP_TITLES: Record<ShortcutGroupId, string> = {
  general: 'General',
  customize: 'Customize',
  go: 'Go to',
};

export interface ShortcutDefinition {
  /** Stable id, the key of a saved override. Never rename. */
  id: string;
  group: ShortcutGroupId;
  label: string;
  /**
   * `action`: does something when pressed. `prefix`: the first key of the go-to sequences;
   * a single chord that does nothing on its own.
   */
  kind: 'action' | 'prefix';
  /** Canonical default binding. Go-to targets have none: theirs is `<prefix> <goKey>`. */
  defaultBinding?: string;
  goKey?: string;
  path?: string;
}

export const GO_PREFIX_ID = 'go.prefix';
export const SEARCH_PALETTE_ID = 'searchPalette';

/** Settings section with the shortcut editor. */
export const KEYBOARD_SETTINGS_PATH = '/ui-preferences?tab=keyboard';

/**
 * While recording a new shortcut, how long a bare first key waits for a second one before it
 * is kept as a single-key shortcut.
 */
export const CAPTURE_SEQUENCE_PAUSE_MS = 1200;

export const SHORTCUT_DEFINITIONS: readonly ShortcutDefinition[] = [
  { id: 'help', group: 'general', kind: 'action', label: 'Show keyboard shortcuts', defaultBinding: '?' },
  { id: 'search', group: 'general', kind: 'action', label: 'Search pages and settings', defaultBinding: '/' },
  {
    id: SEARCH_PALETTE_ID,
    group: 'general',
    kind: 'action',
    label: 'Search pages and settings (alternative)',
    defaultBinding: 'mod+k',
  },
  { id: 'toggleNav', group: 'general', kind: 'action', label: 'Collapse or expand the sidebar', defaultBinding: '[' },
  {
    id: 'toggleEdit',
    group: 'customize',
    kind: 'action',
    label: 'Start or finish customizing this page',
    defaultBinding: 'e',
  },
  { id: GO_PREFIX_ID, group: 'go', kind: 'prefix', label: 'Go-to prefix (first key of every Go to shortcut)', defaultBinding: 'g' },
  ...GO_TARGETS.map(
    (target): ShortcutDefinition => ({
      id: `go.${target.path.slice(1)}`,
      group: 'go',
      kind: 'action',
      label: target.label,
      goKey: target.key,
      path: target.path,
    }),
  ),
];

const DEFINITIONS_BY_ID = new Map(SHORTCUT_DEFINITIONS.map((d) => [d.id, d]));

export function getShortcutDefinition(id: string): ShortcutDefinition | undefined {
  return DEFINITIONS_BY_ID.get(id);
}

/** The name used in messages: `Go to Dashboard`, `Go-to prefix`, `Show keyboard shortcuts`. */
export function shortcutDisplayName(id: string): string {
  const definition = DEFINITIONS_BY_ID.get(id);
  if (!definition) return id;
  if (definition.kind === 'prefix') return 'Go-to prefix';
  return definition.group === 'go' ? `Go to ${definition.label}` : definition.label;
}

/** Sparse user overrides: shortcut id → canonical binding, or null for "no shortcut". */
export type BindingOverrides = Record<string, string | null>;
/** Every shortcut id → its canonical binding in effect, or null when it has none. */
export type EffectiveBindings = Record<string, string | null>;

function isDerivedGoTarget(definition: ShortcutDefinition): boolean {
  return definition.goKey !== undefined;
}

/** The binding a shortcut has when the user has not changed it (go-to targets follow the prefix). */
export function defaultBindingFor(id: string, prefix: string | null): string | null {
  const definition = DEFINITIONS_BY_ID.get(id);
  if (!definition) return null;
  if (isDerivedGoTarget(definition)) return prefix ? `${prefix} ${definition.goKey}` : null;
  return definition.defaultBinding ?? null;
}

/** Why a binding cannot be saved for this shortcut, or null when it can (conflicts aside). */
function bindingProblem(definition: ShortcutDefinition, binding: string): 'invalid' | 'reserved' | 'prefix-sequence' | null {
  const parsed = parseBinding(binding);
  if (!parsed) return 'invalid';
  if (parsed.some(isReservedChord)) return 'reserved';
  if (definition.kind === 'prefix' && parsed.length > 1) return 'prefix-sequence';
  return null;
}

/**
 * Cleans overrides read from storage: unknown ids, bindings that no longer parse, reserved
 * keys and a multi-step prefix are dropped (the shortcut goes back to its default).
 */
export function sanitizeOverrides(raw: unknown): BindingOverrides {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: BindingOverrides = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const definition = DEFINITIONS_BY_ID.get(id);
    if (!definition) continue;
    if (value === null) {
      clean[id] = null;
      continue;
    }
    if (typeof value !== 'string') continue;
    const normalized = normalizeBinding(value);
    if (!normalized || bindingProblem(definition, normalized)) continue;
    clean[id] = normalized;
  }
  return clean;
}

export function resolveBindings(overrides: BindingOverrides): EffectiveBindings {
  const prefix = GO_PREFIX_ID in overrides ? overrides[GO_PREFIX_ID] : defaultBindingFor(GO_PREFIX_ID, null);
  const effective: EffectiveBindings = {};
  for (const definition of SHORTCUT_DEFINITIONS) {
    effective[definition.id] =
      definition.id in overrides ? overrides[definition.id] : defaultBindingFor(definition.id, prefix);
  }
  return effective;
}

export const DEFAULT_BINDINGS: EffectiveBindings = resolveBindings({});

/**
 * The search palette binding is handled by the palette itself (works while typing and with
 * shortcuts off, like Ctrl+K always has) when it is a single Ctrl/Cmd chord.
 */
export function isAlwaysOnPaletteBinding(binding: string | null | undefined): boolean {
  if (!binding || binding.includes(' ')) return false;
  return parseChord(binding)?.mod === true;
}

/**
 * Applies a patch (undefined = remove the override) and keeps the result sparse: a value
 * equal to the shortcut's default is not stored.
 */
export function applyOverridePatch(
  overrides: BindingOverrides,
  patch: Record<string, string | null | undefined>,
): BindingOverrides {
  const next: BindingOverrides = { ...overrides };
  for (const [id, value] of Object.entries(patch)) {
    if (value === undefined) delete next[id];
    else next[id] = value;
  }
  const prefix = GO_PREFIX_ID in next ? next[GO_PREFIX_ID] : defaultBindingFor(GO_PREFIX_ID, null);
  for (const id of Object.keys(patch)) {
    if (id in next && next[id] === defaultBindingFor(id, prefix)) delete next[id];
  }
  return next;
}

export interface BindingConflict {
  /** The shortcut being changed. */
  id: string;
  /** The shortcut it clashes with. */
  otherId: string;
  /** `same`: identical bindings. `prefix`: one is a single key that starts the other's sequence. */
  kind: 'same' | 'prefix';
  binding: string;
  otherBinding: string;
}

function clashKind(a: string, b: string): BindingConflict['kind'] | null {
  if (a === b) return 'same';
  const stepsA = bindingSteps(a);
  const stepsB = bindingSteps(b);
  if (stepsA.length === 1 && stepsB.length > 1 && stepsB[0] === a) return 'prefix';
  if (stepsB.length === 1 && stepsA.length > 1 && stepsA[0] === b) return 'prefix';
  return null;
}

/**
 * Clashing pairs among the action shortcuts. With `involving`, only pairs where one side is
 * in that set, oriented so `id` is that side.
 */
export function findConflicts(effective: EffectiveBindings, involving?: ReadonlySet<string>): BindingConflict[] {
  const actions = SHORTCUT_DEFINITIONS.filter((d) => d.kind === 'action' && effective[d.id]);
  const conflicts: BindingConflict[] = [];
  for (let i = 0; i < actions.length; i++) {
    for (let j = i + 1; j < actions.length; j++) {
      let a = actions[i].id;
      let b = actions[j].id;
      if (involving && !involving.has(a)) {
        if (!involving.has(b)) continue;
        [a, b] = [b, a];
      }
      const kind = clashKind(effective[a]!, effective[b]!);
      if (kind) conflicts.push({ id: a, otherId: b, kind, binding: effective[a]!, otherBinding: effective[b]! });
    }
  }
  return conflicts;
}

export type BindingCheck =
  | { ok: true; overrides: BindingOverrides }
  | { ok: false; reason: 'invalid' | 'reserved' | 'prefix-sequence'; message: string }
  | {
      ok: false;
      reason: 'conflict';
      message: string;
      conflict: BindingConflict;
      /** The row to swap with or unbind: a shortcut, or the go-to prefix when the clash is with it. */
      otherId: string;
    };

function conflictMessage(conflict: BindingConflict, otherId: string, effective: EffectiveBindings, mac: boolean): string {
  const name = shortcutDisplayName(otherId);
  const mine = conflict.binding;
  if (conflict.kind === 'same') return `${formatBinding(mine, mac)} is already used by "${name}".`;
  const mineSteps = bindingSteps(mine);
  if (mineSteps.length === 1) {
    const other = effective[otherId] ?? conflict.otherBinding;
    if (otherId === GO_PREFIX_ID) {
      return `${formatBinding(mine, mac)} is the "${name}", so it cannot also be a shortcut on its own.`;
    }
    return `${formatBinding(mine, mac)} starts "${name}" (${formatBinding(other, mac)}), so it cannot also be a shortcut on its own.`;
  }
  return `${formatBinding(mineSteps[0], mac)} is already "${name}" on its own, so it cannot start a sequence.`;
}

/**
 * Checks setting shortcut `id` to `binding` (null = unbind), together with an optional
 * extra patch (a swap or an unbind of the other shortcut). On success returns the new
 * sparse overrides.
 */
export function checkBindingChange(
  overrides: BindingOverrides,
  id: string,
  binding: string | null,
  extraPatch: Record<string, string | null | undefined> = {},
  mac = isMacPlatform(),
): BindingCheck {
  const definition = DEFINITIONS_BY_ID.get(id);
  if (!definition) return { ok: false, reason: 'invalid', message: 'Unknown shortcut.' };

  let normalized: string | null = null;
  if (binding !== null) {
    normalized = normalizeBinding(binding);
    const problem = normalized ? bindingProblem(definition, normalized) : 'invalid';
    if (problem === 'invalid' || !normalized) {
      return { ok: false, reason: 'invalid', message: 'That is not a key combination that can be used.' };
    }
    if (problem === 'reserved') {
      return { ok: false, reason: 'reserved', message: 'Esc and Tab are reserved and cannot be used in a shortcut.' };
    }
    if (problem === 'prefix-sequence') {
      return {
        ok: false,
        reason: 'prefix-sequence',
        message: 'The go-to prefix must be a single key or key combination, not a sequence.',
      };
    }
  }

  const next = applyOverridePatch(overrides, { ...extraPatch, [id]: normalized });
  const before = resolveBindings(overrides);
  const after = resolveBindings(next);

  // The rows this change edits: the shortcut itself and, for the prefix, every go-to
  // shortcut that follows it.
  const edited = new Set<string>([id]);
  const changed = new Set<string>([id, ...Object.keys(extraPatch)]);
  for (const d of SHORTCUT_DEFINITIONS) {
    if (before[d.id] === after[d.id]) continue;
    changed.add(d.id);
    if (id === GO_PREFIX_ID && isDerivedGoTarget(d) && !(d.id in next)) edited.add(d.id);
  }

  const conflicts = findConflicts(after, changed);
  if (conflicts.length === 0) return { ok: true, overrides: next };

  // Prefer a conflict with the edited row, oriented from its side.
  let conflict = conflicts.find((c) => edited.has(c.id) && !edited.has(c.otherId)) ?? conflicts[0];
  if (!edited.has(conflict.id) && edited.has(conflict.otherId)) {
    conflict = {
      id: conflict.otherId,
      otherId: conflict.id,
      kind: conflict.kind,
      binding: conflict.otherBinding,
      otherBinding: conflict.binding,
    };
  }

  // A single key that starts every untouched go-to shortcut clashes with the prefix, not
  // with one of them.
  let otherId = conflict.otherId;
  const otherDefinition = DEFINITIONS_BY_ID.get(otherId);
  const prefix = after[GO_PREFIX_ID];
  if (
    conflict.kind === 'prefix' &&
    otherDefinition &&
    isDerivedGoTarget(otherDefinition) &&
    !(otherId in next) &&
    prefix &&
    bindingSteps(conflict.otherBinding)[0] === prefix &&
    bindingSteps(conflict.binding).length === 1
  ) {
    otherId = GO_PREFIX_ID;
  }

  return {
    ok: false,
    reason: 'conflict',
    message: conflictMessage(conflict, otherId, after, mac),
    conflict,
    otherId,
  };
}
