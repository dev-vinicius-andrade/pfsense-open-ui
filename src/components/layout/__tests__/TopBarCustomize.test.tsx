import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { MemoryRouter } from 'react-router-dom';
import { useConfigStore } from '@/stores/configStore';
import { useUiStore } from '@/stores/uiStore';
import { TopBar } from '../TopBar';

vi.mock('@/health/HealthChip', () => ({ HealthChip: () => null }));
vi.mock('@/auth/useAuth', () => ({ useAuth: () => ({ user: null, logout: vi.fn() }) }));

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider theme={createTheme()}>
        <TopBar />
      </ThemeProvider>
    </MemoryRouter>,
  );
}

const customize = () => screen.queryByRole('button', { name: 'customize page layout' });

beforeEach(() => {
  useUiStore.setState({ layoutEditMode: false });
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
  useConfigStore.getState().addCustomPage({ id: 'lab', title: 'Lab', icon: 'Router', slug: 'my-lab' });
  useConfigStore.getState().addCustomPage({ id: 'tunnels', title: 'Tunnels', icon: 'Shield', slug: 'tunnels', parent: 'vpn' });
  useConfigStore.getState().addCustomPage({ id: 'blocked', title: 'Blocked', icon: 'Shield', slug: 'blocked', parent: 'firewall' });
});

describe('TopBar Customize button', () => {
  it('shows on a custom page, which has no registered panels', () => {
    renderAt('/p/my-lab');
    expect(customize()).toBeTruthy();
  });

  it('shows on a custom page placed under VPN', () => {
    renderAt('/vpn/tunnels');
    expect(customize()).toBeTruthy();
  });

  it('shows on a custom page placed under Firewall', () => {
    renderAt('/firewall/blocked');
    expect(customize()).toBeTruthy();
  });

  it('stays hidden on an unknown /p/ page and on pages without panels', () => {
    renderAt('/p/nope');
    expect(customize()).toBeNull();
  });
});
