/**
 * Mock API client for demo mode.
 * When VITE_DEMO_MODE=true, this replaces the real Axios client
 * so the app renders with sample data on GitHub Pages.
 *
 * All responses use ApiResponse<T> shape: { status: 'ok', data: T }
 * This matches what the real pfSense REST API v2 returns, and ensures
 * the unwrapDemo() function in client.ts + the API module's .data access
 * chain works identically in both demo and live modes.
 */

import {
  MOCK_SYSTEM_STATUS,
  MOCK_GATEWAYS,
  MOCK_INTERFACES,
  MOCK_SERVICES,
  MOCK_FIREWALL_RULES,
  MOCK_NAT_PORT_FORWARDS,
  MOCK_NAT_OUTBOUND_MAPPINGS,
  MOCK_NAT_ONE_TO_ONE_MAPPINGS,
  MOCK_DHCP_LEASES,
  MOCK_ARP_ENTRIES,
  MOCK_USERS,
  MOCK_LOGS,
  MOCK_STATE_TABLE_SIZE,
  MOCK_ALIASES,
  MOCK_SCHEDULES,
  MOCK_FIREWALL_ADVANCED_SETTINGS,
} from './mockData';

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MockResponse = any;

/** Wrap data in ApiResponse shape to match real pfSense REST API v2 */
const ok = <T>(data: T): MockResponse => ({ status: 'ok', data });

// Session-local copies so alias/schedule create/edit/delete work in the demo.
type Row = Record<string, unknown> & { id: number };
const aliases: Row[] = structuredClone(MOCK_ALIASES) as unknown as Row[];
const schedules: Row[] = structuredClone(MOCK_SCHEDULES) as unknown as Row[];
const reindex = (list: Row[]) => list.forEach((r, i) => { r.id = i; });
const indexRanges = (sched: Row) => {
  ((sched.timerange as Row[]) ?? []).forEach((r, i) => { r.id = i; r.parent_id = sched.id; });
  return sched;
};

type Body = Record<string, unknown> | undefined;

/** Stateful handlers for the alias/schedule write endpoints (real REST API v2 shapes). */
const MUTATIONS: Record<string, (body: Body) => MockResponse> = {
  'POST /api/v2/firewall/alias': (b) => {
    const row = { descr: '', address: [], detail: [], ...b, id: aliases.length } as Row;
    aliases.push(row);
    return ok(row);
  },
  'PATCH /api/v2/firewall/alias': (b) => {
    const row = aliases[Number(b?.id)];
    if (row) Object.assign(row, b);
    return ok(row ?? null);
  },
  'DELETE /api/v2/firewall/alias': (b) => {
    const [removed] = aliases.splice(Number(b?.id), 1);
    reindex(aliases);
    return ok(removed ?? null);
  },
  'POST /api/v2/firewall/schedule': (b) => {
    const row = indexRanges({ descr: '', active: false, timerange: [], ...b, id: schedules.length } as Row);
    schedules.push(row);
    return ok(row);
  },
  'PATCH /api/v2/firewall/schedule': (b) => {
    const row = schedules[Number(b?.id)];
    if (row) Object.assign(row, b);
    return ok(row ? indexRanges(row) : null);
  },
  'DELETE /api/v2/firewall/schedule': (b) => {
    const [removed] = schedules.splice(Number(b?.id), 1);
    reindex(schedules);
    schedules.forEach(indexRanges);
    return ok(removed ?? null);
  },
  'POST /api/v2/firewall/schedule/time_range': (b) => {
    const sched = schedules[Number(b?.parent_id)];
    const { parent_id: _p, ...range } = b ?? {};
    if (sched) ((sched.timerange as Row[]) ??= []).push(range as Row);
    if (sched) indexRanges(sched);
    return ok(range);
  },
  'PATCH /api/v2/firewall/schedule/time_range': (b) => {
    const range = (schedules[Number(b?.parent_id)]?.timerange as Row[] | undefined)?.[Number(b?.id)];
    if (range) Object.assign(range, b);
    return ok(range ?? null);
  },
  'DELETE /api/v2/firewall/schedule/time_range': (b) => {
    const sched = schedules[Number(b?.parent_id)];
    const [removed] = sched ? (sched.timerange as Row[]).splice(Number(b?.id), 1) : [];
    if (sched) indexRanges(sched);
    return ok(removed ?? null);
  },
};

