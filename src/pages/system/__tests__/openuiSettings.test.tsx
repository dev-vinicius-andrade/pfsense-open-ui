import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { handleOpenUiMock } from '@/mocks/openuiMock';

const calls = vi.hoisted(() => ({ sent: [] as { path: string; input: Record<string, unknown> }[] }));
vi.mock('@/api/client', () => ({
  get: async (path: string) => handleOpenUiMock('GET', path, undefined),
  patch: async (path: string, body: { input: string }) => {
    calls.sent.push({ path, input: JSON.parse(body.input) });
    return handleOpenUiMock('PATCH', path, body);
  },
}));

import { UserManagerSettings } from '../UserManagerSettings';
import { GeneralSetupExtras } from '../GeneralSetupExtras';
import { fetchSystemGeneral, systemGeneralKey } from '@/api/modules/openuiSystem';
import { useQuery } from '@tanstack/react-query';

function Extras() {
  const query = useQuery({ queryKey: systemGeneralKey, queryFn: fetchSystemGeneral });
  return <GeneralSetupExtras query={query} showDns onDirtyChange={() => {}} />;
}

const renderWithQuery = (element: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{element}</QueryClientProvider>);

beforeEach(() => { calls.sent = []; });

describe('settings through the companion endpoints', () => {
  it('saves the session timeout', async () => {
    renderWithQuery(<UserManagerSettings />);
    fireEvent.change(await screen.findByLabelText('Session timeout (minutes)'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    await waitFor(() => expect(calls.sent).toHaveLength(1));
    expect(calls.sent[0]).toMatchObject({
      path: '/openui/system/user_settings',
      input: { session_timeout: '30', authmode: 'Local Database' },
    });
  });

  it('sends only the changed General Setup values, with the hostname of a DNS server', async () => {
    renderWithQuery(<Extras />);
    fireEvent.change((await screen.findAllByLabelText('TLS hostname'))[1], { target: { value: 'dns.google' } });
    fireEvent.click(screen.getByRole('button', { name: /Save DNS/ }));

    await waitFor(() => expect(calls.sent).toHaveLength(1));
    expect(Object.keys(calls.sent[0].input)).toEqual(['dns']);
    expect(calls.sent[0].input.dns).toContainEqual({ server: '8.8.8.8', host: 'dns.google', gateway: '' });
  });
});
