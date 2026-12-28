import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as system from '@/api/modules/system';
import { DiagnosticsTab } from '../DiagnosticsTab';

vi.mock('@/components/terminal/TerminalDiagnosticsTab', () => ({ TerminalDiagnosticsTab: () => null }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('reboot', () => {
  it('asks for the hostname before it reboots', async () => {
    vi.spyOn(system, 'fetchHostname').mockResolvedValue({ data: { hostname: 'fw1' } } as never);
    vi.spyOn(system, 'fetchArpTable').mockResolvedValue({ data: [] } as never);
    const reboot = vi.spyOn(system, 'rebootSystem').mockResolvedValue({ data: { message: 'ok' } } as never);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DiagnosticsTab />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reboot System' }));
    const confirm = screen.getByRole('button', { name: 'Reboot' }) as HTMLButtonElement;
    await waitFor(() => expect(screen.getByText('fw1')).toBeTruthy());
    expect(confirm.disabled).toBe(true);

    fireEvent.change(screen.getByRole('textbox', { name: '' }), { target: { value: 'fw1' } });
    fireEvent.click(confirm);

    await waitFor(() => expect(reboot).toHaveBeenCalled());
    expect(await screen.findByText(/The firewall is rebooting/)).toBeTruthy();
  });
});
