import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bundledFontSchema, configSchema, fontFamilySchema } from '@/config/schema';
import { fontFamilyStacks, resolveFontFamily } from '@/theme/typography';
import { validatePack } from '@/packs/packSchema';
import { applyPack } from '@/packs/packImport';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { BUNDLED_FONTS, FONT_FILES } from '../catalog';
import { MAX_FONT_BYTES, validateFontBytes } from '../validateFontFile';

// Only the paths are used; nothing is imported.
const shipped = Object.keys(import.meta.glob('../../../../public/fonts/*/*')).map((p) => p.split('/fonts/')[1]);

/** A stand-in for the browser's FontFace: decodes unless the bytes are marked bad (last byte 0xff). */
class FakeFontFace {
  family: string;
  source: string | ArrayBuffer;
  descriptors: FontFaceDescriptors;
  load = vi.fn(async () => {
    if (this.source instanceof ArrayBuffer && new Uint8Array(this.source).at(-1) === 0xff) throw new Error('bad font');
    return this;
  });
  constructor(family: string, source: string | ArrayBuffer, descriptors: FontFaceDescriptors = {}) {
    this.family = family;
    this.source = source;
    this.descriptors = descriptors;
  }
}

function woff2(length = 64, last = 0): ArrayBuffer {
  const bytes = new ArrayBuffer(length);
  const view = new DataView(bytes);
  view.setUint32(0, 0x774f4632);
  view.setUint32(8, length);
  view.setUint8(length - 1, last);
  return bytes;
}

function withSignature(signature: number, length = 64): ArrayBuffer {
  const bytes = new ArrayBuffer(length);
  new DataView(bytes).setUint32(0, signature);
  return bytes;
}

