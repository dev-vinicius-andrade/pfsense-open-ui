import { describe, it, expect } from 'vitest';
import {
  bindingLabels,
  chordFromEvent,
  chordToString,
  formatBinding,
  matchesChord,
  normalizeBinding,
  parseBinding,
  parseChord,
  type KeyEventLike,
} from '../bindings';

const key = (k: string, mods: Partial<KeyEventLike> = {}): KeyEventLike => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('normalizeBinding', () => {
  it('puts modifiers in a fixed order and treats Ctrl and Cmd as the same', () => {
    expect(normalizeBinding('Ctrl+K')).toBe('mod+k');
    expect(normalizeBinding('cmd+k')).toBe('mod+k');
    expect(normalizeBinding('shift+alt+ctrl+ArrowUp')).toBe('mod+alt+shift+arrowup');
    expect(normalizeBinding('Alt+E')).toBe('alt+e');
  });

  it('turns Shift on a character into the character, keeps it for letters and key names', () => {
    expect(normalizeBinding('shift+/')).toBe('?');
    expect(normalizeBinding('shift+?')).toBe('?');
    expect(normalizeBinding('shift+1')).toBe('!');
    expect(normalizeBinding('shift+e')).toBe('shift+e');
    expect(normalizeBinding('shift+enter')).toBe('shift+enter');
  });

  it('understands two-step sequences, aliases and the plus key', () => {
    expect(normalizeBinding('G  N')).toBe('g n');
    expect(normalizeBinding('esc')).toBe('escape');
    expect(normalizeBinding('ctrl++')).toBe('mod+plus');
    expect(normalizeBinding('+')).toBe('plus');
    expect(normalizeBinding('ctrl+shift+=')).toBe('mod+plus');
  });

  it('rejects what is not a binding', () => {
    expect(normalizeBinding('')).toBeNull();
    expect(normalizeBinding('ctrl')).toBeNull();
    expect(normalizeBinding('ctrl+shift')).toBeNull();
    expect(normalizeBinding('hyper+k')).toBeNull();
    expect(normalizeBinding('g h j')).toBeNull(); // three steps
    expect(normalizeBinding('ctrl+')).toBeNull();
    expect(parseBinding('a b')).toHaveLength(2);
    expect(parseChord('a b')).toBeNull();
  });
});

describe('chordFromEvent and matchesChord', () => {
  it('reads letters by the key they type (keyboard layout), lower-cased', () => {
    expect(chordToString(chordFromEvent(key('e'))!)).toBe('e');
    expect(chordToString(chordFromEvent(key('E', { shiftKey: true }))!)).toBe('shift+e');
    // Caps Lock: an upper-case letter without Shift is the plain letter
    expect(chordToString(chordFromEvent(key('E'))!)).toBe('e');
    // AZERTY: the key labelled Z sends "z" even where QWERTY has W
    expect(matchesChord(key('z', { code: 'KeyW' }), 'z')).toBe(true);
  });

  it('ignores Shift for characters that need it and matches Ctrl or Cmd as mod', () => {
    expect(matchesChord(key('?', { shiftKey: true }), '?')).toBe(true);
    expect(matchesChord(key('k', { ctrlKey: true }), 'mod+k')).toBe(true);
    expect(matchesChord(key('k', { metaKey: true }), 'mod+k')).toBe(true);
    expect(matchesChord(key('k'), 'mod+k')).toBe(false);
    expect(matchesChord(key('k', { ctrlKey: true, altKey: true }), 'mod+k')).toBe(false);
  });

  it('uses the physical letter when Option/AltGr turned it into another character', () => {
    expect(chordToString(chordFromEvent(key('é', { altKey: true, code: 'KeyE' }))!)).toBe('alt+e');
    expect(chordToString(chordFromEvent(key('Dead', { altKey: true, code: 'KeyN' }))!)).toBe('alt+n');
  });

  it('returns null for modifiers alone and dead keys', () => {
    expect(chordFromEvent(key('Shift', { shiftKey: true }))).toBeNull();
    expect(chordFromEvent(key('Control', { ctrlKey: true }))).toBeNull();
    expect(chordFromEvent(key('Dead'))).toBeNull();
    expect(chordFromEvent(key(' '))?.key).toBe('space');
  });
});

describe('display', () => {
  it('labels mod as Cmd on a Mac and Ctrl elsewhere', () => {
    expect(bindingLabels('mod+k', true)).toEqual([['Cmd', 'K']]);
    expect(bindingLabels('mod+k', false)).toEqual([['Ctrl', 'K']]);
    expect(bindingLabels('mod+alt+shift+arrowup', true)).toEqual([['Cmd', 'Option', 'Shift', '↑']]);
  });

  it('formats sequences as "then" and letters in upper case', () => {
    expect(formatBinding('g d', false)).toBe('G then D');
    expect(formatBinding('mod+k', false)).toBe('Ctrl+K');
    expect(formatBinding('?', false)).toBe('?');
    expect(formatBinding('escape', false)).toBe('Esc');
    expect(formatBinding('f2', false)).toBe('F2');
  });
});
