import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadPageLayout, savePageLayout, resetPageLayout } from '../layoutStorage';
import { runMigrations } from '../migrations';
import { useConfigStore } from '@/stores/configStore';
import type { PanelDefinition } from '../types';

function makePanel(id: string): PanelDefinition {
  return {
    id,
    title: id,
    description: '',
    component: {} as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 400, height: 300 },
    category: 'test',
  };
}

const panels = [makePanel('a'), makePanel('b')];

beforeEach(() => {
  localStorage.clear();
  useConfigStore.getState().resetToDefaults();
  vi.restoreAllMocks();
});

describe('runMigrations', () => {
  it('converts v1 grid layout to v2 pixel layout', () => {
    const v1 = {
      version: 1,
      panels: [{ id: 'a', x: 1, y: 2, w: 3, h: 4, minW: 100, minH: 80 }],
    };
    const out = runMigrations(v1);
    expect(out.version).toBe(2);
    expect(out.canvasWidth).toBe(1920);
    expect(out.canvasHeight).toBe(1080);
    expect(out.snapGridSize).toBe(16);
    const p = (out.panels as Array<Record<string, unknown>>)[0];
    expect(p.x).toBe(1 * 116);
    expect(p.y).toBe(2 * 96);
    expect(p.width).toBe(3 * 100 + 2 * 16);
    expect(p.height).toBe(4 * 80 + 3 * 16);
    expect(p.minWidth).toBe(100);
    expect(p.minHeight).toBe(80);
    expect(p.w).toBeUndefined();
    expect(p.h).toBeUndefined();
  });

  it('drops v1 panels missing w/h', () => {
    const v1 = {
      version: 1,
      panels: [{ id: 'bad', x: 0, y: 0 }, { id: 'good', x: 0, y: 0, w: 1, h: 1 }],
    };
    const out = runMigrations(v1);
    expect((out.panels as unknown[]).length).toBe(1);
    expect((out.panels as Array<Record<string, unknown>>)[0].id).toBe('good');
  });

  it('passes through already-current layouts', () => {
    const v2 = { version: 2, panels: [] };
    expect(runMigrations(v2)).toEqual(v2);
  });

  it('handles unknown version 0 by warning and returning layout unchanged', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const layout = { panels: [{ id: 'a', x: 0, y: 0, width: 10, height: 10 }] };
    expect(runMigrations(layout)).toBe(layout);
    expect(warn).toHaveBeenCalled();
  });
});

describe('savePageLayout / loadPageLayout / resetPageLayout', () => {
  it('round-trips a layout through localStorage', () => {
    const layout = {
      pageId: 'dash',
      version: 2,
      canvasWidth: 1920,
      canvasHeight: 1080,
      snapGridSize: 16,
      panels: [{ id: 'a', x: 10, y: 20, width: 100, height: 50, visible: true }],
      updatedAt: 1,
    };
    savePageLayout(layout);
    expect(localStorage.getItem('pfsense-layout-dash')).toBeTruthy();
    const loaded = loadPageLayout('dash', panels);
    expect(loaded.panels).toEqual(layout.panels);
    expect(loaded.updatedAt).not.toBe(1); // save stamps a fresh updatedAt
  });

  it('falls back to computeDefaultLayout when nothing is stored', () => {
    const loaded = loadPageLayout('fresh', panels);
    expect(loaded.pageId).toBe('fresh');
    expect(loaded.version).toBe(2);
    expect(loaded.panels.map((p) => p.id)).toEqual(['a', 'b']);
    expect(loaded.canvasWidth).toBe(1920);
    expect(loaded.canvasHeight).toBeGreaterThanOrEqual(600);
  });

  it('uses TOML config layout as second fallback', () => {
    const tomlLayout = {
      pageId: 'toml-page',
      version: 2,
      canvasWidth: 800,
      canvasHeight: 600,
      snapGridSize: 8,
      panels: [{ id: 'a', x: 5, y: 5, width: 200, height: 100, visible: true }],
    };
    useConfigStore.setState({
      config: { ...useConfigStore.getState().config, layouts: { 'toml-page': tomlLayout } },
    });
    const loaded = loadPageLayout('toml-page', panels);
    expect(loaded).toEqual(tomlLayout);
  });

  it('resets to defaults on corrupt JSON', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('pfsense-layout-corrupt', '{not json');
    const loaded = loadPageLayout('corrupt', panels);
    expect(loaded.pageId).toBe('corrupt');
    expect(loaded.panels.map((p) => p.id)).toEqual(['a', 'b']);
    expect(error).toHaveBeenCalled();
  });

  it('resets to defaults when stored layout has no panels array', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('pfsense-layout-badshape', JSON.stringify({ version: 2, panels: 'nope' }));
    const loaded = loadPageLayout('badshape', panels);
    expect(loaded.panels.map((p) => p.id)).toEqual(['a', 'b']);
    expect(warn).toHaveBeenCalled();
  });

  it('resetPageLayout removes stored data and returns defaults', () => {
    localStorage.setItem('pfsense-layout-r', '{}');
    const loaded = resetPageLayout('r', panels);
    expect(localStorage.getItem('pfsense-layout-r')).toBeNull();
    expect(loaded.panels.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('savePageLayout swallows storage errors', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    // Spy on the prototype: assigning to localStorage.setItem does not override the
    // method on jsdom's Storage, so the stub would never run.
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    try {
      expect(() =>
        savePageLayout({
          pageId: 'x',
          version: 2,
          canvasWidth: 1,
          canvasHeight: 1,
          snapGridSize: 1,
          panels: [],
          updatedAt: 0,
        }),
      ).not.toThrow();
      expect(setItem).toHaveBeenCalled();
      expect(error).toHaveBeenCalled();
    } finally {
      setItem.mockRestore();
      error.mockRestore();
    }
  });
});
