import { Router, Request, Response } from 'express';

const router = Router();

// --- In-memory stores for CRUD ---

let nextStaticMappingId = 10;
let nextDnsHostOverrideId = 1;
let nextDnsForwarderHostOverrideId = 1;
let nextCronJobId = 1;

// Pre-seeded static mappings (copied from mockClient.ts)
const dhcpStaticMappings: Record<number, any> = {
  1: { id: 1, mac_address: '00:1A:2B:3C:4D:5E', ip_address: '192.168.1.10', hostname: 'gateway-printer', description: 'Office printer', interface: 'lan' },
  2: { id: 2, mac_address: 'AA:BB:CC:DD:EE:01', ip_address: '192.168.1.20', hostname: 'nas-server', description: 'NAS storage', interface: 'lan' },
  3: { id: 3, mac_address: 'AA:BB:CC:DD:EE:02', ip_address: '192.168.1.30', hostname: 'dev-workstation', description: 'Developer workstation', interface: 'lan' },
  4: { id: 4, mac_address: '11:22:33:44:55:66', ip_address: '10.10.10.10', hostname: 'web-server', description: 'Public web server', interface: 'dmz' },
  5: { id: 5, mac_address: '11:22:33:44:55:77', ip_address: '10.10.10.20', hostname: 'mail-server', description: 'Mail relay', interface: 'dmz' },
  6: { id: 6, mac_address: 'DE:AD:BE:EF:00:01', ip_address: '172.16.0.10', hostname: 'smart-thermostat', description: 'IoT thermostat', interface: 'iot' },
  7: { id: 7, mac_address: 'DE:AD:BE:EF:00:02', ip_address: '172.16.0.20', hostname: 'security-camera', description: 'Front door camera', interface: 'iot' },
  8: { id: 8, mac_address: 'DE:AD:BE:EF:00:03', ip_address: '172.16.0.30', hostname: 'smart-lock', description: 'Main entrance lock', interface: 'iot' },
};
nextStaticMappingId = 10;

const dnsHostOverrides: Record<number, any> = {};
const dnsForwarderHostOverrides: Record<number, any> = {};
const cronJobs: Record<number, any> = {};

// Mutable settings stores
let dnsResolverSettings = {
  enable: true,
  port: 53,
  network_interfaces: ['lan', 'opt1'],
  outgoing_network_interfaces: [],
  strict_interface_binding: false,
  enable_dnssec: true,
  hide_identity: false,
  hide_version: false,
  prefetch: true,
  prefetch_key: true,
  harden_glue: true,
  harden_dnssec_stripped: true,
  harden_below_nxdomain: false,
  harden_referral_path: false,
  aggressive_nsec: false,
  log_queries: false,
  cache_size: 10000,
};

let dnsForwarderSettings = {
  enable: false,
  port: 53,
  network_interfaces: ['lan'],
  enable_dnssec: false,
  log_queries: false,
  strict_binding: false,
};

let ntpSettings = {
  enable: true,
  orphan_mode: false,
  orphan_stratum: 10,
  stats_graph: false,
  log_peer: false,
  log_sys: false,
  kiss_of_death: false,
  leap_second: false,
  interfaces: ['lan'],
};

let ntpTimeServers = [
  { id: 1, server: 'pool.ntp.org', prefer: true, min_poll: 6, max_poll: 10, ispool: true },
];

let sshSettings = {
  enable: true,
  port: 22,
  root_login: true,
  password_auth: true,
  permit_agent_forwarding: false,
  permit_tunnel: false,
  idle_timeout: 0,
  login_grace_time: 120,
  max_sessions: 10,
  max_startups: '10:30:60',
};

// ============================================================
// DHCP Servers
// ============================================================

router.get('/services/dhcp_servers', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

router.put('/services/dhcp_servers', (req: Request, res: Response) => {
  const configs = req.body;
  res.json({ status: 'ok', data: Array.isArray(configs) ? configs : [] });
});

// ============================================================
// DHCP Static Mappings
// ============================================================

router.get('/services/dhcp_server/static_mappings', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(dhcpStaticMappings) });
});

router.get('/services/dhcp_server/static_mapping', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const mapping = dhcpStaticMappings[id];
  if (!mapping) {
    return res.status(404).json({ status: 'error', code: 404, message: 'DHCP static mapping not found', data: null });
  }
  res.json({ status: 'ok', data: mapping });
});

