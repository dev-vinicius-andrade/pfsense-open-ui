import type { AppConfig } from '@/config/schema';
import { BUNDLED_FONTS, USER_FONT_FAMILY } from './fonts/catalog';

/** `layout.fontFamily` choices (see fontFamilySchema). */
export type FontFamily = NonNullable<AppConfig['layout']['fontFamily']>;

const systemStacks = {
  sans: [
    'Inter',
    '-apple-system',
    'BlinkMacSystemFont',
    '"Segoe UI"',
    'Roboto',
    '"Helvetica Neue"',
    'Arial',
    'sans-serif',
  ].join(','),
  mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', '"Liberation Mono"', 'monospace'].join(','),
  serif: ['ui-serif', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'].join(','),
  rounded: ['ui-rounded', '"SF Pro Rounded"', '"Nunito"', '"Segoe UI"', 'system-ui', 'sans-serif'].join(','),
};

const withFallback = (families: string[], fallback: string): string => [...families.map((f) => `"${f}"`), fallback].join(',');

/**
 * Font stack per `layout.fontFamily`. Every stack ends in system fonts, which show while a bundled or
 * uploaded font loads and when it is missing.
 */
export const fontFamilyStacks: Record<FontFamily, string> = {
  ...systemStacks,
  ...(Object.fromEntries(
    Object.entries(BUNDLED_FONTS).map(([id, font]) => [
      id,
      withFallback(font.families, font.kind === 'nerd' ? systemStacks.mono : systemStacks.sans),
    ]),
  ) as Record<keyof typeof BUNDLED_FONTS, string>),
  custom: withFallback([USER_FONT_FAMILY], systemStacks.sans),
};

/** Resolves a font family choice to its stack; undefined means the default (sans). */
export function resolveFontFamily(family?: FontFamily): string {
  return fontFamilyStacks[family ?? 'sans'] ?? fontFamilyStacks.sans;
}

export const typography = {
  fontFamily: fontFamilyStacks.sans,
  h1: { fontSize: '2rem', fontWeight: 700, letterSpacing: '-0.02em' },
  h2: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.01em' },
  h3: { fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' },
  h4: { fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.01em' },
  h5: { fontSize: '1.25rem', fontWeight: 600, letterSpacing: '0' },
  h6: { fontSize: '1rem', fontWeight: 600, letterSpacing: '0.01em' },
  subtitle1: { fontSize: '0.95rem', fontWeight: 500 },
  subtitle2: { fontSize: '0.85rem', fontWeight: 500 },
  body1: { fontSize: '0.9rem', fontWeight: 400, lineHeight: 1.6 },
  body2: { fontSize: '0.8rem', fontWeight: 400, lineHeight: 1.5 },
  overline: {
    fontSize: '0.7rem',
    fontWeight: 700,
    letterSpacing: '0.12em',
    textTransform: 'uppercase' as const,
  },
  button: { textTransform: 'none' as const, fontWeight: 600 },
};