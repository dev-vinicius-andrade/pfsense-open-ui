import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  createShortcutHandler,
  GO_WINDOW_MS,
  isModalOpen,
  isTypingTarget,
  type ShortcutActions,
  type ShortcutHandler,
} from '../keyboardShortcuts';
import { SHORTCUTS_DISABLED_KEY, useShortcutsStore } from '../shortcutsStore';
import { DEFAULT_BINDINGS, GO_PREFIX_ID, resolveBindings, type BindingOverrides } from '../shortcutDefinitions';

function makeActions(overrides: Partial<ShortcutActions> = {}) {
  return {
    isEnabled: () => true,
    canEdit: () => true,
    isEditing: () => false,
    toggleEdit: vi.fn(),
    leaveEdit: vi.fn(),
    openSearch: vi.fn(),
    openHelp: vi.fn(),
    toggleSidebar: vi.fn(),
    navigate: vi.fn(),
    onGoPendingChange: vi.fn(),
    isModalOpen: () => false,
    ...overrides,
  };
}

let handler: ShortcutHandler;

/** Dispatches a real keydown at `target` and runs the handler on it. */
function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.addEventListener('keydown', handler.handleKeyDown as EventListener, { once: true });
  target.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
});

afterEach(() => {
  handler?.dispose();
  vi.useRealTimers();
});

describe('global shortcuts', () => {
  it('g then a key navigates to that section', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    press('g');
    expect(actions.onGoPendingChange).toHaveBeenLastCalledWith(true);
    press('f');
    expect(actions.navigate).toHaveBeenCalledWith('/firewall');
    expect(actions.onGoPendingChange).toHaveBeenLastCalledWith(false);

    press('g');
    press('y');
    expect(actions.navigate).toHaveBeenLastCalledWith('/system');
  });

  it('the g window expires after two seconds', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    press('g');
    vi.advanceTimersByTime(GO_WINDOW_MS - 1);
    expect(actions.onGoPendingChange).toHaveBeenLastCalledWith(true);
    vi.advanceTimersByTime(1);
    expect(actions.onGoPendingChange).toHaveBeenLastCalledWith(false);
    press('d');
    expect(actions.navigate).not.toHaveBeenCalled();
  });

  it('an unknown second key cancels g without acting', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    press('g');
    press('x');
    press('d');
    expect(actions.navigate).not.toHaveBeenCalled();
    // `e` right after a cancelled g is its own shortcut again
    press('e');
    expect(actions.toggleEdit).toHaveBeenCalledTimes(1);
  });

  it('ignores keys typed in inputs, textareas and contenteditable', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.append(input, textarea, editable);

    for (const target of [input, textarea, editable]) {
      press('?', {}, target);
      press('/', {}, target);
      press('e', {}, target);
      press('g', {}, target);
      press('d', {}, target);
    }
    expect(actions.openHelp).not.toHaveBeenCalled();
    expect(actions.openSearch).not.toHaveBeenCalled();
    expect(actions.toggleEdit).not.toHaveBeenCalled();
    expect(actions.navigate).not.toHaveBeenCalled();
  });

  it('typing in an input cancels a pending g', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    const input = document.createElement('input');
    document.body.append(input);
    press('g');
    press('d', {}, input);
    press('d');
    expect(actions.navigate).not.toHaveBeenCalled();
  });

  it('still works on a checkbox (not a text field)', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    const box = document.createElement('input');
    box.type = 'checkbox';
    document.body.append(box);
    press('?', {}, box);
    expect(actions.openHelp).toHaveBeenCalled();
  });

  it('ignores keys while a dialog is open and with Ctrl/Cmd/Alt held', () => {
    const modal = { open: true };
    const actions = makeActions({ isModalOpen: () => modal.open });
    handler = createShortcutHandler(actions);
    press('?');
    press('e');
    expect(actions.openHelp).not.toHaveBeenCalled();
    expect(actions.toggleEdit).not.toHaveBeenCalled();

    modal.open = false;
    press('k', { ctrlKey: true });
    press('/', { metaKey: true });
    press('e', { altKey: true });
    expect(actions.openSearch).not.toHaveBeenCalled();
    expect(actions.toggleEdit).not.toHaveBeenCalled();
  });

  it('opens help on ? (with Shift), search on /, toggles the sidebar on [', () => {
    const actions = makeActions();
    handler = createShortcutHandler(actions);
    const help = press('?', { shiftKey: true });
    expect(actions.openHelp).toHaveBeenCalled();
    expect(help.defaultPrevented).toBe(true);
    press('/');
    expect(actions.openSearch).toHaveBeenCalled();
    press('[');
    expect(actions.toggleSidebar).toHaveBeenCalled();
  });

  it('e toggles Customize only where the page supports it; Esc leaves it', () => {
    const state = { canEdit: false, editing: false };
    const actions = makeActions({ canEdit: () => state.canEdit, isEditing: () => state.editing });
    handler = createShortcutHandler(actions);
    const ignored = press('e');
    expect(actions.toggleEdit).not.toHaveBeenCalled();
    expect(ignored.defaultPrevented).toBe(false);

    state.canEdit = true;
    press('e');
    expect(actions.toggleEdit).toHaveBeenCalledTimes(1);

    press('Escape');
    expect(actions.leaveEdit).not.toHaveBeenCalled(); // not editing
    state.editing = true;
    press('Escape');
    expect(actions.leaveEdit).toHaveBeenCalledTimes(1);
  });

  it('leaves Esc alone when another handler already used it', () => {
    const actions = makeActions({ isEditing: () => true });
    handler = createShortcutHandler(actions);
    const el = document.createElement('div');
    document.body.append(el);
    el.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.addEventListener('keydown', handler.handleKeyDown as EventListener, { once: true });
    el.dispatchEvent(event);
    expect(actions.leaveEdit).not.toHaveBeenCalled();
  });

  it('does nothing when shortcuts are turned off', () => {
    const actions = makeActions({ isEnabled: () => false });
    handler = createShortcutHandler(actions);
    press('?');
    press('g');
    press('d');
    press('e');
    expect(actions.openHelp).not.toHaveBeenCalled();
    expect(actions.navigate).not.toHaveBeenCalled();
    expect(actions.toggleEdit).not.toHaveBeenCalled();
  });
});

