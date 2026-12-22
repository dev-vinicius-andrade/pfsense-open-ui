/** Largest font a user may upload. A full Nerd Font is about 3 MB. */
export const MAX_FONT_BYTES = 5 * 1024 * 1024;

/** For the file chooser; the content decides, not the extension. */
export const ACCEPTED_FONT_EXTENSIONS = '.woff2,.woff,.ttf,.otf';

export type FontFormat = 'woff2' | 'woff' | 'ttf' | 'otf';

export type FontValidation = { ok: true; format: FontFormat } | { ok: false; error: string };

const HEADER_BYTES = 12;
const SIGNATURES: Record<number, FontFormat> = {
  0x774f4632: 'woff2', // wOF2
  0x774f4646: 'woff', // wOFF
  0x00010000: 'ttf',
  0x74727565: 'ttf', // true
  0x4f54544f: 'otf', // OTTO
};
const COLLECTION_SIGNATURE = 0x74746366; // ttcf

export function checkFontSize(size: number): string | null {
  if (size === 0) return 'This file is empty.';
  if (size <= MAX_FONT_BYTES) return null;
  const mb = (size / 1024 / 1024).toFixed(1);
  return `This font is ${mb} MB. The limit is ${MAX_FONT_BYTES / 1024 / 1024} MB; a WOFF2 version is usually much smaller.`;
}

/** Checks size and leading bytes. Whether the font really works is decided when the browser decodes it. */
export function validateFontBytes(bytes: ArrayBuffer): FontValidation {
  const sizeError = checkFontSize(bytes.byteLength);
  if (sizeError) return { ok: false, error: sizeError };
  if (bytes.byteLength < HEADER_BYTES) return { ok: false, error: 'Choose a WOFF2, WOFF, TTF or OTF font file.' };

  const view = new DataView(bytes);
  const signature = view.getUint32(0);
  if (signature === COLLECTION_SIGNATURE) {
    return { ok: false, error: 'Font collections (.ttc) hold several fonts. Choose a single WOFF2, WOFF, TTF or OTF file.' };
  }
  const format = SIGNATURES[signature];
  if (!format) return { ok: false, error: 'Choose a WOFF2, WOFF, TTF or OTF font file.' };
  // Both web formats state their own total length.
  if ((format === 'woff2' || format === 'woff') && view.getUint32(8) !== bytes.byteLength) {
    return { ok: false, error: 'This font file is incomplete or damaged.' };
  }
  return { ok: true, format };
}
