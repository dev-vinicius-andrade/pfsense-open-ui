import { describe, it, expect, beforeEach } from 'vitest';
import {
  registerPanels,
  getPanelsForPage,
  hasRegisteredPanels,
  getAllRegisteredPageIds,
} from '../panelRegistry';
import type { PanelDefinition } from '../types';

function panel(id: string): PanelDefinition {
  return {
    id,
    title: id,
    description: '',
    component: {} as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 100, height: 100 },
    category: 'test',
  };
}

beforeEach(() => {
  // Registry is module-level state; register distinct ids per test and clean up via re-register
  for (const id of getAllRegisteredPageIds()) {
    registerPanels(id, []);
  }
});

describe('panelRegistry', () => {
  it('returns empty array for unregistered page', () => {
    expect(getPanelsForPage('never-registered')).toEqual([]);
  });

  it('registers and returns panels for a page', () => {
    registerPanels('page-a', [panel('p1'), panel('p2')]);
    expect(getPanelsForPage('page-a').map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('re-registration replaces previous panels', () => {
    registerPanels('page-r', [panel('old')]);
    registerPanels('page-r', [panel('new')]);
    expect(getPanelsForPage('page-r').map((p) => p.id)).toEqual(['new']);
  });

  it('hasRegisteredPanels reflects registration and emptiness', () => {
    expect(hasRegisteredPanels('page-h')).toBe(false);
    registerPanels('page-h', [panel('p')]);
    expect(hasRegisteredPanels('page-h')).toBe(true);
    registerPanels('page-h', []);
    expect(hasRegisteredPanels('page-h')).toBe(false);
  });

  it('getAllRegisteredPageIds lists registered pages', () => {
    registerPanels('page-x', [panel('p')]);
    registerPanels('page-y', []);
    const ids = getAllRegisteredPageIds();
    expect(ids).toContain('page-x');
    expect(ids).toContain('page-y');
  });
});