const ROUTES: Record<string, () => MockResponse> = {
  // Status endpoints
  'GET /api/v2/status/system': () => ok(MOCK_SYSTEM_STATUS),
  'GET /api/v2/status/gateways': () => ok(MOCK_GATEWAYS),
  'GET /api/v2/status/interfaces': () => ok(MOCK_INTERFACES),
  'GET /api/v2/status/services': () => ok(MOCK_SERVICES),
  'GET /api/v2/system/version': () => ok({ version: MOCK_SYSTEM_STATUS.version, platform: MOCK_SYSTEM_STATUS.platform, build_date: '2024-11-01', branch: 'RELENG_2_9_0' }),
  'GET /api/v2/firewall/states/size': () => ok(MOCK_STATE_TABLE_SIZE),
  // Firewall
  'GET /api/v2/firewall/rules': () => ok(MOCK_FIREWALL_RULES),
  'GET /api/v2/firewall/nat/port_forwards': () => ok(MOCK_NAT_PORT_FORWARDS),
  'GET /api/v2/firewall/nat/outbound/mappings': () => ok(MOCK_NAT_OUTBOUND_MAPPINGS),
  'GET /api/v2/firewall/nat/one_to_one/mappings': () => ok(MOCK_NAT_ONE_TO_ONE_MAPPINGS),
  'GET /api/v2/firewall/aliases': () => ok(aliases),
  'GET /api/v2/firewall/schedules': () => ok(schedules),
  'GET /api/v2/firewall/advanced_settings': () => ok(MOCK_FIREWALL_ADVANCED_SETTINGS),
  'GET /api/v2/firewall/states': () => ok([]),
  'GET /api/v2/firewall/virtual_ips': () => ok([
    { id: 0, mode: 'carp', interface: 'wan', type: 'single', subnet: '198.51.100.10', subnet_bits: 32, descr: 'WAN CARP VIP', noexpand: false },
    { id: 1, mode: 'ipalias', interface: 'lan', type: 'single', subnet: '192.168.1.100', subnet_bits: 32, descr: 'LAN IP Alias', noexpand: false },
    { id: 2, mode: 'proxyarp', interface: 'opt1', type: 'network', subnet: '10.10.10.0', subnet_bits: 24, descr: 'DMZ Proxy ARP Range', noexpand: true },
  ]),
  'GET /api/v2/firewall/nat/outbound/mode': () => ok({ mode: 'automatic' }),
  // Interfaces
  'GET /api/v2/interfaces': () => ok([
    { id: 'wan', if: 'em0', descr: 'WAN', enable: true, ipv4_type: 'dhcp', ipv6_type: 'none', blockpriv: false, blockbogons: true, status: 'up' },
    { id: 'lan', if: 'em1', descr: 'LAN', enable: true, ipv4_type: 'static', ipv4_address: '192.168.1.1', ipv4_subnet: 24, ipv6_type: 'none', blockpriv: true, blockbogons: false, status: 'up' },
    { id: 'opt1', if: 'em2', descr: 'DMZ', enable: true, ipv4_type: 'static', ipv4_address: '10.10.10.1', ipv4_subnet: 24, ipv6_type: 'none', blockpriv: false, blockbogons: false, status: 'up' },
    { id: 'opt2', if: 'em3', descr: 'IOT', enable: true, ipv4_type: 'static', ipv4_address: '172.16.0.1', ipv4_subnet: 24, ipv6_type: 'none', blockpriv: true, blockbogons: false, status: 'down' },
  ]),
  'GET /api/v2/interface/available_interfaces': () => ok([]),
  'GET /api/v2/interface/vlans': () => ok([
    { id: 'vlan0', if: 'em1', tag: 10, pcp: 0, descr: 'Servers' },
    { id: 'vlan1', if: 'em1', tag: 20, pcp: 5, descr: 'VoIP' },
  ]),
  'GET /api/v2/interface/bridges': () => ok([
    { id: 'bridge0', members: ['em2', 'em3'], descr: 'DMZ + IoT bridge', stp: true },
  ]),
  'GET /api/v2/interface/laggs': () => ok([
    { id: 'lagg0', members: ['em0', 'em1'], proto: 'lacp', descr: 'WAN LAGG', lacptimeout: 'fast' },
    { id: 'lagg1', members: ['em2', 'em3'], proto: 'failover', descr: 'LAN Failover' },
  ]),
  'GET /api/v2/interface/gres': () => ok([
    { id: 'gre0', localaddr: '192.168.1.1', remoteaddr: '10.0.0.1', address: '172.16.0.1', subnet: 30, descr: 'Site-to-Site GRE' },
    { id: 'gre1', localaddr: '192.168.1.1', remoteaddr: '10.0.0.2', address: '172.16.0.5', subnet: 30, descr: 'Branch Office Tunnel' },
  ]),
  'GET /api/v2/interface/groups': () => ok([
    { id: 'grp0', name: 'WANGROUP', members: ['wan', 'opt1'], descr: 'WAN Interfaces Group' },
    { id: 'grp1', name: 'LANGROUP', members: ['lan', 'opt2'], descr: 'LAN Interfaces Group' },
  ]),
  // VPN
  'GET /api/v2/vpn/openvpn/servers': () => ok([]),
  'GET /api/v2/vpn/openvpn/clients': () => ok([]),
  // Real pfSense REST API v2 shapes (normalized by api/modules/vpn.ts); the private key is a throwaway sample.
  'GET /api/v2/vpn/wireguard/tunnels': () =>
    ok([
      {
        id: 0, name: 'tun_wg0', descr: 'Office VPN', enabled: true, listenport: '51820', mtu: 1420,
        privatekey: 'yAnz5TF+lXXJte14tji3zlMNq+hd2rYUIgJBgB3fBmk=',
        addresses: [{ address: '10.200.0.1', mask: 24, descr: '' }],
      },
    ]),
  'GET /api/v2/vpn/wireguard/peers': () =>
    ok([
      {
        id: 0, tun: 'tun_wg0', enabled: true, descr: 'Alice phone', publickey: 'xTIBA5rboUvnH4htodjb6e697QjLERt1NAB4mZqp8Dg=',
        presharedkey: '', endpoint: '', port: '', persistentkeepalive: 25, allowedips: [{ address: '10.200.0.2', mask: 32, descr: '' }],
      },
    ]),
  'GET /api/v2/vpn/wireguard/settings': () => ok({}),
  'GET /api/v2/vpn/ipsec/phase1s': () => ok([]),
  'GET /api/v2/vpn/ipsec/phase2s': () => ok([]),
  'GET /api/v2/status/openvpn/servers': () => ok([]),
  'GET /api/v2/status/wireguard/tunnels': () => ok([]),
  'GET /api/v2/status/ipsec/sas': () => ok([]),
  // System
  'GET /api/v2/system/certificates': () => ok([]),
  'GET /api/v2/users': () => ok(MOCK_USERS),
  'GET /api/v2/user/groups': () => ok([{ name: 'admins' }, { name: 'viewers' }]),
  'GET /api/v2/system/hostname': () => ok({ hostname: 'pfsense-demo', domain: 'localdomain' }),
  'GET /api/v2/system/timezone': () => ok({ timezone: 'America/Sao_Paulo' }),
  'GET /api/v2/system/dns': () => ok({ servers: ['1.1.1.1', '8.8.8.8'] }),
  'GET /api/v2/system/update': () => ok({ status: 'up-to-date' }),
  'GET /api/v2/system/packages': () => ok([]),
  'GET /api/v2/system/tunables': () => ok([]),
  'GET /api/v2/diagnostics/arp_table': () => ok(MOCK_ARP_ENTRIES),
  // Services
  'GET /api/v2/services/dhcp_servers': () => ok([]),
  'GET /api/v2/services/dhcp_server/static_mappings': () => ok([
    { id: 1, mac_address: '00:1A:2B:3C:4D:5E', ip_address: '192.168.1.10', hostname: 'gateway-printer', description: 'Office printer', interface: 'lan' },
    { id: 2, mac_address: 'AA:BB:CC:DD:EE:01', ip_address: '192.168.1.20', hostname: 'nas-server', description: 'NAS storage', interface: 'lan' },
    { id: 3, mac_address: 'AA:BB:CC:DD:EE:02', ip_address: '192.168.1.30', hostname: 'dev-workstation', description: 'Developer workstation', interface: 'lan' },
    { id: 4, mac_address: '11:22:33:44:55:66', ip_address: '10.10.10.10', hostname: 'web-server', description: 'Public web server', interface: 'dmz' },
    { id: 5, mac_address: '11:22:33:44:55:77', ip_address: '10.10.10.20', hostname: 'mail-server', description: 'Mail relay', interface: 'dmz' },
    { id: 6, mac_address: 'DE:AD:BE:EF:00:01', ip_address: '172.16.0.10', hostname: 'smart-thermostat', description: 'IoT thermostat', interface: 'iot' },
    { id: 7, mac_address: 'DE:AD:BE:EF:00:02', ip_address: '172.16.0.20', hostname: 'security-camera', description: 'Front door camera', interface: 'iot' },
    { id: 8, mac_address: 'DE:AD:BE:EF:00:03', ip_address: '172.16.0.30', hostname: 'smart-lock', description: 'Main entrance lock', interface: 'iot' },
  ]),
  'GET /api/v2/status/dhcp_server/leases': () => ok(MOCK_DHCP_LEASES),
  'GET /api/v2/services/dns_resolver/settings': () => ok({}),
  'GET /api/v2/services/dns_resolver/host_overrides': () => ok([]),
  'GET /api/v2/services/ntp/settings': () => ok({}),
  'GET /api/v2/services/ntp/time_servers': () => ok([]),
  'GET /api/v2/services/ssh': () => ok({}),
  'GET /api/v2/services/cron/jobs': () => ok([]),
  // DNS Forwarder
  'GET /api/v2/services/dns_forwarder/settings': () => ok({}),
  'GET /api/v2/services/dns_forwarder/host_overrides': () => ok([]),
};

