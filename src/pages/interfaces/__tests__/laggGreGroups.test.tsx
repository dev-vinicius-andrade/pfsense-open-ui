import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED, SEED_ALIASES } from '@/mocks/restSeed';

type Body = Record<string, unknown>;
const http = vi.hoisted(() => ({
  writes: [] as { method: string; path: string; body?: Record<string, unknown> }[],
  call: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown }) => {
    const body = (arg && 'params' in arg ? arg.params : arg) as Record<string, unknown> | undefined;
    if (method !== 'GET') http.writes.push({ method, path, body });
    return http.call(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { greForm, greProblems, groupNameProblem } from '../dialogs/interfaceForms';
import { GreTunnelsPanel } from '../panels/GreTunnelsPanel';
import { InterfaceGroupsPanel } from '../panels/InterfaceGroupsPanel';
import { LaggPanel } from '../panels/LaggPanel';

// MUI dialogs render slowly under a loaded full run.
const LOAD = { timeout: 10_000 };
const SLOW = 30_000;

let rest: ReturnType<typeof createRestStore>;
const rows = (path: string) => rest.handle('GET', path)!.body.data as Body[];

beforeEach(() => {
  rest = createRestStore();
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  http.writes = [];
  http.call = (method, path, body) => {
    if (path === '/firewall/aliases') return { data: SEED_ALIASES };
    const result = rest.handle(method, path, body);
    if (result && result.status >= 400) throw Object.assign(new Error('Request failed'), { response: { status: result.status, data: result.body } });
    return result?.body ?? { data: [] };
  };
});

const show = (panel: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SnackbarProvider>{panel}</SnackbarProvider>
    </QueryClientProvider>,
  );

const dialog = () => within(screen.getByRole('dialog'));
const type = (label: string | RegExp, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
const ready = () => waitFor(() => expect(dialog().getByRole('button', { name: 'Create' })).toHaveProperty('disabled', false), LOAD);
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), LOAD);
const rowOf = async (text: string) => within((await screen.findByText(text, {}, LOAD)).closest('tr')!);
const add = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }, LOAD));
const pick = async (combobox: HTMLElement, option: RegExp) => {
  fireEvent.mouseDown(combobox);
  fireEvent.click(await screen.findByRole('option', { name: option }, LOAD));
};

describe('LAGGs', () => {
  it('offers only free ports, and creates one with the settings of its protocol', async () => {
    show(<LaggPanel panelId="lagg-list" />);
    await rowOf('lagg0');
    await add('Add LAGG');
    press('Create');
    expect(dialog().getByText('Select at least one port')).toBeTruthy();
    expect(http.writes).toEqual([]);

    const members = dialog().getByLabelText('Member Ports');
    fireEvent.mouseDown(members);
    await screen.findByRole('option', { name: /^em4/ }, LOAD);
    // em0-em3 are assigned, em6 and em7 are in lagg0.
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['em4 (52:54:00:12:34:04)', 'em5 (52:54:00:12:34:05)']);
    fireEvent.click(screen.getByRole('option', { name: /^em4/ }));
    await pick(members, /^em5/);
    expect(dialog().getByLabelText('LACP Timeout')).toBeTruthy();
    await pick(dialog().getByLabelText('Protocol'), /Failover/);
    expect(dialog().queryByLabelText('LACP Timeout')).toBeNull();
    expect(dialog().queryByLabelText('Hash Algorithm')).toBeNull();
    await pick(dialog().getByLabelText('Failover Master'), /em5/);
    type('Description', 'Spare');
    press('Create');
    await closed();
    expect(http.writes).toEqual([
      { method: 'POST', path: '/interface/lagg', body: { members: ['em4', 'em5'], proto: 'failover', failovermaster: 'em5', descr: 'Spare' } },
    ]);
    expect((await rowOf('lagg1')).getByText('FAILOVER')).toBeTruthy();
  }, SLOW);

  it('edits one, and sends the automatic master once its master is taken out', async () => {
    rest.handle('PATCH', '/interface/lagg', { id: 0, proto: 'failover', failovermaster: 'em7' });
    show(<LaggPanel panelId="lagg-list" />);
    fireEvent.click((await rowOf('lagg0')).getByRole('button', { name: 'Edit' }));
    // The API does not list the ports inside a LAGG, so a member chip has no MAC address.
    const chip = await waitFor(() => {
      const found = [...screen.getByRole('dialog').querySelectorAll('.MuiChip-root')].find((c) => c.textContent?.startsWith('em7'));
      expect(found).toBeTruthy();
      return found!;
    }, LOAD);
    fireEvent.click(chip.querySelector('.MuiChip-deleteIcon')!);
    press('Save');
    await closed();
    expect(http.writes[0]).toEqual({
      method: 'PATCH', path: '/interface/lagg', body: { id: 0, members: ['em6'], proto: 'failover', failovermaster: 'auto', descr: 'Core switch uplink' },
    });
  }, SLOW);

  it('deletes only the chosen one on a double click', async () => {
    rest.handle('POST', '/interface/lagg', { members: ['em4'], proto: 'none' });
    show(<LaggPanel panelId="lagg-list" />);
    fireEvent.click((await rowOf('lagg0')).getByRole('button', { name: 'Delete' }));
    const confirm = dialog().getByRole('button', { name: 'Delete' });
    fireEvent.click(confirm);
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    fireEvent.click(confirm);
    await closed();
    expect(rows('/interface/laggs').map((l) => l.laggif)).toEqual(['lagg1']);
  }, SLOW);
});

