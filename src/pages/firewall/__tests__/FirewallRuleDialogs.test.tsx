import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { MemoryRouter } from 'react-router-dom';
import { FirewallRuleContext, type FirewallRuleContextValue } from '../useFirewallRuleContext';
import { FirewallRuleDialogs } from '../FirewallRuleDialogs';
import { FLOATING_TAB_KEY, resolveActiveInterfaceTab } from '../activeInterfaceTab';

const WAN = { id: 'wan', if: 'vtnet0', descr: 'WAN', enable: true, ipv4_type: 'dhcp', ipv6_type: 'none' };
const LAN = { id: 'lan', if: 'vtnet1', descr: 'LAN', enable: true, ipv4_type: 'static', ipv6_type: 'none' };

// The dialog pulls in MUI and react-hook-form; under a loaded full run the first render can take seconds.
const LOAD = { timeout: 10000 };

const box = vi.hoisted(() => ({ interfaces: [] as unknown[], create: vi.fn() }));

vi.mock('@/api/modules/interfaces', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/interfaces')>()),
  fetchInterfaces: async () => box.interfaces,
}));

vi.mock('@/api/modules/firewall', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/firewall')>()),
  createFirewallRule: (...args: unknown[]) => box.create(...args),
}));

function renderCreateDialog(url: string) {
  const ctx = {
    editingRule: null,
    setEditingRule: vi.fn(),
    dialogOpen: true,
    setDialogOpen: vi.fn(),
    hasPendingChanges: false,
    setHasPendingChanges: vi.fn(),
    deleteTarget: null,
    setDeleteTarget: vi.fn(),
    handleCreate: vi.fn(),
    handleEdit: vi.fn(),
    copySource: null,
    addAtTop: false,
    handleCreateTop: vi.fn(),
    handleCopy: vi.fn(),
  } as FirewallRuleContextValue;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={[url]}>
          <FirewallRuleContext.Provider value={ctx}>
            <FirewallRuleDialogs />
          </FirewallRuleContext.Provider>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
}

async function saveNewRule() {
  fireEvent.click(screen.getByRole('button', { name: 'Save Rule' }));
  await waitFor(() => expect(box.create).toHaveBeenCalled(), LOAD);
  return box.create.mock.calls[0][0] as { interfaces: string[]; floating: boolean };
}

beforeEach(() => {
  box.create.mockReset();
  box.create.mockResolvedValue({ data: {} });
});

describe('resolveActiveInterfaceTab', () => {
  it('keeps an interface the box has and the floating tab', () => {
    expect(resolveActiveInterfaceTab('lan', [WAN, LAN])).toBe('lan');
    expect(resolveActiveInterfaceTab(FLOATING_TAB_KEY, [WAN])).toBe(FLOATING_TAB_KEY);
  });

  it('falls back to the first interface for a missing, empty or unknown parameter', () => {
    expect(resolveActiveInterfaceTab('lan', [WAN])).toBe('wan');
    expect(resolveActiveInterfaceTab(null, [WAN, LAN])).toBe('wan');
    expect(resolveActiveInterfaceTab('', [WAN])).toBe('wan');
    expect(resolveActiveInterfaceTab('lan', [])).toBe('');
  });

  it('takes the parameter as it is until the interfaces have loaded', () => {
    expect(resolveActiveInterfaceTab('lan', undefined)).toBe('lan');
    expect(resolveActiveInterfaceTab(null, undefined)).toBe('');
  });
});

describe('FirewallRuleDialogs new rule interface', { timeout: 30000 }, () => {
  it('posts the first interface, not lan, when ?iface=lan names an interface a WAN-only box lacks', async () => {
    box.interfaces = [WAN];
    renderCreateDialog('/firewall?iface=lan');
    expect(await screen.findByText('WAN (vtnet0)', {}, LOAD)).toBeTruthy();
    expect(await saveNewRule()).toMatchObject({ interfaces: ['wan'], floating: false });
  });

  it('keeps the selected lan tab on a box that has LAN', async () => {
    box.interfaces = [WAN, LAN];
    renderCreateDialog('/firewall?iface=lan');
    expect(await screen.findByText('LAN (vtnet1)', {}, LOAD)).toBeTruthy();
    expect(await saveNewRule()).toMatchObject({ interfaces: ['lan'], floating: false });
  });

  it('defaults to the first interface without ?iface=', async () => {
    box.interfaces = [WAN, LAN];
    renderCreateDialog('/firewall');
    expect(await screen.findByText('WAN (vtnet0)', {}, LOAD)).toBeTruthy();
    expect(await saveNewRule()).toMatchObject({ interfaces: ['wan'] });
  });
});

describe('FirewallRuleDialogs save errors', { timeout: 30000 }, () => {
  it("keeps the dialog open and shows the REST API's reason when the save is refused", async () => {
    box.interfaces = [WAN];
    box.create.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 400'), {
        response: { status: 400, data: { code: 400, status: 'bad request', message: 'Field `interface` must be one of [wan, any]' } },
      }),
    );
    renderCreateDialog('/firewall');
    expect(await screen.findByText('WAN (vtnet0)', {}, LOAD)).toBeTruthy();
    await saveNewRule();
    const alert = await screen.findByRole('alert', {}, LOAD);
    expect(alert.textContent).toContain('Field `interface` must be one of [wan, any]');
    expect(alert.closest('[role="dialog"]')).not.toBeNull();
  });
});
