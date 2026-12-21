import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { registerPanels } from '@/layout/panelRegistry';
import { useConfigStore } from '@/stores/configStore';
import { ComponentDefaultsTab } from '../ComponentDefaultsTab';
import type { PanelDefinition } from '@/layout/types';

const panel = {
  id: 'widget',
  title: 'Test Widget',
  component: () => null,
  componentConfigSchema: [
    { key: 'showName', label: 'Show Name', type: 'boolean', defaultValue: true, section: 'Columns' },
    { key: 'limit', label: 'Limit', type: 'number', defaultValue: 10 },
  ],
} as unknown as PanelDefinition;

const stored = () => useConfigStore.getState().config.layout.componentConfigs ?? {};

beforeEach(() => {
  registerPanels('settings-test', [panel, { ...panel, id: 'plain', title: 'No Schema', componentConfigSchema: undefined } as PanelDefinition]);
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
});

const open = () => {
  render(<ComponentDefaultsTab />);
  fireEvent.click(screen.getByText('Test Widget'));
};

describe('ComponentDefaultsTab', () => {
  it('lists panels with a schema and skips those without', () => {
    render(<ComponentDefaultsTab />);
    expect(screen.getByText('Test Widget')).toBeTruthy();
    expect(screen.queryByText('No Schema')).toBeNull();
  });

  it('saves a changed value under pageId:panelId', () => {
    open();
    fireEvent.click(screen.getByRole('switch', { name: /show name/i }));
    expect(stored()['settings-test:widget']).toEqual({ showName: false });
    expect(screen.getByText('1 changed')).toBeTruthy();
  });

  it('drops a value that is set back to the built-in default', () => {
    open();
    const box = () => screen.getByRole('switch', { name: /show name/i });
    fireEvent.click(box());
    fireEvent.click(box());
    expect(stored()['settings-test:widget'] ?? {}).toEqual({});
    expect(screen.queryByText('1 changed')).toBeNull();
  });

  it('resets one panel without touching another', () => {
    useConfigStore.getState().setComponentDefaults('settings-test:widget', { limit: 3 });
    useConfigStore.getState().setComponentDefaults('other:thing', { x: 1 });
    open();
    fireEvent.click(screen.getByRole('button', { name: /reset to built-in/i }));
    expect(stored()['settings-test:widget']).toBeUndefined();
    expect(stored()['other:thing']).toEqual({ x: 1 });
  });

  it('Reset all asks for confirmation, then clears every default', () => {
    useConfigStore.getState().setComponentDefaults('settings-test:widget', { limit: 3 });
    render(<ComponentDefaultsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }));
    expect(stored()['settings-test:widget']).toEqual({ limit: 3 });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset all' }));
    expect(stored()['settings-test:widget']).toBeUndefined();
  });

  it('filters by panel title', () => {
    render(<ComponentDefaultsTab />);
    fireEvent.change(screen.getByLabelText('Filter panels'), { target: { value: 'zzz' } });
    expect(screen.queryByText('Test Widget')).toBeNull();
    expect(screen.getByText(/No panels match/)).toBeTruthy();
  });
});
