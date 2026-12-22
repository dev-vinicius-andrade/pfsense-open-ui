import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BINDINGS,
  GO_PREFIX_ID,
  applyOverridePatch,
  checkBindingChange,
  findConflicts,
  isAlwaysOnPaletteBinding,
  resolveBindings,
  sanitizeOverrides,
} from '../shortcutDefinitions';

const check = (overrides: Record<string, string | null>, id: string, binding: string | null, extra = {}) =>
  checkBindingChange(overrides, id, binding, extra, false);

describe('defaults and resolution', () => {
  it('has the shortcuts the app always had, without clashes', () => {
    expect(DEFAULT_BINDINGS).toMatchObject({
      help: '?',
      search: '/',
      searchPalette: 'mod+k',
      toggleNav: '[',
      toggleEdit: 'e',
      [GO_PREFIX_ID]: 'g',
      'go.dashboard': 'g d',
      'go.system': 'g y',
      'go.ui-preferences': 'g p',
    });
    expect(findConflicts(DEFAULT_BINDINGS)).toEqual([]);
  });

  it('untouched go-to shortcuts follow the prefix; changed ones keep their own keys', () => {
    const effective = resolveBindings({ [GO_PREFIX_ID]: 'h', 'go.nat': 'g x' });
    expect(effective['go.dashboard']).toBe('h d');
    expect(effective['go.nat']).toBe('g x');
    expect(resolveBindings({ [GO_PREFIX_ID]: null })['go.dashboard']).toBeNull();
  });

  it('null means no shortcut', () => {
    expect(resolveBindings({ help: null }).help).toBeNull();
  });

  it('keeps overrides sparse: a value equal to the default is not stored', () => {
    expect(applyOverridePatch({ help: 'h' }, { help: '?' })).toEqual({});
    expect(applyOverridePatch({}, { 'go.nat': 'g n' })).toEqual({});
    expect(applyOverridePatch({ [GO_PREFIX_ID]: 'h' }, { 'go.nat': 'h n' })).toEqual({ [GO_PREFIX_ID]: 'h' });
    expect(applyOverridePatch({ help: 'h' }, { help: undefined })).toEqual({});
  });

  it('drops saved values that are unknown, invalid, reserved or a multi-step prefix', () => {
    expect(
      sanitizeOverrides({
        help: 'Shift+/',
        search: null,
        nope: 'x',
        toggleNav: 'ctrl+',
        toggleEdit: 'tab',
        [GO_PREFIX_ID]: 'g h',
        'go.vpn': 42,
      }),
    ).toEqual({ help: '?', search: null });
    expect(sanitizeOverrides('junk')).toEqual({});
    expect(sanitizeOverrides(['help'])).toEqual({});
  });

  it('only a single Ctrl/Cmd chord makes the palette work while typing', () => {
    expect(isAlwaysOnPaletteBinding('mod+k')).toBe(true);
    expect(isAlwaysOnPaletteBinding('mod+shift+p')).toBe(true);
    expect(isAlwaysOnPaletteBinding('alt+k')).toBe(false);
    expect(isAlwaysOnPaletteBinding('k')).toBe(false);
    expect(isAlwaysOnPaletteBinding('mod+k x')).toBe(false);
    expect(isAlwaysOnPaletteBinding(null)).toBe(false);
  });
});

describe('checkBindingChange', () => {
  it('accepts a free binding and returns the new overrides', () => {
    const result = check({}, 'search', 'Ctrl+J');
    expect(result).toEqual({ ok: true, overrides: { search: 'mod+j' } });
  });

  it('rejects the binding of another shortcut and names it', () => {
    const result = check({}, 'search', 'e');
    expect(result.ok).toBe(false);
    if (result.ok || result.reason !== 'conflict') throw new Error('expected a conflict');
    expect(result.otherId).toBe('toggleEdit');
    expect(result.conflict.kind).toBe('same');
    expect(result.message).toBe('E is already used by "Start or finish customizing this page".');
  });

  it('rejects a single key that starts the go-to sequences, naming the prefix', () => {
    const result = check({}, 'help', 'g');
    if (result.ok || result.reason !== 'conflict') throw new Error('expected a conflict');
    expect(result.otherId).toBe(GO_PREFIX_ID);
    expect(result.conflict.kind).toBe('prefix');
    expect(result.message).toContain('Go-to prefix');
  });

  it('rejects a sequence that starts with a single-key shortcut', () => {
    const result = check({}, 'help', 'e x');
    if (result.ok || result.reason !== 'conflict') throw new Error('expected a conflict');
    expect(result.otherId).toBe('toggleEdit');
    expect(result.message).toBe('E is already "Start or finish customizing this page" on its own, so it cannot start a sequence.');
  });

  it('allows sequences that share a first key', () => {
    expect(check({}, 'help', 'g h').ok).toBe(true);
    expect(check({}, 'help', 'g d').ok).toBe(false); // same as Go to Dashboard
  });

  it('checks a new prefix against every go-to shortcut that follows it', () => {
    const result = check({}, GO_PREFIX_ID, 'e');
    if (result.ok || result.reason !== 'conflict') throw new Error('expected a conflict');
    expect(result.otherId).toBe('toggleEdit');
    expect(check({}, GO_PREFIX_ID, 'h').ok).toBe(true);
  });

  it('swap gives the other shortcut the old keys; unbind clears them', () => {
    const swapped = check({}, 'search', 'e', { toggleEdit: '/' });
    expect(swapped).toEqual({ ok: true, overrides: { search: 'e', toggleEdit: '/' } });
    const unbound = check({}, 'search', 'e', { toggleEdit: null });
    expect(unbound).toEqual({ ok: true, overrides: { search: 'e', toggleEdit: null } });
    const prefixUnbound = check({}, 'help', 'g', { [GO_PREFIX_ID]: null });
    expect(prefixUnbound.ok).toBe(true);
  });

  it('refuses Esc and Tab, and a sequence for the prefix', () => {
    expect(check({}, 'help', 'escape')).toMatchObject({ ok: false, reason: 'reserved' });
    expect(check({}, 'help', 'g tab')).toMatchObject({ ok: false, reason: 'reserved' });
    expect(check({}, GO_PREFIX_ID, 'g h')).toMatchObject({ ok: false, reason: 'prefix-sequence' });
    expect(check({}, 'help', 'ctrl+')).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('unbinding never clashes', () => {
    expect(check({}, GO_PREFIX_ID, null)).toEqual({ ok: true, overrides: { [GO_PREFIX_ID]: null } });
  });
});
