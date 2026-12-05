import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePagePanels } from '../usePagePanels';
import { registerPanels } from '../panelRegistry';
import { savePageLayout } from '../layoutStorage';
import type { PanelDefinition } from '../types';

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
