import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { defaultConfig } from '@/config/defaults';
import { customPanelShapeSchema } from '@/config/panelShapeSchema';
import { diffConfig } from '@/config/layered';
import { PANEL_SHAPE_OPTIONS } from '@/layout/panelShape';
import { useConfigStore } from '@/stores/configStore';
import { PanelShapeControl } from '../PanelShapeControl';

const gem = customPanelShapeSchema.parse({ id: 'gem', name: 'Gem', corners: { topLeft: { style: 'cut', size: 20 } } });
const config = () => useConfigStore.getState().config;
const setConfig = (patch: object) => useConfigStore.setState({ config: { ...defaultConfig, ...patch }, baseConfig: defaultConfig });
const using = (panelShape: string) => ({ layout: { ...defaultConfig.layout, panelShape } });
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  setConfig({});
});

describe('PanelShapeControl', () => {
  it('shows a tile per built-in and per custom shape, and picks one', () => {
    setConfig({ customShapes: [gem] });
    render(<PanelShapeControl />);
    const tiles = within(screen.getByRole('group', { name: 'Panel shape' })).getAllByRole('button');
    expect(tiles).toHaveLength(PANEL_SHAPE_OPTIONS.length + 1);
    expect(pressed('Rounded panels')).toBe('true');
    click('Octagon panels');
    expect(config().layout.panelShape).toBe('octagon');
    click('Gem panels');
    expect(config().layout.panelShape).toBe('custom:gem');
    expect(pressed('Gem panels')).toBe('true');
    click('Reset to default');
    expect(config().layout.panelShape).toBeUndefined();
  });

  it('marks Rounded when the shape in use no longer exists', () => {
    setConfig(using('custom:gone'));
    render(<PanelShapeControl />);
    expect(pressed('Rounded panels')).toBe('true');
  });

  it('creates a shape from the form and puts it in use', () => {
    render(<PanelShapeControl />);
    click('New shape');
    const dialog = within(screen.getByRole('dialog', { name: 'New panel shape' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Create' }));
    expect(dialog.getByRole('alert').textContent).toBe('Give the shape a name.');

    fireEvent.change(dialog.getByLabelText('Shape name'), { target: { value: 'My Ship!' } });
    fireEvent.change(dialog.getByLabelText('Top right corner'), { target: { value: 'scoop' } });
    fireEvent.change(dialog.getByRole('slider', { name: 'Top right corner size' }), { target: { value: 12 } });
    fireEvent.change(dialog.getByLabelText('Bottom edge'), { target: { value: 'wave' } });
    fireEvent.change(dialog.getByRole('slider', { name: 'Bottom edge count' }), { target: { value: 5 } });
    // The preview is a panel with a title and a body.
    const preview = within(dialog.getByRole('group', { name: 'Preview' }));
    expect(preview.getAllByText('My Ship!').length).toBeGreaterThan(0);
    expect(preview.getByText(/Sample content/)).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Create' }));

    expect(config().layout.panelShape).toBe('custom:my-ship');
    expect(config().customShapes?.[0]).toMatchObject({
      id: 'my-ship',
      name: 'My Ship!',
      corners: { topRight: { style: 'scoop', size: 12 } },
      edges: { bottom: { style: 'wave', count: 5 } },
    });
  });

  it('renames without changing the id, so the shape stays in use', () => {
    setConfig({ customShapes: [gem], ...using('custom:gem') });
    render(<PanelShapeControl />);
    click('Edit Gem');
    fireEvent.change(screen.getByLabelText('Shape name'), { target: { value: 'Ruby' } });
    click('Save');
    expect(config().customShapes).toEqual([{ ...gem, name: 'Ruby' }]);
    expect(config().layout.panelShape).toBe('custom:gem');
  });

  it('cancels without saving', () => {
    setConfig({ customShapes: [gem] });
    render(<PanelShapeControl />);
    click('Edit Gem');
    fireEvent.change(screen.getByLabelText('Shape name'), { target: { value: 'Ruby' } });
    click('Cancel');
    expect(config().customShapes).toEqual([gem]);
  });

  it('duplicates your shape, and copies a built-in to start from', async () => {
    setConfig({ customShapes: [gem], ...using('hex') });
    render(<PanelShapeControl />);
    click('Duplicate Gem');
    click('Create');
    expect(config().customShapes?.[1]).toEqual({ ...gem, id: 'gem-copy', name: 'Gem copy' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    click('Hex panels');
    click('Copy current shape');
    click('Create');
    expect(config().customShapes?.[2]).toMatchObject({ id: 'hex-copy', corners: { bottomLeft: { style: 'cut', size: 18 } } });
  });

  it('copies the plain card with its round corners', () => {
    render(<PanelShapeControl />);
    click('Copy current shape');
    click('Create');
    expect(config().customShapes?.[0]).toMatchObject({ name: 'Rounded copy', corners: { bottomRight: { style: 'round', size: 8 } } });
  });

  it('deletes after a confirm; panels that used it go back to the admin shape', () => {
    const base = { ...defaultConfig, ...using('leaf') } as typeof defaultConfig;
    useConfigStore.setState({ baseConfig: base, config: { ...base, customShapes: [gem], ...using('custom:gem') } as typeof defaultConfig });
    render(<PanelShapeControl />);
    click('Delete Gem');
    expect(config().customShapes).toHaveLength(1);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(config().customShapes).toEqual([]);
    expect(config().layout.panelShape).toBe('leaf');
    expect(diffConfig(base, config())).toEqual({ customShapes: [] });
  });
});
