import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BackdropControl } from '../BackdropControl';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { diffConfig } from '@/config/layered';

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ config: defaultConfig, baseConfig: defaultConfig });
});

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('BackdropControl', () => {
  it('starts on None and writes the chosen scene to layout.backdrop', () => {
    render(<BackdropControl />);
    expect(pressed('No background scene')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Deep space background' }));
    expect(useConfigStore.getState().config.layout.backdrop).toBe('starfield');
    expect(pressed('Deep space background')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Corner pub background' }));
    expect(useConfigStore.getState().config.layout.backdrop).toBe('pub');
  });

  it('None clears the scene, even over an admin default (saved as a removal)', () => {
    const base = { ...defaultConfig, layout: { ...defaultConfig.layout, backdrop: 'purple-door' as const } };
    useConfigStore.setState({ baseConfig: base, config: base });
    render(<BackdropControl />);
    expect(pressed('Purple door background')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'No background scene' }));
    const { config } = useConfigStore.getState();
    expect(config.layout.backdrop).toBeUndefined();
    expect(diffConfig(base, config)).toEqual({ layout: { backdrop: null } });
  });

  it('resets to the admin default', () => {
    useConfigStore.setState({
      baseConfig: { ...defaultConfig, layout: { ...defaultConfig.layout, backdrop: 'starfield' } },
      config: { ...defaultConfig, layout: { ...defaultConfig.layout, backdrop: 'pub' } },
    });
    render(<BackdropControl />);
    const reset = screen.getByRole('button', { name: 'Reset to default' });
    fireEvent.click(reset);
    expect(useConfigStore.getState().config.layout.backdrop).toBe('starfield');
    expect((reset as HTMLButtonElement).disabled).toBe(true);
  });

  it('Reset is disabled while the value matches the admin default', () => {
    render(<BackdropControl />);
    expect((screen.getByRole('button', { name: 'Reset to default' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
