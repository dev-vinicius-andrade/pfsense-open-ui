import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import type { AppConfig } from '@/config/schema';
import { NavPositionControl } from '../NavPositionControl';

function setBase(base: AppConfig) {
  useConfigStore.setState({ config: base, baseConfig: base, storedOverrides: {} });
}

const radio = (label: string) => screen.getByRole('radio', { name: new RegExp(`^${label}`) }) as HTMLInputElement;
const reset = () => screen.getByRole('button', { name: 'Reset to default' }) as HTMLButtonElement;

beforeEach(() => {
  localStorage.clear();
  setBase(defaultConfig);
});

describe('NavPositionControl', () => {
  it('offers the four positions in a labelled group, left selected by default', () => {
    render(<NavPositionControl />);
    expect(screen.getByRole('radiogroup', { name: 'Navigation position' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(radio('Left').checked).toBe(true);
    expect(reset().disabled).toBe(true);
    expect(screen.getByText(/Desktop only/)).toBeTruthy();
  });

  it('writes layout.navPosition to the config store', () => {
    render(<NavPositionControl />);
    fireEvent.click(radio('Bottom'));
    expect(useConfigStore.getState().config.layout.navPosition).toBe('bottom');
    expect(radio('Bottom').checked).toBe(true);
    fireEvent.click(radio('Top'));
    expect(useConfigStore.getState().config.layout.navPosition).toBe('top');
  });

  it('resets to the administrator value, so the saved override goes away', () => {
    render(<NavPositionControl />);
    fireEvent.click(radio('Right'));
    expect(reset().disabled).toBe(false);
    fireEvent.click(reset());
    expect(useConfigStore.getState().config.layout.navPosition).toBeUndefined();
    expect(radio('Left').checked).toBe(true);
    expect(reset().disabled).toBe(true);
  });

  it('shows and resets to the position set in config.toml', () => {
    setBase({ ...defaultConfig, layout: { ...defaultConfig.layout, navPosition: 'top' } });
    render(<NavPositionControl />);
    expect(radio('Top').checked).toBe(true);
    fireEvent.click(radio('Left'));
    expect(useConfigStore.getState().config.layout.navPosition).toBe('left');
    fireEvent.click(reset());
    expect(useConfigStore.getState().config.layout.navPosition).toBe('top');
  });
});
