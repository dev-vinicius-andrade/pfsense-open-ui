import { describe, it, expect, beforeEach, vi } from 'vitest';
import { validatePack, checkPackSizeLimit } from '../packSchema';
import { parsePack, applyPack } from '../packImport';
import { exportPack } from '../packExport';
import { validatePackPath } from '../galleryClient';
import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { useConfigStore } from '@/stores/configStore';

// Mock localStorage for pack export/import tests
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
    get length() { return Object.keys(store).length; },
    key: (index: number) => Object.keys(store)[index] ?? null,
  };
})();

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

describe('packSchema validation', () => {
  const validPack = {
    pack: { formatVersion: PACK_FORMAT_VERSION, name: 'Test Pack' },
    layouts: {
      dashboard: {
        pageId: 'dashboard',
        version: 2,
        canvasWidth: 1200,
        canvasHeight: 800,
        snapGridSize: 16,
        panels: [
          { id: 'system-stats', x: 0, y: 0, width: 580, height: 300, visible: true },
        ],
      },
    },
  };

  it('accepts a valid pack', () => {
    const result = validatePack(validPack);
    expect(result.ok).toBe(true);
    expect(result.pack).toBeDefined();
  });

  it('rejects wrong formatVersion', () => {
    const bad = { ...validPack, pack: { ...validPack.pack, formatVersion: 99 } };
    const result = validatePack(bad);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Unsupported pack format version');
  });

  it('rejects missing formatVersion', () => {
    const bad = { ...validPack, pack: { name: 'No Version' } };
    const result = validatePack(bad);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('formatVersion');
  });

  it('rejects non-object data', () => {
    expect(validatePack(null).ok).toBe(false);
    expect(validatePack('string').ok).toBe(false);
    expect(validatePack(42).ok).toBe(false);
  });

  it('rejects pack with invalid panel layout', () => {
    const bad = {
      ...validPack,
      layouts: {
        dashboard: {
          pageId: 'dashboard',
          version: 2,
          canvasWidth: 1200,
          canvasHeight: 800,
          snapGridSize: 16,
          panels: [{ id: 'bad-panel' }], // missing required fields
        },
      },
    };
    const result = validatePack(bad);
    expect(result.ok).toBe(false);
  });
});

describe('checkPackSizeLimit', () => {
  it('accepts text under 512 KB', () => {
    const small = 'x'.repeat(100);
    expect(checkPackSizeLimit(small).ok).toBe(true);
  });

  it('rejects text over 512 KB', () => {
    const large = 'x'.repeat(513 * 1024);
    const result = checkPackSizeLimit(large);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('exceeds size limit');
  });
});

describe('exportPack / parsePack round-trip', () => {
  beforeEach(() => {
    localStorageMock.clear();
    // Seed a layout in localStorage
    localStorageMock.setItem(
      'pfsense-layout-dashboard',
      JSON.stringify({
        pageId: 'dashboard',
        version: 2,
        canvasWidth: 1200,
        canvasHeight: 800,
        snapGridSize: 16,
        panels: [
          { id: 'system-stats', x: 0, y: 0, width: 580, height: 300, visible: true },
        ],
      }),
    );
  });

  it('exports valid TOML that parsePack accepts', () => {
    const toml = exportPack({ pageIds: ['dashboard'], includeTheme: false });
    expect(toml).toBeTruthy();

    const result = parsePack(toml);
    expect(result.ok).toBe(true);
    expect(result.pack?.layouts.dashboard).toBeDefined();
    expect(result.pack?.layouts.dashboard.panels.length).toBe(1);
  });

  it('round-trips theme when included', () => {
    const toml = exportPack({ pageIds: ['dashboard'], includeTheme: true });
    const result = parsePack(toml);
    expect(result.ok).toBe(true);
    expect(result.pack?.theme).toBeDefined();
  });

  it('handles empty selection gracefully', () => {
    const toml = exportPack({ pageIds: [], includeTheme: false });
    const result = parsePack(toml);
    expect(result.ok).toBe(true);
    expect(Object.keys(result.pack!.layouts).length).toBe(0);
  });
});

