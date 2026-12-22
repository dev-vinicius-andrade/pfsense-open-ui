import { create } from 'zustand';
import { pageFonts } from './bundledFonts';
import { USER_FONT_FAMILY } from './catalog';
import { deleteUserFont, readUserFont, writeUserFont } from './userFontDb';
import { checkFontSize, validateFontBytes } from './validateFontFile';

const MAX_NAME_LENGTH = 60;

export type UserFontResult = { ok: true } | { ok: false; error: string };

interface UserFontState {
  /** Name of the uploaded font in use in this browser; null when there is none. */
  name: string | null;
  /** True once this browser's storage was read, so "no font" is known and not just pending. */
  loaded: boolean;
  /** Reads the saved font and makes it usable. Runs once; later calls share the result. */
  load: () => Promise<void>;
  /** Checks, saves and applies a font file, replacing the previous one. On failure nothing changes. */
  upload: (file: File) => Promise<UserFontResult>;
  remove: () => Promise<UserFontResult>;
}

let activeFace: FontFace | null = null;
let loading: Promise<void> | null = null;

/** Decodes the font; rejects when the browser cannot read it. */
function decode(bytes: ArrayBuffer): Promise<FontFace> {
  return new FontFace(USER_FONT_FAMILY, bytes, { display: 'swap' }).load();
}

function applyFace(face: FontFace | null): void {
  const fonts = pageFonts();
  if (activeFace) fonts?.delete(activeFace);
  if (face) fonts?.add(face);
  activeFace = face;
}

function displayName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').trim();
  return (base || 'Uploaded font').slice(0, MAX_NAME_LENGTH);
}

async function loadSavedFont(): Promise<string | null> {
  if (!pageFonts()) return null;
  try {
    const saved = await readUserFont();
    if (!saved) return null;
    applyFace(await decode(saved.bytes));
    return saved.name;
  } catch (error) {
    console.warn('The uploaded font could not be loaded; the default font is used.', error);
    return null;
  }
}

/** The one font a user can upload (`layout.fontFamily = "custom"`). It never leaves this browser. */
export const useUserFontStore = create<UserFontState>()((set, get) => ({
  name: null,
  loaded: false,

  load: () => {
    loading ??= loadSavedFont().then((name) => set({ name, loaded: true }));
    return loading;
  },

  upload: async (file) => {
    if (!pageFonts()) return { ok: false, error: 'This browser cannot load uploaded fonts.' };
    // Checked before reading, so a huge file is never pulled into memory.
    const sizeError = checkFontSize(file.size);
    if (sizeError) return { ok: false, error: sizeError };

    await get().load();
    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return { ok: false, error: 'This file could not be read.' };
    }
    const check = validateFontBytes(bytes);
    if (!check.ok) return check;

    let face: FontFace;
    try {
      face = await decode(bytes);
    } catch {
      return { ok: false, error: 'The browser could not read this font. The file may be damaged.' };
    }
    const name = displayName(file.name);
    try {
      await writeUserFont({ name, bytes });
    } catch {
      return { ok: false, error: 'This browser could not save the font: storage is full or turned off (private window).' };
    }
    applyFace(face);
    set({ name });
    return { ok: true };
  },

  remove: async () => {
    await get().load();
    try {
      await deleteUserFont();
    } catch {
      return { ok: false, error: 'This browser could not remove the font. Try again.' };
    }
    applyFace(null);
    set({ name: null });
    return { ok: true };
  },
}));