router.post('/services/dhcp_server/static_mapping', (req: Request, res: Response) => {
  const body = req.body;
  const id = nextStaticMappingId++;
  const mapping = {
    id,
    mac_address: body.mac_address || '',
    ip_address: body.ip_address || '',
    hostname: body.hostname,
    description: body.description,
    interface: body.interface || 'lan',
  };
  dhcpStaticMappings[id] = mapping;
  res.status(201).json({ status: 'ok', data: mapping });
});

router.patch('/services/dhcp_server/static_mapping', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const mapping = dhcpStaticMappings[id];
  if (!mapping) {
    return res.status(404).json({ status: 'error', code: 404, message: 'DHCP static mapping not found', data: null });
  }
  Object.assign(mapping, updates);
  res.json({ status: 'ok', data: mapping });
});

router.delete('/services/dhcp_server/static_mapping', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete dhcpStaticMappings[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// DHCP Address Pools
// ============================================================

router.get('/services/dhcp_server/address_pools', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// ============================================================
// DHCP Apply
// ============================================================

router.post('/services/dhcp_server/apply', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// ============================================================
// DHCP Leases (status endpoint)
// ============================================================

const MOCK_DHCP_LEASES = [
  { ip_address: '192.168.1.100', mac_address: 'aa:bb:cc:dd:ee:01', hostname: 'desktop-pc', starts: '2026-11-23T08:00:00Z', ends: '2026-11-24T08:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.101', mac_address: 'aa:bb:cc:dd:ee:02', hostname: 'laptop', starts: '2026-11-23T10:30:00Z', ends: '2026-11-24T10:30:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.102', mac_address: 'aa:bb:cc:dd:ee:03', hostname: 'phone', starts: '2026-11-23T12:00:00Z', ends: '2026-11-24T12:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.150', mac_address: 'aa:bb:cc:dd:ee:10', hostname: 'printer', starts: '2026-11-20T00:00:00Z', ends: '2027-11-20T00:00:00Z', status: 'active', interface: 'lan' },
  { ip_address: '192.168.1.103', mac_address: 'aa:bb:cc:dd:ee:04', hostname: 'tablet', starts: '2026-11-22T06:00:00Z', ends: '2026-11-23T06:00:00Z', status: 'expired', interface: 'lan' },
  { ip_address: '192.168.1.104', mac_address: 'aa:bb:cc:dd:ee:05', hostname: 'guest-phone', starts: '2026-11-23T14:00:00Z', ends: '2026-11-23T14:30:00Z', status: 'released', interface: 'opt1' },
  { ip_address: '10.10.10.50', mac_address: 'aa:bb:cc:dd:ee:06', hostname: 'dmz-server', starts: '2026-11-23T09:00:00Z', ends: '2026-11-24T09:00:00Z', status: 'active', interface: 'opt1' },
];

router.get('/status/dhcp_server/leases', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: MOCK_DHCP_LEASES });
});

// ============================================================
// DNS Resolver Settings
// ============================================================

router.get('/services/dns_resolver/settings', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: { ...dnsResolverSettings } });
});

router.patch('/services/dns_resolver/settings', (req: Request, res: Response) => {
  Object.assign(dnsResolverSettings, req.body);
  res.json({ status: 'ok', data: { ...dnsResolverSettings } });
});

// ============================================================
// DNS Resolver Host Overrides
// ============================================================

router.get('/services/dns_resolver/host_overrides', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(dnsHostOverrides) });
});

router.get('/services/dns_resolver/host_override', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const override = dnsHostOverrides[id];
  if (!override) {
    return res.status(404).json({ status: 'error', code: 404, message: 'DNS host override not found', data: null });
  }
  res.json({ status: 'ok', data: override });
});

router.post('/services/dns_resolver/host_override', (req: Request, res: Response) => {
  const body = req.body;
  const id = nextDnsHostOverrideId++;
  const override = {
    id,
    host: body.host || '',
    domain: body.domain || '',
    ip_address: body.ip_address || '',
    description: body.description,
    aliases: body.aliases || [],
  };
  dnsHostOverrides[id] = override;
  res.status(201).json({ status: 'ok', data: override });
});

