import type { BundledFont } from '@/config/schema';
import { BUNDLED_FONTS, FONT_FILES } from './catalog';

const registeredFamilies = new Set<string>();

/** The page's font set, or null where the CSS Font Loading API is missing (the system fonts stay in use). */
export function pageFonts(): FontFaceSet | null {
  return typeof FontFace === 'undefined' || !document.fonts ? null : document.fonts;
}

/** Absolute address of a bundled font file. Follows Vite's `base`, including the relative one of the on-box build. */
export function fontFileUrl(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}fonts/${path}`, document.baseURI).href;
}

/**
 * Makes a bundled font usable by the page. Nothing is downloaded here: like a CSS `@font-face` rule, the
 * browser fetches a file once text on screen needs it, and shows the fallback font meanwhile.
 */
export function registerBundledFont(id: BundledFont): void {
  const fonts = pageFonts();
  if (!fonts) return;
  for (const family of BUNDLED_FONTS[id].families) {
    if (registeredFamilies.has(family)) continue;
    registeredFamilies.add(family);
    for (const file of FONT_FILES[family]) {
      fonts.add(
        new FontFace(family, `url("${fontFileUrl(file.path)}") format("woff2")`, {
          weight: file.weight,
          style: 'normal',
          display: 'swap',
          unicodeRange: file.unicodeRange,
        }),
      );
    }
  }
}