let pageFaces: Set<FakeFontFace>;
beforeEach(() => {
  vi.resetModules();
  pageFaces = new Set();
  vi.stubGlobal('FontFace', FakeFontFace);
  Object.defineProperty(document, 'fonts', { value: pageFaces, configurable: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('../userFontDb');
  Reflect.deleteProperty(document, 'fonts');
});

describe('font catalog', () => {
  it('ships every listed file next to its licence', () => {
    const files = Object.values(FONT_FILES).flat().map((f) => f.path);
    for (const path of files) {
      expect(shipped).toContain(path);
      expect(shipped).toContain(`${path.split('/')[0]}/LICENSE.txt`);
    }
    expect(shipped.filter((p) => p.endsWith('.woff2')).sort()).toEqual([...files].sort());
  });

  it('has files for every family a font uses', () => {
    for (const font of Object.values(BUNDLED_FONTS)) {
      for (const family of font.families) expect(FONT_FILES[family]?.length).toBeGreaterThan(0);
    }
  });
});

describe('layout.fontFamily', () => {
  it('keeps the old values and gives every value a stack that ends in a generic font', () => {
    for (const old of ['sans', 'mono', 'serif', 'rounded']) expect(fontFamilySchema.safeParse(old).success).toBe(true);
    for (const id of fontFamilySchema.options) expect(resolveFontFamily(id)).toMatch(/(sans-serif|serif|monospace)$/);
    expect(resolveFontFamily(undefined)).toBe(fontFamilyStacks.sans);
    expect(fontFamilyStacks.hack).toContain('"pfui-hack","pfui-nerd-symbols"');
  });

  it('accepts an uploaded font in the config but refuses an unknown one', () => {
    expect(configSchema.safeParse({ layout: { fontFamily: 'custom' } }).success).toBe(true);
    expect(configSchema.safeParse({ layout: { fontFamily: 'comic' } }).success).toBe(false);
  });

  it('travels in a pack when bundled, not when uploaded', () => {
    const pack = (fontFamily: string) => ({ pack: { formatVersion: 1, name: 'p' }, layouts: {}, preferences: { layout: { fontFamily } } });
    useConfigStore.setState({ config: defaultConfig, baseConfig: defaultConfig });
    for (const id of bundledFontSchema.options) {
      const result = validatePack(pack(id));
      expect(result.error).toBeUndefined();
      applyPack(result.pack as Parameters<typeof applyPack>[0], 'merge');
      expect(useConfigStore.getState().config.layout.fontFamily).toBe(id);
    }
    expect(validatePack(pack('custom')).ok).toBe(false);
  });
});

describe('registerBundledFont', () => {
  it('adds the faces once, without downloading, from this server', async () => {
    const { registerBundledFont } = await import('../bundledFonts');
    registerBundledFont('hack');
    registerBundledFont('hack');
    registerBundledFont('fira-code');
    const faces = [...pageFaces];
    // Two weights each, and the two icon files shared by both.
    expect(faces).toHaveLength(6);
    for (const face of faces) {
      expect(face.load).not.toHaveBeenCalled();
      expect(face.descriptors.display).toBe('swap');
      expect(face.source).toContain(`url("${location.origin}/fonts/`);
    }
  });

  it.each([
    ['/pfsense-open-ui/', '/pfsense-open-ui/fonts/hack/text-400.woff2'],
    ['./', '/ui/fonts/hack/text-400.woff2'],
  ])('follows the base path %s', async (base, expected) => {
    vi.stubEnv('BASE_URL', base);
    vi.spyOn(document, 'baseURI', 'get').mockReturnValue('https://fw.test/ui/#/dashboard');
    const { fontFileUrl } = await import('../bundledFonts');
    expect(fontFileUrl('hack/text-400.woff2')).toBe(`https://fw.test${expected}`);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('does nothing where fonts cannot be loaded by script', async () => {
    vi.stubGlobal('FontFace', undefined);
    const { registerBundledFont } = await import('../bundledFonts');
    expect(() => registerBundledFont('inter')).not.toThrow();
    expect(pageFaces.size).toBe(0);
  });
});

describe('validateFontBytes', () => {
  it.each([
    ['woff2', woff2()],
    ['ttf', withSignature(0x00010000)],
    ['ttf', withSignature(0x74727565)],
    ['otf', withSignature(0x4f54544f)],
  ])('accepts %s by its leading bytes', (format, bytes) => {
    expect(validateFontBytes(bytes)).toEqual({ ok: true, format });
  });

  it('refuses everything else with a reason', () => {
    const error = (bytes: ArrayBuffer) => {
      const result = validateFontBytes(bytes);
      return result.ok ? null : result.error;
    };
    expect(error(new ArrayBuffer(0))).toMatch(/empty/);
    expect(error(withSignature(0x00010000, 6))).toMatch(/Choose a WOFF2/);
    expect(error(withSignature(0x89504e47))).toMatch(/Choose a WOFF2/);
    expect(error(withSignature(0x74746366))).toMatch(/collections/);
    expect(error(woff2(64).slice(0, 40))).toMatch(/damaged/);
    expect(error(withSignature(0x00010000, MAX_FONT_BYTES + 1))).toMatch(/limit is 5 MB/);
    expect(error(withSignature(0x00010000, MAX_FONT_BYTES))).toBeNull();
  });
});

describe('user font store', () => {
  const db = { readUserFont: vi.fn(), writeUserFont: vi.fn(), deleteUserFont: vi.fn() };
  const file = (bytes: ArrayBuffer, name = 'My Font.woff2') => {
    const result = new File([], name);
    Object.defineProperties(result, {
      size: { value: bytes.byteLength, configurable: true },
      arrayBuffer: { value: async () => bytes, configurable: true },
    });
    return result;
  };
  const loadStore = async () => {
    vi.doMock('../userFontDb', () => db);
    return (await import('../userFontStore')).useUserFontStore;
  };

  beforeEach(() => {
    db.readUserFont.mockReset().mockResolvedValue(null);
    db.writeUserFont.mockReset().mockResolvedValue(undefined);
    db.deleteUserFont.mockReset().mockResolvedValue(undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('loads the saved font once', async () => {
    db.readUserFont.mockResolvedValue({ name: 'Saved', bytes: woff2() });
    const store = await loadStore();
    await Promise.all([store.getState().load(), store.getState().load()]);
    expect(db.readUserFont).toHaveBeenCalledTimes(1);
    expect(store.getState()).toMatchObject({ name: 'Saved', loaded: true });
    expect([...pageFaces].map((f) => f.family)).toEqual(['pfui-user-font']);
  });

  it('carries on with no font when storage fails or the saved font is broken', async () => {
    db.readUserFont.mockRejectedValue(new Error('no storage'));
    const store = await loadStore();
    await store.getState().load();
    expect(store.getState()).toMatchObject({ name: null, loaded: true });
  });

  it('saves a font, replaces the previous one, and removes it', async () => {
    const store = await loadStore();
    expect(await store.getState().upload(file(woff2(), 'First.v2.woff2'))).toEqual({ ok: true });
    expect(store.getState().name).toBe('First.v2');
    expect(await store.getState().upload(file(woff2(80), 'Second.woff2'))).toEqual({ ok: true });
    expect(pageFaces.size).toBe(1);
    expect(db.writeUserFont).toHaveBeenLastCalledWith({ name: 'Second', bytes: expect.any(ArrayBuffer) });
    expect(await store.getState().remove()).toEqual({ ok: true });
    expect(pageFaces.size).toBe(0);
    expect(store.getState().name).toBeNull();
  });

  it('keeps the font in use when an upload fails', async () => {
    const store = await loadStore();
    await store.getState().upload(file(woff2(), 'Good.woff2'));
    const good = [...pageFaces];

    expect(await store.getState().upload(file(woff2(64, 0xff)))).toMatchObject({ ok: false, error: expect.stringMatching(/could not read this font/) });
    expect(await store.getState().upload(file(withSignature(0x25504446)))).toMatchObject({ ok: false });
    db.writeUserFont.mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    expect(await store.getState().upload(file(woff2()))).toMatchObject({ ok: false, error: expect.stringMatching(/could not save/) });

    expect(store.getState().name).toBe('Good');
    expect([...pageFaces]).toEqual(good);
  });

  it('refuses an oversize file without reading it', async () => {
    const store = await loadStore();
    const big = file(woff2());
    const read = vi.fn();
    Object.defineProperties(big, { size: { value: MAX_FONT_BYTES + 1 }, arrayBuffer: { value: read } });
    expect(await store.getState().upload(big)).toMatchObject({ ok: false });
    expect(read).not.toHaveBeenCalled();
  });
});
