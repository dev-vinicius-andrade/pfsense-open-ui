import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FontFamilyControl } from '../FontFamilyControl';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { fontFamilyStacks } from '@/theme/typography';

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ config: defaultConfig, baseConfig: defaultConfig });
});

describe('FontFamilyControl', () => {
  it('writes the chosen font to the store', () => {
    render(<FontFamilyControl />);
    fireEvent.click(screen.getByRole('button', { name: 'Mono font' }));
    expect(useConfigStore.getState().config.layout.fontFamily).toBe('mono');
    expect(screen.getByRole('button', { name: 'Mono font' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('previews each option in its own font', () => {
    render(<FontFamilyControl />);
    const serif = screen.getByRole('button', { name: 'Serif font' });
    expect(getComputedStyle(serif).fontFamily).toContain('ui-serif');
    expect(fontFamilyStacks.serif).toContain('ui-serif');
  });

  it('resets to the admin default', () => {
    useConfigStore.setState({
      baseConfig: { ...defaultConfig, layout: { ...defaultConfig.layout, fontFamily: 'serif' } },
      config: { ...defaultConfig, layout: { ...defaultConfig.layout, fontFamily: 'rounded' } },
    });
    render(<FontFamilyControl />);
    const reset = screen.getByRole('button', { name: 'Reset to default' });
    fireEvent.click(reset);
    expect(useConfigStore.getState().config.layout.fontFamily).toBe('serif');
    expect((reset as HTMLButtonElement).disabled).toBe(true);
  });
});
