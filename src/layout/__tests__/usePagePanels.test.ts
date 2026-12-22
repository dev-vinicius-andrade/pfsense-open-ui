import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { CustomWidget } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { usePagePanels } from '../usePagePanels';
import { registerPanels } from '../panelRegistry';
import { savePageLayout } from '../layoutStorage';
import type { PageLayout, PanelDefinition, PanelInstance } from '../types';

function panel(overrides: Partial<PanelDefinition> & { id: string }): PanelDefinition {
  return {
    title: overrides.id,
    description: '',
    component: {} as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 400, height: 300 },
    category: 'test',
    ...overrides,
  };
}

beforeEach(() => {
  localStorage.clear();
  registerPanels('hook-page', [
    panel({ id: 'one', defaultLayout: { x: 0, y: 100, width: 400, height: 300 } }),
    panel({ id: 'two', defaultLayout: { x: 500, y: 0, width: 400, height: 200 } }),
  ]);
});

describe('usePagePanels', () => {
  it('returns empty result for page with no registered panels', () => {
    const { result } = renderHook(() => usePagePanels('no-such-page'));
    expect(result.current.resolvedPanels).toEqual([]);
    expect(result.current.panels).toEqual([]);
  });

  it('merges stored layout with defaults for new panels', () => {
    savePageLayout({
      pageId: 'hook-page',
      version: 2,
      canvasWidth: 1920,
      canvasHeight: 1080,
      snapGridSize: 16,
      panels: [{ id: 'two', x: 999, y: 5, width: 800, height: 100, visible: false }],
      updatedAt: 0,
    });
    const { result } = renderHook(() => usePagePanels('hook-page'));
    const byId = new Map(result.current.resolvedPanels.map((p) => [p.definition.id, p.layout]));
    expect(byId.get('two')).toMatchObject({ x: 999, y: 5, width: 800, visible: false });
    // panel 'one' not in storage: falls back to definition default, visible true
    expect(byId.get('one')).toMatchObject({ x: 0, y: 100, visible: true });
  });

  it('sorts visible panels first, then by y then x', () => {
    savePageLayout({
      pageId: 'hook-page',
      version: 2,
      canvasWidth: 1920,
      canvasHeight: 1080,
      snapGridSize: 16,
      panels: [
        { id: 'one', x: 0, y: 0, width: 400, height: 300, visible: false },
        { id: 'two', x: 0, y: 50, width: 400, height: 200, visible: true },
      ],
      updatedAt: 0,
    });
    const { result } = renderHook(() => usePagePanels('hook-page'));
    expect(result.current.resolvedPanels.map((p) => p.definition.id)).toEqual(['two', 'one']);
  });

  it('clamps negative positions to zero and enforces min height 1', () => {
    savePageLayout({
      pageId: 'hook-page',
      version: 2,
      canvasWidth: 1920,
      canvasHeight: 1080,
      snapGridSize: 16,
      panels: [{ id: 'one', x: -50, y: -10, width: 400, height: 0, visible: true }],
      updatedAt: 0,
    });
    const { result } = renderHook(() => usePagePanels('hook-page'));
    const layout = result.current.resolvedPanels[0].layout;
    expect(layout.x).toBe(0);
    expect(layout.y).toBe(0);
    expect(layout.height).toBe(1);
  });

  it('returns the page layout from storage', () => {
    const { result } = renderHook(() => usePagePanels('hook-page'));
    expect(result.current.pageLayout.pageId).toBe('hook-page');
    expect(result.current.pageLayout.version).toBe(2);
  });
});

describe('usePagePanels with panel instances', () => {
  const widget: CustomWidget = {
    id: 'w1',
    title: 'My widget',
    type: 'config',
    dataSource: 'system',
    displayType: 'gauge',
    refreshInterval: 30,
  };
  const setWidgets = (customWidgets: CustomWidget[] | undefined) =>
    useConfigStore.setState((s) => ({ config: { ...s.config, dashboard: { ...s.config.dashboard, customWidgets } } }));

  beforeEach(() => setWidgets([widget]));
  afterEach(() => setWidgets(undefined));

  function saveWith(pageId: string, instances: PanelInstance[], panels: PageLayout['panels'] = []) {
    savePageLayout({ pageId, version: 2, canvasWidth: 1920, canvasHeight: 1080, snapGridSize: 16, panels, updatedAt: 0, instances });
  }

  it('adds a definition for a built-in instance and a custom widget instance', () => {
    saveWith('hook-page', [
      { id: 'inst-copy', ref: 'hook-page:one', title: 'One again' },
      { id: 'inst-widget', ref: 'widget:w1' },
    ]);
    const { result } = renderHook(() => usePagePanels('hook-page'));
    expect(result.current.panels.map((p) => p.id)).toEqual(['one', 'two', 'inst-copy', 'inst-widget']);
    const byId = new Map(result.current.resolvedPanels.map((p) => [p.definition.id, p.definition]));
    expect(byId.get('inst-copy')).toMatchObject({ title: 'One again', source: { pageId: 'hook-page', panelId: 'one' } });
    expect(byId.get('inst-widget')).toMatchObject({ title: 'My widget', category: 'custom' });
  });

  it('ignores an instance whose ref points at nothing', () => {
    saveWith('hook-page', [
      { id: 'inst-gone', ref: 'hook-page:deleted-panel' },
      { id: 'inst-bad', ref: 'not a ref' },
    ]);
    const { result } = renderHook(() => usePagePanels('hook-page'));
    expect(result.current.resolvedPanels.map((p) => p.definition.id).sort()).toEqual(['one', 'two']);
  });

  it('gives two instances of the same panel distinct layout entries', () => {
    saveWith(
      'hook-page',
      [
        { id: 'inst-a', ref: 'hook-page:two' },
        { id: 'inst-b', ref: 'hook-page:two' },
      ],
      [
        { id: 'one', x: 0, y: 0, width: 400, height: 300, visible: true },
        { id: 'two', x: 500, y: 0, width: 400, height: 200, visible: true },
        { id: 'inst-a', x: 0, y: 320, width: 300, height: 150, visible: true, componentConfig: { a: 1 } },
      ],
    );
    const { result } = renderHook(() => usePagePanels('hook-page'));
    const byId = new Map(result.current.resolvedPanels.map((p) => [p.definition.id, p.layout]));
    expect(byId.get('inst-a')).toMatchObject({ id: 'inst-a', x: 0, y: 320, width: 300, componentConfig: { a: 1 } });
    // No stored entry: placed below everything (lowest bottom 320 + 150, plus the 16 px gap).
    expect(byId.get('inst-b')).toMatchObject({ id: 'inst-b', x: 0, y: 486, width: '50%', height: 200 });
    expect(byId.get('inst-b')?.componentConfig).toBeUndefined();
  });

  it('follows custom widget changes in config', () => {
    saveWith('hook-page', [{ id: 'inst-widget', ref: 'widget:w1' }]);
    const { result } = renderHook(() => usePagePanels('hook-page'));
    const title = () => result.current.panels.find((p) => p.id === 'inst-widget')?.title;
    expect(title()).toBe('My widget');
    act(() => setWidgets([]));
    expect(title()).toBe('Widget removed');
  });

  it('shows instances on a page with no registered panels', () => {
    saveWith('custom:empty', [{ id: 'inst-a', ref: 'hook-page:one' }]);
    const { result } = renderHook(() => usePagePanels('custom:empty'));
    expect(result.current.resolvedPanels.map((p) => p.definition.id)).toEqual(['inst-a']);
    expect(result.current.pageLayout.instances).toHaveLength(1);
  });
});