describe('parsePack error handling', () => {
  it('rejects invalid TOML', () => {
    const result = parsePack('this is not valid toml {{{{');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Invalid TOML');
  });

  it('rejects oversized pack', () => {
    const large = 'x'.repeat(513 * 1024);
    const result = parsePack(large);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('exceeds size limit');
  });

  it('rejects wrong format version', () => {
    const toml = `[pack]\nformatVersion = 99\nname = "Bad"\n\n[layouts]`;
    const result = parsePack(toml);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Unsupported pack format version');
  });
});

describe('applyPack merge vs replace', () => {
  beforeEach(() => {
    localStorageMock.clear();
    useConfigStore.setState({ config: useConfigStore.getState().config });
  });

  const testPack = {
    pack: { formatVersion: PACK_FORMAT_VERSION, name: 'Test' },
    layouts: {
      dashboard: {
        pageId: 'dashboard',
        version: 2,
        canvasWidth: 1200,
        canvasHeight: 800,
        snapGridSize: 16,
        panels: [{ id: 'panel-a', x: 0, y: 0, width: 400, height: 200, visible: true }],
      },
    },
    customPages: [{ id: 'my-page', title: 'My Page', icon: 'Dashboard' }],
  };

  it('replace mode clears existing and writes pack layouts', () => {
    localStorageMock.setItem('pfsense-layout-firewall', JSON.stringify({ pageId: 'firewall' }));

    applyPack(testPack as any, 'replace');

    expect(localStorageMock.getItem('pfsense-layout-dashboard')).toBeTruthy();
    expect(localStorageMock.getItem('pfsense-layout-firewall')).toBeNull();
  });

  it('merge mode preserves existing layouts', () => {
    localStorageMock.setItem('pfsense-layout-firewall', JSON.stringify({ pageId: 'firewall' }));

    applyPack(testPack as any, 'merge');

    expect(localStorageMock.getItem('pfsense-layout-dashboard')).toBeTruthy();
    expect(localStorageMock.getItem('pfsense-layout-firewall')).toBeTruthy();
  });

  it('merge mode does not overwrite existing layout keys', () => {
    const existingLayout = { pageId: 'dashboard', version: 2, canvasWidth: 999, canvasHeight: 999, snapGridSize: 16, panels: [] };
    localStorageMock.setItem('pfsense-layout-dashboard', JSON.stringify(existingLayout));

    applyPack(testPack as any, 'merge');

    const stored = JSON.parse(localStorageMock.getItem('pfsense-layout-dashboard')!);
    expect(stored.canvasWidth).toBe(999); // original preserved
  });

  it('merge mode adds new custom pages without removing existing', () => {
    useConfigStore.setState((state) => ({
      config: {
        ...state.config,
        customPages: [{ id: 'existing-page', title: 'Existing', icon: 'Dashboard' }],
      },
    }));

    applyPack(testPack as any, 'merge');

    const pages = useConfigStore.getState().config.customPages ?? [];
    expect(pages.find((p) => p.id === 'existing-page')).toBeDefined();
    expect(pages.find((p) => p.id === 'my-page')).toBeDefined();
  });

  it('keeps slug and placement through a pack, renaming a colliding URL on merge', () => {
    useConfigStore.setState((state) => ({
      config: {
        ...state.config,
        customPages: [{ id: 'mine', title: 'Mine', icon: 'Dashboard', slug: 'tunnels' }],
      },
    }));
    const text = `
[pack]
formatVersion = ${PACK_FORMAT_VERSION}
name = "Slugs"

[layouts]

[[customPages]]
id = "vpn-page"
title = "Tunnels"
icon = "Shield"
slug = "tunnels"
parent = "vpn"

[[customPages]]
id = "legacy"
title = "Legacy"
icon = "Dashboard"
`;
    const parsed = parsePack(text);
    expect(parsed.ok).toBe(true);
    applyPack(parsed.pack!, 'merge');
    const pages = useConfigStore.getState().config.customPages ?? [];
    expect(pages).toEqual([
      { id: 'mine', title: 'Mine', icon: 'Dashboard', slug: 'tunnels' },
      { id: 'vpn-page', title: 'Tunnels', icon: 'Shield', slug: 'tunnels-2', parent: 'vpn' },
      { id: 'legacy', title: 'Legacy', icon: 'Dashboard' },
    ]);
  });

  it('rejects a pack page with an invalid slug or unsupported placement', () => {
    const base = `[pack]\nformatVersion = ${PACK_FORMAT_VERSION}\nname = "Bad"\n\n[layouts]\n\n[[customPages]]\nid = "x"\ntitle = "X"\nicon = "Dashboard"\n`;
    expect(parsePack(`${base}slug = "Not Valid"\n`).ok).toBe(false);
    expect(parsePack(`${base}parent = "nat"\n`).ok).toBe(false);
  });

  it('replace mode replaces custom pages entirely', () => {
    useConfigStore.setState((state) => ({
      config: {
        ...state.config,
        customPages: [{ id: 'old-page', title: 'Old', icon: 'Dashboard' }],
      },
    }));

    applyPack(testPack as any, 'replace');

    const pages = useConfigStore.getState().config.customPages ?? [];
    expect(pages.find((p) => p.id === 'old-page')).toBeUndefined();
    expect(pages.find((p) => p.id === 'my-page')).toBeDefined();
  });
});

