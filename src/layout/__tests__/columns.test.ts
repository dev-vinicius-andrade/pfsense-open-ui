import { describe, expect, it } from 'vitest';
import { computeDefaultLayout } from '../defaultLayouts';
import { resolvePanelWidth, resolvePanelX } from '../resolveWidth';
import type { PanelDefinition } from '../types';

const def = (id: string, width: number | string, y = 0): PanelDefinition =>
  ({ id, title: id, component: () => null, defaultLayout: { x: 0, y, width, height: 200 } }) as unknown as PanelDefinition;

describe('default column flow', () => {
  it('places two 50% panels side by side and wraps the next pair', () => {
    const layout = computeDefaultLayout('p', [def('a', '50%'), def('b', '50%'), def('c', '50%'), def('d', '100%')]);
    const [a, b, c, d] = layout.panels;
    expect(a.xPct).toBeUndefined();
    expect(b.xPct).toBe(50);
    expect(b.y).toBe(a.y);
    expect(c.y).toBeGreaterThan(a.y);
    expect(c.xPct).toBeUndefined();
    expect(d.y).toBeGreaterThan(c.y);
  });
});

describe('percent width and x', () => {
  it('leaves half a gap on each side of a split', () => {
    expect(resolvePanelWidth('50%', 1000)).toBe(492);
    expect(resolvePanelWidth('100%', 1000)).toBe(1000);
    expect(resolvePanelX(0, 50, 1000)).toBe(508);
    expect(resolvePanelX(120, undefined, 1000)).toBe(120);
  });
});
