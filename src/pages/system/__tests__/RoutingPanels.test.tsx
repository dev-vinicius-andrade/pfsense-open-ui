import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED, SEED_ALIASES } from '@/mocks/restSeed';

type Body = Record<string, unknown>;
const http = vi.hoisted(() => ({
  writes: [] as { method: string; path: string; body?: Record<string, unknown> }[],
  call: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown; data?: unknown }) => {
    const body = (arg?.data ?? arg?.params ?? arg) as Record<string, unknown> | undefined;
    if (method !== 'GET') http.writes.push({ method, path, body });
    return http.call(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { MutationErrorToaster } from '@/components/shared/MutationErrorToaster';
import { GatewayGroupsPanel } from '../panels/GatewayGroupsPanel';
import { RoutingGatewaysPanel } from '../panels/RoutingGatewaysPanel';
import { StaticRoutesPanel } from '../panels/StaticRoutesPanel';
import { RoutingPendingBanner } from '../routing/RoutingPendingBanner';

// The dialogs pull in MUI and react-hook-form; under a loaded full run a render can take seconds.
const LOAD = { timeout: 10_000 };
const SLOW = 30_000;

let rest: ReturnType<typeof createRestStore>;
const rows = (path: string) => rest.handle('GET', path)!.body.data as Body[];

beforeEach(() => {
  rest = createRestStore({ aliasNames: () => SEED_ALIASES.map((a) => String(a.name)) });
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  http.writes = [];
  http.call = (method, path, body) => {
    if (path === '/firewall/aliases') return { data: SEED_ALIASES };
    const result = rest.handle(method, path, body);
    if (result && result.status >= 400) throw Object.assign(new Error('Request failed'), { response: { status: result.status, data: result.body } });
    return result?.body ?? { data: [] };
  };
});

const show = (path = '/system/routing') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SnackbarProvider>
        <MutationErrorToaster />
        <MemoryRouter initialEntries={[path]}>
          {path === '/system/routing' && <RoutingPendingBanner />}
          <RoutingGatewaysPanel panelId="routing-gateways" />
          <StaticRoutesPanel panelId="static-routes" />
          <GatewayGroupsPanel panelId="gateway-groups" />
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

const dialog = () => within(screen.getByRole('dialog'));
const type = (label: string | RegExp, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), LOAD);
const rowOf = async (text: string) => within((await screen.findAllByText(text, {}, LOAD))[0].closest('tr')!);
const pick = async (combobox: HTMLElement, option: RegExp) => {
  fireEvent.mouseDown(combobox);
  fireEvent.click(await screen.findByRole('option', { name: option }, LOAD));
};

describe('gateways', () => {
  it('creates a gateway, then offers to apply it', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Gateway' }, LOAD));
    press('Create');
    expect(await dialog().findByText('Name is required', {}, LOAD)).toBeTruthy();
    expect(dialog().getByText('Interface is required')).toBeTruthy();
    expect(http.writes).toEqual([]);

    type('Name', 'LAB_GW');
    // The interface list is not linked to its label.
    await waitFor(() => expect(dialog().getAllByRole('combobox')[1].getAttribute('aria-disabled')).not.toBe('true'), LOAD);
    await pick(dialog().getAllByRole('combobox')[1], /LAN/);
    type('Gateway', '2001:db8::1');
    press('Create');
    expect(await dialog().findByText(/Must be an IPv4 address/, {}, LOAD)).toBeTruthy();
    type('Gateway', '192.0.2.1');
    press('Create');
    await closed();

    expect(http.writes[0]).toMatchObject({ method: 'POST', path: '/routing/gateway', body: { name: 'LAB_GW', interface: 'lan', gateway: '192.0.2.1', monitor: null } });
    expect(await screen.findByText('LAB_GW', {}, LOAD)).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Apply Changes' }, LOAD));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Apply/ })).toBeNull(), LOAD);
    expect(http.writes.at(-1)).toMatchObject({ method: 'POST', path: '/routing/apply' });
  }, SLOW);

  it('edits a gateway without touching its name, and shows a refusal in the dialog', async () => {
    show();
    fireEvent.click((await rowOf('DMZ_CORE')).getByRole('button', { name: 'Edit' }));
    expect(dialog().getByLabelText('Name')).toHaveProperty('disabled', true);
    expect(dialog().queryByLabelText('Monitor IP')).toBeNull();
    fireEvent.click(dialog().getByLabelText('Disabled'));
    press('Save');
    expect(await dialog().findByText(/in use by gateway route/, {}, LOAD)).toBeTruthy();

    fireEvent.click(dialog().getByLabelText('Disabled'));
    type('Description', 'Core');
    press('Save');
    await closed();
    expect(http.writes.at(-1)).toMatchObject({ method: 'PATCH', body: { id: 1, descr: 'Core' } });
    expect(Object.keys(http.writes.at(-1)!.body!)).toEqual(['id', 'descr']);
  }, SLOW);

  it('asks before a delete, and says why a gateway in use stays', async () => {
    show();
    fireEvent.click((await rowOf('DMZ_CORE')).getByRole('button', { name: 'Delete' }));
    expect(http.writes).toEqual([]);
    press('Delete');
    expect(await screen.findByText(/referenced by another existing object/, {}, LOAD)).toBeTruthy();
    press('Cancel');
    await closed();
    fireEvent.click((await rowOf('WAN_GW')).getByRole('button', { name: 'Delete' }));
    press('Delete');
    await closed();
    expect(rows('/routing/gateways').map((g) => g.name)).toEqual(['DMZ_CORE']);
  }, SLOW);
});

describe('static routes', () => {
  it('creates, edits and deletes a route', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Static Route' }, LOAD));
    press('Create');
    expect(dialog().getByText('Destination network is required')).toBeTruthy();
    type('Destination Network', '2001:db8:1::/48');
    await waitFor(() => expect(dialog().getByLabelText(/^Gateway/)).toBeTruthy());
    await pick(dialog().getByLabelText(/^Gateway/), /DMZ_CORE/);
    expect(dialog().getByText('An IPv6 network needs an IPv6 gateway')).toBeTruthy();
    type('Destination Network', '198.51.100.0/24');
    press('Create');
    await closed();
    expect(http.writes[0]).toMatchObject({
      method: 'POST', path: '/routing/static_route', body: { network: '198.51.100.0/24', gateway: 'DMZ_CORE', descr: '', disabled: false },
    });

    fireEvent.click((await rowOf('198.51.100.0/24')).getByRole('button', { name: 'Edit' }));
    type('Description', 'Lab');
    press('Save');
    await closed();
    expect(http.writes[1]).toMatchObject({ method: 'PATCH', body: { id: 1, descr: 'Lab' } });

    fireEvent.click((await rowOf('Lab')).getByRole('button', { name: 'Delete' }));
    press('Delete');
    await closed();
    expect(rows('/routing/static_routes').map((r) => r.network)).toEqual(['10.20.0.0/16']);
  }, SLOW);

  it('wants a route through a disabled gateway to be disabled too', async () => {
    rest.handle('POST', '/routing/gateway', { name: 'OFF_GW', ipprotocol: 'inet', interface: 'lan', gateway: '192.0.2.1', disabled: true });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Static Route' }, LOAD));
    type('Destination Network', '198.51.100.0/24');
    await pick(dialog().getByLabelText(/^Gateway/), /OFF_GW/);
    press('Create');
    expect(dialog().getByText(/This gateway is disabled/)).toBeTruthy();
    fireEvent.click(dialog().getByLabelText('Disabled'));
    press('Create');
    await closed();
    expect(rows('/routing/static_routes').at(-1)).toMatchObject({ gateway: 'OFF_GW', disabled: true });
  }, SLOW);
});

