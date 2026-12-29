import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleCaptivePortalMock } from '@/mocks/captivePortalMock';
import { CaptivePortalSection } from '../captivePortal/CaptivePortalSection';
import { CaptivePortalStatusView } from '../../status/captivePortalSection';

const calls = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[], missing: false }));

vi.mock('@/api/client', () => {
  const answer = async (method: string, url: string, body?: unknown) => {
    if (calls.missing) throw Object.assign(new Error('Not found'), { response: { status: 404 } });
    if (body) calls.sent.push(JSON.parse((body as { input: string }).input));
    return handleCaptivePortalMock(method, url.replace('/openui/', ''), body);
  };
  return {
    get: (url: string) => answer('GET', url),
    patch: (url: string, body: unknown) => answer('PATCH', url, body),
    post: vi.fn(),
  };
});

const show = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);

beforeEach(() => {
  calls.sent.length = 0;
  calls.missing = false;
});

describe('captive portal', () => {
  it('lists the zones and adds a MAC address to the selected one', async () => {
    show(<CaptivePortalSection dense={false} />);
    fireEvent.click(await screen.findByRole('tab', { name: 'MACs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add MAC address' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox', { name: /MAC address/ }), { target: { value: '02:00:00:00:00:99' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('02:00:00:00:00:99')).toBeTruthy();
    expect(calls.sent[0]).toMatchObject({ action: 'mac_save', zone: 'guests', previous: '', mac: '02:00:00:00:00:99', mac_action: 'pass' });
  });

  it('saves the zone settings without answering back a secret', async () => {
    show(<CaptivePortalSection dense={false} />);
    const idle = await screen.findByRole('textbox', { name: 'Idle timeout (minutes)' });
    fireEvent.change(idle, { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.sent).toHaveLength(1));
    expect(calls.sent[0]).toMatchObject({ action: 'settings', zone: 'guests', idletimeout: '45', cinterface: ['lan'] });
  });

  it('says that the endpoint is missing', async () => {
    calls.missing = true;
    show(<CaptivePortalSection dense={false} />);
    expect(await screen.findByText(/does not have this part installed/)).toBeTruthy();
  });

  it('disconnects a user after asking', async () => {
    show(<CaptivePortalStatusView showMac showTraffic dense={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect visitor' }));
    expect(calls.sent).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Disconnect' }));
    expect(await screen.findByText('Nobody is logged in.')).toBeTruthy();
    expect(calls.sent[0]).toEqual({ action: 'disconnect', zone: 'guests', sessionid: 'demo1' });
  });
});
