import { describe, it, expect, beforeEach } from 'vitest';
import { registerPanels } from '../panelRegistry';
import { globalDefaultsKey, withGlobalComponentDefaults } from '../globalComponentDefaults';
import { resolveComponentConfig } from '../resolveComponentConfig';
import { useConfigStore } from '@/stores/configStore';
import type { PanelDefinition, PanelLayout } from '../types';

const def = (extra: Partial<PanelDefinition> = {}): PanelDefinition =>
  ({
    id: 'gateways',
    title: 'Gateways',
    component: () => null,
    componentConfigSchema: [
      { key: 'showRtt', label: 'RTT', type: 'boolean', defaultValue: true },
      { key: 'limit', label: 'Limit', type: 'number', defaultValue: 10 },
    ],
    ...extra,
  }) as unknown as PanelDefinition;

const layout = (componentConfig?: Record<string, unknown>): PanelLayout =>
  ({ id: 'gateways', visible: true, x: 0, y: 0, componentConfig }) as unknown as PanelLayout;

const dash = def();
const mon = def();

beforeEach(() => {
  registerPanels('t-dashboard', [dash]);
  registerPanels('t-monitoring', [mon]);
  useConfigStore.getState().resetToDefaults();
});

describe('global component defaults', () => {
  it('keys by page so same-id panels on different pages do not collide', () => {
    expect(globalDefaultsKey(dash)).toBe('t-dashboard:gateways');
    expect(globalDefaultsKey(mon)).toBe('t-monitoring:gateways');
  });

  it('layers schema < global < instance', () => {
    const globals = { 't-dashboard:gateways': { showRtt: false, limit: 25 } };
    const merged = withGlobalComponentDefaults(layout({ limit: 5 }), dash, globals);
    expect(resolveComponentConfig('gateways', merged, dash)).toEqual({ showRtt: false, limit: 5 });
  });

  it('does not leak one page\'s defaults into the other', () => {
    const globals = { 't-dashboard:gateways': { showRtt: false } };
    const merged = withGlobalComponentDefaults(layout(), mon, globals);
    expect(resolveComponentConfig('gateways', merged, mon).showRtt).toBe(true);
  });

  it('returns the same layout object when no defaults exist', () => {
    const l = layout();
    expect(withGlobalComponentDefaults(l, dash, undefined)).toBe(l);
  });

  it('does not mutate the stored layout', () => {
    const l = layout();
    withGlobalComponentDefaults(l, dash, { 't-dashboard:gateways': { limit: 1 } });
    expect(l.componentConfig).toBeUndefined();
  });

  it('store sets and clears defaults', () => {
    const { setComponentDefaults } = useConfigStore.getState();
    setComponentDefaults('t-dashboard:gateways', { limit: 3 });
    expect(useConfigStore.getState().config.layout.componentConfigs).toEqual({ 't-dashboard:gateways': { limit: 3 } });
    setComponentDefaults('t-dashboard:gateways', {});
    expect(useConfigStore.getState().config.layout.componentConfigs).toEqual({});
  });
});
