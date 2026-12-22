/**
 * Key binding syntax for the keyboard shortcuts: parse, normalise, format and match.
 *
 * A binding is one chord (`e`, `mod+k`, `?`) or a two-step sequence of chords pressed one
 * after the other (`g d`). The canonical string lists modifiers in a fixed order
 * (`mod`, `alt`, `shift`) before the key, joins them with `+` and separates steps with a
 * space. `mod` is Ctrl or Cmd: the app has always treated the two the same (Ctrl+K and
 * Cmd+K both open search), so a binding never tells them apart.
 *
 * Letters are matched by `event.key`, so the user's keyboard layout decides which key is
 * `z`. Characters that need Shift on some layouts (`?`, `!`) are matched as the character
 * itself; Shift only counts for letters and named keys (`shift+e`, `shift+enter`).
 */

export interface Chord {
  /** Ctrl or Cmd. */
  mod: boolean;
  alt: boolean;
  shift: boolean;
  /** Lower-case key token: one character (`e`, `?`) or a key name (`enter`, `arrowup`, `space`, `plus`). */
  key: string;
}

/** One chord, or two pressed one after the other. */
export type Binding = Chord[];

/** The most steps a binding can have. */
export const MAX_BINDING_STEPS = 2;

/** Keys that can never be part of a shortcut: Esc cancels and closes things, Tab moves focus. */
export const RESERVED_KEYS: readonly string[] = ['escape', 'tab'];

const MODIFIER_KEYS = new Set([
  'shift', 'control', 'alt', 'meta', 'altgraph', 'capslock', 'os', 'fn', 'fnlock',
  'numlock', 'scrolllock', 'hyper', 'super', 'symbol', 'symbollock',
]);

const MODIFIER_ALIASES: Record<string, 'mod' | 'alt' | 'shift'> = {
  mod: 'mod', ctrl: 'mod', control: 'mod', cmd: 'mod', command: 'mod', meta: 'mod', super: 'mod', win: 'mod',
  '⌘': 'mod',
  alt: 'alt', option: 'alt', opt: 'alt', '⌥': 'alt',
  shift: 'shift', '⇧': 'shift',
};

const KEY_ALIASES: Record<string, string> = {
  esc: 'escape',
  return: 'enter',
  spacebar: 'space',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
  ins: 'insert',
  pgup: 'pageup',
  pgdn: 'pagedown',
};

/** What Shift turns these into on a US layout, so `shift+/` can be written for `?`. */
const US_SHIFTED: Record<string, string> = {
  '`': '~', '1': '!', '2': '@', '3': '#', '4': '$', '5': '%', '6': '^', '7': '&', '8': '*',
  '9': '(', '0': ')', '-': '_', '=': 'plus', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"',
  ',': '<', '.': '>', '/': '?',
};

const KEY_LABELS: Record<string, string> = {
  space: 'Space',
  plus: '+',
  enter: 'Enter',
  escape: 'Esc',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  insert: 'Insert',
  home: 'Home',
  end: 'End',
  pageup: 'Page Up',
  pagedown: 'Page Down',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
};

/** True for a single character that has upper and lower case (Latin, Cyrillic, Greek… letters). */
function hasCase(key: string): boolean {
  return key.length === 1 && key.toLowerCase() !== key.toUpperCase();
}

/** A key name (`enter`, `f2`) rather than a printed character. `space` and `plus` stand for characters. */
export function isNamedKey(key: string): boolean {
  return key.length > 1 && key !== 'space' && key !== 'plus';
}

/** Shift is part of a chord only where it is not already in the character (letters, key names). */
function keepsShift(key: string): boolean {
  return hasCase(key) || isNamedKey(key);
}

export function chordToString(chord: Chord): string {
  const parts: string[] = [];
  if (chord.mod) parts.push('mod');
  if (chord.alt) parts.push('alt');
  if (chord.shift) parts.push('shift');
  parts.push(chord.key);
  return parts.join('+');
}

export function bindingToString(binding: Binding): string {
  return binding.map(chordToString).join(' ');
}

function parseKeyToken(token: string): string | null {
  if (token === '+') return 'plus';
  if (token.length === 1) return token.toLowerCase();
  const lower = token.toLowerCase();
  if (MODIFIER_KEYS.has(lower) || lower in MODIFIER_ALIASES) return null;
  const named = KEY_ALIASES[lower] ?? lower;
  return /^[a-z][a-z0-9]*$/.test(named) ? named : null;
}

