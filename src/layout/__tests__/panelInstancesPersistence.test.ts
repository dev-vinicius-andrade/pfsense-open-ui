import { describe, it, expect, beforeEach } from 'vitest';
import { validatePack } from '@/packs/packSchema';
import { PACK_FORMAT_VERSION } from '../contracts';
import { registerPanels } from '../panelRegistry';
import { loadPageLayout, savePageLayout } from '../layoutStorage';
import { DEFAULT_VIEW_ID, saveCurrentAsView, switchView } from '../layoutViews';
import { addInstance } from '../pagePanels';
import type { PageLayout, PanelDefinition } from '../types';

const source: PanelDefinition = {
  id: 'src',
  title: 'Source',
  description: '',
  component: {} as PanelDefinition['component'],
  defaultLayout: { x: 0, y: 0, width: 400, height: 200 },
  category: 'system',
};

function layoutWithInstance(pageId: string): PageLayout {
  return {
    pageId,
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    updatedAt: 0,
    panels: [
      { id: 'src', x: 0, y: 0, width: 400, height: 200, visible: true },
      { id: 'inst-a', x: 0, y: 216, width: '50%', height: 200, visible: true, componentConfig: { compact: true } },
    ],
    instances: [{ id: 'inst-a', ref: `${pageId}:src`, title: 'Copy' }],
  };
}

beforeEach(() => {
  localStorage.clear();
  registerPanels('persist-page', [source]);
});

describe('panel instances in saved views', () => {
  it('travel with the view they were added to', () => {
    savePageLayout({ ...layoutWithInstance('persist-page'), instances: undefined, panels: [layoutWithInstance('persist-page').panels[0]] });
    const saved = saveCurrentAsView('persist-page', 'With copy');
    expect(saved.ok).toBe(true);
    const instance = addInstance('persist-page', 'persist-page:src');
    expect(instance).toBeDefined();

    expect(switchView('persist-page', DEFAULT_VIEW_ID).ok).toBe(true);
    expect(loadPageLayout('persist-page', [source]).instances).toBeUndefined();

    const viewId = saved.ok ? saved.view!.id : '';
    expect(switchView('persist-page', viewId).ok).toBe(true);
    expect(loadPageLayout('persist-page', [source]).instances).toEqual([instance]);
  });
});

describe('panel instances in layout packs', () => {
  it('pass validation and are kept', () => {
    const result = validatePack({
      pack: { formatVersion: PACK_FORMAT_VERSION, name: 'Copies' },
      layouts: { 'persist-page': layoutWithInstance('persist-page') },
    });
    expect(result.ok).toBe(true);
    expect(result.pack?.layouts['persist-page']).toMatchObject({
      instances: [{ id: 'inst-a', ref: 'persist-page:src', title: 'Copy' }],
    });
  });
});