router.patch('/services/dns_resolver/host_override', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const override = dnsHostOverrides[id];
  if (!override) {
    return res.status(404).json({ status: 'error', code: 404, message: 'DNS host override not found', data: null });
  }
  Object.assign(override, updates);
  res.json({ status: 'ok', data: override });
});

router.delete('/services/dns_resolver/host_override', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete dnsHostOverrides[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// DNS Resolver Apply
// ============================================================

router.post('/services/dns_resolver/apply', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// ============================================================
// DNS Forwarder Settings
// ============================================================

router.get('/services/dns_forwarder/settings', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: { ...dnsForwarderSettings } });
});

router.patch('/services/dns_forwarder/settings', (req: Request, res: Response) => {
  Object.assign(dnsForwarderSettings, req.body);
  res.json({ status: 'ok', data: { ...dnsForwarderSettings } });
});

// ============================================================
// DNS Forwarder Host Overrides
// ============================================================

router.get('/services/dns_forwarder/host_overrides', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(dnsForwarderHostOverrides) });
});

router.post('/services/dns_forwarder/host_override', (req: Request, res: Response) => {
  const body = req.body;
  const id = nextDnsForwarderHostOverrideId++;
  const override = {
    id,
    host: body.host || '',
    domain: body.domain || '',
    ip_address: body.ip_address || '',
    description: body.description,
  };
  dnsForwarderHostOverrides[id] = override;
  res.status(201).json({ status: 'ok', data: override });
});

router.patch('/services/dns_forwarder/host_override', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const override = dnsForwarderHostOverrides[id];
  if (!override) {
    return res.status(404).json({ status: 'error', code: 404, message: 'DNS forwarder host override not found', data: null });
  }
  Object.assign(override, updates);
  res.json({ status: 'ok', data: override });
});

router.delete('/services/dns_forwarder/host_override', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete dnsForwarderHostOverrides[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// DNS Forwarder Apply
// ============================================================

router.post('/services/dns_forwarder/apply', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// ============================================================
// NTP Settings
// ============================================================

router.get('/services/ntp/settings', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: { ...ntpSettings } });
});

router.patch('/services/ntp/settings', (req: Request, res: Response) => {
  Object.assign(ntpSettings, req.body);
  res.json({ status: 'ok', data: { ...ntpSettings } });
});

// ============================================================
// NTP Time Servers
// ============================================================

router.get('/services/ntp/time_servers', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [...ntpTimeServers] });
});

router.put('/services/ntp/time_servers', (req: Request, res: Response) => {
  const servers = req.body;
  ntpTimeServers = Array.isArray(servers) ? servers : [];
  res.json({ status: 'ok', data: [...ntpTimeServers] });
});

// ============================================================
// SSH Settings
// ============================================================

router.get('/services/ssh', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: { ...sshSettings } });
});

router.patch('/services/ssh', (req: Request, res: Response) => {
  Object.assign(sshSettings, req.body);
  res.json({ status: 'ok', data: { ...sshSettings } });
});

// ============================================================
// Cron Jobs
// ============================================================

router.get('/services/cron_jobs', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(cronJobs) });
});

router.get('/services/cron_job', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const job = cronJobs[id];
  if (!job) {
    return res.status(404).json({ status: 'error', code: 404, message: 'Cron job not found', data: null });
  }
  res.json({ status: 'ok', data: job });
});

router.post('/services/cron_job', (req: Request, res: Response) => {
  const body = req.body;
  const id = nextCronJobId++;
  const job = {
    id,
    minute: body.minute || '*',
    hour: body.hour || '*',
    day_of_month: body.day_of_month || '*',
    month: body.month || '*',
    day_of_week: body.day_of_week || '*',
    command: body.command || '',
    user: body.user || 'root',
    description: body.description,
  };
  cronJobs[id] = job;
  res.status(201).json({ status: 'ok', data: job });
});

router.patch('/services/cron_job', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const job = cronJobs[id];
  if (!job) {
    return res.status(404).json({ status: 'error', code: 404, message: 'Cron job not found', data: null });
  }
  Object.assign(job, updates);
  res.json({ status: 'ok', data: job });
});

router.delete('/services/cron_job', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete cronJobs[id];
  res.json({ status: 'ok', data: null });
});

export default router;