/** Parses one chord such as `ctrl+k`, `Shift+/`, `?` or `ctrl++`. Null when it is not a chord. */
export function parseChord(text: string): Chord | null {
  const source = text.trim();
  if (!source) return null;
  let modifierTokens: string[];
  let keyToken: string;
  if (source === '+') {
    modifierTokens = [];
    keyToken = '+';
  } else if (source.endsWith('++')) {
    modifierTokens = source.slice(0, -2).split('+');
    keyToken = '+';
  } else {
    const parts = source.split('+');
    keyToken = parts.pop() ?? '';
    modifierTokens = parts;
  }
  const chord: Chord = { mod: false, alt: false, shift: false, key: '' };
  for (const token of modifierTokens) {
    const modifier = MODIFIER_ALIASES[token.trim().toLowerCase()];
    if (!modifier) return null;
    chord[modifier] = true;
  }
  const key = parseKeyToken(keyToken.trim());
  if (!key) return null;
  chord.key = key;
  if (chord.shift && !keepsShift(key)) {
    // `shift+/` means `?`; Shift on any other character is already in the character.
    chord.key = US_SHIFTED[key] ?? key;
    chord.shift = false;
  }
  return chord;
}

/** Parses `g d`, `ctrl+k` or `?`. Null when any step is not a chord or there are too many steps. */
export function parseBinding(text: string): Binding | null {
  const steps = text.trim().split(/\s+/).filter(Boolean);
  if (steps.length === 0 || steps.length > MAX_BINDING_STEPS) return null;
  const chords: Chord[] = [];
  for (const step of steps) {
    const chord = parseChord(step);
    if (!chord) return null;
    chords.push(chord);
  }
  return chords;
}

/** The canonical form of a binding (`Ctrl+K` → `mod+k`, `shift+/` → `?`), or null if it does not parse. */
export function normalizeBinding(text: string): string | null {
  const binding = parseBinding(text);
  return binding ? bindingToString(binding) : null;
}

/** The canonical steps of a binding string (`g d` → [`g`, `d`]). */
export function bindingSteps(binding: string): string[] {
  return binding.split(' ');
}

export function isReservedChord(chord: Chord): boolean {
  return RESERVED_KEYS.includes(chord.key);
}

/** The subset of KeyboardEvent the matcher reads (tests can pass plain objects). */
export type KeyEventLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'> & {
  code?: string;
};

/**
 * The chord a keydown stands for, or null for a modifier on its own, a dead key or an
 * unidentified key.
 */
export function chordFromEvent(event: KeyEventLike): Chord | null {
  const raw = event.key;
  if (!raw || raw === 'Unidentified' || raw === 'Process') return null;
  const mod = event.ctrlKey || event.metaKey;
  const alt = event.altKey;
  let key: string;
  if (raw === ' ') key = 'space';
  else if (raw === '+') key = 'plus';
  else if (raw.length === 1) key = raw.toLowerCase();
  else {
    const lower = raw.toLowerCase();
    if (MODIFIER_KEYS.has(lower)) return null;
    key = lower;
  }
  // Option (macOS) and AltGr turn letters into other characters (`é`, `å`) or dead keys, and
  // non-Latin layouts send their own letters; with a modifier held the Latin letter of the
  // physical key is what shortcuts mean. Bare keys keep the layout's character.
  if ((mod || alt) && !/^[a-z]$/.test(key)) {
    const letter = /^Key([A-Z])$/.exec(event.code ?? '');
    if (letter) key = letter[1].toLowerCase();
  }
  if (key === 'dead') return null;
  return { mod, alt, shift: event.shiftKey && keepsShift(key), key };
}

/** True when the keydown is exactly this chord (same key, same modifiers). */
export function matchesChord(event: KeyEventLike, chord: Chord | string): boolean {
  const pressed = chordFromEvent(event);
  if (!pressed) return false;
  const expected = typeof chord === 'string' ? chord : chordToString(chord);
  return chordToString(pressed) === expected;
}

/** True on macOS and iOS, where `mod` is Cmd. */
export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    '';
  return /Mac|iPhone|iPad|iPod/i.test(platform);
}

function keyLabel(key: string): string {
  if (KEY_LABELS[key]) return KEY_LABELS[key];
  if (key.length === 1) return key.toUpperCase();
  if (/^f\d{1,2}$/.test(key)) return key.toUpperCase();
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/** The key caps of one chord, for display: `mod+k` → [`Ctrl`, `K`] (or [`Cmd`, `K`] on a Mac). */
export function chordLabels(chord: Chord | string, mac = isMacPlatform()): string[] {
  const parsed = typeof chord === 'string' ? parseChord(chord) : chord;
  if (!parsed) return [];
  const labels: string[] = [];
  if (parsed.mod) labels.push(mac ? 'Cmd' : 'Ctrl');
  if (parsed.alt) labels.push(mac ? 'Option' : 'Alt');
  if (parsed.shift) labels.push('Shift');
  labels.push(keyLabel(parsed.key));
  return labels;
}

/** Key caps per step: `g d` → [[`G`], [`D`]]. */
export function bindingLabels(binding: string, mac = isMacPlatform()): string[][] {
  const parsed = parseBinding(binding);
  return parsed ? parsed.map((chord) => chordLabels(chord, mac)) : [];
}

/** Plain-text form for messages and announcements: `Ctrl+K`, `G then D`. */
export function formatBinding(binding: string, mac = isMacPlatform()): string {
  return bindingLabels(binding, mac)
    .map((step) => step.join('+'))
    .join(' then ');
}
