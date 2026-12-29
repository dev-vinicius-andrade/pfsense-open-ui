import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return {
    api: await import('@/api/modules/diagnostics'),
    ...(await import('../PacketCaptureTab')),
    ...(await import('../NetworkToolsTab')),
    ...(await import('../SystemReportsTab')),
  };
}

const show = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

beforeEach(() => vi.unstubAllEnvs());

describe('diagnostics', () => {
  it('starts, stops, views and downloads a capture', async () => {
    const { PacketCaptureTab, api } = await load();
    show(<PacketCaptureTab />);
    const start = await screen.findByRole('button', { name: 'Start' });
    await vi.waitFor(() => expect(start.hasAttribute('disabled')).toBe(false));
    fireEvent.click(start);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
    expect((await screen.findByLabelText('Captured packets')).textContent).toContain('1.1.1.1.53');
    expect((await api.downloadCapture()).filename).toMatch(/\.pcap$/);
  }, 20_000);

  it('sends only the filter rules that apply', async () => {
    const { api } = await load();
    const client = await import('@/api/client');
    const sent = vi.spyOn(client, 'post');
    await api.startCapture(
      {
        interface: 'em0', preset: 'custom', exclude_untagged: false, include_tagged: false, vlan_level: 1, count: 1, length: 0,
        promiscuous: true,
        rules: [
          { tagged: false, type: 'port', match: 'any', value: '443' },
          { tagged: false, type: 'ipaddress', match: 'all', value: ' ' },
          { tagged: true, type: 'tag', match: 'any', value: '10' },
        ],
      },
      { view_detail: 'normal', view_type: 'default', lookup: false },
    );
    const body = sent.mock.calls[0][1] as { rules: string };
    expect(JSON.parse(body.rules)).toEqual([{ tagged: false, type: 'port', match: 'any', value: '443' }]);
  });

  it('looks up a name', async () => {
    const { NetworkToolsTab } = await load();
    show(<NetworkToolsTab config={{ defaultTool: 'dns' }} />);
    fireEvent.change(screen.getByLabelText('Hostname or IP Address'), { target: { value: 'example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));
    expect(await screen.findByText('192.0.2.10')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add as Alias example_com' })).toBeTruthy();
  });

  it('refuses a host that a command would read as an option', async () => {
    const { api } = await load();
    await expect(api.dnsLookup('-x')).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('reads a report only when it is opened', async () => {
    const { SystemReportsTab } = await load();
    show(<SystemReportsTab />);
    expect(screen.getByText('Choose a report.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Sockets' }));
    expect((await screen.findByRole('table', { name: 'IPv4 sockets' })).textContent).toContain('nginx');
  });
});
