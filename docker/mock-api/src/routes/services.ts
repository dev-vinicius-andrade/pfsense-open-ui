import { Router, Request, Response } from 'express';

// DHCP servers and mappings, DNS host overrides, resolver settings, SSH and apply live in `rest.ts`.
const router = Router();

// --- In-memory stores for CRUD ---

let nextCronJobId = 1;

const cronJobs: Record<number, any> = {};

// Mutable settings stores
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
  { id: 0, timeserver: 'pool.ntp.org', type: 'pool', prefer: true, noselect: false },
];

// ============================================================
// DHCP Address Pools
// ============================================================

router.get('/services/dhcp_server/address_pools', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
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
// Cron Jobs
// ============================================================

router.get('/services/cron/jobs', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(cronJobs) });
});

router.get('/services/cron/job', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const job = cronJobs[id];
  if (!job) {
    return res.status(404).json({ status: 'error', code: 404, message: 'Cron job not found', data: null });
  }
  res.json({ status: 'ok', data: job });
});

router.post('/services/cron/job', (req: Request, res: Response) => {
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

router.patch('/services/cron/job', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const job = cronJobs[id];
  if (!job) {
    return res.status(404).json({ status: 'error', code: 404, message: 'Cron job not found', data: null });
  }
  Object.assign(job, updates);
  res.json({ status: 'ok', data: job });
});

router.delete('/services/cron/job', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete cronJobs[id];
  res.json({ status: 'ok', data: null });
});

export default router;