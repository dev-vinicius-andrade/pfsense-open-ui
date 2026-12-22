import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SHORTCUT_BINDINGS_KEY, useShortcutBindingsStore } from '../bindingsStore';
import { SHORTCUTS_DISABLED_KEY, useShortcutsStore } from '../shortcutsStore';
import { GO_PREFIX_ID } from '../shortcutDefinitions';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';

const store = () => useShortcutBindingsStore.getState();
const saved = () => JSON.parse(localStorage.getItem(SHORTCUT_BINDINGS_KEY) ?? 'null');

beforeEach(() => {
  localStorage.clear();
  store().reload();
});

describe('shortcut bindings store', () => {
  it('saves only the changed shortcuts, null for unbound', () => {
    store().setBinding('search', 'Ctrl+J');
    store().setBinding('toggleNav', null);
    expect(saved()).toEqual({ search: 'mod+j', toggleNav: null });
    expect(store().effective.search).toBe('mod+j');
    expect(store().effective.toggleNav).toBeNull();
    expect(store().effective.help).toBe('?');
  });

  it('setting the default back removes the override and the key', () => {
    store().setBinding('search', 'j');
    store().setBinding('search', '/');
    expect(store().overrides).toEqual({});
    expect(localStorage.getItem(SHORTCUT_BINDINGS_KEY)).toBeNull();
  });

  it('resets one shortcut or all of them', () => {
    store().setBinding('search', 'j');
    store().setBinding(GO_PREFIX_ID, 'h');
    expect(store().effective['go.nat']).toBe('h n');
    store().resetBinding(GO_PREFIX_ID);
    expect(store().effective['go.nat']).toBe('g n');
    expect(saved()).toEqual({ search: 'j' });
    store().resetAll();
    expect(store().overrides).toEqual({});
    expect(localStorage.getItem(SHORTCUT_BINDINGS_KEY)).toBeNull();
  });

  it('reads saved overrides back, dropping what no longer validates', () => {
    localStorage.setItem(SHORTCUT_BINDINGS_KEY, JSON.stringify({ help: 'h', gone: 'x', search: 'tab' }));
    store().reload();
    expect(store().overrides).toEqual({ help: 'h' });
    localStorage.setItem(SHORTCUT_BINDINGS_KEY, '{not json');
    store().reload();
    expect(store().overrides).toEqual({});
  });

  it('ignores a value that is not a binding', () => {
    store().setBinding('help', 'ctrl+');
    expect(store().effective.help).toBe('?');
  });

  it('leaves the on/off switch and its key alone', () => {
    useShortcutsStore.getState().setEnabled(false);
    store().setBinding('help', 'h');
    store().resetAll();
    expect(localStorage.getItem(SHORTCUTS_DISABLED_KEY)).toBe('1');
    useShortcutsStore.getState().setEnabled(true);
    expect(localStorage.getItem(SHORTCUTS_DISABLED_KEY)).toBeNull();
  });
});

describe('administrator bindings from config.toml', () => {
  const withAdmin = (bindings: Record<string, string>) =>
    useConfigStore.setState({ config: { ...defaultConfig, shortcuts: { bindings } } });
  afterEach(() => useConfigStore.setState({ config: defaultConfig }));

  it('sit between the defaults and the user\'s own changes; an empty string unbinds', () => {
    withAdmin({ help: 'h', toggleNav: '' });
    expect(store().effective.help).toBe('h');
    expect(store().effective.toggleNav).toBeNull();
    store().setBinding('help', 'F1');
    expect(store().effective.help).toBe('f1');
    store().resetBinding('help');
    expect(store().effective.help).toBe('h');
  });

  it('ignores ids and bindings it does not understand', () => {
    withAdmin({ 'no.such.id': 'x', search: '!!!' });
    expect(store().effective.search).toBe('/');
  });
});
