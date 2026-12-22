import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { AccentControl } from '../AccentControl';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { diffConfig } from '@/config/layered';
import type { AppConfig } from '@/config/schema';

const state = () => useConfigStore.getState().config;

function setConfig(config: Partial<AppConfig>, base: Partial<AppConfig> = {}) {
  useConfigStore.setState({ baseConfig: { ...defaultConfig, ...base }, config: { ...defaultConfig, ...base, ...config } });
}

const hexField = () => screen.getByRole('textbox', { name: 'Hex colour' }) as HTMLInputElement;
const picker = () => screen.getByLabelText('Scene colour') as HTMLInputElement;
const resetButton = () => screen.getByRole('button', { name: 'Reset to default: Scene colour' }) as HTMLButtonElement;

beforeEach(() => {
  localStorage.clear();
  setConfig({});
});

describe('AccentControl', () => {
  it('describes what the colour paints for each scene, and shows that scene\'s swatches', () => {
    setConfig({ login: { scene: 'starfield' } });
    const { unmount } = render(<AccentControl />);
    expect(screen.getByText(/Crawl and button colour/)).toBeTruthy();
    const swatches = within(screen.getByRole('group', { name: 'Suggested colours' })).getAllByRole('button');
    expect(swatches).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Yellow #ffe81f' }).getAttribute('aria-pressed')).toBe('true');
    expect(picker().value).toBe('#ffe81f');
    unmount();

    setConfig({ login: { scene: 'purple-door' } });
    const second = render(<AccentControl />);
    expect(screen.getByText(/Door colour/)).toBeTruthy();
    second.unmount();

    setConfig({ login: { scene: 'pub' } });
    render(<AccentControl />);
    expect(screen.getByText(/Neon colour/)).toBeTruthy();
  });

  it('hides the swatches when no built-in scene is chosen', () => {
    render(<AccentControl />);
    expect(screen.queryByRole('group', { name: 'Suggested colours' })).toBeNull();
    expect(picker()).toBeTruthy();
  });

  it('saves a colour from the picker, a swatch and the hex field', () => {
    setConfig({ login: { scene: 'pub' } });
    render(<AccentControl />);

    fireEvent.change(picker(), { target: { value: '#123456' } });
    expect(state().login?.accent).toBe('#123456');
    expect(hexField().value).toBe('#123456');

    fireEvent.click(screen.getByRole('button', { name: 'Pink #ff5fd2' }));
    expect(state().login?.accent).toBe('#ff5fd2');
    expect(hexField().value).toBe('#ff5fd2');

    fireEvent.change(hexField(), { target: { value: '#ABCDEF' } });
    expect(state().login?.accent).toBe('#abcdef');
    // The typed text is kept while it means the saved colour.
    expect(hexField().value).toBe('#ABCDEF');
  });

  it('does not save an invalid hex and says why; an empty field unsets the colour', () => {
    setConfig({ login: { scene: 'starfield', accent: '#00ff00' } });
    render(<AccentControl />);

    fireEvent.change(hexField(), { target: { value: '#12zz' } });
    expect(state().login?.accent).toBe('#00ff00');
    expect(hexField().getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Use a colour like #ffe81f/)).toBeTruthy();

    fireEvent.change(hexField(), { target: { value: '' } });
    expect(state().login?.accent).toBeUndefined();
    expect(hexField().getAttribute('aria-invalid')).toBe('false');
  });

  it('resets to the administrator colour, leaving no saved override', () => {
    setConfig({ login: { scene: 'starfield', accent: '#ff0000' } }, { login: { scene: 'starfield', accent: '#4dd8ff' } });
    render(<AccentControl />);
    expect(resetButton().disabled).toBe(false);

    fireEvent.click(resetButton());
    expect(state().login?.accent).toBe('#4dd8ff');
    expect(hexField().value).toBe('#4dd8ff');
    expect(resetButton().disabled).toBe(true);
    const { baseConfig, config } = useConfigStore.getState();
    expect(diffConfig(baseConfig!, config)).toEqual({});
  });
});
