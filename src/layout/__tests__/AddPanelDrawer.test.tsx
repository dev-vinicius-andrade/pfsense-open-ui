import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { MemoryRouter } from 'react-router-dom';
import { useConfigStore } from '@/stores/configStore';
import { AddPanelDrawer } from '../AddPanelDrawer';
import { registerPanels } from '../panelRegistry';
import { PanelInstanceCommandsContext, type PanelInstanceCommands } from '../panelInstanceCommands';
import type { PanelDefinition, PanelInstance, PanelLayout } from '../types';

function panel(id: string, title: string, category: string, visible: boolean, description = '') {
  const definition: PanelDefinition = {
    id,
    title,
    description,
    component: null as unknown as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 100, height: 100 },
    category,
  };
  const layout: PanelLayout = { id, x: 0, y: 0, width: 100, height: 100, visible };
  return { definition, layout };
}

const panels = [
  panel('gateways', 'Gateways', 'network', true, 'Gateway monitoring status'),
  panel('interfaces', 'Interfaces', 'network', false, 'Interface status and traffic'),
  panel('services', 'Services', 'services', false, 'Running services status'),
];

function renderDrawer(onAddPanel = vi.fn(), list = panels) {
  render(
    <ThemeProvider theme={createTheme()}>
      <AddPanelDrawer open onClose={() => {}} panels={list} onAddPanel={onAddPanel} />
    </ThemeProvider>,
  );
  return onAddPanel;
}

