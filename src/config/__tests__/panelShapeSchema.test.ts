import { describe, expect, it } from 'vitest';
import { stringify, parse } from 'smol-toml';
import { MAX_CUSTOM_SHAPES, customPanelShapeSchema } from '../panelShapeSchema';
import { configSchema } from '../schema';
import { mergeConfigLayers } from '../includes';
import { applyOverridesDetailed, diffConfig } from '../layered';

const shape = (id: string, extra: object = {}) => ({ id, name: id, ...extra });

describe('customPanelShapeSchema', () => {
  it('pulls numbers inside the bounds and fills in defaults', () => {
    const parsed = customPanelShapeSchema.parse(
      shape('a', { corners: { topLeft: { style: 'cut', size: 900 } }, edges: { top: { style: 'bite', depth: -4, width: 1e9, count: 99.6 }, left: { style: 'wave' } } }),
    );
    expect(parsed.corners?.topLeft).toEqual({ style: 'cut', size: 30 });
    expect(parsed.edges?.top).toEqual({ style: 'bite', depth: 2, width: 400, count: 12 });
    expect(parsed.edges?.left).toEqual({ style: 'wave', depth: 10, width: 48, count: 1 });
  });

  it('refuses unknown styles, bad ids, long names and text where a number belongs', () => {
    const bad = [
      shape('a', { corners: { topLeft: { style: 'url(x)', size: 4 } } }),
      shape('a', { corners: { topLeft: { style: 'cut', size: '4px' } } }),
      shape('a', { corners: { topLeft: { style: 'cut', size: Number.NaN } } }),
      shape('A b'),
      { id: 'a', name: 'x'.repeat(41) },
      { id: 'a', name: '   ' },
    ];
    for (const value of bad) expect(customPanelShapeSchema.safeParse(value).success, JSON.stringify(value)).toBe(false);
  });

  it('drops any CSS or SVG a shape tries to bring', () => {
    expect(customPanelShapeSchema.parse(shape('a', { clipPath: 'url(#x)', svg: '<svg/>' }))).toEqual({ id: 'a', name: 'a' });
  });
});

describe('shapes in the config', () => {
  it('accepts [[customShapes]] and a custom panelShape from TOML', () => {
    const config = configSchema.parse(
      parse(`
[layout]
panelShape = "custom:gem"

[[customShapes]]
id = "gem"
name = "Gem"
corners.topLeft = { style = "cut", size = 24 }
edges.bottom = { style = "wave", depth = 8, count = 3 }
`),
    );
    expect(config.layout.panelShape).toBe('custom:gem');
    expect(config.customShapes?.[0].edges?.bottom).toEqual({ style: 'wave', depth: 8, width: 48, count: 3 });
    // Round trip through TOML gives the same config.
    expect(configSchema.parse(parse(stringify(config)))).toEqual(config);
  });

  it('still refuses a panelShape that is neither built in nor custom:<id>', () => {
    for (const panelShape of ['blob', 'custom:', 'custom:Not Ok', 'polygon(0 0)'])
      expect(configSchema.safeParse({ layout: { panelShape } }).success, panelShape).toBe(false);
  });

  it('limits how many shapes a config holds', () => {
    const customShapes = Array.from({ length: MAX_CUSTOM_SHAPES + 1 }, (_, i) => shape(`s${i}`));
    expect(configSchema.safeParse({ customShapes }).success).toBe(false);
    expect(configSchema.safeParse({ customShapes: customShapes.slice(1) }).success).toBe(true);
  });

  it('merges shapes from includes by id', () => {
    const merged = mergeConfigLayers(
      { customShapes: [shape('a'), shape('b')] },
      { customShapes: [{ id: 'b', name: 'New B' }, shape('c')] },
    );
    expect(configSchema.parse(merged).customShapes?.map((s) => s.name)).toEqual(['a', 'New B', 'c']);
  });

  it('saves shapes as a user override, and drops only a broken one', () => {
    const base = configSchema.parse({});
    const user = configSchema.parse({ layout: { panelShape: 'custom:a' }, customShapes: [shape('a')] });
    const overrides = diffConfig(base, user);
    expect(applyOverridesDetailed(base, overrides)).toEqual({ config: user, dropped: [] });

    const broken = { ...overrides, customShapes: [{ id: 'BAD', name: '' }, shape('a')] };
    const result = applyOverridesDetailed(base, broken);
    expect(result.config.customShapes?.map((s) => s.id)).toEqual(['a']);
    expect(result.config.layout.panelShape).toBe('custom:a');
  });
});
