import { describe, it, expect, vi } from 'vitest';
import {
  MAX_INCLUDE_BYTES,
  MAX_INCLUDE_FILES,
  mergeConfigLayers,
  resolveIncludePath,
  resolveIncludes,
  type FetchText,
} from '../includes';

/** A fetchText over an in-memory file tree; unknown paths are missing (null). */
function files(tree: Record<string, string>) {
  return vi.fn<FetchText>(async (path) => (path in tree ? tree[path] : null));
}

const statuses = (report: { files: { path: string; status: string }[] }) =>
  report.files.map((f) => `${f.path}:${f.status}`);

describe('resolveIncludes', () => {
  it('merges a simple include and removes the include key', async () => {
    const fetchText = files({ 'config.d/theme.toml': '[theme]\nmode = "dark"\n' });
    const { merged, report } = await resolveIncludes(
      'include = ["config.d/theme.toml"]\n[layout]\npreset = "relaxed"\n',
      fetchText,
    );
    expect(merged).toEqual({ theme: { mode: 'dark' }, layout: { preset: 'relaxed' } });
    expect(merged).not.toHaveProperty('include');
    expect(statuses(report)).toEqual(['config.d/theme.toml:loaded']);
    expect(fetchText).toHaveBeenCalledWith('config.d/theme.toml');
  });

  it('accepts a single string include', async () => {
    const { merged } = await resolveIncludes('include = "a.toml"', files({ 'a.toml': 'x = 1' }));
    expect(merged).toEqual({ x: 1 });
  });

  it('reports no files when there is no include', async () => {
    const fetchText = files({});
    const { merged, report } = await resolveIncludes('[theme]\nmode = "dark"', fetchText);
    expect(merged).toEqual({ theme: { mode: 'dark' } });
    expect(report.files).toEqual([]);
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('resolves nested includes relative to the including file', async () => {
    const fetchText = files({
      'config.d/pages.toml': 'include = ["more/extra.toml"]\npages = "outer"\nshared = "pages"',
      'config.d/more/extra.toml': 'extra = true\nshared = "extra"',
    });
    const { merged, report } = await resolveIncludes('include = ["config.d/pages.toml"]', fetchText);
    // The including file wins over what it includes.
    expect(merged).toEqual({ pages: 'outer', extra: true, shared: 'pages' });
    expect(statuses(report)).toEqual(['config.d/pages.toml:loaded', 'config.d/more/extra.toml:loaded']);
  });

  it('skips a cycle with a message', async () => {
    const fetchText = files({
      'a.toml': 'include = ["b.toml"]\na = 1',
      'b.toml': 'include = ["a.toml", "config.toml"]\nb = 1',
    });
    const { merged, report } = await resolveIncludes('include = ["a.toml"]\nmain = 1', fetchText);
    expect(merged).toEqual({ a: 1, b: 1, main: 1 });
    expect(statuses(report)).toEqual(['a.toml:loaded', 'b.toml:loaded', 'a.toml:skipped', 'config.toml:skipped']);
    expect(report.files[2].message).toMatch(/cycle: config\.toml -> a\.toml -> b\.toml -> a\.toml/);
    expect(fetchText).toHaveBeenCalledTimes(2);
  });

  it('stops at nesting depth 3', async () => {
    const fetchText = files({
      'd1.toml': 'include = ["d2.toml"]\nd1 = 1',
      'd2.toml': 'include = ["d3.toml"]\nd2 = 1',
      'd3.toml': 'include = ["d4.toml"]\nd3 = 1',
      'd4.toml': 'd4 = 1',
    });
    const { merged, report } = await resolveIncludes('include = ["d1.toml"]', fetchText);
    expect(merged).toEqual({ d1: 1, d2: 1, d3: 1 });
    expect(report.files[3]).toMatchObject({ path: 'd4.toml', status: 'skipped' });
    expect(report.files[3].message).toMatch(/3 levels/);
    expect(fetchText).not.toHaveBeenCalledWith('d4.toml');
  });

  it('fetches at most 16 included files', async () => {
    const tree: Record<string, string> = {};
    const names = Array.from({ length: MAX_INCLUDE_FILES + 2 }, (_, i) => `f${i}.toml`);
    names.forEach((n, i) => (tree[n] = `k${i} = ${i}`));
    const fetchText = files(tree);
    const { merged, report } = await resolveIncludes(`include = ${JSON.stringify(names)}`, fetchText);
    expect(fetchText).toHaveBeenCalledTimes(MAX_INCLUDE_FILES);
    expect(Object.keys(merged)).toHaveLength(MAX_INCLUDE_FILES);
    expect(report.files.slice(-2).map((f) => f.status)).toEqual(['skipped', 'skipped']);
    expect(report.files.at(-1)?.message).toMatch(/more than 16/);
  });

  it.each([
    ['../x.toml', /parent folders/],
    ['config.d/../../x.toml', /parent folders/],
    ['https://evil.example/x.toml', /URLs/],
    ['//evil.example/x.toml', /URLs/],
    ['/abs.toml', /absolute/],
    ['a\\b.toml', /backslash/],
    ['x.txt', /\.toml/],
    ['C:/x.toml', /URLs/],
    ['a//b.toml', /empty folder/],
    ['a b.toml', /letters, digits/],
    ['%2e%2e/x.toml', /letters, digits/],
    ['', /empty/],
  ])('rejects %j without fetching it', async (path, message) => {
    const fetchText = files({});
    const { report } = await resolveIncludes(`include = [${JSON.stringify(path)}]`, fetchText);
    expect(report.files).toHaveLength(1);
    expect(report.files[0].status).toBe('skipped');
    expect(report.files[0].message).toMatch(message);
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('reports a non-string include entry', async () => {
    const { report } = await resolveIncludes('include = [1]', files({}));
    expect(report.files[0]).toMatchObject({ path: '1', status: 'skipped' });
  });

  it('merges arrays of objects by id and replaces other arrays', async () => {
    const fetchText = files({
      'pages.toml': [
        'tags = ["a", "b"]',
        '[[customPages]]',
        'id = "p1"',
        'title = "From include"',
        'icon = "Star"',
        '[[customPages]]',
        'id = "p2"',
        'title = "Second"',
        '[[dashboard.customWidgets]]',
        'id = "w1"',
        'title = "Widget"',
      ].join('\n'),
    });
    const main = [
      'include = ["pages.toml"]',
      'tags = ["c"]',
      '[[customPages]]',
      'id = "p1"',
      'title = "From main"',
      '[[customPages]]',
      'id = "p3"',
      'title = "Third"',
    ].join('\n');
    const { merged } = await resolveIncludes(main, fetchText);
    expect(merged.tags).toEqual(['c']);
    // Same id replaced whole (icon gone), order stable, new ids appended.
    expect(merged.customPages).toEqual([
      { id: 'p1', title: 'From main' },
      { id: 'p2', title: 'Second' },
      { id: 'p3', title: 'Third' },
    ]);
    expect(merged.dashboard).toEqual({ customWidgets: [{ id: 'w1', title: 'Widget' }] });
  });

  it('applies includes in listed order with the main file on top', async () => {
    const fetchText = files({
      'a.toml': '[theme]\nmode = "dark"\nscheme = "nord"\n[layout]\npreset = "relaxed"',
      'b.toml': '[theme]\nscheme = "dracula"',
    });
    const { merged } = await resolveIncludes('include = ["a.toml", "b.toml"]\n[layout]\npreset = "enterprise"', fetchText);
    expect(merged).toEqual({ theme: { mode: 'dark', scheme: 'dracula' }, layout: { preset: 'enterprise' } });
  });

  it('skips missing, unreadable, non-TOML and oversize includes and loads the rest', async () => {
    const fetchText = vi.fn<FetchText>(async (path) => {
      if (path === 'ok.toml') return 'ok = true';
      if (path === 'broken.toml') return 'this is [ not toml ===';
      if (path === 'big.toml') return `x = "${'a'.repeat(MAX_INCLUDE_BYTES)}"`;
      if (path === 'error.toml') throw new Error('HTTP 500');
      return null;
    });
    const { merged, report } = await resolveIncludes(
      'include = ["gone.toml", "error.toml", "broken.toml", "big.toml", "ok.toml"]',
      fetchText,
    );
    expect(merged).toEqual({ ok: true });
    expect(statuses(report)).toEqual([
      'gone.toml:missing',
      'error.toml:missing',
      'broken.toml:invalid',
      'big.toml:invalid',
      'ok.toml:loaded',
    ]);
    expect(report.files[1].message).toMatch(/HTTP 500/);
    expect(report.files[2].message).toMatch(/not valid TOML/);
    expect(report.files[3].message).toMatch(/256 KiB/);
  });

  it('throws when the main file is not TOML', async () => {
    await expect(resolveIncludes('this is [ not toml ===', files({}))).rejects.toThrow();
  });

  describe('validation fallback', () => {
    // Stand-in for configSchema: `bad` keys make the config invalid.
    const validate = (merged: Record<string, unknown>) => ('bad' in merged ? 'bad: not allowed' : null);

    it('drops only the offending include and keeps the others', async () => {
      const fetchText = files({ 'a.toml': 'a = 1', 'b.toml': 'bad = 1', 'c.toml': 'c = 1' });
      const { merged, report } = await resolveIncludes('include = ["a.toml", "b.toml", "c.toml"]', fetchText, {
        validate,
      });
      expect(merged).toEqual({ a: 1, c: 1 });
      expect(statuses(report)).toEqual(['a.toml:loaded', 'b.toml:invalid', 'c.toml:loaded']);
      expect(report.files[1].message).toMatch(/bad: not allowed/);
    });

    it('marks children of a dropped include as not applied', async () => {
      const fetchText = files({ 'a.toml': 'include = ["child.toml"]\nbad = 1', 'child.toml': 'child = 1', 'z.toml': 'z = 1' });
      const { merged, report } = await resolveIncludes('include = ["a.toml", "z.toml"]', fetchText, { validate });
      expect(merged).toEqual({ z: 1 });
      expect(statuses(report)).toEqual(['a.toml:invalid', 'child.toml:skipped', 'z.toml:loaded']);
      expect(report.files[1].message).toMatch(/a\.toml was dropped/);
    });

    it('returns the main file alone, includes not applied, when the main file is invalid', async () => {
      const fetchText = files({ 'a.toml': 'a = 1' });
      const { merged, report } = await resolveIncludes('include = ["a.toml"]\nbad = 1', fetchText, { validate });
      expect(merged).toEqual({ bad: 1 });
      expect(report.files[0]).toMatchObject({ path: 'a.toml', status: 'skipped' });
      expect(report.files[0].message).toMatch(/config\.toml itself is invalid/);
    });
  });

  it('ignores prototype-polluting keys in included files', async () => {
    const fetchText = files({
      'evil.toml': '"__proto__".polluted = true\n[constructor]\nprototype = 1\n[theme]\n"__proto__" = { polluted = true }\nmode = "dark"',
    });
    const { merged } = await resolveIncludes('include = ["evil.toml"]', fetchText);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(merged)).toEqual(['theme']);
    expect(merged.theme).toEqual({ mode: 'dark' });
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
  });
});

describe('mergeConfigLayers', () => {
  it('drops __proto__ from JSON-shaped input and does not mutate its inputs', () => {
    const base = { a: { list: [{ id: 1, v: 'x' }] } };
    const overlay = JSON.parse('{"__proto__": {"polluted": true}, "a": {"list": [{"id": 1, "v": "y"}]}}') as Record<
      string,
      unknown
    >;
    const merged = mergeConfigLayers(base, overlay);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(merged).toEqual({ a: { list: [{ id: 1, v: 'y' }] } });
    expect(base.a.list[0].v).toBe('x');
  });

  it('replaces arrays whose items are not all id objects', () => {
    expect(mergeConfigLayers({ l: [{ id: 'a' }, 'x'] }, { l: [{ id: 'b' }] })).toEqual({ l: [{ id: 'b' }] });
    expect(mergeConfigLayers({ l: [{ id: 'a' }] }, { l: [] })).toEqual({ l: [] });
  });
});

describe('resolveIncludePath', () => {
  it('resolves against the including file directory and drops "." segments', () => {
    expect(resolveIncludePath('config.toml', 'config.d/a.toml')).toEqual({ path: 'config.d/a.toml' });
    expect(resolveIncludePath('config.d/a.toml', './b.toml')).toEqual({ path: 'config.d/b.toml' });
    expect(resolveIncludePath('config.d/a.toml', 'sub/c.toml')).toEqual({ path: 'config.d/sub/c.toml' });
  });
});
