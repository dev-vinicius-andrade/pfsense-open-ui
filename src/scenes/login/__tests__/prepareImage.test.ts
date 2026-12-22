import { describe, it, expect, vi } from 'vitest';
import {
  IMAGE_CHAR_BUDGET,
  IMAGE_ERRORS,
  fitWithin,
  prepareImage,
  type CanvasLike,
  type LoadedImage,
  type PrepareImageDeps,
} from '../image/prepareImage';
import { loginImageSchema } from '@/config/schema';

/**
 * jsdom has no real canvas, so the canvas is a fake whose output length grows with pixel count and
 * quality. That checks the size/quality ladder and the checks around it, not real encoding.
 */
function fakeDeps(opts: {
  width: number;
  height: number;
  /** Base64 characters per pixel at quality 1. */
  charsPerPixel?: number;
  /** What toDataURL returns instead of the asked-for type (a browser that cannot encode it). */
  forceType?: string;
  noContext?: boolean;
}) {
  const calls: { type?: string; quality?: number; width: number; height: number }[] = [];
  const draws: number[][] = [];
  const release = vi.fn();
  const createCanvas = (): CanvasLike => {
    const canvas: CanvasLike = {
      width: 0,
      height: 0,
      getContext: () =>
        opts.noContext
          ? null
          : ({
              fillStyle: '',
              imageSmoothingQuality: 'low',
              fillRect: vi.fn(),
              drawImage: (_src: unknown, x: number, y: number, w: number, h: number) => draws.push([x, y, w, h]),
            } as unknown as ReturnType<CanvasLike['getContext']>),
      toDataURL: (type?: string, quality?: number) => {
        calls.push({ type, quality, width: canvas.width, height: canvas.height });
        const outType = opts.forceType ?? type ?? 'image/png';
        const q = type === 'image/png' ? 1 : (quality ?? 0.92);
        const length = Math.ceil(canvas.width * canvas.height * (opts.charsPerPixel ?? 0.2) * q);
        return `data:${outType};base64,${'A'.repeat(Math.max(4, length))}`;
      },
    };
    return canvas;
  };
  const loaded: LoadedImage = { source: {} as CanvasImageSource, width: opts.width, height: opts.height, release };
  const deps: PrepareImageDeps = { loadImage: vi.fn(async () => loaded), createCanvas };
  return { deps, calls, draws, release };
}

const file = (type: string) => new File([new Uint8Array([1, 2, 3])], 'picture', { type });

describe('fitWithin', () => {
  it('scales the long side down to the limit and keeps the aspect ratio', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1000, 5000, 1600)).toEqual({ width: 320, height: 1600 });
  });

  it('never scales up', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('prepareImage', () => {
  it('scales a large photo to 1600px and encodes it as JPEG at quality 0.8', async () => {
    const { deps, calls, draws, release } = fakeDeps({ width: 4000, height: 3000 });
    const result = await prepareImage(file('image/jpeg'), deps);
    expect(result).toMatchObject({ ok: true, width: 1600, height: 1200 });
    if (!result.ok) throw new Error('expected ok');
    expect(result.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(result.dataUrl.length).toBeLessThanOrEqual(IMAGE_CHAR_BUDGET);
    expect(loginImageSchema.safeParse(result.dataUrl).success).toBe(true);
    expect(calls).toEqual([{ type: 'image/jpeg', quality: 0.8, width: 1600, height: 1200 }]);
    expect(draws).toEqual([[0, 0, 1600, 1200]]);
    expect(release).toHaveBeenCalled();
  });

  it('keeps a tiny picture as PNG at its own size', async () => {
    const { deps, calls } = fakeDeps({ width: 200, height: 120 });
    const result = await prepareImage(file('image/png'), deps);
    expect(result).toMatchObject({ ok: true, width: 200, height: 120 });
    if (!result.ok) throw new Error('expected ok');
    expect(result.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(calls).toEqual([{ type: 'image/png', quality: undefined, width: 200, height: 120 }]);
  });

  it('retries smaller and at lower quality until the result fits', async () => {
    // 1600x1200 at q0.8 would be ~768k chars: over budget. 1600 at q0.65 is ~624k: still over. 1280 at q0.7 fits.
    const { deps, calls } = fakeDeps({ width: 3200, height: 2400, charsPerPixel: 0.5 });
    const result = await prepareImage(file('image/webp'), deps);
    expect(result).toMatchObject({ ok: true, width: 1280, height: 960 });
    expect(calls.map((c) => [c.width, c.quality])).toEqual([
      [1600, 0.8],
      [1600, 0.65],
      [1280, 0.7],
    ]);
  });

  it('gives an error and no picture when nothing fits', async () => {
    const { deps, release } = fakeDeps({ width: 3200, height: 2400, charsPerPixel: 5 });
    const result = await prepareImage(file('image/jpeg'), deps);
    expect(result).toEqual({ ok: false, error: IMAGE_ERRORS.tooLarge });
    expect(release).toHaveBeenCalled();
  });

  it('refuses other file types (SVG included) without reading them', async () => {
    const { deps } = fakeDeps({ width: 100, height: 100 });
    expect(await prepareImage(file('image/svg+xml'), deps)).toEqual({ ok: false, error: IMAGE_ERRORS.type });
    expect(await prepareImage(file('text/plain'), deps)).toEqual({ ok: false, error: IMAGE_ERRORS.type });
    expect(deps.loadImage).not.toHaveBeenCalled();
  });

  it('reports a file that cannot be decoded', async () => {
    const { deps } = fakeDeps({ width: 100, height: 100 });
    deps.loadImage = vi.fn(async () => {
      throw new Error('broken');
    });
    expect(await prepareImage(file('image/png'), deps)).toEqual({ ok: false, error: IMAGE_ERRORS.unreadable });
  });

  it('reports a picture with no size as unreadable', async () => {
    const { deps } = fakeDeps({ width: 0, height: 0 });
    expect(await prepareImage(file('image/gif'), deps)).toEqual({ ok: false, error: IMAGE_ERRORS.unreadable });
  });

  it('reports a browser that cannot encode JPEG instead of saving something else', async () => {
    const { deps } = fakeDeps({ width: 2000, height: 1000, forceType: 'image/png' });
    expect(await prepareImage(file('image/jpeg'), deps)).toEqual({ ok: false, error: IMAGE_ERRORS.encode });
  });

  it('reports a canvas without a 2D context', async () => {
    const { deps } = fakeDeps({ width: 2000, height: 1000, noContext: true });
    expect(await prepareImage(file('image/jpeg'), deps)).toEqual({ ok: false, error: IMAGE_ERRORS.encode });
  });

  it('falls back to JPEG when a tiny PNG is still too big', async () => {
    // 300x300 at 8 chars/px: PNG is 720k (over budget), JPEG at q0.8 is 576k (fits).
    const { deps, calls } = fakeDeps({ width: 300, height: 300, charsPerPixel: 8 });
    const result = await prepareImage(file('image/png'), deps);
    expect(calls[0].type).toBe('image/png');
    expect(result).toMatchObject({ ok: true, width: 300, height: 300 });
    if (!result.ok) throw new Error('expected ok');
    expect(result.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
  });
});
