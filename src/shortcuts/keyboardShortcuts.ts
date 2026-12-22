/**
 * Global single-key shortcuts. Pure logic (no React) so the key handling is testable:
 * `createShortcutHandler` returns a keydown listener plus a `dispose` that clears the
 * pending `g` timer.
 */
import { bindingSteps, chordFromEvent, chordToString } from './bindings';
import {
  DEFAULT_BINDINGS,
  SEARCH_PALETTE_ID,
  SHORTCUT_DEFINITIONS,
  SHORTCUT_GROUP_TITLES,
  getShortcutDefinition,
  isAlwaysOnPaletteBinding,
  type EffectiveBindings,
  type ShortcutGroupId,
} from './shortcutDefinitions';


/** How long the go-to prefix (`g`) waits for its second key. */
export const GO_WINDOW_MS = 2000;

// Definitions live with the binding model; re-exported for existing imports.
export { GO_TARGETS, type GoTarget } from './shortcutDefinitions';

export interface ShortcutListEntry {
  /** Shortcut id; absent for fixed keys that cannot be changed (Esc). */
  id?: string;
  /** Canonical binding (`mod+k`, `g d`), or null when the shortcut has no keys. */
  binding: string | null;
  description: string;
}

export interface ShortcutGroup {
  title: string;
  shortcuts: ShortcutListEntry[];
}

/** What the "Keyboard shortcuts" dialog lists, with the bindings in effect. */
export function shortcutGroups(bindings: EffectiveBindings = DEFAULT_BINDINGS): ShortcutGroup[] {
  const groups = (Object.keys(SHORTCUT_GROUP_TITLES) as ShortcutGroupId[]).map((groupId) => ({
    title: SHORTCUT_GROUP_TITLES[groupId],
    shortcuts: SHORTCUT_DEFINITIONS.filter((d) => d.group === groupId && d.kind === 'action').map(
      (d): ShortcutListEntry => ({ id: d.id, binding: bindings[d.id] ?? null, description: d.label }),
    ),
  }));
  // Esc always finishes customizing; it cannot be rebound.
  groups.find((g) => g.title === SHORTCUT_GROUP_TITLES.customize)?.shortcuts.push({
    binding: 'escape',
    description: 'Finish customizing',
  });
  return groups;
}

/** True when keys typed at this element are text input, not commands. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  const field = el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="combobox"]');
  if (!field) return false;
  if (field instanceof HTMLInputElement) {
    // Checkboxes, radios and buttons do not take text.
    const nonText = ['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'];
    return !nonText.includes(field.type);
  }
  return true;
}

/**
 * True while a dialog, drawer, menu or popover is open. MUI keeps closed modals mounted
 * (`keepMounted`) with the `MuiModal-hidden` class and their paper still carries
 * `role="dialog"`, so anything inside a hidden modal does not count.
 */
export function isModalOpen(doc: Document = document): boolean {
  const candidates = doc.querySelectorAll<HTMLElement>('.MuiModal-root, [role="dialog"][aria-modal="true"]');
  for (const el of candidates) {
    if (el.closest('.MuiModal-hidden')) continue;
    if (el.ownerDocument.defaultView?.getComputedStyle(el).visibility === 'hidden') continue;
    return true;
  }
  return false;
}

export interface ShortcutActions {
  /** Single-key shortcuts on (`?` still opens the dialog only when on). */
  isEnabled: () => boolean;
  /** The current page has a Customize mode. */
  canEdit: () => boolean;
  isEditing: () => boolean;
  toggleEdit: () => void;
  leaveEdit: () => void;
  openSearch: () => void;
  openHelp: () => void;
  toggleSidebar: () => void;
  navigate: (path: string) => void;
  /** Called with true when a sequence prefix (`g`) starts waiting, false when it ends (key, timeout, cancel). */
  onGoPendingChange?: (pending: boolean) => void;
  /** The canonical prefix chord while a sequence waits for its second key, null when it ends. */
  onSequencePendingChange?: (prefix: string | null) => void;
  /** Bindings in effect (user overrides over defaults). Defaults when omitted. */
  getBindings?: () => EffectiveBindings;
  /** Overridable for tests. */
  isModalOpen?: () => boolean;
}

export interface ShortcutHandler {
  handleKeyDown: (event: KeyboardEvent) => void;
  dispose: () => void;
}

export function createShortcutHandler(actions: ShortcutActions): ShortcutHandler {
  let goTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingPrefix: string | null = null;
  const modalOpen = actions.isModalOpen ?? (() => isModalOpen());
  const readBindings = actions.getBindings ?? (() => DEFAULT_BINDINGS);

  const clearPending = () => {
    goTimer = null;
    pendingPrefix = null;
    actions.onGoPendingChange?.(false);
    actions.onSequencePendingChange?.(null);
  };

  const endGo = () => {
    if (goTimer === null) return;
    clearTimeout(goTimer);
    clearPending();
  };

  const startGo = (prefix: string) => {
    endGo();
    goTimer = setTimeout(clearPending, GO_WINDOW_MS);
    pendingPrefix = prefix;
    actions.onGoPendingChange?.(true);
    actions.onSequencePendingChange?.(prefix);
  };

  /** Runs the shortcut; false when it does not apply here (the key is then left alone). */
  const run = (id: string, bindings: EffectiveBindings): boolean => {
    switch (id) {
      case 'help':
        actions.openHelp();
        return true;
      case 'search':
        actions.openSearch();
        return true;
      case SEARCH_PALETTE_ID:
        // A Ctrl/Cmd chord is handled by the search palette itself (see useCommandPalette).
        if (isAlwaysOnPaletteBinding(bindings[id])) return false;
        actions.openSearch();
        return true;
      case 'toggleNav':
        actions.toggleSidebar();
        return true;
      case 'toggleEdit':
        if (!actions.canEdit()) return false;
        actions.toggleEdit();
        return true;
      default: {
        const path = getShortcutDefinition(id)?.path;
        if (!path) return false;
        actions.navigate(path);
        return true;
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    const chord = chordFromEvent(event);
    // A modifier on its own (Shift on the way to `?`) neither acts nor cancels a pending `g`.
    if (!chord) return;
    if (!actions.isEnabled()) {
      endGo();
      return;
    }
    if (isTypingTarget(event.target) || modalOpen()) {
      endGo();
      return;
    }
    if (event.repeat) return;

    const pressed = chordToString(chord);
    const bindings = readBindings();
    const actionIds = SHORTCUT_DEFINITIONS.filter((d) => d.kind === 'action' && bindings[d.id]).map((d) => d.id);

    if (goTimer !== null) {
      const prefix = pendingPrefix;
      endGo();
      const sequence = `${prefix} ${pressed}`;
      const id = actionIds.find((candidate) => bindings[candidate] === sequence);
      if (id && run(id, bindings)) event.preventDefault();
      // Any other key just cancels the pending prefix.
      return;
    }

    const single = actionIds.find((candidate) => bindings[candidate] === pressed);
    if (single) {
      if (run(single, bindings)) event.preventDefault();
      return;
    }

    const startsSequence = actionIds.some((candidate) => {
      const steps = bindingSteps(bindings[candidate]!);
      return steps.length > 1 && steps[0] === pressed;
    });
    if (startsSequence) {
      event.preventDefault();
      startGo(pressed);
      return;
    }

    // Esc always finishes customizing (it cannot be rebound).
    if (pressed === 'escape' && actions.isEditing()) {
      event.preventDefault();
      actions.leaveEdit();
    }
  };

  return { handleKeyDown, dispose: endGo };
}