describe('GRE tunnels', () => {
  it('creates one, and shows a refusal of the API in the dialog', async () => {
    show(<GreTunnelsPanel panelId="gre-tunnels-list" />);
    await rowOf('gre0');
    await add('Add GRE Tunnel');
    press('Create');
    expect(dialog().getByText('Parent interface is required')).toBeTruthy();
    expect(dialog().getByText('Must be an IP address')).toBeTruthy();
    expect(dialog().getByText('Enter the tunnel addresses for IPv4, IPv6 or both')).toBeTruthy();
    expect(http.writes).toEqual([]);

    // The interface list is not linked to its label.
    await waitFor(() => expect(dialog().getByRole('combobox').getAttribute('aria-disabled')).not.toBe('true'), LOAD);
    await pick(dialog().getByRole('combobox'), /DMZ/);
    type('Remote Address', '198.51.100.9');
    type('Local IPv4 Tunnel Address', '10.9.0.1');
    type('Remote IPv4 Tunnel Address', '10.255.0.2');
    type('IPv4 Prefix Length', '30');
    press('Create');
    expect(await dialog().findByText(/'tunnel_remote_addr' must be unique/, {}, LOAD)).toBeTruthy();
    type('Remote IPv4 Tunnel Address', '10.9.0.2');
    press('Create');
    await closed();
    expect(http.writes.at(-1)).toEqual({
      method: 'POST', path: '/interface/gre',
      body: {
        if: 'opt1', remote_addr: '198.51.100.9', descr: '', add_static_route: false,
        tunnel_local_addr: '10.9.0.1', tunnel_remote_addr: '10.9.0.2', tunnel_remote_net: 30, tunnel_local_addr6: null,
      },
    });
    expect((await rowOf('gre2')).getByText('10.9.0.1 → 10.9.0.2/30')).toBeTruthy();
  }, SLOW);

  it('edits and deletes a tunnel the stock GUI made', async () => {
    show(<GreTunnelsPanel panelId="gre-tunnels-list" />);
    fireEvent.click((await rowOf('gre0')).getByRole('button', { name: 'Edit' }));
    expect(dialog().getByLabelText('IPv6 Prefix Length')).toHaveProperty('value', '128');
    type('Description', 'Head office');
    press('Save');
    await closed();
    expect(rows('/interface/gres')[0]).toMatchObject({ descr: 'Head office', if: 'wan', tunnel_remote_net: 30, tunnel_local_addr6: null });

    fireEvent.click((await rowOf('Head office')).getByRole('button', { name: 'Delete' }));
    press('Delete');
    await closed();
    expect(rows('/interface/gres').map((g) => g.greif)).toEqual(['gre1']);
  }, SLOW);

  it('checks each address family on its own', () => {
    const form = { ...greForm(null), if: 'opt1', remote: '198.51.100.9' };
    const v4 = { local4: '10.9.0.1', remote4: '10.9.0.2' };
    expect(greProblems({ ...form, ...v4 })).toEqual({});
    expect(greProblems({ ...form, local6: 'fd00::1', remote6: 'fd00::2' })).toEqual({});
    expect(greProblems({ ...form, remote4: '10.9.0.2' })).toEqual({ local4: 'Must be an IPv4 address' });
    expect(greProblems({ ...form, ...v4, local6: 'fd00::1' })).toEqual({ remote6: 'Must be an IPv6 address' });
    expect(greProblems({ ...form, ...v4, bits4: '33', bits6: '' })).toEqual({ bits4: 'Must be 1-32' });
  });

  it('wants a parent with an address of the family of the remote one', () => {
    const parent = { id: 'opt1', if: 'em2', descr: 'DMZ', enable: true, ipv4_type: 'static', ipv6_type: 'none', blockpriv: false, blockbogons: false } as const;
    const form = { ...greForm(null), if: 'opt1', local4: '10.9.0.1', remote4: '10.9.0.2' };
    expect(greProblems({ ...form, remote: '198.51.100.9' }, parent)).toEqual({});
    expect(greProblems({ ...form, remote: '2001:db8::9' }, parent).if).toMatch(/DMZ has no IPv6 address/);
  });
});

