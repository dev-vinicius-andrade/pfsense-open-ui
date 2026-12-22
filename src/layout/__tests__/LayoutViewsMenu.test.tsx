import { lazy } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { useUiStore } from '@/stores/uiStore';
import { LayoutBuilder } from '../LayoutBuilder';
import { registerPanels } from '../panelRegistry';
import { loadViewsState } from '../layoutViews';
import type { PageLayout, PanelDefinition } from '../types';

const PAGE = 'lb-views';
const KEY = `pfsense-layout-${PAGE}`;

const panel: PanelDefinition = {
  id: 'p1',
  title: 'Panel One',
  description: '',
  component: lazy(() => Promise.resolve({ default: () => <div>panel-one-body</div> })),
  defaultLayout: { x: 0, y: 0, width: 400, height: 200 },
  category: 'test',
};

function storedLayout(x: number): string {
  return JSON.stringify({
    pageId: PAGE,
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    updatedAt: 1,
    panels: [{ id: 'p1', x, y: 0, width: 400, height: 200, visible: true }],
  });
}

const mainX = () => {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as PageLayout).panels[0].x : null;
};

const ui = () => (
  <ThemeProvider theme={createTheme()}>
    <LayoutBuilder pageId={PAGE} />
  </ThemeProvider>
);

const viewsButton = () => screen.getByRole('button', { name: /^Layout view:/ });

function openMenu() {
  fireEvent.click(viewsButton());
  return screen.getByRole('menu', { name: 'Layout views' });
}

async function saveAs(name: string) {
  fireEvent.click(within(openMenu()).getByRole('menuitem', { name: /Save current layout as view/ }));
  const dialog = screen.getByRole('dialog', { name: 'Save layout as view' });
  fireEvent.change(within(dialog).getByLabelText('View name'), { target: { value: name } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save view' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  registerPanels(PAGE, [panel]);
  useUiStore.setState({ layoutEditMode: false });
});

describe('LayoutViewsMenu', () => {
  it('lists Default and saved views, saves the current layout and switches between them', async () => {
    localStorage.setItem(KEY, storedLayout(40));
    render(ui());
    expect(viewsButton().textContent).toContain('Default');

    const menu = openMenu();
    expect(within(menu).getByRole('menuitem', { name: 'Default' })).toBeTruthy();
    // Rename/Duplicate/Delete are edit-mode only.
    expect(within(menu).queryByRole('menuitem', { name: /Rename/ })).toBeNull();
    fireEvent.keyDown(menu, { key: 'Escape' });

    await saveAs('Wide');
    expect(viewsButton().textContent).toContain('Wide');
    expect(loadViewsState(PAGE).views.map((v) => v.name)).toEqual(['Wide']);

    // Rearranging saves into the main key while "Wide" is active.
    localStorage.setItem(KEY, storedLayout(200));

    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: 'Default' }));
    expect(viewsButton().textContent).toContain('Default');
    expect(localStorage.getItem(KEY)).toBeNull();

    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: 'Wide' }));
    expect(viewsButton().textContent).toContain('Wide');
    expect(mainX()).toBe(200);
  });

  it('rejects a duplicate name in the save dialog', async () => {
    render(ui());
    await saveAs('Ops');
    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: /Save current layout as view/ }));
    const dialog = screen.getByRole('dialog', { name: 'Save layout as view' });
    fireEvent.change(within(dialog).getByLabelText('View name'), { target: { value: ' ops ' } });
    expect(within(dialog).getByText('A view with this name already exists.')).toBeTruthy();
    expect((within(dialog).getByRole('button', { name: 'Save view' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('switching views in edit mode ends the session and keeps its changes', async () => {
    localStorage.setItem(KEY, storedLayout(40));
    render(ui());
    await saveAs('Mine');
    act(() => useUiStore.setState({ layoutEditMode: true }));

    fireEvent.click(screen.getByRole('button', { name: 'Fit width' }));
    const edited = localStorage.getItem(KEY);
    expect(edited).not.toBe(storedLayout(40));

    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: 'Default' }));
    expect(useUiStore.getState().layoutEditMode).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull();

    // The edit made before switching was written back into "Mine".
    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: 'Mine' }));
    expect(localStorage.getItem(KEY)).toBe(JSON.stringify({ ...JSON.parse(edited!), pageId: PAGE }));
  });

  it('renames, duplicates and deletes the active view in edit mode', async () => {
    render(ui());
    await saveAs('First');
    act(() => useUiStore.setState({ layoutEditMode: true }));

    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: /Rename view/ }));
    const dialog = screen.getByRole('dialog', { name: 'Rename view' });
    fireEvent.change(within(dialog).getByLabelText('View name'), { target: { value: 'Renamed' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rename' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(viewsButton().textContent).toContain('Renamed');
    // Rename does not end the edit session.
    expect(useUiStore.getState().layoutEditMode).toBe(true);

    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: 'Duplicate view' }));
    expect(loadViewsState(PAGE).views.map((v) => v.name)).toEqual(['Renamed', 'Renamed copy']);

    fireEvent.click(within(openMenu()).getByRole('menuitem', { name: /Delete view/ }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Delete view?' })).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(viewsButton().textContent).toContain('Default');
    expect(loadViewsState(PAGE).views.map((v) => v.name)).toEqual(['Renamed copy']);
    expect(useUiStore.getState().layoutEditMode).toBe(false);
  });

  it('disables Rename/Duplicate/Delete while Default is active', () => {
    useUiStore.setState({ layoutEditMode: true });
    render(ui());
    const menu = openMenu();
    for (const name of [/Rename view/, 'Duplicate view', /Delete view/]) {
      expect(within(menu).getByRole('menuitem', { name }).getAttribute('aria-disabled')).toBe('true');
    }
    useUiStore.setState({ layoutEditMode: false });
  });
});
