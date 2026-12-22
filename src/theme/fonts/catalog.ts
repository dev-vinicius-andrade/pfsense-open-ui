import type { BundledFont } from '@/config/schema';

/** One font file under public/fonts/. */
export interface FontFile {
  /** Path below `public/fonts/`. */
  path: string;
  weight: '400' | '700' | 'normal';
  /** Characters the file covers; the browser fetches it only when a page shows one of them. */
  unicodeRange: string;
}

export interface BundledFontEntry {
  label: string;
  /** `nerd`: a coding font with the Nerd Fonts icons. `reading`: a proportional text font. */
  kind: 'reading' | 'nerd';
  /** CSS family names, most specific first. Prefixed, so they never hide a font installed on the device. */
  families: string[];
}

const SYMBOLS_FAMILY = 'pfui-nerd-symbols';

// Ranges published by @fontsource for its latin and latin-ext files.
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
// The text part of a Nerd Font: everything outside the icon blocks below.
const NERD_TEXT = 'U+0000-2BFF,U+FFFD';
// SYMBOL_RANGES and MATERIAL_RANGES in scripts/fonts/build-fonts.py.
const NERD_ICONS = 'U+23FB-23FE,U+2630,U+2665,U+26A1,U+276C-2771,U+2B58,U+E000-E0D7,U+E300-F8FF';
const NERD_MATERIAL = 'U+F0001-F1AF0';

const readingFiles = (folder: string): FontFile[] => [
  { path: `${folder}/latin-400.woff2`, weight: '400', unicodeRange: LATIN },
  { path: `${folder}/latin-700.woff2`, weight: '700', unicodeRange: LATIN },
  { path: `${folder}/latin-ext-400.woff2`, weight: '400', unicodeRange: LATIN_EXT },
  { path: `${folder}/latin-ext-700.woff2`, weight: '700', unicodeRange: LATIN_EXT },
];

const nerdFiles = (folder: string): FontFile[] => [
  { path: `${folder}/text-400.woff2`, weight: '400', unicodeRange: NERD_TEXT },
  { path: `${folder}/text-700.woff2`, weight: '700', unicodeRange: NERD_TEXT },
];

/** Font files per CSS family. Sources, versions and licences: public/fonts/SOURCES.md. */
export const FONT_FILES: Record<string, FontFile[]> = {
  'pfui-inter': readingFiles('inter'),
  'pfui-atkinson-hyperlegible': readingFiles('atkinson-hyperlegible'),
  'pfui-space-grotesk': readingFiles('space-grotesk'),
  'pfui-jetbrains-mono': nerdFiles('jetbrains-mono'),
  'pfui-fira-code': nerdFiles('fira-code'),
  'pfui-hack': nerdFiles('hack'),
  [SYMBOLS_FAMILY]: [
    { path: 'nerd-symbols/icons.woff2', weight: 'normal', unicodeRange: NERD_ICONS },
    { path: 'nerd-symbols/material.woff2', weight: 'normal', unicodeRange: NERD_MATERIAL },
  ],
};

/** Fonts shipped with the app, by `layout.fontFamily` id. */
export const BUNDLED_FONTS: Record<BundledFont, BundledFontEntry> = {
  inter: { label: 'Inter', kind: 'reading', families: ['pfui-inter'] },
  'atkinson-hyperlegible': { label: 'Atkinson Hyperlegible', kind: 'reading', families: ['pfui-atkinson-hyperlegible'] },
  'space-grotesk': { label: 'Space Grotesk', kind: 'reading', families: ['pfui-space-grotesk'] },
  'jetbrains-mono': { label: 'JetBrains Mono', kind: 'nerd', families: ['pfui-jetbrains-mono', SYMBOLS_FAMILY] },
  'fira-code': { label: 'Fira Code', kind: 'nerd', families: ['pfui-fira-code', SYMBOLS_FAMILY] },
  hack: { label: 'Hack', kind: 'nerd', families: ['pfui-hack', SYMBOLS_FAMILY] },
};

/** CSS family of the font the user uploaded (`layout.fontFamily = "custom"`). */
export const USER_FONT_FAMILY = 'pfui-user-font';
