import { describe, it, expect } from 'vitest';
import { movePanel, orderPanels, reflowPanels, setPanelVisible } from '../panelOrder';
import { computeDefaultLayout } from '../defaultLayouts';
import type { PageLayout, PanelDefinition } from '../types';

const def = (id: string, width: number | string, height = 200): PanelDefinition => ({
  id,
  title: id,
  description: '',
  component: null as unknown as PanelDefinition['component'],
  defaultLayout: { x: 0, y: 0, width, height },
  category: 'test',
});

// Same shape as the dashboard: full-width banner, two rows of half-width pairs, full-width footer.
const DEFS = [
  def('health', '100%', 80),
  def('stats', '50%'),
  def('version', '50%'),
  def('gateways', '50%'),
  def('interfaces', '50%'),
  def('services', '100%'),
];
const ids = (layout: PageLayout) => orderPanels(layout, DEFS).map((p) => p.id);
const byId = (layout: PageLayout, id: string) => layout.panels.find((p) => p.id === id)!;

describe('orderPanels', () => {
  it('reads the default layout in registration order', () => {
    expect(ids(computeDefaultLayout('t', DEFS))).toEqual(DEFS.map((d) => d.id));
  });

  it('adds registered panels missing from the layout and drops unknown ones', () => {
    const layout = computeDefaultLayout('t', DEFS);
    layout.panels = [...layout.panels.filter((p) => p.id !== 'services'), { ...layout.panels[0], id: 'gone' }];
    expect(ids(layout)).toContain('services');
    expect(ids(layout)).not.toContain('gone');
  });
});

describe('movePanel', () => {
  it('swaps a panel with its neighbour and keeps half-width panels side by side', () => {
    const moved = movePanel(computeDefaultLayout('t', DEFS), DEFS, 'version', -1);
    expect(ids(moved)).toEqual(['health', 'version', 'stats', 'gateways', 'interfaces', 'services']);
    expect(byId(moved, 'version')).toMatchObject({ x: 0, y: 96 });
    expect(byId(moved, 'version').xPct).toBeUndefined();
    expect(byId(moved, 'stats')).toMatchObject({ y: 96, xPct: 50 });
  });

  it('reflows rows when a full-width panel moves between half-width ones', () => {
    const moved = movePanel(computeDefaultLayout('t', DEFS), DEFS, 'health', 1);
    expect(ids(moved)).toEqual(['stats', 'health', 'version', 'gateways', 'interfaces', 'services']);
    // stats alone on row 1, health on row 2, version + gateways share row 3: nothing overlaps.
    expect(byId(moved, 'stats').y).toBe(0);
    expect(byId(moved, 'health').y).toBe(216);
    expect(byId(moved, 'version').y).toBe(312);
    expect(byId(moved, 'gateways')).toMatchObject({ y: 312, xPct: 50 });
  });

  it('ignores moves past either end', () => {
    const layout = computeDefaultLayout('t', DEFS);
    expect(movePanel(layout, DEFS, 'health', -1)).toBe(layout);
    expect(movePanel(layout, DEFS, 'services', 1)).toBe(layout);
    expect(movePanel(layout, DEFS, 'nope', 1)).toBe(layout);
  });
});

describe('setPanelVisible', () => {
  it('hides a panel, closes the gap and keeps its place in the order', () => {
    const hidden = setPanelVisible(computeDefaultLayout('t', DEFS), DEFS, 'stats', false);
    expect(byId(hidden, 'stats').visible).toBe(false);
    expect(ids(hidden)).toEqual(DEFS.map((d) => d.id));
    // version moves into the first column of the row stats left.
    expect(byId(hidden, 'version')).toMatchObject({ x: 0, y: 96 });
    expect(byId(hidden, 'version').xPct).toBeUndefined();
  });

  it('shows it again in the same slot', () => {
    const layout = computeDefaultLayout('t', DEFS);
    const back = setPanelVisible(setPanelVisible(layout, DEFS, 'stats', false), DEFS, 'stats', true);
    for (const d of DEFS) {
      expect({ ...byId(back, d.id), visible: true }).toMatchObject({ x: byId(layout, d.id).x, y: byId(layout, d.id).y });
    }
    expect(byId(back, 'stats').visible).toBe(true);
  });

  it('keeps a hidden panel in place while others move around it', () => {
    let layout = setPanelVisible(computeDefaultLayout('t', DEFS), DEFS, 'gateways', false);
    layout = movePanel(layout, DEFS, 'interfaces', -1);
    expect(ids(layout)).toEqual(['health', 'stats', 'version', 'interfaces', 'gateways', 'services']);
  });
});

describe('reflowPanels', () => {
  it('flows pixel-width panels left to right and wraps', () => {
    const { panels } = reflowPanels(
      [
        { id: 'a', x: 500, y: 900, width: 500, height: 100, visible: true },
        { id: 'b', x: 0, y: 0, width: 500, height: 150, visible: true },
        { id: 'c', x: 0, y: 0, width: 500, height: 100, visible: true },
      ],
      1200,
    );
    expect(panels.map((p) => [p.x, p.y])).toEqual([
      [0, 0],
      [516, 0],
      [0, 166],
    ]);
  });
});
