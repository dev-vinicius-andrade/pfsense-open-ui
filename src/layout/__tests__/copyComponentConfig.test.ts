import { describe, it, expect, beforeEach } from 'vitest';
import { registerPanels } from '../panelRegistry';
import { compatibleConfigValues, listCopySources } from '../copyComponentConfig';
import { savePageLayout } from '../layoutStorage';
import type { ComponentConfigField, PanelDefinition } from '../types';

const f = (extra: Partial<ComponentConfigField> & { key: string }): ComponentConfigField =>
  ({ label: extra.key, type: 'boolean', defaultValue: true, ...extra }) as ComponentConfigField;

const def = (id: string, schema: ComponentConfigField[]): PanelDefinition =>
  ({
    id,
    title: id,
    component: () => null,
    defaultLayout: { x: 0, y: 0, width: 100, height: 100 },
    category: 't',
    componentConfigSchema: schema,
  }) as unknown as PanelDefinition;

describe('compatibleConfigValues', () => {
  it('copies only same-key same-type values valid for the target', () => {
    const src = [
      f({ key: 'a' }),
      f({ key: 'b', type: 'number', defaultValue: 1 }),
      f({ key: 'c', type: 'select', defaultValue: 'x' }),
      f({ key: 'd', type: 'text', defaultValue: '' }),
      f({ key: 'e' }),
    ];
    const tgt = [
      f({ key: 'a' }),
      f({ key: 'b', type: 'number', defaultValue: 1, min: 0, max: 10 }),
      f({ key: 'c', type: 'select', defaultValue: 'x', options: [{ label: 'x', value: 'x' }] }),
      f({ key: 'd', type: 'boolean' }), // type mismatch
      f({ key: 'z' }), // not in source
    ];
    const out = compatibleConfigValues({ a: false, b: 99, c: 'bad', d: 'hi', e: true }, src, tgt);
    expect(out).toEqual({ a: false, b: 10 });
  });
});

describe('listCopySources', () => {
  beforeEach(() => localStorage.clear());

  it('lists other panels, same page first, using stored overrides', () => {
    const schema = [f({ key: 'showRtt' })];
    const a = def('a', schema);
    const b = def('b', schema);
    const c = def('c', [f({ key: 'unrelated' })]);
    registerPanels('t-p1', [a, b, c]);
    registerPanels('t-p2', [def('a2', schema)]);
    savePageLayout({
      pageId: 't-p1',
      version: 2,
      canvasWidth: 1,
      canvasHeight: 1,
      snapGridSize: 16,
      updatedAt: 0,
      panels: [{ id: 'b', x: 0, y: 0, width: 1, height: 1, visible: true, componentConfig: { showRtt: false } }],
    });
    const out = listCopySources('t-p1', a, undefined);
    const mine = out.filter((s) => s.key.startsWith('t-p1:'));
    expect(mine.map((s) => s.key)).toEqual(['t-p1:b']);
    expect(mine[0].values).toEqual({ showRtt: false });
    expect(out.some((s) => s.key === 't-p2:a2')).toBe(true);
    expect(out[0].pageId).toBe('t-p1');
  });
});