describe('AddPanelDrawer', () => {
  it('lists hidden panels with Add buttons and visible ones without', () => {
    renderDrawer();
    expect(screen.getByRole('button', { name: 'Add Interfaces' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add Services' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Gateways' })).toBeNull();
    const gateways = screen.getByRole('listitem', { name: 'Gateways' });
    expect(within(gateways).getByText('Visible')).toBeTruthy();
  });

  it('focuses the search box when opened', () => {
    renderDrawer();
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search widgets' }));
  });

  it('narrows the list as the user types', () => {
    renderDrawer();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search widgets' }), { target: { value: 'traffic' } });
    expect(screen.getByRole('button', { name: 'Add Interfaces' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Services' })).toBeNull();
    expect(screen.queryByRole('listitem', { name: 'Gateways' })).toBeNull();
  });

  it('filters by category chip', () => {
    renderDrawer();
    fireEvent.click(screen.getByRole('button', { name: 'Services' }));
    expect(screen.getByRole('button', { name: 'Add Services' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Interfaces' })).toBeNull();
  });

  it('shows an empty state for no matches and clears the filters', () => {
    renderDrawer();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search widgets' }), { target: { value: 'zzz' } });
    expect(screen.getByText('No widgets match your search.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(screen.getByRole('button', { name: 'Add Services' })).toBeTruthy();
  });

  it('says so when every panel is already showing', () => {
    renderDrawer(vi.fn(), [panels[0]]);
    expect(screen.getByText('Every widget on this page is already showing.')).toBeTruthy();
  });

  it('calls onAddPanel with the panel id and stays open', () => {
    const onAddPanel = renderDrawer();
    fireEvent.click(screen.getByRole('button', { name: 'Add Services' }));
    expect(onAddPanel).toHaveBeenCalledWith('services');
    expect(screen.getByRole('dialog', { name: 'Add widget' })).toBeTruthy();
  });
});

describe('AddPanelDrawer instance sections', () => {
  const ADD_PAGE = 'gal-target';

  beforeEach(() => {
    useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
    useConfigStore.getState().resetToDefaults();
    registerPanels('gal-source', [
      panel('gal-gateways', 'Gallery Gateways', 'network', true, 'Gateway monitoring status').definition,
      panel('gal-firewall-log', 'Gallery Firewall Log', 'security', true, 'Blocked traffic').definition,
    ]);
    registerPanels(ADD_PAGE, [panel('gal-own', 'Gallery Own Panel', 'system', true).definition]);
  });

  function commandsStub(): PanelInstanceCommands & { addInstance: ReturnType<typeof vi.fn> } {
    return {
      addInstance: vi.fn((ref: string) => ({ id: 'inst-new', ref })),
      removeInstance: vi.fn(() => true),
    };
  }

  function renderWithCommands(
    commands: PanelInstanceCommands,
    { list = [panel('gal-own', 'Gallery Own Panel', 'system', true)], instances = [] as PanelInstance[] } = {},
  ) {
    render(
      <MemoryRouter>
        <ThemeProvider theme={createTheme()}>
          <PanelInstanceCommandsContext.Provider value={commands}>
            <AddPanelDrawer
              open
              onClose={() => {}}
              panels={list}
              onAddPanel={vi.fn()}
              pageId={ADD_PAGE}
              instances={instances}
            />
          </PanelInstanceCommandsContext.Provider>
        </ThemeProvider>
      </MemoryRouter>,
    );
  }

  const section = (name: RegExp) => screen.getByRole('region', { name });

  it('shows an empty state with a way to the widget builder when there are no custom widgets', () => {
    renderWithCommands(commandsStub());
    const widgets = section(/^Your widgets/);
    expect(within(widgets).getByText('No custom widgets yet. Build one in UI Preferences > Custom Widgets.')).toBeTruthy();
    const link = within(widgets).getByRole('link', { name: 'Open Custom Widgets' });
    expect(link.getAttribute('href')).toBe('/ui-preferences?tab=custom-widgets');
  });

  it('lists custom widgets with their type and adds one by ref, staying open', () => {
    useConfigStore.getState().addCustomWidget({
      id: 'w-cpu',
      type: 'config',
      title: 'CPU tile',
      dataSource: 'system-cpu',
      displayType: 'stat-card',
      refreshInterval: 30,
    });
    const commands = commandsStub();
    renderWithCommands(commands);
    const widgets = section(/^Your widgets/);
    expect(within(widgets).getByText('Config widget')).toBeTruthy();
    fireEvent.click(within(widgets).getByRole('button', { name: 'Add widget CPU tile to page' }));
    expect(commands.addInstance).toHaveBeenCalledWith('widget:w-cpu');
    expect(within(widgets).getByText('Added')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('CPU tile added to the page.');
    expect(screen.getByRole('dialog', { name: 'Add widget' })).toBeTruthy();
  });

  it('lists catalog panels grouped by source page and adds a copy by ref', () => {
    const commands = commandsStub();
    renderWithCommands(commands);
    const more = section(/^More panels/);
    expect(within(more).getByRole('group', { name: 'Gal Source' })).toBeTruthy();
    fireEvent.click(within(more).getByRole('button', { name: 'Add Gallery Gateways from Gal Source to page' }));
    expect(commands.addInstance).toHaveBeenCalledWith('gal-source:gal-gateways');
  });

  it('offers another copy of panels the page already shows, its own panels included', () => {
    renderWithCommands(commandsStub(), {
      instances: [{ id: 'inst-a', ref: 'gal-source:gal-gateways' }],
    });
    const more = section(/^More panels/);
    expect(within(more).getByRole('button', { name: 'Add another copy of Gallery Gateways from Gal Source' })).toBeTruthy();
    expect(within(more).getByRole('button', { name: 'Add another copy of Gallery Own Panel from Gal Target' })).toBeTruthy();
    expect(within(more).getByRole('button', { name: 'Add Gallery Firewall Log from Gal Source to page' })).toBeTruthy();
  });

  it('filters every section with the search box', () => {
    useConfigStore.getState().addCustomWidget({
      id: 'w-cpu',
      type: 'config',
      title: 'CPU tile',
      dataSource: 'system-cpu',
      displayType: 'stat-card',
      refreshInterval: 30,
    });
    renderWithCommands(commandsStub());
    const search = screen.getByRole('searchbox', { name: 'Search widgets' });

    fireEvent.change(search, { target: { value: 'blocked traffic' } });
    expect(screen.getByRole('button', { name: 'Add Gallery Firewall Log from Gal Source to page' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Gallery Gateways/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /^Your widgets/ })).toBeNull();

    fireEvent.change(search, { target: { value: 'cpu tile' } });
    expect(screen.getByRole('button', { name: 'Add widget CPU tile to page' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: /^More panels/ })).toBeNull();

    // The source page title is searchable too.
    fireEvent.change(search, { target: { value: 'gal source' } });
    expect(screen.getByRole('button', { name: 'Add Gallery Gateways from Gal Source to page' })).toBeTruthy();
  });

  it('hides the instance sections outside a LayoutBuilder', () => {
    renderDrawer();
    expect(screen.queryByRole('region', { name: /^Your widgets/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /^More panels/ })).toBeNull();
  });
});
