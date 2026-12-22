import { describe, it, expect } from 'vitest';
import { parse, stringify } from 'smol-toml';
import {
  MAX_CUSTOM_SCENES,
  MAX_SCENE_IMAGE_CHARS,
  configSchema,
  customSceneSchema,
  customScenesSchema,
  loginSceneSchema,
  sceneRefSchema,
} from '../schema';
import { applyOverridesDetailed, diffConfig } from '../layered';
import { mergeConfigLayers } from '../includes';

const solid = { type: 'solid', color: '#102030' };
const scene = (id: string, layers: unknown[] = [solid]) => ({ id, name: id, layers });
const picture = (chars: number) => ({ type: 'image', src: `data:image/png;base64,${'A'.repeat(chars - 22)}` });

const TOML = `
[layout]
backdrop = "custom:harbour"

[login]
scene = "custom:harbour"

[[scenes]]
id = "harbour"
name = "Harbour"

[[scenes.layers]]
type = "gradient"
colors = ["#0b1026", "#1d2b53"]

[[scenes.layers]]
type = "pattern"
pattern = "skyline"
color = "#05070f"
opacity = 0.9

[[scenes.layers]]
type = "particles"
kind = "rain"
color = "#9fc4ff"
`;

describe('scene references', () => {
  it('accept built-in ids and custom:<id>, and nothing else', () => {
    for (const ok of ['skyline', 'starfield', 'custom:harbour', 'custom:a_1-b']) expect(sceneRefSchema.safeParse(ok).success, ok).toBe(true);
    for (const bad of ['nope', 'custom:', 'custom:Has Space', 'custom:../x', 'custom:a"b', 'xcustom:a', 'image', 'custom:harbour\n']) {
      expect(sceneRefSchema.safeParse(bad).success, bad).toBe(false);
    }
    expect(loginSceneSchema.safeParse('image').success).toBe(true);
    expect(loginSceneSchema.safeParse('custom:harbour').success).toBe(true);
  });
});

describe('scene recipes', () => {
  it('fill in defaults, so a TOML recipe can be short', () => {
    const config = configSchema.parse(parse(TOML));
    expect(config.layout.backdrop).toBe('custom:harbour');
    expect(config.scenes?.[0].layers).toEqual([
      { type: 'gradient', shape: 'linear', colors: ['#0b1026', '#1d2b53'], angle: 180, x: 50, y: 50, opacity: 1 },
      { type: 'pattern', pattern: 'skyline', color: '#05070f', opacity: 0.9, scale: 1, speed: 0 },
      { type: 'particles', kind: 'rain', color: '#9fc4ff', opacity: 0.7, density: 20, size: 1, speed: 1 },
    ]);
  });

  it('survive a round trip through TOML', () => {
    const config = configSchema.parse(parse(TOML));
    expect(configSchema.parse(parse(stringify(JSON.parse(JSON.stringify(config)))))).toEqual(config);
  });

  it('refuse text that could reach CSS, SVG or HTML, and numbers out of bounds', () => {
    const bad = [
      { type: 'solid', color: 'red' },
      { type: 'solid', color: '#fff;background:url(//x)' },
      { type: 'solid', color: "#102030'/><script>" },
      { type: 'solid', color: '#102030', opacity: 2 },
      { type: 'gradient', colors: ['#102030'] },
      { type: 'gradient', colors: ['#102030', '#102030', '#102030', '#102030', '#102030'] },
      { type: 'gradient', colors: ['#102030', '#405060'], angle: '90deg); }' },
      { type: 'pattern', pattern: '<svg>', color: '#102030' },
      { type: 'pattern', pattern: 'grid', color: '#102030', scale: 100 },
      { type: 'particles', kind: 'stars', color: '#102030', density: 5000 },
      { type: 'particles', kind: 'stars', color: '#102030', speed: Infinity },
      { type: 'image', src: 'data:image/svg+xml;base64,PHN2Zz4=' },
      { type: 'image', src: 'javascript:alert(1)' },
      { type: 'html', html: '<b>' },
    ];
    for (const layer of bad) expect(customSceneSchema.safeParse(scene('a', [layer])).success, JSON.stringify(layer)).toBe(false);
  });

  it('drop unknown keys', () => {
    const parsed = customSceneSchema.parse({ ...scene('a', [{ ...solid, css: 'x' }]), script: 'x' });
    expect(parsed).toEqual({ id: 'a', name: 'a', layers: [{ ...solid, opacity: 1 }] });
  });

  it('limit layers and pictures', () => {
    expect(customSceneSchema.safeParse(scene('a', [])).success).toBe(false);
    expect(customSceneSchema.safeParse(scene('a', Array(8).fill(solid))).success).toBe(true);
    expect(customSceneSchema.safeParse(scene('a', Array(9).fill(solid))).success).toBe(false);
    expect(customSceneSchema.safeParse(scene('a', [picture(400), picture(400)])).success).toBe(false);
    expect(customSceneSchema.safeParse(scene('a', [picture(MAX_SCENE_IMAGE_CHARS)])).success).toBe(true);
    expect(customSceneSchema.safeParse(scene('a', [picture(MAX_SCENE_IMAGE_CHARS + 1)])).success).toBe(false);
  });

  it('limit the list, its ids and the pictures of all scenes together', () => {
    const many = Array.from({ length: MAX_CUSTOM_SCENES + 1 }, (_, i) => scene(`s${i}`));
    expect(customScenesSchema.safeParse(many.slice(1)).success).toBe(true);
    expect(customScenesSchema.safeParse(many).success).toBe(false);
    expect(customScenesSchema.safeParse([scene('a'), scene('a')]).success).toBe(false);
    const heavy = Array.from({ length: 5 }, (_, i) => scene(`p${i}`, [picture(MAX_SCENE_IMAGE_CHARS)]));
    expect(customScenesSchema.safeParse(heavy.slice(1)).success).toBe(true);
    expect(customScenesSchema.safeParse(heavy).success).toBe(false);
  });
});

describe('scenes in layered config', () => {
  const base = configSchema.parse({});

  it('are stored as an override and come back', () => {
    const mine = configSchema.parse(parse(TOML));
    const overrides = JSON.parse(JSON.stringify(diffConfig(base, mine)));
    expect(applyOverridesDetailed(base, overrides)).toEqual({ config: mine, dropped: [] });
  });

  it('lose only the scene that no longer validates', () => {
    const list = [scene('a'), scene('bad', [{ type: 'solid', color: 'url(x)' }]), scene('b'), scene('a')];
    const { config } = applyOverridesDetailed(base, { scenes: list, layout: { backdrop: 'custom:b' } });
    expect(config.scenes?.map((s) => s.id)).toEqual(['a', 'b']);
    expect(config.layout.backdrop).toBe('custom:b');
  });

  it('keep the first scenes when a saved list is too long', () => {
    const many = Array.from({ length: MAX_CUSTOM_SCENES + 3 }, (_, i) => scene(`s${i}`));
    expect(applyOverridesDetailed(base, { scenes: many }).config.scenes).toHaveLength(MAX_CUSTOM_SCENES);
  });

  it('merge by id across included files', () => {
    const merged = mergeConfigLayers({ scenes: [scene('a'), scene('b')] }, { scenes: [{ ...scene('b'), name: 'New b' }, scene('c')] });
    expect(configSchema.parse(merged).scenes?.map((s) => s.name)).toEqual(['a', 'New b', 'c']);
  });
});
