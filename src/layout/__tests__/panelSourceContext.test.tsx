import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { MemoryRouter } from 'react-router-dom';
import { Suspense, type ComponentType, type ReactElement } from 'react';
import { TabContainerView } from '../core/TabContainerPanel';
import { instanceDefinition } from '../pagePanels';
import { getPanelContext } from '../panelRegistry';
import { withSourceContext } from '../core/withSourceContext';
import type { PanelLayout } from '../types';

// Side-effect imports: register the firewall and NAT panels and their panel contexts, as the catalog does.
import '@/pages/firewall/panels';
import '@/pages/nat/panels';

const natRow = {
  id: 1,
  disabled: false,
  interface: 'wan',
  protocol: 'tcp',
  source: 'any',
  destination: 'wanip',
  destport: '80',
  target: '10.0.0.5',
  local_port: '8080',
  descr: 'nat-web',
  external: '1.2.3.4',
  ipprotocol: 'inet',
};

vi.mock('@/api/modules/nat', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/nat')>()),
  fetchPortForwards: async () => [natRow],
  fetchOutboundNatMappings: async () => [{ ...natRow, target: '1.2.3.4', targetip: '1.2.3.4' }],
  fetchOutboundNatMode: async () => ({ mode: 'hybrid' }),
  fetchOneToOneNatMappings: async () => [natRow],
}));

vi.mock('@/api/modules/firewall', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/firewall')>()),
  fetchFirewallRules: async () => ({
    data: [
      {
        id: 7,
        position: 0,
        enabled: true,
        action: 'pass',
        interfaces: ['wan'],
        floating: false,
        address_family: 'inet',
        protocol: 'tcp',
        source_type: 'any',
        destination_type: 'any',
        destination_port: '443',
        description: 'allow-https',
      },
    ],
  }),
  fetchAliases: async () => ({ data: [] }),
}));

vi.mock('@/api/modules/interfaces', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/interfaces')>()),
  fetchInterfaces: async () => [
    { id: 'wan', if: 'vtnet0', descr: 'WAN', enable: true, ipv4_type: 'dhcp', ipv6_type: 'none' },
  ],
}));

// Lazy panels, providers and the rule form load on first use; slow under a full parallel test run.
const LOAD = { timeout: 5000 };

const CASES = [
  ['firewall:rule-table', 'allow-https'],
  ['firewall:rule-actions', 'Add Rule'],
  ['nat:port-forwards', 'nat-web'],
  ['nat:outbound-nat', 'nat-web'],
  ['nat:one-to-one-nat', 'nat-web'],
] as const;

function renderInApp(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SnackbarProvider>
        {/* A custom page: neither the firewall nor the NAT page (nor their providers) is mounted. */}
        <MemoryRouter initialEntries={['/firewall/rules-review']}>
          <Suspense fallback={<p>loading</p>}>{ui}</Suspense>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('panel contexts registered by pages', () => {
  it('firewall and nat register one; withSourceContext leaves other pages untouched', () => {
    expect(getPanelContext('firewall')).toBeDefined();
    expect(getPanelContext('nat')).toBeDefined();
    expect(getPanelContext('dashboard')).toBeUndefined();
    const node = <span>plain</span>;
    expect(withSourceContext('dashboard', node)).toBe(node);
    expect(withSourceContext(undefined, node)).toBe(node);
  });
});

describe.each(CASES)('%s outside its page', (ref, expected) => {
  it('renders in a tab container', async () => {
    renderInApp(
      <TabContainerView config={{ orientation: 'top', tabs: [{ id: 't1', label: 'Tab', panelRef: ref }] }} />,
    );
    await waitFor(() => expect(screen.getAllByText(expected).length).toBeGreaterThan(0), LOAD);
    expect(screen.queryByText(/failed to render/)).toBeNull();
  });

  it('renders as a panel instance on another page', async () => {
    const definition = instanceDefinition({ id: 'inst-test', ref });
    expect(definition).toBeDefined();
    const Instance = definition!.component as unknown as ComponentType<{ panelId: string; layout?: PanelLayout }>;
    renderInApp(<Instance panelId="inst-test" />);
    await waitFor(() => expect(screen.getAllByText(expected).length).toBeGreaterThan(0), LOAD);
    expect(screen.queryByText(/failed to render/)).toBeNull();
  });
});

describe('standalone firewall rule table', () => {
  it('opens the edit dialog its own scope provides', async () => {
    renderInApp(
      <TabContainerView
        config={{ orientation: 'top', tabs: [{ id: 't1', label: 'Rules', panelRef: 'firewall:rule-table' }] }}
      />,
    );
    await waitFor(() => expect(screen.getByText('allow-https')).toBeTruthy(), LOAD);
    fireEvent.click(screen.getByRole('button', { name: 'Edit rule' }));
    await waitFor(() => expect(screen.getByText('Edit Firewall Rule')).toBeTruthy(), LOAD);
  });
});
