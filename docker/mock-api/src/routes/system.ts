import { Router, Response } from 'express';
import { AuthRequest } from '../middleware/auth';

const router = Router();

// Mock data copied from src/mocks/mockData.ts
const MOCK_USERS = [
  { username: 'admin', scope: 'local', groups: ['admins'], privileges: ['page-all'], disabled: false },
  { username: 'readonly', scope: 'local', groups: ['viewers'], privileges: ['page-dashboard-all', 'page-status-all'], disabled: false },
];

const MOCK_USER_GROUPS = [
  { name: 'admins', description: 'Administrators', members: ['admin'], privileges: ['page-all'], scope: 'local' },
  { name: 'viewers', description: 'Read-only', members: ['readonly'], privileges: ['page-dashboard-all'], scope: 'local' },
];

const MOCK_ARP_ENTRIES = [
  { ip_address: '192.168.1.100', mac_address: 'aa:bb:cc:dd:ee:01', interface: 'lan', expires: '1200', type: 'dynamic' as const },
  { ip_address: '192.168.1.101', mac_address: 'aa:bb:cc:dd:ee:02', interface: 'lan', expires: '900', type: 'dynamic' as const },
  { ip_address: '192.168.1.102', mac_address: 'aa:bb:cc:dd:ee:03', interface: 'lan', expires: '600', type: 'dynamic' as const },
  { ip_address: '192.168.1.1', mac_address: '00:11:22:33:44:55', interface: 'wan', type: 'permanent' as const },
  { ip_address: '10.10.10.50', mac_address: 'aa:bb:cc:dd:ee:06', interface: 'opt1', expires: '1800', type: 'dynamic' as const },
  { ip_address: '192.168.1.150', mac_address: 'aa:bb:cc:dd:ee:10', interface: 'lan', type: 'static' as const },
];

// Mutable state for PATCH endpoints
let hostnameState = { hostname: 'pfsense-dev', domain: 'localdomain' };
let timezoneState = { timezone: 'America/Sao_Paulo' };
let dnsState = { dns_servers: ['1.1.1.1', '8.8.8.8'], dns_gateway_override: false, dns_allow_override: true };

// --- System endpoints ---

// GET /api/v2/system/version
router.get('/version', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { version: '2.9.0-RELEASE', build_date: '2024-11-01', platform: 'Netgate SG-3100', branch: 'RELENG_2_9_0' } });
});

// GET /api/v2/system/hostname
router.get('/hostname', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...hostnameState } });
});

// PATCH /api/v2/system/hostname
router.patch('/hostname', (req: AuthRequest, res: Response) => {
  hostnameState = { ...hostnameState, ...req.body };
  res.json({ status: 'ok', data: { ...hostnameState } });
});

// GET /api/v2/system/timezone
router.get('/timezone', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...timezoneState } });
});

// PATCH /api/v2/system/timezone
router.patch('/timezone', (req: AuthRequest, res: Response) => {
  timezoneState = { ...timezoneState, ...req.body };
  res.json({ status: 'ok', data: { ...timezoneState } });
});

// GET /api/v2/system/dns
router.get('/dns', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...dnsState } });
});

// PATCH /api/v2/system/dns
router.patch('/dns', (req: AuthRequest, res: Response) => {
  dnsState = { ...dnsState, ...req.body };
  res.json({ status: 'ok', data: { ...dnsState } });
});

// GET /api/v2/system/certificates
router.get('/certificates', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// GET /api/v2/system/packages
router.get('/packages', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// DELETE /api/v2/system/packages?name=X
router.delete('/packages', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// GET /api/v2/system/tunables
router.get('/tunables', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// GET /api/v2/system/tunable?name=X
router.get('/tunable', (req: AuthRequest, res: Response) => {
  const name = req.query.name as string;
  if (!name) {
    res.status(404).json({ status: 'error', code: 404, message: 'Tunable not found' });
    return;
  }
  res.status(404).json({ status: 'error', code: 404, message: `Tunable '${name}' not found` });
});

// POST /api/v2/system/tunable
router.post('/tunable', (req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...req.body } });
});

// PATCH /api/v2/system/tunable
router.patch('/tunable', (req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...req.body } });
});

// DELETE /api/v2/system/tunable?name=X
router.delete('/tunable', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// GET /api/v2/system/update
router.get('/update', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { update_available: false, current_version: '2.9.0-RELEASE' } });
});

// POST /api/v2/system/update
router.post('/update', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { message: 'System is up to date' } });
});

// --- User endpoints ---

// GET /api/v2/users (mounted at /api/v2 level)
router.get('/users', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_USERS });
});

// GET /api/v2/user?username=X
router.get('/user', (req: AuthRequest, res: Response) => {
  const username = req.query.username as string;
  const user = MOCK_USERS.find(u => u.username === username);
  if (!user) {
    res.status(404).json({ status: 'error', code: 404, message: `User '${username}' not found` });
    return;
  }
  res.json({ status: 'ok', data: user });
});

// POST /api/v2/user
router.post('/user', (req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...req.body, scope: 'local', disabled: false } });
});

// PATCH /api/v2/user
router.patch('/user', (req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...req.body } });
});

// DELETE /api/v2/user?username=X
router.delete('/user', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// --- User group endpoints ---

// GET /api/v2/user_groups
router.get('/user_groups', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_USER_GROUPS });
});

// GET /api/v2/user_group?name=X
router.get('/user_group', (req: AuthRequest, res: Response) => {
  const name = req.query.name as string;
  const group = MOCK_USER_GROUPS.find(g => g.name === name);
  if (!group) {
    res.status(404).json({ status: 'error', code: 404, message: `User group '${name}' not found` });
    return;
  }
  res.json({ status: 'ok', data: group });
});

// POST /api/v2/user_group
router.post('/user_group', (req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...req.body, scope: 'local' } });
});

// PATCH /api/v2/user_group
router.patch('/user_group', (req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { ...req.body } });
});

// DELETE /api/v2/user_group?name=X
router.delete('/user_group', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// --- Diagnostics endpoints ---

// GET /api/v2/diagnostics/arp_table
router.get('/arp_table', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: MOCK_ARP_ENTRIES });
});

// POST /api/v2/diagnostics/ping
router.post('/ping', (req: AuthRequest, res: Response) => {
  const { host, count } = req.body;
  const pingCount = count || 4;
  const results = Array.from({ length: pingCount }, (_, i) => ({
    seq: i + 1,
    ttl: 64,
    time: 1.2 + Math.random() * 2,
    bytes: 64,
  }));
  res.json({
    status: 'ok',
    data: {
      host: host || 'localhost',
      count: pingCount,
      transmitted: pingCount,
      received: pingCount,
      packet_loss: 0,
      min_rtt: 1.1,
      avg_rtt: 2.3,
      max_rtt: 3.5,
      results,
    },
  });
});

// POST /api/v2/diagnostics/command_prompt
router.post('/command_prompt', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { output: 'Command execution simulated in mock mode' } });
});

// POST /api/v2/diagnostics/halt_system
router.post('/halt_system', (_req: AuthRequest, res: Response) => {
  res.json({ status: 'ok', data: { message: 'System halt simulated' } });
});

export default router;