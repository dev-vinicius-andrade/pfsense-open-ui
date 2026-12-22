import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { defaultConfig } from '@/config/defaults';
import { MAX_CUSTOM_SCENES, customSceneSchema, type CustomScene } from '@/config/schema';
import { parsePack } from '@/packs/packImport';
import { useConfigStore } from '@/stores/configStore';
import { BackdropControl } from '../BackdropControl';
import { BrandingLoginTab } from '../BrandingLoginTab';
import { PacksTab } from '../PacksTab';
import { ScenesTab } from '../ScenesTab';

const state = () => useConfigStore.getState().config;
const make = (id: string, name: string, ...layers: unknown[]): CustomScene =>
  customSceneSchema.parse({ id, name, layers: layers.length > 0 ? layers : [{ type: 'solid', color: '#101820' }] });
const setScenes = (scenes: CustomScene[]) => useConfigStore.setState({ baseConfig: defaultConfig, config: { ...defaultConfig, scenes } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: defaultConfig, config: defaultConfig });
});
afterEach(() => vi.restoreAllMocks());

function openNew(template: string) {
  click('New scene');
  fireEvent.click(screen.getByRole('menuitem', { name: new RegExp(`^${template}`) }));
  return screen.getByRole('dialog', { name: 'New scene' });
}

describe('ScenesTab', () => {
  it('creates a scene from a starting point, with its changes', async () => {
    render(<ScenesTab />);
    expect(screen.getByText(/No scenes yet/)).toBeTruthy();
    const dialog = openNew('Snowfall');
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'Blizzard' } });
    fireEvent.change(within(dialog).getByRole('slider', { name: 'Amount' }), { target: { value: 50 } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Colour 1 (hex)' }), { target: { value: '#112233' } });
    expect(state().scenes).toBeUndefined();
    click('Save scene');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const [scene] = state().scenes!;
    expect(scene.name).toBe('Blizzard');
    expect(scene.layers[0]).toMatchObject({ type: 'gradient', colors: ['#112233', '#1f3a52'] });
    expect(scene.layers[1]).toMatchObject({ type: 'particles', density: 50 });
    expect(customSceneSchema.safeParse(scene).success).toBe(true);
    expect(localStorage.getItem('pfsense-ui-overrides')).toContain('Blizzard');
  });

  it('cancelling changes nothing', async () => {
    render(<ScenesTab />);
    openNew('Embers');
    click('Cancel');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(state().scenes).toBeUndefined();
  });

  it('adds, reorders and removes layers, and shows them in the preview', () => {
    setScenes([make('a', 'A')]);
    render(<ScenesTab />);
    click('Edit or rename A');
    const dialog = screen.getByRole('dialog', { name: 'Edit scene' });
    const names = () => within(within(dialog).getByRole('list', { name: 'Layers' })).getAllByRole('listitem').map((l) => l.getAttribute('aria-label'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add layer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pattern' }));
    expect(names()).toEqual(['Solid colour, layer 1', 'Pattern, layer 2']);
    expect(dialog.querySelector('[data-scene-layer="grid"]')).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Move back: Pattern, layer 2' }));
    expect(names()).toEqual(['Pattern, layer 1', 'Solid colour, layer 2']);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove: Pattern, layer 1' }));
    expect(names()).toEqual(['Solid colour, layer 1']);
    expect((within(dialog).getByRole('button', { name: 'Remove: Solid colour, layer 1' }) as HTMLButtonElement).disabled).toBe(true);
    expect(dialog.querySelector('[data-scene-layer="grid"]')).toBeNull();
  });

  it('does not save without a name, or with an empty picture layer', () => {
    setScenes([make('a', 'A')]);
    render(<ScenesTab />);
    click('Edit or rename A');
    const name = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.change(name, { target: { value: '  ' } });
    click('Save scene');
    expect(screen.getByRole('alert').textContent).toContain('Give the scene a name');
    fireEvent.change(name, { target: { value: 'B' } });
    expect(screen.queryByRole('alert')).toBeNull();

    click('Add layer');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Picture' }));
    click('Save scene');
    expect(screen.getByRole('alert').textContent).toContain('Layer 2: choose a picture');
    const address = screen.getByRole('textbox', { name: 'Or use an address' });
    fireEvent.change(address, { target: { value: 'javascript:alert(1)' } });
    fireEvent.blur(address);
    expect(screen.getByText(/Enter an https/)).toBeTruthy();
    fireEvent.change(address, { target: { value: '/wall.jpg' } });
    fireEvent.blur(address);
    click('Save scene');
    expect(state().scenes?.[0]).toMatchObject({ id: 'a', name: 'B', layers: [{ type: 'solid' }, { type: 'image', src: '/wall.jpg' }] });
  });

  it('keeps the last good colour while a hex value is being typed', () => {
    setScenes([make('a', 'A')]);
    render(<ScenesTab />);
    click('Edit or rename A');
    fireEvent.change(screen.getByRole('textbox', { name: 'Colour (hex)' }), { target: { value: '#12' } });
    click('Save scene');
    expect(state().scenes?.[0].layers[0]).toMatchObject({ color: '#101820' });
  });

  it('duplicates under a new id and name', () => {
    setScenes([make('a', 'A')]);
    render(<ScenesTab />);
    click('Duplicate A');
    expect(state().scenes?.map((s) => s.name)).toEqual(['A', 'A copy']);
    expect(state().scenes?.[1].id).not.toBe('a');
    expect(state().scenes?.[1].layers).toEqual(state().scenes?.[0].layers);
  });

  it('switches a scene on and off as background and sign-in screen', () => {
    setScenes([make('a', 'A')]);
    render(<ScenesTab />);
    click('Background: A');
    click('Sign-in: A');
    expect(state().layout.backdrop).toBe('custom:a');
    expect(state().login?.scene).toBe('custom:a');
    expect(screen.getByRole('button', { name: 'Background: A' }).getAttribute('aria-pressed')).toBe('true');
    click('Background: A');
    expect(state().layout.backdrop).toBeUndefined();
  });

  it('deletes after asking, and switches off what used the scene', async () => {
    setScenes([make('a', 'A'), make('b', 'B')]);
    useConfigStore.getState().updateLayout({ backdrop: 'custom:a' });
    useConfigStore.getState().updateLogin({ scene: 'custom:a', title: 'Hi' });
    render(<ScenesTab />);
    click('Delete A');
    expect(state().scenes).toHaveLength(2);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(state().scenes?.map((s) => s.id)).toEqual(['b']);
    expect(state().layout.backdrop).toBeUndefined();
    expect(state().login).toEqual({ scene: undefined, title: 'Hi' });
  });

  it('says so when the browser cannot store the scene, and puts things back', () => {
    setScenes([make('a', 'A')]);
    render(<ScenesTab />);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    click('Duplicate A');
    expect(screen.getByRole('alert').textContent).toContain('no room left');
    expect(state().scenes?.map((s) => s.name)).toEqual(['A']);
  });

  it('stops at the most scenes there can be', () => {
    setScenes(Array.from({ length: MAX_CUSTOM_SCENES }, (_, i) => make(`s${i}`, `S${i}`)));
    render(<ScenesTab />);
    click('Duplicate S0');
    expect(screen.getByRole('alert').textContent).toContain(`You can keep ${MAX_CUSTOM_SCENES} scenes`);
    expect(state().scenes).toHaveLength(MAX_CUSTOM_SCENES);
  });

  it('downloads a scene as a pack others can import', async () => {
    setScenes([make('a', 'A'), make('b', 'B')]);
    let blob: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => {
      blob = b as Blob;
      return 'blob:x';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<ScenesTab />);
    click('Download A');
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob!);
    });
    expect(parsePack(text).pack).toMatchObject({ pack: { name: 'A' }, scenes: [{ id: 'a' }], layouts: {} });
  });
});

