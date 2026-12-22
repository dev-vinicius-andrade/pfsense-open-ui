import { describe, it, expect, beforeEach } from 'vitest';
import { defaultConfig } from '@/config/defaults';
import { MAX_CUSTOM_SCENES, customSceneSchema, type CustomScene } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { exportPack } from '../packExport';
import { applyPack, parsePack } from '../packImport';
import { starterToToml } from '../starterToml';
import type { StarterDefinition, StarterPack } from '../starters/types';

const make = (id: string, name = id, color = '#101820'): CustomScene =>
  customSceneSchema.parse({ id, name, layers: [{ type: 'solid', color }, { type: 'particles', kind: 'snow', color: '#ffffff' }] });

const state = () => useConfigStore.getState().config;
const packWith = (extra: Partial<StarterPack>): StarterPack => ({ pack: { formatVersion: 1, name: 'P' }, layouts: {}, ...extra });

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: defaultConfig, config: defaultConfig });
});

describe('scenes in layout packs', () => {
  it('export and import again unchanged', () => {
    const scenes = [make('a'), make('b')];
    useConfigStore.setState({ config: { ...defaultConfig, scenes } });
    const parsed = parsePack(exportPack({ pageIds: [], includeTheme: false, sceneIds: ['a', 'b'], name: 'Two scenes' }));
    expect(parsed.error).toBeUndefined();
    expect(parsed.pack?.pack.name).toBe('Two scenes');
    expect(parsed.pack?.scenes).toEqual(scenes);
  });

  it('export only what is asked for, plus what the preferences use', () => {
    useConfigStore.setState({ config: { ...defaultConfig, scenes: [make('a'), make('b'), make('c')] } });
    const exported = (selection: Partial<Parameters<typeof exportPack>[0]>) =>
      parsePack(exportPack({ pageIds: [], includeTheme: false, ...selection })).pack?.scenes?.map((s) => s.id);
    expect(exported({})).toBeUndefined();
    expect(exported({ sceneIds: ['c'], preferences: { layout: { backdrop: 'custom:a' }, login: { scene: 'custom:b' } } })).toEqual(['a', 'b', 'c']);
  });

  it('travel in a starter file', () => {
    const pack = packWith({ scenes: [make('a')], preferences: { layout: { backdrop: 'custom:a' } } });
    const parsed = parsePack(starterToToml({ name: 'S', pack } as StarterDefinition));
    expect(parsed.pack?.scenes).toEqual(pack.scenes);
    expect(parsed.pack?.preferences?.layout?.backdrop).toBe('custom:a');
  });

  it.each(['merge', 'replace'] as const)('%s adds scenes by id, updates the same id and keeps yours', (mode) => {
    useConfigStore.setState({ config: { ...defaultConfig, scenes: [make('mine'), make('shared', 'Old')] } });
    const summary = applyPack(
      packWith({ scenes: [make('shared', 'New'), make('extra')], preferences: { layout: { backdrop: 'custom:extra' }, login: { scene: 'custom:shared' } } }),
      mode,
    );
    expect(summary.scenes).toBe(2);
    expect(state().scenes?.map((s) => s.name)).toEqual(['mine', 'New', 'extra']);
    expect(state().layout.backdrop).toBe('custom:extra');
    expect(state().login?.scene).toBe('custom:shared');
  });

  it('leave your scenes alone when a pack has none', () => {
    useConfigStore.setState({ config: { ...defaultConfig, scenes: [make('mine')] } });
    expect(applyPack(packWith({}), 'replace').scenes).toBeUndefined();
    expect(state().scenes).toEqual([make('mine')]);
  });

  it('leave out a scene that no longer fits', () => {
    const full = Array.from({ length: MAX_CUSTOM_SCENES }, (_, i) => make(`s${i}`));
    useConfigStore.setState({ config: { ...defaultConfig, scenes: full } });
    expect(applyPack(packWith({ scenes: [make('s0', 'Updated'), make('extra')] }), 'merge').scenes).toBe(1);
    expect(state().scenes).toHaveLength(MAX_CUSTOM_SCENES);
    expect(state().scenes?.[0].name).toBe('Updated');
  });

  it('are refused as a whole when one is not valid', () => {
    const text = '[pack]\nformatVersion = 1\nname = "x"\n[layouts]\n[[scenes]]\nid = "a"\nname = "A"\n[[scenes.layers]]\ntype = "solid"\ncolor = "url(https://x)"\n';
    const parsed = parsePack(text);
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('scenes.0.layers.0.color');
  });
});
