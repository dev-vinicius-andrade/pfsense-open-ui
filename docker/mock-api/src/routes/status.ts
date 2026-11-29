import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';

const router = Router();

// Mock data copied from src/mocks/mockData.ts
const MOCK_SYSTEM_STATUS = {
  cpu_usage: 12,
  memory_usage: 34,
  disk_usage: 22,
  uptime: 1_232_000,
  load_average: [0.42, 0.38, 0.35],
  version: '2.9.0-RELEASE',
  platform: 'Netgate SG-3100',
};

const MOCK_GATEWAYS = [
  { name: 'WAN_GW', address: '203.0.113.1', status: 'online', latency: 12.4, loss: 0 },
  { name: 'WAN_GWv6', address: '2001:db8::1', status: 'online', latency: 18.7, loss: 0 },
];

const MOCK_INTERFACES = [
  { id: 'wan', name: 'WAN', descr: 'WAN', status: 'up', ipaddr: '203.0.113.42/24', media: '1000baseT <full-duplex>', in_bytes: 1_245_678_900, out_bytes: 876_543_210, macaddr: '00:11:22:33:44:55', mtu: 1500, packets_in: 987654, packets_out: 654321 },
  { id: 'lan', name: 'LAN', descr: 'LAN', status: 'up', ipaddr: '192.168.1.1/24', media: '1000baseT <full-duplex>', in_bytes: 987_654_321, out_bytes: 1_123_456_789, macaddr: '00:11:22:33:44:56', mtu: 1500, packets_in: 1234567, packets_out: 987654 },
  { id: 'opt1', name: 'DMZ', descr: 'DMZ', status: 'up', ipaddr: '10.10.10.1/24', media: '1000baseT <full-duplex>', in_bytes: 45_678_900, out_bytes: 34_567_890, macaddr: '00:11:22:33:44:57', mtu: 1500, packets_in: 54321, packets_out: 43210 },
  { id: 'opt2', name: 'IOT', descr: 'IOT', status: 'down', ipaddr: '172.16.0.1/24', media: 'autoselect', in_bytes: 0, out_bytes: 0, macaddr: '00:11:22:33:44:58', mtu: 1500, packets_in: 0, packets_out: 0 },
];

const MOCK_SERVICES = [
  { id: 'dhcpd', name: 'dhcpd', category: 'DHCP', description: 'DHCP Server', status: 'running' },
  { id: 'unbound', name: 'unbound', category: 'DNS', description: 'DNS Resolver', status: 'running' },
  { id: 'ntpd', name: 'ntpd', category: 'NTP', description: 'NTP Service', status: 'running' },
  { id: 'sshd', name: 'sshd', category: 'SSH', description: 'Secure Shell', status: 'running' },
  { id: 'openvpn', name: 'openvpn', category: 'VPN', description: 'OpenVPN Server', status: 'running' },
  { id: 'wireguard', name: 'wireguard', category: 'VPN', description: 'WireGuard', status: 'stopped' },
];

const MOCK_STATE_TABLE_SIZE = { count: 247, max: 131072, usage_percent: (247 / 131072) * 100 };

const MOCK_DHCP_LEASES = [
  { ip_address: '192.168.1.100', mac_address: 'aa:bb:cc:dd:ee:01', hostname: 'desktop-pc', starts: '2026-11-23T08:00:00Z', ends: '2026-11-24T08:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.101', mac_address: 'aa:bb:cc:dd:ee:02', hostname: 'laptop', starts: '2026-11-23T10:30:00Z', ends: '2026-11-24T10:30:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.102', mac_address: 'aa:bb:cc:dd:ee:03', hostname: 'phone', starts: '2026-11-23T12:00:00Z', ends: '2026-11-24T12:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.150', mac_address: 'aa:bb:cc:dd:ee:10', hostname: 'printer', starts: '2026-11-20T00:00:00Z', ends: '2027-11-20T00:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.103', mac_address: 'aa:bb:cc:dd:ee:04', hostname: 'tablet', starts: '2026-11-22T06:00:00Z', ends: '2026-11-23T06:00:00Z', status: 'expired', interface: 'lan' },
  { ip_address: '192.168.1.104', mac_address: 'aa:bb:cc:dd:ee:05', hostname: 'guest-phone', starts: '2026-11-23T14:00:00Z', ends: '2026-11-23T14:30:00Z', status: 'released', interface: 'opt1' },
  { ip_address: '10.10.10.50', mac_address: 'aa:bb:cc:dd:ee:06', hostname: 'dmz-server', starts: '2026-11-23T09:00:00Z', ends: '2026-11-24T09:00:00Z', status: 'active', interface: 'opt1' },
];

// GET /api/v2/status/system
router.get('/system', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_SYSTEM_STATUS });
});

// GET /api/v2/status/gateways
router.get('/gateways', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { items: MOCK_GATEWAYS } });
});

// GET /api/v2/status/interfaces
router.get('/interfaces', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { items: MOCK_INTERFACES } });
});

// GET /api/v2/status/services
router.get('/services', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { items: MOCK_SERVICES } });
});

// GET /api/v2/firewall/states/size (mounted under /firewall but handled here for WP-1)
// This will be mounted separately in server.ts

// GET /api/v2/status/dhcp_server/leases
router.get('/dhcp_server/leases', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_DHCP_LEASES });
});

export default router;
export { MOCK_STATE_TABLE_SIZE };