const LOG_ROUTES: Record<string, () => MockResponse> = {
  'GET /api/v2/status/logs/firewall': () => ok(MOCK_LOGS.filter((l) => l.source === 'firewall')),
  'GET /api/v2/status/logs/system': () => ok(MOCK_LOGS.filter((l) => l.source === 'system')),
  'GET /api/v2/status/logs/openvpn': () => ok([]),
  'GET /api/v2/status/logs/dhcp': () => ok(MOCK_LOGS.filter((l) => l.source === 'dhcpd')),
  'GET /api/v2/status/logs/auth': () => ok(MOCK_LOGS.filter((l) => l.message.includes('logged in'))),
};

export async function mockFetch(method: string, url: string, body?: unknown): Promise<MockResponse> {
  await delay();
  // Normalize URL: strip query params and ensure /api/v2 prefix for matching
  const cleanUrl = url.split('?')[0];
  const normalizedUrl = cleanUrl.startsWith('/api/v2') ? cleanUrl : `/api/v2${cleanUrl}`;
  const key = `${method.toUpperCase()} ${normalizedUrl}`;
  const mutation = MUTATIONS[key];
  if (mutation) return mutation(body as Body);
  const handler = ROUTES[key] || LOG_ROUTES[key];
  if (handler) return handler();
  // Default: return empty data for unhandled GET routes
  if (method.toUpperCase() === 'GET') return ok([]);
  // Mutations succeed silently in demo mode
  return { code: 200, message: 'OK (demo mode)' };
}

export const IS_DEMO = import.meta.env.VITE_DEMO_MODE === 'true';