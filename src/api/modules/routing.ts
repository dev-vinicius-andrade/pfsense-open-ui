import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';
import { changedFields } from '../wireDiff';

// Field names and defaults are the ones of the package models `RoutingGateway`, `RoutingGatewayGroup`,
// `RoutingGatewayGroupPriority` and `StaticRoute` (pfSense-pkg-RESTAPI 2.11.1).

export type IpFamily = 'inet' | 'inet6';
/** `''` follows the global setting (System > Advanced > Miscellaneous). */
export type KillStates = '' | 'none' | 'down';

export interface RoutingGateway {
  /** Position in the list; addresses the gateway in PATCH/DELETE and shifts when another one is deleted. */
  id: number;
  /** Cannot be changed after creation. */
  name: string;
  descr: string;
  disabled: boolean;
  ipprotocol: IpFamily;
  interface: string;
  /** An IP address, or `dynamic`. */
  gateway: string;
  monitor_disable: boolean;
  /** Empty: the gateway's own address is monitored. */
  monitor: string;
  action_disable: boolean;
  force_down: boolean;
  dpinger_dont_add_static_route: boolean;
  gw_down_kill_states: KillStates;
  nonlocalgateway: boolean;
  weight: number;
  data_payload: number;
  latencylow: number;
  latencyhigh: number;
  losslow: number;
  losshigh: number;
  interval: number;
  loss_interval: number;
  time_period: number;
  alert_interval: number;
}

export type RoutingGatewayInput = Omit<RoutingGateway, 'id'>;

/** What the API uses for a field that is not sent on create. */
export const GATEWAY_DEFAULTS: RoutingGatewayInput = {
  name: '',
  descr: '',
  disabled: false,
  ipprotocol: 'inet',
  interface: '',
  gateway: '',
  monitor_disable: false,
  monitor: '',
  action_disable: false,
  force_down: false,
  dpinger_dont_add_static_route: false,
  gw_down_kill_states: '',
  nonlocalgateway: true,
  weight: 1,
  data_payload: 1,
  latencylow: 200,
  latencyhigh: 500,
  losslow: 10,
  losshigh: 20,
  interval: 500,
  loss_interval: 2000,
  time_period: 60000,
  alert_interval: 1000,
};

/** What takes a gateway out of its group. */
export const GROUP_TRIGGERS = ['down', 'downloss', 'downlatency', 'downlosslatency'] as const;
export type GroupTrigger = (typeof GROUP_TRIGGERS)[number];

export interface GatewayGroupMember {
  /** Name of a gateway in the configuration. */
  gateway: string;
  /** 1 (used first) to 5. */
  tier: number;
  /** `address` for the address of the gateway's interface, or the `uniqid` of a virtual IP. */
  virtual_ip: string;
}

export interface GatewayGroup {
  /** Position in the list, like the id of a gateway. */
  id: number;
  /** Cannot be changed after creation. */
  name: string;
  trigger: GroupTrigger;
  descr: string;
  priorities: GatewayGroupMember[];
  /** `unknown` when none of its gateways is in the configuration (dynamic gateways are not). */
  ipprotocol: IpFamily | 'unknown';
}

export type GatewayGroupInput = Omit<GatewayGroup, 'id' | 'ipprotocol'>;

export interface StaticRoute {
  /** Position in the list, like the id of a gateway. */
  id: number;
  /** A subnet in CIDR notation, or the name of a host/network alias. */
  network: string;
  /** Name of a gateway or gateway group. */
  gateway: string;
  descr: string;
  disabled: boolean;
}

export type StaticRouteInput = Omit<StaticRoute, 'id'>;

export const routingQueryKeys = {
  all: ['routing'] as const,
  gateways: ['routing', 'gateways'] as const,
  gatewayGroups: ['routing', 'gateway-groups'] as const,
  staticRoutes: ['routing', 'static-routes'] as const,
  /** Under `routing`, so every change that reloads the lists asks for this again. */
  pending: ['routing', 'pending'] as const,
};

type Raw = Record<string, unknown>;

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export function normalizeRoutingGateway(raw: Raw): RoutingGateway {
  const number = (key: keyof RoutingGatewayInput) => {
    const value = raw[key];
    return value === null || value === undefined || value === '' ? (GATEWAY_DEFAULTS[key] as number) : Number(value);
  };
  const killStates = text(raw.gw_down_kill_states);
  return {
    id: Number(raw.id),
    name: text(raw.name),
    descr: text(raw.descr),
    disabled: raw.disabled === true,
    ipprotocol: raw.ipprotocol === 'inet6' ? 'inet6' : 'inet',
    interface: text(raw.interface),
    gateway: text(raw.gateway),
    monitor_disable: raw.monitor_disable === true,
    monitor: text(raw.monitor),
    action_disable: raw.action_disable === true,
    force_down: raw.force_down === true,
    dpinger_dont_add_static_route: raw.dpinger_dont_add_static_route === true,
    gw_down_kill_states: killStates === 'none' || killStates === 'down' ? killStates : '',
    nonlocalgateway: raw.nonlocalgateway === true,
    weight: number('weight'),
    data_payload: number('data_payload'),
    latencylow: number('latencylow'),
    latencyhigh: number('latencyhigh'),
    losslow: number('losslow'),
    losshigh: number('losshigh'),
    interval: number('interval'),
    loss_interval: number('loss_interval'),
    time_period: number('time_period'),
    alert_interval: number('alert_interval'),
  };
}

