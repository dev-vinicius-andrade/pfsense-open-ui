import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { SidebarContent } from '../Sidebar';

function renderSidebar(collapsed: boolean) {
  return render(
    <ThemeProvider theme={createTheme()}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <SidebarContent showLabels={!collapsed} collapsed={collapsed} onNavigate={() => {}} />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

const lists = () => [...document.querySelectorAll('ul.MuiList-root')] as HTMLElement[];
const toolbar = () => document.querySelector('.MuiToolbar-root') as HTMLElement;

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
  useConfigStore.getState().addCustomPage({ id: 'lab', title: 'Lab', icon: 'Router', slug: 'lab' });
});

describe('sidebar icon rail', () => {
  it('centres every list and the logo on the rail axis when collapsed', () => {
    renderSidebar(true);
    expect(lists().length).toBeGreaterThanOrEqual(2); // My pages + navigation
    for (const list of lists()) {
      const style = getComputedStyle(list);
      expect(style.display).toBe('flex');
      expect(style.flexDirection).toBe('column');
      expect(style.alignItems).toBe('center');
      expect(style.paddingLeft).toBe('0px');
      expect(style.paddingRight).toBe('0px');
    }
    expect(getComputedStyle(toolbar()).justifyContent).toBe('center');
    // Buttons stay 40px squares with symmetric borders, so the icon sits on the button centre.
    const button = screen.getAllByRole('button').find((b) => b.classList.contains('MuiListItemButton-root'))!;
    const style = getComputedStyle(button);
    expect(style.width).toBe('40px');
    expect(style.borderLeftWidth).toBe(style.borderRightWidth);
  });

  it('keeps the expanded layout unchanged', () => {
    renderSidebar(false);
    for (const list of lists()) {
      expect(getComputedStyle(list).alignItems).not.toBe('center');
      expect(getComputedStyle(list).display).not.toBe('flex');
    }
    expect(getComputedStyle(toolbar()).justifyContent).toBe('space-between');
  });
});
