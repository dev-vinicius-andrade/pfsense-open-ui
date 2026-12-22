import { useEffect, useEffectEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '@/stores/uiStore';
import { useCanEditLayout } from '@/components/layout/useCanEditLayout';
import { createShortcutHandler } from './keyboardShortcuts';
import { useShortcutsStore } from './shortcutsStore';
import { useShortcutBindingsStore } from './bindingsStore';

interface GlobalShortcutOptions {
  openSearch: () => void;
  /** Same action as the header menu button (drawer on small screens, rail on desktop). */
  toggleNav: () => void;
}

/** Installs the app-wide keyboard shortcuts (see `keyboardShortcuts.ts`). Mount once, in the shell. */
export function useGlobalShortcuts({ openSearch, toggleNav }: GlobalShortcutOptions) {
  const navigate = useNavigate();
  const canEdit = useCanEditLayout();
  const setGoPending = useShortcutsStore((s) => s.setGoPending);
  const setPendingPrefix = useShortcutsStore((s) => s.setPendingPrefix);

  const readCanEdit = useEffectEvent(() => canEdit);
  const goTo = useEffectEvent((path: string) => {
    void navigate(path);
  });
  const runOpenSearch = useEffectEvent(() => openSearch());
  const runToggleNav = useEffectEvent(() => toggleNav());

  useEffect(() => {
    const handler = createShortcutHandler({
      isEnabled: () => useShortcutsStore.getState().enabled,
      canEdit: () => readCanEdit(),
      isEditing: () => useUiStore.getState().layoutEditMode,
      toggleEdit: () => useUiStore.getState().toggleLayoutEditMode(),
      leaveEdit: () => useUiStore.getState().setLayoutEditMode(false),
      openSearch: () => runOpenSearch(),
      openHelp: () => useShortcutsStore.getState().setDialogOpen(true),
      toggleSidebar: () => runToggleNav(),
      navigate: (path) => goTo(path),
      onGoPendingChange: setGoPending,
      onSequencePendingChange: setPendingPrefix,
      // Read on every key, so a changed shortcut works at once.
      getBindings: () => useShortcutBindingsStore.getState().effective,
    });
    window.addEventListener('keydown', handler.handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handler.handleKeyDown);
      handler.dispose();
    };
    // Effect events always see the latest render and are not dependencies.
  }, [setGoPending, setPendingPrefix]);
}
