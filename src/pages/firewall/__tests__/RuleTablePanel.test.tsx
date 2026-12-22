import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { MemoryRouter } from 'react-router-dom';
import type { FirewallRule } from '@/api/modules/firewall';
import { computeDefaultLayout } from '@/layout/defaultLayouts';
import { resolvePanelWidth, resolvePanelX } from '@/layout/resolveWidth';
import { FirewallRuleContext, type FirewallRuleContextValue } from '../useFirewallRuleContext';
import { FIREWALL_PANELS } from '../panels';
import { RuleTablePanel } from '../panels/RuleTablePanel';

const rules = vi.hoisted(() => ({ current: [] as unknown[] }));

vi.mock('@/api/modules/firewall', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/firewall')>()),
  fetchFirewallRules: async () => ({ data: rules.current }),
}));

vi.mock('@/api/modules/interfaces', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/interfaces')>()),
  fetchInterfaces: async () => [
    { id: 'wan', if: 'vtnet0', descr: 'WAN', enable: true, ipv4_type: 'dhcp', ipv6_type: 'none' },
  ],
}));

function rule(id: number, enabled: boolean, description: string): FirewallRule {
  return {
    id,
    position: id,
    enabled,
    action: 'pass',
    interface: 'wan',
    address_family: 'inet',
    protocol: 'tcp',
    source_type: 'any',
    destination_type: 'any',
    destination_port: '443',
    description,
  } as FirewallRule;
}

function renderTable(handleCreate = vi.fn()) {
  const ctx = {
    editingRule: null,
    setEditingRule: vi.fn(),
    dialogOpen: false,
    setDialogOpen: vi.fn(),
    hasPendingChanges: false,
    setHasPendingChanges: vi.fn(),
    deleteTarget: null,
    setDeleteTarget: vi.fn(),
    handleCreate,
    handleEdit: vi.fn(),
  } as FirewallRuleContextValue;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={['/firewall/rules?iface=wan']}>
          <FirewallRuleContext.Provider value={ctx}>
            <RuleTablePanel panelId="rule-table" />
          </FirewallRuleContext.Provider>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
  return handleCreate;
}

beforeEach(() => {
  rules.current = [];
});

describe('firewall rules default layout', () => {
  it('puts tabs and actions in one toolbar row above the table, with no overlap', () => {
    const layout = computeDefaultLayout('firewall', FIREWALL_PANELS);
    const width = 1200;
    const boxes = layout.panels.map((p) => {
      const w = resolvePanelWidth(p.width, width) as number;
      return { id: p.id, x: resolvePanelX(p.x, p.xPct, width), y: p.y, w, h: p.height };
    });
    for (const a of boxes) {
      for (const b of boxes) {
        if (a.id >= b.id) continue;
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
      }
    }
    const byId = Object.fromEntries(boxes.map((b) => [b.id, b]));
    expect(byId['interface-tabs'].y).toBe(byId['rule-actions'].y);
    expect(byId['rule-table'].y).toBeGreaterThanOrEqual(byId['interface-tabs'].y + byId['interface-tabs'].h);
    expect(layout.defaultsVersion).toBe(2);
  });
});

describe('RuleTablePanel', () => {
  it('shows an empty state with an Add Rule call to action when the interface has no rules', async () => {
    const handleCreate = renderTable();
    expect(await screen.findByText('No rules on WAN')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Rule' }));
    expect(handleCreate).toHaveBeenCalledTimes(1);
  });

  it('shows each rule status as text, not colour only', async () => {
    rules.current = [rule(1, true, 'allow-https'), rule(2, false, 'old-rule')];
    renderTable();
    expect(await screen.findByText('allow-https')).toBeTruthy();
    expect(screen.getByText('Enabled')).toBeTruthy();
    expect(screen.getByText('Disabled')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeTruthy();
  });
});
