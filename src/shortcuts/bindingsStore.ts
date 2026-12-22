import { create } from 'zustand';
import { useConfigStore } from '@/stores/configStore';
import { normalizeBinding } from './bindings';
import {
  applyOverridePatch,
  resolveBindings,
  sanitizeOverrides,
  type BindingOverrides,
  type EffectiveBindings,
} from './shortcutDefinitions';

/**
 * The user's changed shortcuts, saved sparse: `{ [shortcutId]: binding | null }` where null
 * means "no shortcut". Shortcuts not listed keep their default. Kept apart from the app
 * config (like the on/off switch in `shortcutsStore`).
 */
export const SHORTCUT_BINDINGS_KEY = 'pfsense-shortcuts-bindings';

function readOverrides(): BindingOverrides {
  try {
    const raw = localStorage.getItem(SHORTCUT_BINDINGS_KEY);
    return raw ? sanitizeOverrides(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function writeOverrides(overrides: BindingOverrides) {
  try {
    if (Object.keys(overrides).length === 0) localStorage.removeItem(SHORTCUT_BINDINGS_KEY);
    else localStorage.setItem(SHORTCUT_BINDINGS_KEY, JSON.stringify(overrides));
  } catch {
    // Storage unavailable: the change lasts for this session only.
  }
}

interface ShortcutBindingsState {
  overrides: BindingOverrides;
  /** Every shortcut's binding in effect (overrides over defaults). */
  effective: EffectiveBindings;
  /** Replaces all overrides (use `checkBindingChange` first; this does not look for clashes). */
  setOverrides: (overrides: BindingOverrides) => void;
  /** Sets one shortcut (null = no shortcut) without looking for clashes. */
  setBinding: (id: string, binding: string | null) => void;
  /** Back to the default for one shortcut. */
  resetBinding: (id: string) => void;
  resetAll: () => void;
  /** Re-reads storage (tests, other tabs). */
  reload: () => void;
}

/** The administrator's bindings from config.toml's `[shortcuts.bindings]`; an empty string means no shortcut. */
function adminBase(): BindingOverrides {
  const raw = useConfigStore.getState().config.shortcuts?.bindings ?? {};
  const asOverrides: Record<string, string | null> = {};
  for (const [id, binding] of Object.entries(raw)) asOverrides[id] = binding === '' ? null : binding;
  return sanitizeOverrides(asOverrides);
}

function stateFor(overrides: BindingOverrides) {
  // defaults < administrator (config.toml) < this user's own changes
  return { overrides, effective: resolveBindings({ ...adminBase(), ...overrides }) };
}

export const useShortcutBindingsStore = create<ShortcutBindingsState>()((set, get) => {
  // The administrator's base can change after startup (config reload, pack applied).
  useConfigStore.subscribe(() => set(stateFor(get().overrides)));
  const commit = (overrides: BindingOverrides) => {
    const clean = sanitizeOverrides(overrides);
    writeOverrides(clean);
    set(stateFor(clean));
  };
  return {
    ...stateFor(readOverrides()),
    setOverrides: commit,
    setBinding: (id, binding) => {
      const normalized = binding === null ? null : normalizeBinding(binding);
      if (normalized === null && binding !== null) return; // not a binding: keep the current one
      commit(applyOverridePatch(get().overrides, { [id]: normalized }));
    },
    resetBinding: (id) => commit(applyOverridePatch(get().overrides, { [id]: undefined })),
    resetAll: () => commit({}),
    reload: () => set(stateFor(readOverrides())),
  };
});