describe('galleryClient path validation', () => {
  it('accepts valid relative .toml paths', () => {
    expect(validatePackPath('packs/my-pack.toml').ok).toBe(true);
    expect(validatePackPath('community/user-pack.toml').ok).toBe(true);
    expect(validatePackPath('simple.toml').ok).toBe(true);
  });

  it('rejects path traversal', () => {
    expect(validatePackPath('../etc/passwd.toml').ok).toBe(false);
    expect(validatePackPath('packs/../../../etc.toml').ok).toBe(false);
    expect(validatePackPath('..%2F..%2Fetc.toml').ok).toBe(false);
  });

  it('rejects absolute URLs', () => {
    expect(validatePackPath('https://evil.com/pack.toml').ok).toBe(false);
    expect(validatePackPath('http://evil.com/pack.toml').ok).toBe(false);
    expect(validatePackPath('//evil.com/pack.toml').ok).toBe(false);
  });

  it('rejects non-.toml extensions', () => {
    expect(validatePackPath('packs/malware.json').ok).toBe(false);
    expect(validatePackPath('packs/script.js').ok).toBe(false);
    expect(validatePackPath('packs/no-extension').ok).toBe(false);
  });

  it('rejects absolute paths', () => {
    expect(validatePackPath('/etc/passwd.toml').ok).toBe(false);
  });

  it('rejects empty or invalid characters', () => {
    expect(validatePackPath('').ok).toBe(false);
    expect(validatePackPath('packs/my pack.toml').ok).toBe(false);
    expect(validatePackPath('packs/<script>.toml').ok).toBe(false);
  });
});

describe('galleryClient error handling', () => {
  it('fetchGalleryIndex returns offline error on network failure', async () => {
    const { fetchGalleryIndex } = await import('../galleryClient');
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

    const result = await fetchGalleryIndex();
    expect(result.ok).toBe(false);
    expect(result.errorType).toBe('offline');

    globalThis.fetch = originalFetch;
  });

  it('fetchGalleryIndex returns malformed-index on bad JSON', async () => {
    const { fetchGalleryIndex } = await import('../galleryClient');
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => 'not json',
    });

    const result = await fetchGalleryIndex();
    expect(result.ok).toBe(false);
    expect(result.errorType).toBe('malformed-index');

    globalThis.fetch = originalFetch;
  });

  it('fetchGalleryIndex returns malformed-index on missing packs array', async () => {
    const { fetchGalleryIndex } = await import('../galleryClient');
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ formatVersion: 1 }),
    });

    const result = await fetchGalleryIndex();
    expect(result.ok).toBe(false);
    expect(result.errorType).toBe('malformed-index');

    globalThis.fetch = originalFetch;
  });

  it('fetchGalleryPack rejects invalid path before fetching', async () => {
    const { fetchGalleryPack } = await import('../galleryClient');
    const result = await fetchGalleryPack('../evil.toml');
    expect(result.ok).toBe(false);
    expect(result.errorType).toBe('invalid-pack');
  });

  it('fetchGalleryPack returns timeout on abort', async () => {
    const { fetchGalleryPack } = await import('../galleryClient');
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('The operation was aborted'));

    const result = await fetchGalleryPack('packs/test.toml');
    expect(result.ok).toBe(false);
    expect(result.errorType).toBe('timeout');

    globalThis.fetch = originalFetch;
  });
});