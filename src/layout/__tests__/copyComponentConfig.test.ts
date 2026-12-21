import { describe, it, expect, beforeEach } from 'vitest';
import { registerPanels } from '../panelRegistry';
import { compatibleConfigValues, listCopySources } from '../copyComponentConfig';
import type { ComponentConfigField, PanelDefinition, PanelLayout } from '../types';

const f = (extra: Partial<ComponentConfigField> & { key: string }): ComponentConfigField => ({
  label: extra.key,
  type: 'boolean',
  defaultValue: true,
  ...extra,
});

const def = (id: string, schema: ComponentConfigField[]): PanelDefinition =>
  ({ id, title: id, component: () => null, defaultLayout: { x: 0, y: 0, width: 400, height: 200 }, componentConfigSchema: schema }) as unknown as PanelDefinition;

describe('compatibleConfigValues', () => {
  it('copies only same-key same-type valid values', () => {
    const src = [f({ key: 'a' }), f({ key: 'b', type: 'number' }), f({ key: 'c', type: 'text' }), f({ key: 'only' })];
    const tgt = [
      f({ key: 'a' }),
      f({ key: 'b', type: 'number', max: 5 }),
      f({ key: 'c', type: 'select', options: [{ label: 'x', value: 'x' }] }),
      f({ key: 'new' }),
    ];
    const out = compatibleConfigValues({ a: false, b: 50, c: 'y', only: true }, src, tgt);
    expect(out).toEqual({ a: false, b: 5 });
  });

  it('rejects select values missing from target options', () => {
    const s = [f({ key: 'm', type: 'select', options: [{ label: 'a', value: 'a' }, { label: 'b', value: 'b' }] })];
    const t = [f({ key: 'm', type: 'select', options: [{ label: 'a', value: 'a' }] })];
    expect(compatibleConfigValues({ m: 'b' }, s, t)).toEqual({});
    expect(compatibleConfigValues({ m: 'a' }, s, t)).toEqual({ m: 'a' });
  });
});

describe('listCopySources', () => {
  const dash = def('gateways', [f({ key: 'showRtt' }), f({ key: 'limit', type: 'number', defaultValue: 10 })]);
  const mon = def('gateways', [f({ key: 'showRtt' }), f({ key: 'unrelated' })]);
  const other = def('stats', [f({ key: 'nothing' })]);

  beforeEach(() => {
    registerPanels('t-dash', [dash]);
    registerPanels('t-mon', [mon, other]);
  });

  it('lists compatible panels on other pages, excluding self and incompatible ones', () => {
    const layouts: Record<string, PanelLayout[]> = {
      't-mon': [{ id: 'gateways', componentConfig: { showRtt: false } } as unknown as PanelLayout],
    };
    const sources = listCopySources({ pageId: 't-dash', definition: dash }, layouts, undefined);
    const mine = sources.filter((s) => s.key.startsWith('t-'));
    const keys = mine.map((s) => s.key);
    expect(keys).toContain('t-mon:gateways');
    expect(keys).not.toContain('t-dash:gateways');
    expect(keys).not.toContain('t-mon:stats');
    expect(mine.find((s) => s.key === 't-mon:gateways')?.values).toEqual({ showRtt: false });
  });
});