/** `monitor` only exists while monitoring is on, and is null (never `''`) when not set. */
export function toWireRoutingGateway({ monitor, ...rest }: RoutingGatewayInput): Raw {
  return rest.monitor_disable ? { ...rest } : { ...rest, monitor: monitor || null };
}

const gatewayInput = ({ id: _id, ...input }: RoutingGateway): RoutingGatewayInput => input;

export async function fetchRoutingGateways(): Promise<RoutingGateway[]> {
  const response = await get<ApiResponse<Raw[]>>('/routing/gateways');
  return (response.data ?? []).map(normalizeRoutingGateway);
}

export async function createRoutingGateway(input: RoutingGatewayInput): Promise<void> {
  await post('/routing/gateway', toWireRoutingGateway(input));
}

export async function updateRoutingGateway(gateway: RoutingGateway, input: RoutingGatewayInput): Promise<void> {
  const changes = changedFields(toWireRoutingGateway(gatewayInput(gateway)), toWireRoutingGateway(input));
  await patch('/routing/gateway', { id: gateway.id, ...changes });
}

// The id goes in the JSON body: the REST API answers 500 to `?id=` on some of these list models.
export async function deleteRoutingGateway(id: number): Promise<void> {
  await del('/routing/gateway', { data: { id } });
}

export function normalizeGatewayGroup(raw: Raw): GatewayGroup {
  const members = Array.isArray(raw.priorities) ? (raw.priorities as Raw[]) : [];
  return {
    id: Number(raw.id),
    name: text(raw.name),
    trigger: GROUP_TRIGGERS.find((t) => t === raw.trigger) ?? 'down',
    descr: text(raw.descr),
    priorities: members.map((m) => ({ gateway: text(m.gateway), tier: Number(m.tier), virtual_ip: text(m.virtual_ip) || 'address' })),
    ipprotocol: raw.ipprotocol === 'inet' || raw.ipprotocol === 'inet6' ? raw.ipprotocol : 'unknown',
  };
}

export async function fetchGatewayGroups(): Promise<GatewayGroup[]> {
  const response = await get<ApiResponse<Raw[]>>('/routing/gateway/groups');
  return (response.data ?? []).map(normalizeGatewayGroup);
}

export async function createGatewayGroup(input: GatewayGroupInput): Promise<void> {
  await post('/routing/gateway/group', input);
}

/** `priorities` replaces all members, so it is only sent when one of them changed. */
export async function updateGatewayGroup(
  { id, ipprotocol: _ipprotocol, ...before }: GatewayGroup,
  input: GatewayGroupInput,
): Promise<void> {
  await patch('/routing/gateway/group', { id, ...changedFields({ ...before }, { ...input }) });
}

export async function deleteGatewayGroup(id: number): Promise<void> {
  await del('/routing/gateway/group', { data: { id } });
}

export function normalizeStaticRoute(raw: Raw): StaticRoute {
  return {
    id: Number(raw.id),
    network: text(raw.network),
    gateway: text(raw.gateway),
    descr: text(raw.descr),
    disabled: raw.disabled === true,
  };
}

export async function fetchStaticRoutes(): Promise<StaticRoute[]> {
  const response = await get<ApiResponse<Raw[]>>('/routing/static_routes');
  return (response.data ?? []).map(normalizeStaticRoute);
}

export async function createStaticRoute(input: StaticRouteInput): Promise<void> {
  await post('/routing/static_route', input);
}

export async function updateStaticRoute({ id, ...before }: StaticRoute, input: StaticRouteInput): Promise<void> {
  await patch('/routing/static_route', { id, ...changedFields({ ...before }, { ...input }) });
}

export async function deleteStaticRoute(id: number): Promise<void> {
  await del('/routing/static_route', { data: { id } });
}

/** True when saved gateways or routes are not active yet: the API never applies them by itself. */
export async function fetchRoutingPending(): Promise<boolean> {
  const response = await get<ApiResponse<{ applied?: boolean }>>('/routing/apply');
  return response.data?.applied === false;
}

/**
 * Applies saved gateways and routes, and waits until they are active. The API answers as soon as the
 * work has started in the background, and a change saved before it ends would be marked as applied too.
 */
export async function applyRoutingChanges({ attempts = 60, intervalMs = 1000 } = {}): Promise<void> {
  await post('/routing/apply');
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    // The firewall reloads its rules meanwhile, so a single failed check means nothing.
    if (!(await fetchRoutingPending().catch(() => true))) return;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error('The firewall has not finished applying the routing changes. Check again in a moment.');
}
