import { loginImageSchema } from '@/config/schema';

/** File types the sign-in picture uploader takes (no SVG: it can carry script). */
export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

/** Longest side of a saved picture, in pixels. */
export const MAX_IMAGE_SIDE = 1600;

/** Pictures this small (longest side) are kept as PNG, so a small logo keeps its sharp edges and transparency. */
export const TINY_IMAGE_SIDE = 300;

/**
 * Most characters a saved data URL may have. `loginImageSchema` allows 900k; staying well below leaves
 * room in localStorage for the rest of the user's preferences.
 */
export const IMAGE_CHAR_BUDGET = 600_000;

/** Size and JPEG quality tried in turn until the picture fits the budget. */
export const ENCODE_STEPS: readonly { side: number; quality: number }[] = [
  { side: MAX_IMAGE_SIDE, quality: 0.8 },
  { side: MAX_IMAGE_SIDE, quality: 0.65 },
  { side: 1280, quality: 0.7 },
  { side: 1024, quality: 0.65 },
  { side: 800, quality: 0.6 },
];

export const IMAGE_ERRORS = {
  type: 'Choose a PNG, JPEG, WebP or GIF picture.',
  unreadable: 'That file could not be read as a picture.',
  tooLarge: 'That picture is too detailed to save, even made smaller. Try a simpler or smaller picture.',
  encode: 'Your browser could not prepare that picture.',
} as const;

/** A decoded picture ready to draw. */
export interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Frees the decoded pixels, when the source holds any. */
  release?: () => void;
}

/** The parts of a canvas this module uses, so tests can pass a fake. */
export interface CanvasLike {
  width: number;
  height: number;
  getContext(type: '2d'): Pick<CanvasRenderingContext2D, 'drawImage' | 'fillRect' | 'fillStyle' | 'imageSmoothingQuality'> | null;
  toDataURL(type?: string, quality?: number): string;
}

export interface PrepareImageDeps {
  loadImage: (file: Blob) => Promise<LoadedImage>;
  createCanvas: () => CanvasLike;
}

export type PrepareImageResult = { ok: true; dataUrl: string; width: number; height: number } | { ok: false; error: string };

/** `width` x `height` scaled down (never up) so the longest side is at most `max`. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function isAcceptedImageType(type: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type);
}

async function defaultLoadImage(file: Blob): Promise<LoadedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('decode failed'));
      image.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const defaultDeps: PrepareImageDeps = {
  loadImage: defaultLoadImage,
  createCanvas: () => document.createElement('canvas'),
};

/** Draws `image` at `width` x `height` and encodes it; null when the browser cannot. */
function encode(
  deps: PrepareImageDeps,
  image: LoadedImage,
  size: { width: number; height: number },
  type: 'image/png' | 'image/jpeg',
  quality?: number,
): string | null {
  const canvas = deps.createCanvas();
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  if (type === 'image/jpeg') {
    // JPEG has no transparency: see-through parts become black (the scene's scrim is dark too).
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size.width, size.height);
  }
  ctx.drawImage(image.source, 0, 0, size.width, size.height);
  const dataUrl = canvas.toDataURL(type, quality);
  // A browser that cannot encode the type returns PNG or `data:,`; only accept what was asked for.
  return dataUrl.startsWith(`data:${type};base64,`) ? dataUrl : null;
}

const fits = (dataUrl: string, maxChars: number) => dataUrl.length <= maxChars && loginImageSchema.safeParse(dataUrl).success;

/**
 * Turns an uploaded file into a data URL small enough to keep in localStorage: scaled to at most
 * 1600px on the long side and re-encoded as JPEG (tiny pictures stay PNG). Tries smaller sizes and
 * lower quality until it fits `maxChars`; gives an error, never a partial result, when it
 * cannot. Animated GIFs keep their first frame.
 */
export async function prepareImage(
  file: Blob,
  deps: PrepareImageDeps = defaultDeps,
  maxChars: number = IMAGE_CHAR_BUDGET,
): Promise<PrepareImageResult> {
  if (!isAcceptedImageType(file.type)) return { ok: false, error: IMAGE_ERRORS.type };

  let image: LoadedImage;
  try {
    image = await deps.loadImage(file);
  } catch {
    return { ok: false, error: IMAGE_ERRORS.unreadable };
  }

  try {
    if (!(image.width > 0 && image.height > 0)) return { ok: false, error: IMAGE_ERRORS.unreadable };

    let encodedAny = false;
    if (Math.max(image.width, image.height) <= TINY_IMAGE_SIDE) {
      const png = encode(deps, image, { width: image.width, height: image.height }, 'image/png');
      if (png) {
        encodedAny = true;
        if (fits(png, maxChars)) return { ok: true, dataUrl: png, width: image.width, height: image.height };
      }
    }

    for (const step of ENCODE_STEPS) {
      const size = fitWithin(image.width, image.height, step.side);
      const jpeg = encode(deps, image, size, 'image/jpeg', step.quality);
      if (!jpeg) continue;
      encodedAny = true;
      if (fits(jpeg, maxChars)) return { ok: true, dataUrl: jpeg, ...size };
    }
    return { ok: false, error: encodedAny ? IMAGE_ERRORS.tooLarge : IMAGE_ERRORS.encode };
  } finally {
    image.release?.();
  }
}
