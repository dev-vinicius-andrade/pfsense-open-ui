import { darken, decomposeColor, getContrastRatio, hslToRgb, lighten } from '@mui/material/styles';

/**
 * Colour helpers for the user's scene colour (`login.accent`). Every colour a scene derives from the
 * accent goes through `readableOn` / `darkEnoughForWhiteText`, so text keeps 4.5:1 and outlines 3:1
 * against the artwork they sit on, whatever colour is picked.
 */

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `#rgb`, `#rrggbb` or the same without `#`, as lowercase `#rrggbb`; anything else gives undefined. */
export function normaliseHex(value: string | null | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = HEX.exec(value.trim());
  if (!match) return undefined;
  const digits = match[1].toLowerCase();
  return `#${digits.length === 3 ? [...digits].map((c) => c + c).join('') : digits}`;
}

const channelHex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');

/** Any colour MUI can parse (hex, rgb, hsl), as `#rrggbb`; alpha is dropped. */
export function toHex(color: string): string {
  const hex = normaliseHex(color);
  if (hex) return hex;
  const parsed = decomposeColor(color.startsWith('hsl') ? hslToRgb(color) : color);
  return `#${parsed.values.slice(0, 3).map(channelHex).join('')}`;
}

/** `color` laid over `background` at `opacity`, as the opaque colour the eye sees. */
export function blend(color: string, background: string, opacity: number): string {
  const top = decomposeColor(toHex(color)).values;
  const bottom = decomposeColor(toHex(background)).values;
  return `#${[0, 1, 2].map((i) => channelHex(top[i] * opacity + bottom[i] * (1 - opacity))).join('')}`;
}

/** Black or white, whichever reads better on `background`. */
export function bestTextOn(background: string): string {
  return getContrastRatio('#ffffff', background) >= getContrastRatio('#000000', background) ? '#ffffff' : '#000000';
}

type Direction = 'lighter' | 'darker';

function shift(color: string, direction: Direction, amount: number): string {
  return toHex(direction === 'lighter' ? lighten(color, amount) : darken(color, amount));
}

/** The smallest shift of `color` towards white or black that passes `ok`; undefined if even the end does not. */
function shiftUntil(color: string, direction: Direction, ok: (candidate: string) => boolean): string | undefined {
  if (ok(color)) return color;
  if (!ok(shift(color, direction, 1))) return undefined;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (ok(shift(color, direction, mid))) high = mid;
    else low = mid;
  }
  return shift(color, direction, high);
}

/**
 * `color` as `#rrggbb`, lightened (on a dark background) or darkened (on a light one) just enough to
 * reach `minRatio` against `background`. Unchanged when it already does. If no shade gets there (a
 * mid-grey background), the best of black and white.
 */
export function readableOn(color: string, background: string, minRatio = 4.5): string {
  const base = toHex(color);
  const ok = (candidate: string) => getContrastRatio(candidate, background) >= minRatio;
  const first: Direction = bestTextOn(background) === '#ffffff' ? 'lighter' : 'darker';
  const second: Direction = first === 'lighter' ? 'darker' : 'lighter';
  return shiftUntil(base, first, ok) ?? shiftUntil(base, second, ok) ?? bestTextOn(background);
}

/** `color` as `#rrggbb`, darkened just enough for white text on it to reach `minRatio`. */
export function darkEnoughForWhiteText(color: string, minRatio = 4.5): string {
  const ok = (candidate: string) => getContrastRatio('#ffffff', candidate) >= minRatio;
  return shiftUntil(toHex(color), 'darker', ok) ?? '#000000';
}

/** `darken` / `lighten` as `#rrggbb`. */
export const darkenHex = (color: string, amount: number) => shift(color, 'darker', amount);
export const lightenHex = (color: string, amount: number) => shift(color, 'lighter', amount);
