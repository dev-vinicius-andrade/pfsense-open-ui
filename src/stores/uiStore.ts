import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface BreadcrumbItem {
  label: string;
  path?: string;
}

/** localStorage key for the pinned enterprise rail (kept across sessions, unlike the rest of this store). */
export const SIDEBAR_PINNED_KEY = 'pfsense-sidebar-pinned';

function readSidebarPinned(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_PINNED_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeSidebarPinned(pinned: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_PINNED_KEY, String(pinned));
  } catch {
    // Storage full or blocked: the pin still applies for this page load.
  }
}

interface UiState {
  sidebarOpen: boolean;
  /** Enterprise preset: the desktop rail is pinned open instead of expanding on hover. */
  sidebarPinned: boolean;
  toggleSidebarPinned: () => void;
  themeMode: 'light' | 'dark';
  breadcrumbs: BreadcrumbItem[];
  floatingTerminalOpen: boolean;
  layoutEditMode: boolean;
  /** The overlay nav drawer below the md breakpoint. Not persisted: it always starts closed. */
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
  setBreadcrumbs: (breadcrumbs: BreadcrumbItem[]) => void;
  toggleFloatingTerminal: () => void;
  setFloatingTerminalOpen: (open: boolean) => void;
  toggleLayoutEditMode: () => void;
  setLayoutEditMode: (enabled: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      sidebarPinned: readSidebarPinned(),
      toggleSidebarPinned: () =>
        set((state) => {
          const sidebarPinned = !state.sidebarPinned;
          writeSidebarPinned(sidebarPinned);
          return { sidebarPinned };
        }),
      themeMode: 'light',
      breadcrumbs: [],
      floatingTerminalOpen: false,
      layoutEditMode: false,
      mobileNavOpen: false,
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setThemeMode: (mode) => set({ themeMode: mode }),
      setBreadcrumbs: (breadcrumbs) => set({ breadcrumbs }),
      toggleFloatingTerminal: () => set((state) => ({ floatingTerminalOpen: !state.floatingTerminalOpen })),
      setFloatingTerminalOpen: (open) => set({ floatingTerminalOpen: open }),
      toggleLayoutEditMode: () => set((state) => ({ layoutEditMode: !state.layoutEditMode })),
      setLayoutEditMode: (enabled) => set({ layoutEditMode: enabled }),
    }),
    {
      name: 'pfsense-ui',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        sidebarOpen: state.sidebarOpen,
        themeMode: state.themeMode,
      }),
    },
  ),
);