import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

const http = vi.hoisted(() => ({
  calls: [] as { method: string; path: string; body?: unknown }[],
  answer: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('../client', () => {
  const send = (method: string) => async (path: string, arg?: { data?: unknown }) => {
    const body = method === 'DELETE' ? arg?.data : arg;
    http.calls.push({ method, path, body });
    return http.answer(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE') };
});

import {
  GATEWAY_DEFAULTS, applyRoutingChanges, createGatewayGroup, createRoutingGateway, deleteGatewayGroup, deleteRoutingGateway,
  fetchGatewayGroups, fetchRoutingGateways, fetchStaticRoutes, normalizeGatewayGroup, normalizeRoutingGateway, updateGatewayGroup,
  updateRoutingGateway, updateStaticRoute,
} from '../modules/routing';

const sent = (method: string) => http.calls.filter((c) => c.method === method);

beforeEach(() => {
  const store = createRestStore();
  for (const path of ['/interfaces', '/routing/gateways', '/routing/static_routes']) store.seed(path, REST_SEED[path]);
  http.calls = [];
  http.answer = (method, path, body) => {
    const result = store.handle(method, path, body);
    if (!result || result.status >= 400) throw new Error(result?.body.message ?? `no such endpoint: ${path}`);
    return result.body;
  };
});

describe('routing module', () => {
  it('creates a gateway with the field names of the API and no empty monitor address', async () => {
    await createRoutingGateway({ ...GATEWAY_DEFAULTS, name: 'LAB', interface: 'lan', gateway: '192.168.1.254' });
    expect(sent('POST')[0]).toMatchObject({ path: '/routing/gateway', body: { name: 'LAB', ipprotocol: 'inet', monitor: null, nonlocalgateway: true } });
    expect((await fetchRoutingGateways()).at(-1)).toMatchObject({ id: 2, name: 'LAB', monitor: '', weight: 1 });
  });

  it('updates send only what changed, addressed by id', async () => {
    const [wan] = await fetchRoutingGateways();
    const { id: _id, ...input } = wan;
    await updateRoutingGateway(wan, { ...input, descr: 'Fibre', monitor: '192.0.2.1' });
    expect(sent('PATCH')[0].body).toEqual({ id: 0, descr: 'Fibre', monitor: '192.0.2.1' });

    const [route] = await fetchStaticRoutes();
    await updateStaticRoute(route, { network: route.network, gateway: route.gateway, descr: '', disabled: route.disabled });
    expect(sent('PATCH')[1]).toMatchObject({ path: '/routing/static_route', body: { id: 0, descr: '' } });
    expect(sent('PATCH')[1].body).not.toHaveProperty('network');
  });

  it('clears the monitor address with null, and leaves it out while monitoring is off', async () => {
    const [wan] = await fetchRoutingGateways();
    const { id: _id, ...input } = wan;
    await updateRoutingGateway({ ...wan, monitor: '192.0.2.1' }, input);
    expect(sent('PATCH')[0].body).toEqual({ id: 0, monitor: null });
    await updateRoutingGateway(wan, { ...input, monitor_disable: true });
    expect(sent('PATCH')[1].body).toEqual({ id: 0, monitor_disable: true });
  });

  it('deletes by an id in the body', async () => {
    await deleteRoutingGateway(0);
    expect(sent('DELETE')[0]).toEqual({ method: 'DELETE', path: '/routing/gateway', body: { id: 0 } });
    expect((await fetchRoutingGateways()).map((g) => g.name)).toEqual(['DMZ_CORE']);
  });

  it('creates, updates and deletes a gateway group', async () => {
    const input = { name: 'FAILOVER', trigger: 'down' as const, descr: '', priorities: [{ gateway: 'WAN_GW', tier: 1, virtual_ip: 'address' }] };
    await createGatewayGroup(input);
    expect(sent('POST')[0]).toMatchObject({ path: '/routing/gateway/group', body: input });
    const [group] = await fetchGatewayGroups();
    expect(group).toEqual({ id: 0, ipprotocol: 'inet', ...input });

    await updateGatewayGroup(group, { ...input, trigger: 'downloss' });
    expect(sent('PATCH')[0]).toMatchObject({ path: '/routing/gateway/group', body: { id: 0, trigger: 'downloss' } });
    expect(sent('PATCH')[0].body).not.toHaveProperty('priorities');
    const priorities = [...input.priorities, { gateway: 'DMZ_CORE', tier: 2, virtual_ip: 'address' }];
    await updateGatewayGroup(group, { ...input, priorities });
    expect(sent('PATCH')[1].body).toEqual({ id: 0, priorities });

    await deleteGatewayGroup(0);
    expect(sent('DELETE')[0]).toMatchObject({ path: '/routing/gateway/group', body: { id: 0 } });
    expect(await fetchGatewayGroups()).toEqual([]);
  });

  it('reads a gateway group without members or trigger', () => {
    expect(normalizeGatewayGroup({ id: 0, name: 'X', priorities: null })).toEqual({
      id: 0, name: 'X', trigger: 'down', descr: '', priorities: [], ipprotocol: 'unknown',
    });
  });

  it('reads null timers as the defaults', () => {
    expect(normalizeRoutingGateway({ id: 0, name: 'X', interval: null, weight: '5' })).toMatchObject({ interval: 500, weight: 5, nonlocalgateway: false });
  });

  it('waits until the firewall has applied the changes, also when a check fails meanwhile', async () => {
    const answers: unknown[] = [{ data: { applied: false } }, new Error('reloading'), { data: { applied: true } }];
    http.answer = (method) => {
      if (method === 'POST') return { data: { applied: false } };
      const next = answers.shift();
      if (next instanceof Error) throw next;
      return next;
    };
    await applyRoutingChanges({ intervalMs: 0 });
    expect(http.calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /routing/apply', ...Array(3).fill('GET /routing/apply')]);
  });

  it('says so when applying takes too long', async () => {
    http.answer = () => ({ data: { applied: false } });
    await expect(applyRoutingChanges({ attempts: 2, intervalMs: 0 })).rejects.toThrow(/not finished applying/);
  });
});