describe('gateway groups', () => {
  const add = (body: Body) => rest.handle('POST', '/routing/gateway/group', body);

  it('creates, edits and deletes a group', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Gateway Group' }, LOAD));
    press('Create');
    expect(dialog().getByText('Name is required')).toBeTruthy();
    expect(dialog().getByText('Choose a tier for at least one gateway')).toBeTruthy();
    type('Name', 'WAN_GW');
    expect(dialog().getByText('A gateway has this name')).toBeTruthy();
    type('Name', 'FAILOVER');
    await pick(await dialog().findByLabelText('WAN_GW', {}, LOAD), /^Tier 1$/);
    await pick(dialog().getByLabelText('DMZ_CORE'), /^Tier 2$/);
    await pick(dialog().getByLabelText('Trigger Level'), /^Packet Loss$/);
    press('Create');
    await closed();
    expect(http.writes).toEqual([{
      method: 'POST', path: '/routing/gateway/group',
      body: {
        name: 'FAILOVER', trigger: 'downloss', descr: '',
        priorities: [{ gateway: 'WAN_GW', tier: 1, virtual_ip: 'address' }, { gateway: 'DMZ_CORE', tier: 2, virtual_ip: 'address' }],
      },
    }]);
    expect(await screen.findByText('WAN_GW (Tier 1), DMZ_CORE (Tier 2)', {}, LOAD)).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Apply Changes' }, LOAD)).toBeTruthy();

    fireEvent.click((await rowOf('FAILOVER')).getByRole('button', { name: 'Edit' }));
    expect(dialog().getByLabelText('Name')).toHaveProperty('disabled', true);
    await pick(dialog().getByLabelText('WAN_GW'), /^Never$/);
    press('Save');
    await closed();
    expect(http.writes[1].body).toEqual({ id: 0, priorities: [{ gateway: 'DMZ_CORE', tier: 2, virtual_ip: 'address' }] });

    fireEvent.click((await rowOf('FAILOVER')).getByRole('button', { name: 'Delete' }));
    press('Delete');
    await closed();
    expect(rows('/routing/gateway/groups')).toEqual([]);
  }, SLOW);

  it('only offers gateways of the family the group has', async () => {
    rest.handle('POST', '/routing/gateway', { name: 'V6_GW', ipprotocol: 'inet6', interface: 'lan', gateway: '2001:db8::1' });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Gateway Group' }, LOAD));
    await pick(await dialog().findByLabelText('V6_GW', {}, LOAD), /^Tier 1$/);
    expect(dialog().queryByLabelText('WAN_GW')).toBeNull();
    await pick(dialog().getByLabelText('V6_GW'), /^Never$/);
    expect(dialog().getByLabelText('WAN_GW')).toBeTruthy();
  }, SLOW);

  it('shows a member whose gateway is gone, and wants it out before the members change', async () => {
    add({ name: 'FAILOVER', priorities: [{ gateway: 'WAN_GW', tier: 1 }, { gateway: 'DMZ_CORE', tier: 2 }] });
    rest.handle('DELETE', '/routing/gateway', { id: 0 });
    show();
    fireEvent.click((await rowOf('FAILOVER')).getByRole('button', { name: 'Edit' }));
    expect(await dialog().findByText('This gateway no longer exists', {}, LOAD)).toBeTruthy();
    await pick(dialog().getByLabelText('DMZ_CORE'), /^Tier 1$/);
    press('Save');
    expect(dialog().getByText('WAN_GW no longer exists; set it to Never')).toBeTruthy();
    await pick(dialog().getByLabelText('WAN_GW'), /^Never$/);
    press('Save');
    await closed();
    expect(rows('/routing/gateway/groups')[0].priorities).toMatchObject([{ gateway: 'DMZ_CORE', tier: 1 }]);
  }, SLOW);

  it('warns about a group with a virtual IP, and says why a group in use stays', async () => {
    rest.seed('/routing/gateway/groups', [
      { name: 'VIP_GROUP', trigger: 'down', descr: '', ipprotocol: 'inet', priorities: [{ gateway: 'WAN_GW', tier: 1, virtual_ip: '65a0b1c2d3e4f' }] },
    ]);
    rest.handle('POST', '/routing/static_route', { network: '198.51.100.0/24', gateway: 'VIP_GROUP' });
    show();
    fireEvent.click((await rowOf('WAN_GW (Tier 1)')).getByRole('button', { name: 'Edit' }));
    expect(await dialog().findByLabelText('WAN_GW virtual IP', {}, LOAD)).toBeTruthy();
    press('Cancel');
    await closed();
    fireEvent.click((await rowOf('WAN_GW (Tier 1)')).getByRole('button', { name: 'Delete' }));
    press('Delete');
    expect(await screen.findByText(/referenced by another existing object/, {}, LOAD)).toBeTruthy();
  }, SLOW);
});

describe('the apply prompt', () => {
  it('comes with the panels when they are on another page', async () => {
    rest.handle('DELETE', '/routing/static_route', { id: 0 });
    show('/p/my-page');
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Apply Changes' })).toHaveLength(3), LOAD);
  }, SLOW);
});
