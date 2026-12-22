import { useEffect, useCallback, useState } from 'react';
import { matchesChord } from '@/shortcuts/bindings';
import { useShortcutBindingsStore } from '@/shortcuts/bindingsStore';
import { SEARCH_PALETTE_ID, isAlwaysOnPaletteBinding } from '@/shortcuts/shortcutDefinitions';

export function useCommandPalette() {
  const [open, setOpen] = useState(false);

  const toggle = useCallback(() => {
    setOpen((prev) => !prev);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const openPalette = useCallback(() => {
    setOpen(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ctrl/Cmd+K by default; the user can rebind it. A Ctrl/Cmd chord works everywhere, even
      // while typing and with shortcuts off. Any other binding is a normal shortcut, handled by
      // useGlobalShortcuts.
      const binding = useShortcutBindingsStore.getState().effective[SEARCH_PALETTE_ID];
      if (!binding || !isAlwaysOnPaletteBinding(binding) || !matchesChord(event, binding)) return;

      event.preventDefault();
      setOpen((prev) => !prev);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return { open, toggle, close, openPalette };
}