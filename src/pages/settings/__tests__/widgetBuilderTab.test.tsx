import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';
import { ThemeProvider, createTheme } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useConfigStore } from '@/stores/configStore';
import { WidgetBuilderTab } from '../WidgetBuilderTab';

function renderTab() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SnackbarProvider>
          <ThemeProvider theme={createTheme()}>
            <WidgetBuilderTab />
          </ThemeProvider>
        </SnackbarProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
});

describe('WidgetBuilderTab config widget form', () => {
  it('lets a data source be picked from the grouped list and saves the widget', async () => {
    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Create Your First Widget' }));

    fireEvent.change(screen.getByRole('textbox', { name: /Widget Title/ }), { target: { value: 'CPU tile' } });

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Data Source' }));
    const listbox = await screen.findByRole('listbox');
    // Categories are headings in the list: clicking one selects nothing and keeps the list open.
    fireEvent.click(within(listbox).getByText('System'));
    expect(screen.getByRole('listbox')).toBeTruthy();
    // (the open menu hides the rest of the page from the accessibility tree)
    expect(screen.getByRole('combobox', { name: 'Data Source', hidden: true }).textContent).not.toBe('System');
    fireEvent.click(within(listbox).getByRole('option', { name: 'CPU Usage' }));

    expect(screen.getByRole('combobox', { name: 'Data Source' }).textContent).toBe('CPU Usage');
    expect(screen.getByText('Current CPU utilization percentage')).toBeTruthy();

    const save = screen.getByRole('button', { name: 'Save Widget' }) as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);

    await waitFor(() => {
      const widgets = useConfigStore.getState().config.dashboard.customWidgets ?? [];
      expect(widgets).toHaveLength(1);
      expect(widgets[0]).toMatchObject({ type: 'config', title: 'CPU tile', dataSource: 'system-cpu' });
    });
  });
});
