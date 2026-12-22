/**
 * Global single-key shortcuts. Pure logic (no React) so the key handling is testable:
 * `createShortcutHandler` returns a keydown listener plus a `dispose` that clears the
 * pending `g` timer.
 */

/** How long `g` waits for its second key. */
export const GO_WINDOW_MS = 2000;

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

export interface ShortcutListEntry {
  keys: string[];
  description: string;
}

export interface ShortcutGroup {
  title: string;
  /** Keys are pressed one after another (`G` then `D`), not together. */
  sequence?: boolean;
  shortcuts: ShortcutListEntry[];
}

/** What the "Keyboard shortcuts" dialog lists. `modKey` is "Ctrl" or "⌘". */
export function shortcutGroups(modKey: string): ShortcutGroup[] {
  return [
    {
      title: 'General',
      shortcuts: [
        { keys: ['?'], description: 'Show keyboard shortcuts' },
        { keys: ['/'], description: 'Search pages and settings' },
        { keys: [modKey, 'K'], description: 'Search pages and settings' },
        { keys: ['['], description: 'Collapse or expand the sidebar' },
      ],
    },
    {
      title: 'Customize',
      shortcuts: [
        { keys: ['E'], description: 'Start or finish customizing this page' },
        { keys: ['Esc'], description: 'Finish customizing' },
      ],
    },
    {
      title: 'Go to',
      sequence: true,
      shortcuts: GO_TARGETS.map((t) => ({ keys: ['G', t.key.toUpperCase()], description: t.label })),
    },
  ];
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
  /** Called with true when `g` starts waiting, false when it ends (key, timeout, cancel). */
  onGoPendingChange?: (pending: boolean) => void;
  /** Overridable for tests. */
  isModalOpen?: () => boolean;
}

export interface ShortcutHandler {
  handleKeyDown: (event: KeyboardEvent) => void;
  dispose: () => void;
}

export function createShortcutHandler(actions: ShortcutActions): ShortcutHandler {
  let goTimer: ReturnType<typeof setTimeout> | null = null;
  const modalOpen = actions.isModalOpen ?? (() => isModalOpen());

  const endGo = () => {
    if (goTimer === null) return;
    clearTimeout(goTimer);
    goTimer = null;
    actions.onGoPendingChange?.(false);
  };

  const startGo = () => {
    endGo();
    goTimer = setTimeout(() => {
      goTimer = null;
      actions.onGoPendingChange?.(false);
    }, GO_WINDOW_MS);
    actions.onGoPendingChange?.(true);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    // Ctrl/Cmd/Alt combinations belong to the browser and to other handlers (Ctrl+K, Ctrl+Z).
    if (event.ctrlKey || event.metaKey || event.altKey) {
      endGo();
      return;
    }
    if (!actions.isEnabled()) {
      endGo();
      return;
    }
    if (isTypingTarget(event.target) || modalOpen()) {
      endGo();
      return;
    }
    if (event.repeat) return;

    const { key } = event;

    if (goTimer !== null) {
      endGo();
      const target = GO_TARGETS.find((t) => t.key === key);
      if (target) {
        event.preventDefault();
        actions.navigate(target.path);
      }
      // Any other key just cancels the pending `g`.
      return;
    }

    switch (key) {
      case 'g':
        event.preventDefault();
        startGo();
        return;
      case '?':
        event.preventDefault();
        actions.openHelp();
        return;
      case '/':
        event.preventDefault();
        actions.openSearch();
        return;
      case '[':
        event.preventDefault();
        actions.toggleSidebar();
        return;
      case 'e':
        if (!actions.canEdit()) return;
        event.preventDefault();
        actions.toggleEdit();
        return;
      case 'Escape':
        if (!actions.isEditing()) return;
        event.preventDefault();
        actions.leaveEdit();
        return;
      default:
        return;
    }
  };

  return { handleKeyDown, dispose: endGo };
}
