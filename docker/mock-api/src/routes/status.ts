import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { SEED_DHCP_LEASES, SEED_GATEWAY_STATUS, SEED_INTERFACE_STATUS } from '../restSeed';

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

const MOCK_SERVICES = [
  { id: 'dhcpd', name: 'dhcpd', category: 'DHCP', description: 'DHCP Server', status: 'running' },
  { id: 'unbound', name: 'unbound', category: 'DNS', description: 'DNS Resolver', status: 'running' },
  { id: 'ntpd', name: 'ntpd', category: 'NTP', description: 'NTP Service', status: 'running' },
  { id: 'sshd', name: 'sshd', category: 'SSH', description: 'Secure Shell', status: 'running' },
  { id: 'openvpn', name: 'openvpn', category: 'VPN', description: 'OpenVPN Server', status: 'running' },
  { id: 'wireguard', name: 'wireguard', category: 'VPN', description: 'WireGuard', status: 'stopped' },
];

// GET /api/v2/status/system
router.get('/system', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_SYSTEM_STATUS });
});

// GET /api/v2/status/gateways
router.get('/gateways', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: SEED_GATEWAY_STATUS });
});

// GET /api/v2/status/interfaces
router.get('/interfaces', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: SEED_INTERFACE_STATUS });
});

// GET /api/v2/status/services
router.get('/services', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_SERVICES });
});

// GET /api/v2/status/dhcp_server/leases
router.get('/dhcp_server/leases', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: SEED_DHCP_LEASES });
});

export default router;
