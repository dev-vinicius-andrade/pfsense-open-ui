import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { MemoryRouter } from 'react-router-dom';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { useBrandDocumentTitle } from '@/hooks/useBrand';
import { SidebarContent } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';

vi.mock('@/health/HealthChip', () => ({ HealthChip: () => null }));
vi.mock('@/auth/useAuth', () => ({ useAuth: () => ({ user: null, logout: vi.fn() }) }));

function setBrand(name?: string) {
  useConfigStore.setState({
    baseConfig: defaultConfig,
    config: { ...defaultConfig, brand: name === undefined ? undefined : { name } },
  });
}

function TitleProbe() {
  useBrandDocumentTitle();
  return null;
}

function renderShell() {
  return render(
    <ThemeProvider theme={createTheme()}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <SidebarContent showLabels collapsed={false} onNavigate={() => {}} />
        <TopBar />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setBrand();
});

describe('brand name', () => {
  it('defaults to pfSense UI in the menu and the browser tab', () => {
    renderShell();
    render(<TitleProbe />);
    expect(screen.getAllByText(/^pfSense UI/).length).toBeGreaterThanOrEqual(2);
    expect(document.title).toBe('pfSense UI');
  });

  it('shows the configured name in the menu, the header and the browser tab', () => {
    setBrand('Home Lab');
    renderShell();
    render(<TitleProbe />);
    expect(screen.getAllByText(/^Home Lab/).length).toBe(2);
    expect(screen.queryByText(/^pfSense UI/)).toBeNull();
    expect(document.title).toBe('Home Lab');
  });

  it('follows a change made while the app is open', () => {
    render(<TitleProbe />);
    expect(document.title).toBe('pfSense UI');
    useConfigStore.getState().updateBrand({ name: 'Edge Router' });
    return vi.waitFor(() => expect(document.title).toBe('Edge Router'));
  });
});
