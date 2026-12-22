import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getConfigLoadReport, loadConfig } from '../loader';
import { defaultConfig } from '../defaults';
import { configSchema } from '../schema';

function mockFetch(body: string | null, ok = true) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok,
      status: ok ? 200 : 404,
      text: async () => body ?? '',
    })),
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadConfig', () => {
  it('returns defaults when fetch fails (404)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch(null, false);
    expect(await loadConfig()).toEqual(defaultConfig);
    expect(warn).toHaveBeenCalled();
  });

  it('parses valid TOML and applies schema defaults', async () => {
    mockFetch(`
[theme]
mode = "dark"

[layout]
preset = "enterprise"

[[dashboard.widgets]]
id = "system-stats"
order = 1
`);
    const config = await loadConfig();
    expect(config.theme.mode).toBe('dark');
    expect(config.theme.scheme).toBe('default-teal'); // schema default applied
    expect(config.layout.preset).toBe('enterprise');
    expect(config.layout.tabOrientation).toBe('top');
    // The retired dashboard.widgets list is accepted and dropped, not rejected.
    expect(config.dashboard).not.toHaveProperty('widgets');
    expect(config.defaults.landingPage).toBe('/dashboard');
  });

  it('accepts a valid custom template widget via discriminated union', async () => {
    mockFetch(`
[[dashboard.customWidgets]]
id = "cpu"
type = "template"
title = "CPU"
template = "<b>cpu</b>"
refreshInterval = 10
`);
    const config = await loadConfig();
    expect(config.dashboard.customWidgets?.[0]).toMatchObject({ id: 'cpu', type: 'template' });
  });

  it('falls back to defaults on corrupt TOML', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch('this is [ not toml ===');
    expect(await loadConfig()).toEqual(defaultConfig);
    expect(error).toHaveBeenCalled();
  });

  it('falls back to defaults when Zod validation fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(`
[theme]
mode = "purple"
`);
    expect(await loadConfig()).toEqual(defaultConfig);
    expect(error).toHaveBeenCalled();
  });
});

/** Serves `tree` by URL path (BASE_URL is "/" under Vitest); anything else is a 404. */
function mockFetchTree(tree: Record<string, string>) {
  const fetchMock = vi.fn(async (url: string) => {
    const body = tree[url];
    return { ok: body !== undefined, status: body !== undefined ? 200 : 404, text: async () => body ?? '' };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('loadConfig with include', () => {
  it('merges included files under the main file and reports them', async () => {
    const fetchMock = mockFetchTree({
      '/config.toml': 'include = ["config.d/theme.toml", "config.d/pages.toml"]\n[theme]\nscheme = "nord"\n',
      '/config.d/theme.toml': '[theme]\nmode = "dark"\nscheme = "dracula"\n',
      '/config.d/pages.toml': '[[customPages]]\nid = "ops"\ntitle = "Ops"\n',
    });
    const config = await loadConfig();
    expect(config.theme.mode).toBe('dark');
    expect(config.theme.scheme).toBe('nord'); // main file wins
    expect(config.customPages?.map((p) => p.id)).toEqual(['ops']);
    expect(config).not.toHaveProperty('include');
    expect(getConfigLoadReport().files).toEqual([
      { path: 'config.d/theme.toml', status: 'loaded' },
      { path: 'config.d/pages.toml', status: 'loaded' },
    ]);
    expect(fetchMock).toHaveBeenCalledWith('/config.d/theme.toml', expect.anything());
  });

  it('drops an include that makes the config invalid and keeps the rest', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetchTree({
      '/config.toml': 'include = ["good.toml", "bad.toml", "gone.toml"]\n',
      '/good.toml': '[layout]\npreset = "relaxed"\n',
      '/bad.toml': '[theme]\nmode = "purple"\n',
    });
    const config = await loadConfig();
    expect(config.layout.preset).toBe('relaxed');
    expect(config.theme.mode).toBe(defaultConfig.theme.mode);
    expect(getConfigLoadReport().files.map((f) => f.status)).toEqual(['loaded', 'invalid', 'missing']);
    expect(getConfigLoadReport().files[1].message).toMatch(/theme\.mode/);
    expect(warn).toHaveBeenCalled();
  });

  it('treats an HTML fallback page as a missing include', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetchTree({
      '/config.toml': 'include = "config.d/x.toml"\n[theme]\nmode = "dark"\n',
      '/config.d/x.toml': '<!doctype html><html><body>app</body></html>',
    });
    const config = await loadConfig();
    expect(config.theme.mode).toBe('dark');
    expect(getConfigLoadReport().files).toEqual([{ path: 'config.d/x.toml', status: 'missing', message: 'file not found' }]);
  });

  it('keeps the defaults when the main file is invalid, whatever it includes', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetchTree({
      '/config.toml': 'include = ["a.toml"]\n[theme]\nmode = "purple"\n',
      '/a.toml': '[layout]\npreset = "relaxed"\n',
    });
    expect(await loadConfig()).toEqual(defaultConfig);
    expect(error).toHaveBeenCalled();
    expect(getConfigLoadReport().files[0]).toMatchObject({ path: 'a.toml', status: 'skipped' });
  });

  it('clears the report when the config has no include', async () => {
    mockFetchTree({ '/config.toml': 'include = ["a.toml"]\n', '/a.toml': 'x = 1\n' });
    await loadConfig();
    expect(getConfigLoadReport().files).toHaveLength(1);
    mockFetchTree({ '/config.toml': '[theme]\nmode = "dark"\n' });
    await loadConfig();
    expect(getConfigLoadReport().files).toEqual([]);
  });
});

describe('configSchema', () => {
  it('validates layouts record when present', () => {
    const parsed = configSchema.parse({
      layouts: {
        home: {
          pageId: 'home',
          panels: [{ id: 'a', x: 0, y: 0, width: 100, height: 50 }],
        },
      },
    });
    const layout = parsed.layouts?.home;
    expect(layout?.version).toBe(2);
    expect(layout?.canvasWidth).toBe(1200);
    expect(layout?.panels[0].visible).toBe(true);
  });

  it('rejects invalid layouts', () => {
    expect(() =>
      configSchema.parse({
        layouts: { home: { pageId: 'home', panels: [{ id: 'a' }] } },
      }),
    ).toThrow();
  });
});
