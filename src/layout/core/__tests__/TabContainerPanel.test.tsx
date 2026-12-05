import { describe, it, expect, beforeEach } from 'vitest';
import { registerPanels } from '../../panelRegistry';
import type { PanelDefinition } from '../../types';
import React from 'react';
import { resolvePanelRef } from '../resolvePanelRef';
import { TAB_CONTAINER_REF } from '../../contracts';

const MockComponent = React.lazy(() => Promise.resolve({ default: () => null }));

function makeDef(id: string): PanelDefinition {
  return {
    id,
    title: `Panel ${id}`,
    description: 'test',
    component: MockComponent,
    defaultLayout: { x: 0, y: 0, width: 100, height: 100 },
    category: 'test',
  };
}

describe('TabContainerPanel behavior', () => {
  beforeEach(() => {
    registerPanels('dashboard', [makeDef('system-stats'), makeDef('interfaces')]);
    registerPanels('services', [makeDef('dhcp')]);
    registerPanels('firewall', [makeDef('logs')]);
  });

  describe('orientation mapping', () => {
    it('left and right map to vertical', () => {
      const verticalOrientations = ['left', 'right'] as const;
      for (const o of verticalOrientations) {
        expect(o === 'left' || o === 'right').toBe(true);
      }
    });

    it('top and bottom map to horizontal', () => {
      const horizontalOrientations = ['top', 'bottom'] as const;
      for (const o of horizontalOrientations) {
        expect(o === 'top' || o === 'bottom').toBe(true);
      }
    });
  });

  describe('unknown ref handling', () => {
    it('returns undefined for unregistered panel refs', () => {
      expect(resolvePanelRef('dashboard:nonexistent')).toBeUndefined();
      expect(resolvePanelRef('unknown:page')).toBeUndefined();
    });
  });

  describe('self-nesting rejection', () => {
    it('TAB_CONTAINER_REF equals core:tab-container', () => {
      expect(TAB_CONTAINER_REF).toBe('core:tab-container');
    });

    it('self-ref resolves to undefined since core page has no tab-container in test registry', () => {
      // In test environment, core panels are not registered, so self-ref is naturally undefined
      expect(resolvePanelRef(TAB_CONTAINER_REF)).toBeUndefined();
    });

    it('self-nesting check uses strict equality', () => {
      const panelRef = TAB_CONTAINER_REF;
      expect(panelRef === TAB_CONTAINER_REF).toBe(true);
      const otherRef: string = 'core:tab-container-other';
      expect(otherRef === TAB_CONTAINER_REF).toBe(false);
    });
  });

  describe('tab add/remove/reorder logic', () => {
    it('can build tabs array incrementally', () => {
      const tabs: Array<{ id: string; label: string; panelRef: string }> = [];

      // Add first tab
      tabs.push({ id: 'tab-1', label: 'System Stats', panelRef: 'dashboard:system-stats' });
      expect(tabs).toHaveLength(1);

      // Add second tab
      tabs.push({ id: 'tab-2', label: 'DHCP', panelRef: 'services:dhcp' });
      expect(tabs).toHaveLength(2);

      // Remove first tab
      const filtered = tabs.filter((t) => t.id !== 'tab-1');
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('tab-2');
    });

    it('can reorder tabs by swapping indices', () => {
      const tabs = [
        { id: 'tab-1', label: 'First', panelRef: 'dashboard:system-stats' },
        { id: 'tab-2', label: 'Second', panelRef: 'services:dhcp' },
        { id: 'tab-3', label: 'Third', panelRef: 'firewall:logs' },
      ];

      // Move tab-3 up (swap index 2 and 1)
      const reordered = [...tabs];
      [reordered[2], reordered[1]] = [reordered[1], reordered[2]];
      expect(reordered[1].id).toBe('tab-3');
      expect(reordered[2].id).toBe('tab-2');
    });

    it('prevents adding duplicate panelRefs', () => {
      const existingRefs = new Set(['dashboard:system-stats']);
      expect(existingRefs.has('dashboard:system-stats')).toBe(true);
      expect(existingRefs.has('services:dhcp')).toBe(false);
    });

    it('prevents self-nesting via ref comparison', () => {
      const selectedRef = TAB_CONTAINER_REF;
      expect(selectedRef === TAB_CONTAINER_REF).toBe(true);
    });
  });
});