describe('interface groups', () => {
  it('creates one without members, edits its members and deletes it', async () => {
    show(<InterfaceGroupsPanel panelId="interface-groups-list" />);
    await rowOf('Trusted');
    await add('Add Group');
    type('Name', 'Guests');
    await ready();
    press('Create');
    await closed();
    expect(http.writes[0]).toEqual({ method: 'POST', path: '/interface/group', body: { ifname: 'Guests', members: [], descr: '' } });

    fireEvent.click((await rowOf('Guests')).getByRole('button', { name: 'Edit' }));
    expect(dialog().getByLabelText('Name')).toHaveProperty('disabled', true);
    await pick(dialog().getByLabelText('Member Interfaces'), /IOT/);
    press('Save');
    await closed();
    expect(http.writes[1]).toEqual({ method: 'PATCH', path: '/interface/group', body: { id: 2, members: ['opt2'], descr: '' } });

    fireEvent.click((await rowOf('Guests')).getByRole('button', { name: 'Delete' }));
    press('Delete');
    await closed();
    expect(rows('/interface/groups').map((g) => g.ifname)).toEqual(['Uplinks', 'Trusted']);
  }, SLOW);

  it('shows why the firewall refuses a name', async () => {
    show(<InterfaceGroupsPanel panelId="interface-groups-list" />);
    await rowOf('Trusted');
    await add('Add Group');
    type('Name', 'WebServers');
    await ready();
    press('Create');
    expect(await dialog().findByText(/already used by an interface, a group or an alias/, {}, LOAD)).toBeTruthy();
    type('Name', 'queue');
    press('Create');
    expect(await dialog().findByText(/name reserved by the system/, {}, LOAD)).toBeTruthy();
    expect(rows('/interface/groups')).toHaveLength(2);
  }, SLOW);

  it.each([
    ['', /required/], ['sixteen_letters_', /15 characters/], ['my-group', /Only letters/], ['pkg_x', /pkg_/], ['Guests1', /digit/],
    ['1Guests', /digit/], ['trusted', /already used/], ['Guests', /^$/],
  ])('judges the name "%s"', (name, problem) => {
    expect(groupNameProblem(name, ['Trusted'])).toMatch(problem);
  });
});
