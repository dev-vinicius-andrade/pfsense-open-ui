import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const vpn = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock('@/api/modules/vpn', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/modules/vpn')>();
  const phase1 = actual.normalizeIpsecPhase1({
    id: 0, ikeid: 1, disabled: false, iketype: 'ikev2', mode: null, protocol: 'inet', interface: 'wan', remote_gateway: '203.0.113.9',
    authentication_method: 'pre_shared_key', lifetime: 28800, nat_traversal: 'on', descr: 'site', certref: null, caref: null,
    encryption: [{ encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 256, hash_algorithm: 'sha256', dhgroup: 14 }],
  });
  return {
    ...actual,
    fetchIpsecPhase1s: async () => ({ data: [phase1] }),
    fetchIpsecPhase2s: async () => ({ data: [] }),
    fetchIpsecSaStatus: async () => ({ data: [] }),
    updateIpsecPhase1: (...args: unknown[]) => vpn.update(...args),
  };
});

import { IpsecTab } from '../IpsecTab';

describe('IpsecTab phase 1 save errors', { timeout: 30000 }, () => {
  it("keeps the dialog open and shows the REST API's reason when the edit is refused", async () => {
    vpn.update.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 400'), {
        response: { status: 400, data: { code: 400, status: 'bad request', message: "Field 'rekey_time' must be less than the 'lifetime' field's current value." } },
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <IpsecTab />
      </QueryClientProvider>,
    );

    fireEvent.click((await screen.findAllByRole('button', { name: /edit/i }, { timeout: 10000 }))[0]);
    fireEvent.change(screen.getByLabelText('Lifetime (seconds)'), { target: { value: '3600' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Phase 1' }));

    const dialog = screen.getByRole('dialog');
    const alert = await within(dialog).findByRole('alert', {}, { timeout: 10000 });
    expect(alert.textContent).toContain("Field 'rekey_time' must be less than the 'lifetime' field's current value.");
    expect(vpn.update).toHaveBeenCalledTimes(1);
  });
});
