import { describe, it, expect, vi, afterEach } from 'vitest';
import { getTheme } from '../theme';
import { colorSchemes } from '../schemes';
import { fontFamilyStacks } from '../typography';

/** [scheme, mode] pairs; a scheme with both variants is listed once per mode. */
const NEW_SCHEMES: Array<[string, 'light' | 'dark']> = [
  ['phosphor', 'dark'],
  ['paper', 'light'],
  ['synthwave', 'dark'],
  ['amber', 'dark'],
  ['bridge', 'dark'],
  ['reactor', 'dark'],
  ['hangar', 'light'],
  ['saga', 'dark'],
  ['door', 'dark'],
  ['door', 'light'],
  ['booth', 'dark'],
];

/** WCAG 2.x relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

afterEach(() => vi.restoreAllMocks());

describe('new colour schemes', () => {
  it('are registered', () => {
    for (const [key] of NEW_SCHEMES) expect(colorSchemes[key], key).toBeDefined();
  });

  it.each(NEW_SCHEMES)('%s (%s) resolves through getTheme without a fallback warning', (key, mode) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const theme = getTheme(mode, key);
    expect(warn).not.toHaveBeenCalled();
    expect(theme.palette.mode).toBe(mode);
    expect(theme.palette.background.default.toLowerCase()).toBe(
      String(colorSchemes[key][mode]!.background!.default).toLowerCase(),
    );
  });

  it.each(NEW_SCHEMES)('%s (%s) meets WCAG AA contrast', (key, mode) => {
    const p = getTheme(mode, key).palette;
    for (const bg of [p.background.default, p.background.paper]) {
      expect(contrast(p.text.primary, bg), `text.primary on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.text.secondary, bg), `text.secondary on ${bg}`).toBeGreaterThanOrEqual(4.5);
      for (const k of ['primary', 'secondary', 'error', 'warning', 'info', 'success'] as const) {
        expect(contrast(p[k].main, bg), `${k}.main on ${bg}`).toBeGreaterThanOrEqual(3);
      }
    }
    for (const k of ['primary', 'secondary', 'error', 'warning', 'info', 'success'] as const) {
      expect(contrast(p[k].main, p[k].contrastText), `${k} contrastText`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('font family', () => {
  it('defaults to the sans stack', () => {
    expect(getTheme('dark').typography.fontFamily).toBe(fontFamilyStacks.sans);
  });

  it.each(['mono', 'serif', 'rounded'] as const)('%s changes theme.typography.fontFamily', (family) => {
    const theme = getTheme('dark', undefined, undefined, undefined, undefined, undefined, undefined, family);
    expect(theme.typography.fontFamily).toBe(fontFamilyStacks[family]);
    expect(theme.typography.h1.fontFamily).toBe(fontFamilyStacks[family]);
    expect(theme.typography.body1.fontFamily).toBe(fontFamilyStacks[family]);
  });

  it('uses system stacks only', () => {
    expect(fontFamilyStacks.mono).toContain('ui-monospace');
    expect(fontFamilyStacks.serif).toContain('ui-serif');
    expect(fontFamilyStacks.rounded).toContain('ui-rounded');
  });
});
