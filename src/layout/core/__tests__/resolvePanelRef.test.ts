import { describe, it, expect, beforeEach } from 'vitest';
import { resolvePanelRef } from '../resolvePanelRef';
import { registerPanels } from '../../panelRegistry';
import type { PanelDefinition } from '../../types';
import React from 'react';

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

describe('resolvePanelRef', () => {
  beforeEach(() => {
    registerPanels('dashboard', [makeDef('system-stats'), makeDef('gateways')]);
    registerPanels('firewall', [makeDef('rules')]);
  });

  it('resolves a valid ref', () => {
    const result = resolvePanelRef('dashboard:system-stats');
    expect(result).toBeDefined();
    expect(result?.definition.id).toBe('system-stats');
  });

  it('returns undefined for unknown page', () => {
    expect(resolvePanelRef('unknown:panel')).toBeUndefined();
  });

  it('returns undefined for unknown panel in known page', () => {
    expect(resolvePanelRef('dashboard:nonexistent')).toBeUndefined();
  });

  it('returns undefined for ref without colon', () => {
    expect(resolvePanelRef('nocolon')).toBeUndefined();
  });

  it('returns undefined for empty segments', () => {
    expect(resolvePanelRef(':panel')).toBeUndefined();
    expect(resolvePanelRef('page:')).toBeUndefined();
    expect(resolvePanelRef(':')).toBeUndefined();
  });

  it('splits on first colon only', () => {
    registerPanels('custom:page', [makeDef('my-panel')]);
    const result = resolvePanelRef('custom:page:my-panel');
    // sourcePageId = 'custom', panelId = 'page:my-panel' — won't match
    expect(result).toBeUndefined();
  });
});