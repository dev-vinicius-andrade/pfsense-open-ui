import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

// The real modules over the demo store, so ids, required fields and references behave like the API's.
let store = createRestStore();
function call(method: string, path: string, input?: unknown) {
  const result = store.handle(method, path, input);
  if (!result) throw new Error(`not mocked: ${method} ${path}`);
  if (result.status >= 400) throw Object.assign(new Error(result.body.message), { response: { status: result.status } });
  return Promise.resolve(JSON.parse(JSON.stringify(result.body)));
}

vi.mock('@/api/client', () => ({
  get: (path: string, config?: { params?: unknown }) => call('GET', path, config?.params),
  post: (path: string, body?: unknown) => call('POST', path, body),
  patch: (path: string, body?: unknown) => call('PATCH', path, body),
  put: (path: string, body?: unknown) => call('PUT', path, body),
  del: (path: string, config?: { params?: unknown }) => call('DELETE', path, config?.params),
}));

const system = await import('@/api/modules/system');
const services = await import('@/api/modules/services');
const { PRIVILEGES } = await import('@/pages/system/privileges');

beforeEach(() => {
  store = createRestStore();
  for (const [path, rows] of Object.entries(REST_SEED)) store.seed(path, structuredClone(rows));
});

const user = async (name: string) => (await system.fetchUsers()).data.find((u) => u.username === name);
const group = async (name: string) => (await system.fetchUserGroups()).data.find((g) => g.name === name)!;

describe('users and groups', () => {
  it('disables a user without touching the password', async () => {
    await system.updateUser('readonly', { disabled: true });
    expect(await user('readonly')).toMatchObject({ disabled: true, full_name: 'Read-only operator' });
  });

  it('changes membership on the groups and leaves `all` alone', async () => {
    await system.setUserGroups('readonly', ['admins']);
    expect((await group('admins')).members).toEqual(['admin', 'readonly']);
    expect((await group('viewers')).members).toEqual([]);
    expect((await group('all')).members).toEqual(['admin', 'readonly']);
    expect((await group('admins')).scope).toBe('system');
  });

  it('sets group privileges and members', async () => {
    await system.updateUserGroup('viewers', { members: ['admin'], privileges: ['page-firewall-rules'] });
    expect(await group('viewers')).toMatchObject({ members: ['admin'], privileges: ['page-firewall-rules'] });
  });

  it('removes memberships before deleting a member', async () => {
    await system.deleteUser('readonly');
    expect(await user('readonly')).toBeUndefined();
    expect((await group('viewers')).members).toEqual([]);
  });

  it('offers pfSense privilege ids only', () => {
    const ids = PRIVILEGES.map(([id]) => id);
    expect(ids).toEqual(expect.arrayContaining(['page-all', 'page-dashboard-all', 'page-firewall-rules', 'user-shell-access']));
    for (const invented of ['page-dashboard', 'page-firewall', 'page-firewall-nat', 'page-system', 'page-vpn']) {
      expect(ids).not.toContain(invented);
    }
  });
});

describe('DNS forwarder and resolver settings', () => {
  it('saves the forwarder settings through the companion endpoint', async () => {
    await services.updateDnsForwarderSettings({ enable: true, port: '5353', interface: ['lan'], strictbind: true });
    expect((await services.fetchDnsForwarderSettings()).data).toMatchObject({
      enable: true, port: '5353', interface: ['lan'], strictbind: true,
    });
  });

  it('writes the resolver settings under the API names', async () => {
    await services.updateDnsResolverSettings({
      network_interfaces: ['lan', 'lo0'], forwarding: true, regdhcp: true, enablessl: true, sslcertref: 'abc', tlsport: '853',
    });
    expect((await services.fetchDnsResolverSettings()).data).toMatchObject({
      network_interfaces: ['lan', 'lo0'], forwarding: true, regdhcp: true, enablessl: true, sslcertref: 'abc',
    });
  });
});