describe('remapped shortcuts', () => {
  const withOverrides = (overrides: BindingOverrides, extra: Partial<ShortcutActions> = {}) =>
    makeActions({ getBindings: () => resolveBindings(overrides), ...extra });

  it('a remapped key fires and the old one no longer does', () => {
    const actions = withOverrides({ toggleEdit: 'x', search: 'mod+j' });
    handler = createShortcutHandler(actions);
    press('e');
    expect(actions.toggleEdit).not.toHaveBeenCalled();
    press('x');
    expect(actions.toggleEdit).toHaveBeenCalledTimes(1);
    press('/');
    expect(actions.openSearch).not.toHaveBeenCalled();
    const combo = press('j', { ctrlKey: true });
    expect(actions.openSearch).toHaveBeenCalledTimes(1);
    expect(combo.defaultPrevented).toBe(true);
  });

  it('a changed go-to prefix and target letter drive the sequences', () => {
    const onSequencePendingChange = vi.fn();
    const actions = withOverrides({ [GO_PREFIX_ID]: 'h', 'go.nat': 'h x' }, { onSequencePendingChange });
    handler = createShortcutHandler(actions);
    press('g');
    press('d');
    expect(actions.navigate).not.toHaveBeenCalled();
    press('h');
    expect(onSequencePendingChange).toHaveBeenLastCalledWith('h');
    press('d');
    expect(actions.navigate).toHaveBeenLastCalledWith('/dashboard');
    expect(onSequencePendingChange).toHaveBeenLastCalledWith(null);
    press('h');
    press('n');
    expect(actions.navigate).toHaveBeenCalledTimes(1);
    press('h');
    press('x');
    expect(actions.navigate).toHaveBeenLastCalledWith('/nat');
  });

  it('any action can be a two-step sequence or a modifier combo', () => {
    const actions = withOverrides({ help: 'g h', toggleNav: 'alt+b' });
    handler = createShortcutHandler(actions);
    press('?', { shiftKey: true });
    expect(actions.openHelp).not.toHaveBeenCalled();
    press('g');
    press('h');
    expect(actions.openHelp).toHaveBeenCalledTimes(1);
    press('[');
    press('b', { altKey: true });
    expect(actions.toggleSidebar).toHaveBeenCalledTimes(1);
  });

  it('Shift on the way to a shifted second key does not cancel the sequence', () => {
    const actions = withOverrides({ help: 'g ?' });
    handler = createShortcutHandler(actions);
    press('g');
    press('Shift', { shiftKey: true });
    press('?', { shiftKey: true });
    expect(actions.openHelp).toHaveBeenCalledTimes(1);
  });

  it('an unbound shortcut does nothing; combos still respect inputs and the off switch', () => {
    const actions = withOverrides({ search: null, toggleNav: 'mod+b' });
    handler = createShortcutHandler(actions);
    press('/');
    expect(actions.openSearch).not.toHaveBeenCalled();
    const input = document.createElement('input');
    document.body.append(input);
    press('b', { ctrlKey: true }, input);
    expect(actions.toggleSidebar).not.toHaveBeenCalled();
    press('b', { ctrlKey: true });
    expect(actions.toggleSidebar).toHaveBeenCalledTimes(1);
  });

  it('a palette binding that is not a Ctrl/Cmd chord is handled here, like other shortcuts', () => {
    const actions = withOverrides({ searchPalette: 'k' });
    handler = createShortcutHandler(actions);
    press('k');
    expect(actions.openSearch).toHaveBeenCalledTimes(1);
    // With the default Ctrl/Cmd+K the palette handles it itself.
    const defaults = makeActions({ getBindings: () => DEFAULT_BINDINGS });
    handler.dispose();
    handler = createShortcutHandler(defaults);
    press('k', { ctrlKey: true });
    expect(defaults.openSearch).not.toHaveBeenCalled();
  });
});

describe('helpers', () => {
  it('isTypingTarget recognises text fields only', () => {
    const input = document.createElement('input');
    const button = document.createElement('button');
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(button)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });

  it('isModalOpen ignores closed (hidden) MUI modals', () => {
    document.body.innerHTML = '<div class="MuiModal-root MuiModal-hidden"></div>';
    expect(isModalOpen()).toBe(false);
    // A kept-mounted closed drawer: its paper still says role=dialog
    document.body.innerHTML =
      '<div class="MuiModal-root MuiModal-hidden"><div role="dialog" aria-modal="true"></div></div>';
    expect(isModalOpen()).toBe(false);
    document.body.innerHTML = '<div class="MuiModal-root"></div>';
    expect(isModalOpen()).toBe(true);
  });

  it('the off switch persists in localStorage', () => {
    useShortcutsStore.getState().setEnabled(false);
    expect(localStorage.getItem(SHORTCUTS_DISABLED_KEY)).toBe('1');
    expect(useShortcutsStore.getState().enabled).toBe(false);
    useShortcutsStore.getState().setEnabled(true);
    expect(localStorage.getItem(SHORTCUTS_DISABLED_KEY)).toBeNull();
  });
});
