import { beforeEach, describe, expect, it } from 'vitest';
import { defaultConfig } from '@/config/defaults';
import { MAX_CUSTOM_SHAPES, MAX_SHAPES_PER_PACK, customPanelShapeSchema } from '@/config/panelShapeSchema';
import { configSchema } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { exportPack } from '../packExport';
import { applyPack, parsePack } from '../packImport';
import { starterToToml } from '../starterToml';
import { STARTERS } from '../starters';

const shape = (id: string, name = id) =>
  customPanelShapeSchema.parse({ id, name, corners: { topLeft: { style: 'scoop', size: 14 } }, edges: { right: { style: 'point', depth: 12 } } });
const config = () => useConfigStore.getState().config;
const setConfig = (patch: object) => useConfigStore.setState({ config: { ...defaultConfig, ...patch }, baseConfig: defaultConfig });
const pack = (extra: object) => ({ pack: { formatVersion: 1, name: 'P' }, layouts: {}, ...extra });

beforeEach(() => {
  localStorage.clear();
  setConfig({});
});

describe('panel shapes in packs', () => {
  it('exports the shapes and the one in use, and imports them back', () => {
    const gem = shape('gem', 'Gem');
    setConfig({ customShapes: [gem], layout: { ...defaultConfig.layout, panelShape: 'custom:gem' } });
    const text = exportPack({ pageIds: [], includeTheme: false, includeShapes: true });
    setConfig({});

    const parsed = parsePack(text);
    expect(parsed.error).toBeUndefined();
    const summary = applyPack(parsed.pack!, 'merge');
    expect(summary.shapes).toBe(1);
    expect(summary.preferencesApplied).toContain('layout.panelShape');
    expect(config().customShapes).toEqual([gem]);
    expect(config().layout.panelShape).toBe('custom:gem');
  });

  it('leaves shapes out of an export unless asked', () => {
    setConfig({ customShapes: [shape('gem')] });
    expect(exportPack({ pageIds: [], includeTheme: false })).not.toContain('customShapes');
  });

  it('puts the shape in use in the pack even with more shapes than a pack holds', () => {
    const shapes = Array.from({ length: MAX_SHAPES_PER_PACK + 3 }, (_, i) => shape(`s${i}`));
    const last = shapes.at(-1)!;
    setConfig({ customShapes: shapes, layout: { ...defaultConfig.layout, panelShape: `custom:${last.id}` } });
    const parsed = parsePack(exportPack({ pageIds: [], includeTheme: false, includeShapes: true }));
    expect(parsed.pack?.customShapes).toHaveLength(MAX_SHAPES_PER_PACK);
    expect(parsed.pack?.customShapes?.[0].id).toBe(last.id);
  });

  it.each(['merge', 'replace'] as const)('%s adds by id: same id updated, your others kept', (mode) => {
    setConfig({ customShapes: [shape('mine'), shape('gem', 'Old')] });
    applyPack(pack({ customShapes: [shape('gem', 'New'), shape('extra')] }), mode);
    expect(config().customShapes?.map((s) => s.name)).toEqual(['mine', 'New', 'extra']);
  });

  it.each(['merge', 'replace'] as const)('%s with no shapes in the pack changes none', (mode) => {
    setConfig({ customShapes: [shape('mine')] });
    applyPack(pack({}), mode);
    expect(config().customShapes?.map((s) => s.id)).toEqual(['mine']);
  });

  it('stays under the limit, so the config still loads', () => {
    setConfig({ customShapes: Array.from({ length: MAX_CUSTOM_SHAPES }, (_, i) => shape(`s${i}`)) });
    applyPack(pack({ customShapes: [shape('s0', 'Updated'), shape('extra')] }), 'merge');
    expect(config().customShapes).toHaveLength(MAX_CUSTOM_SHAPES);
    expect(config().customShapes?.[0].name).toBe('Updated');
    expect(configSchema.safeParse(config()).success).toBe(true);
  });

  it('refuses a pack with too many shapes or a shape that is not data', () => {
    const many = Array.from({ length: MAX_SHAPES_PER_PACK + 1 }, (_, i) => `[[customShapes]]\nid = "s${i}"\nname = "S"\n`).join('');
    const head = '[pack]\nformatVersion = 1\nname = "P"\n[layouts]\n';
    expect(parsePack(head + many).ok).toBe(false);
    expect(parsePack(`${head}[[customShapes]]\nid = "x"\nname = "X"\ncorners.topLeft = "polygon(0 0)"\n`).ok).toBe(false);
  });

  it('writes a starter with shapes to TOML and back', () => {
    const starter = { ...STARTERS[0], pack: { ...STARTERS[0].pack, customShapes: [shape('gem')] } };
    expect(parsePack(starterToToml(starter)).pack?.customShapes).toEqual([shape('gem')]);
  });
});
