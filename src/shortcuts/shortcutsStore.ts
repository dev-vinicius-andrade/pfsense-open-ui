import { create } from 'zustand';

/** Set to '1' when the user turned keyboard shortcuts off (from the shortcuts dialog). */
export const SHORTCUTS_DISABLED_KEY = 'pfsense-shortcuts-disabled';

function readEnabled(): boolean {
  try {
    return localStorage.getItem(SHORTCUTS_DISABLED_KEY) !== '1';
  } catch {
    return true;
  }
}

interface ShortcutsState {
  /** Whether single-key shortcuts are on. Ctrl/Cmd+K search always works. */
  enabled: boolean;
  /** The "Keyboard shortcuts" dialog. */
  dialogOpen: boolean;
  /** True between `g` and the second key of a go-to shortcut (drives the hint). */
  goPending: boolean;
  /** The canonical prefix chord that is waiting (`g`), null when none. */
  pendingPrefix: string | null;
  setEnabled: (enabled: boolean) => void;
  setDialogOpen: (open: boolean) => void;
  setGoPending: (pending: boolean) => void;
  setPendingPrefix: (prefix: string | null) => void;
}

export const useShortcutsStore = create<ShortcutsState>()((set) => ({
  enabled: readEnabled(),
  dialogOpen: false,
  goPending: false,
  pendingPrefix: null,
  setEnabled: (enabled) => {
    try {
      if (enabled) localStorage.removeItem(SHORTCUTS_DISABLED_KEY);
      else localStorage.setItem(SHORTCUTS_DISABLED_KEY, '1');
    } catch {
      // Storage unavailable: the choice lasts for this session only.
    }
    set({ enabled, ...(enabled ? {} : { goPending: false, pendingPrefix: null }) });
  },
  setDialogOpen: (dialogOpen) => set({ dialogOpen }),
  setGoPending: (goPending) => set({ goPending }),
  setPendingPrefix: (pendingPrefix) => set({ pendingPrefix }),
}));
