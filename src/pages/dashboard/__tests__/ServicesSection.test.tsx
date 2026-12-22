import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('@/api/modules/status', () => ({
  fetchServices: vi.fn(),
}));

import { fetchServices } from '@/api/modules/status';
import { ServicesSection, type ServicesConfig } from '../ServicesSection';

const services = [
  { id: '1', name: 'unbound', status: 'running', category: 'dns', description: 'DNS Resolver' },
  { id: '2', name: 'wireguard', status: 'stopped', category: 'vpn', description: 'WireGuard' },
] as const;

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderSection(config: ServicesConfig) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<ServicesSection config={config} />} />
          <Route path="/services" element={<LocationProbe />} />
          <Route path="/vpn/wireguard" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const base: ServicesConfig = { layout: 'grid', showDescription: true, showStatusIcon: true, compactMode: false };

describe('ServicesSection', () => {
  beforeEach(() => {
    vi.mocked(fetchServices).mockReset();
    vi.mocked(fetchServices).mockResolvedValue([...services]);
  });

  it('navigates to the WireGuard tab when the wireguard grid tile is clicked', async () => {
    renderSection(base);
    const tile = await screen.findByRole('link', { name: 'wireguard, offline, open WireGuard' });
    fireEvent.click(tile);
    expect(screen.getByTestId('location').textContent).toBe('/vpn/wireguard');
  });

  it('navigates to the services page when the unbound grid tile is clicked', async () => {
    renderSection(base);
    const tile = await screen.findByRole('link', { name: 'unbound, online, open services' });
    fireEvent.click(tile);
    expect(screen.getByTestId('location').textContent).toBe('/services');
  });

  it('navigates when a list row is activated with the keyboard', async () => {
    renderSection({ ...base, layout: 'list', compactMode: true });
    const row = await screen.findByRole('link', { name: 'unbound, online, open services' });
    row.focus();
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(screen.getByTestId('location').textContent).toBe('/services');
  });

  it('exposes every service as a focusable link', async () => {
    renderSection(base);
    const links = await screen.findAllByRole('link');
    expect(links).toHaveLength(2);
    links.forEach((link) => expect(link.getAttribute('tabindex')).toBe('0'));
  });
});
