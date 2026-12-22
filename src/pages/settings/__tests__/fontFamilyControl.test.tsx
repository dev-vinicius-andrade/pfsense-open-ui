import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { FontFamilyControl } from '../FontFamilyControl';
import { useConfigStore } from '@/stores/configStore';
import { useUserFontStore } from '@/theme/fonts/userFontStore';
import { registerBundledFont } from '@/theme/fonts/bundledFonts';
import { defaultConfig } from '@/config/defaults';
import type { FontFamily } from '@/theme/typography';

vi.mock('@/theme/fonts/bundledFonts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/theme/fonts/bundledFonts')>()),
  registerBundledFont: vi.fn(),
}));

const upload = vi.fn();
const remove = vi.fn();
const fontOf = () => useConfigStore.getState().config.layout.fontFamily;
const setFonts = (admin: FontFamily | undefined, user: FontFamily | undefined) =>
  useConfigStore.setState({
    baseConfig: { ...defaultConfig, layout: { ...defaultConfig.layout, fontFamily: admin } },
    config: { ...defaultConfig, layout: { ...defaultConfig.layout, fontFamily: user } },
  });
const openMenu = () => {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  return within(screen.getByRole('listbox'));
};
const chooseFile = () =>
  fireEvent.change(screen.getByLabelText('Upload font', { selector: 'input' }), {
    target: { files: [new File(['x'], 'mine.woff2')] },
  });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  useConfigStore.setState({ config: defaultConfig, baseConfig: defaultConfig });
  useUserFontStore.setState({ name: null, loaded: true, load: () => Promise.resolve(), upload, remove });
});

describe('FontFamilyControl', () => {
  it('writes the chosen font to the store', () => {
    render(<FontFamilyControl />);
    fireEvent.click(openMenu().getByRole('option', { name: 'JetBrains Mono' }));
    expect(fontOf()).toBe('jetbrains-mono');
    expect(screen.getByRole('combobox').textContent).toBe('JetBrains Mono');
  });

  it('still offers the system fonts, each drawn in its own font', () => {
    render(<FontFamilyControl />);
    const menu = openMenu();
    expect(getComputedStyle(menu.getByRole('option', { name: 'Serif' })).fontFamily).toContain('ui-serif');
    expect(getComputedStyle(menu.getByRole('option', { name: 'Inter' })).fontFamily).toContain('pfui-inter');
    fireEvent.click(menu.getByRole('option', { name: 'Mono' }));
    expect(fontOf()).toBe('mono');
  });

  it('makes the bundled fonts available only once the menu opens', () => {
    render(<FontFamilyControl />);
    expect(registerBundledFont).not.toHaveBeenCalled();
    openMenu();
    expect(registerBundledFont).toHaveBeenCalledTimes(6);
  });

  it('ignores a click on a group title', () => {
    render(<FontFamilyControl />);
    fireEvent.click(openMenu().getByText('Reading fonts'));
    expect(fontOf()).toBeUndefined();
  });

  it('resets to the admin default', () => {
    setFonts('serif', 'rounded');
    render(<FontFamilyControl />);
    const reset = screen.getByRole('button', { name: 'Reset to default' });
    fireEvent.click(reset);
    expect(fontOf()).toBe('serif');
    expect((reset as HTMLButtonElement).disabled).toBe(true);
  });

  it('lists the uploaded font only when there is one', () => {
    const { unmount } = render(<FontFamilyControl />);
    expect(openMenu().queryByText('Your font')).toBeNull();
    unmount();
    useUserFontStore.setState({ name: 'mine' });
    render(<FontFamilyControl />);
    expect(openMenu().getByRole('option', { name: 'mine' })).toBeTruthy();
  });

  it('selects a font after uploading it', async () => {
    upload.mockResolvedValue({ ok: true });
    render(<FontFamilyControl />);
    chooseFile();
    await vi.waitFor(() => expect(fontOf()).toBe('custom'));
  });

  it('shows why an upload failed and keeps the current font', async () => {
    upload.mockResolvedValue({ ok: false, error: 'Choose a WOFF2, WOFF, TTF or OTF font file.' });
    render(<FontFamilyControl />);
    chooseFile();
    expect((await screen.findByRole('alert')).textContent).toBe('Choose a WOFF2, WOFF, TTF or OTF font file.');
    expect(fontOf()).toBeUndefined();
  });

  it.each([
    ['the admin font', 'serif', 'serif'],
    ['sans when the admin default is an uploaded font too', 'custom', 'sans'],
    ['the built-in default', undefined, undefined],
  ] as const)('falls back to %s when the font in use is removed', async (_, admin, expected) => {
    setFonts(admin, 'custom');
    useUserFontStore.setState({ name: 'mine' });
    remove.mockResolvedValue({ ok: true });
    render(<FontFamilyControl />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove font' }));
    await vi.waitFor(() => expect(fontOf()).toBe(expected));
  });

  it('removing the uploaded font leaves another chosen font alone', async () => {
    setFonts(undefined, 'inter');
    useUserFontStore.setState({ name: 'mine' });
    remove.mockResolvedValue({ ok: true });
    render(<FontFamilyControl />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove font' }));
    await vi.waitFor(() => expect(remove).toHaveBeenCalled());
    expect(fontOf()).toBe('inter');
  });

  it('says so when the chosen uploaded font is not in this browser', () => {
    setFonts(undefined, 'custom');
    render(<FontFamilyControl />);
    expect(screen.getByText(/not in this browser/)).toBeTruthy();
  });
});