describe('user-defined scenes in the pickers', () => {
  it('can be the background, and a missing one shows as None', () => {
    setScenes([make('a', 'Harbour')]);
    const { unmount } = render(<BackdropControl />);
    fireEvent.click(screen.getByRole('radio', { name: 'Harbour' }));
    expect(state().layout.backdrop).toBe('custom:a');
    unmount();
    setScenes([]);
    useConfigStore.getState().updateLayout({ backdrop: 'custom:a' });
    render(<BackdropControl />);
    expect((screen.getByRole('radio', { name: 'None' }) as HTMLInputElement).checked).toBe(true);
  });

  it('can be the sign-in scene, without a scene colour, and show in its preview', () => {
    setScenes([make('a', 'Harbour')]);
    render(<BrandingLoginTab />);
    fireEvent.click(screen.getByRole('radio', { name: 'Harbour' }));
    expect(state().login?.scene).toBe('custom:a');
    expect(screen.queryByText('Scene colour')).toBeNull();
    click('Preview sign-in screen');
    expect(within(screen.getByRole('dialog')).getByTestId('sign-in-art').dataset.scene).toBe('custom:a');
  });
});

describe('scenes in Layout Packs', () => {
  it('exports scenes without any page, and names the site a picture comes from on import', () => {
    setScenes([make('a', 'Harbour', { type: 'image', src: 'https://pics.example.com/a.jpg' })]);
    render(<PacksTab />);
    expect((screen.getByRole('button', { name: 'Generate Pack' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Include my scenes (1)'));
    click('Generate Pack');
    const text = screen.getByLabelText('Exported layout pack').textContent!;
    fireEvent.change(screen.getByLabelText('Pack TOML content'), { target: { value: text } });
    click('Parse & Preview');
    expect(screen.getByText(/Harbour \(loads a picture from pics\.example\.com\)/)).toBeTruthy();
  });
});
