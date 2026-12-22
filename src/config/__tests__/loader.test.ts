import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadConfig } from '../loader';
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
