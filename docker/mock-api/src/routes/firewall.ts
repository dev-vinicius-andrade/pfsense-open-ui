import { Router } from 'express';

const router = Router();

// --- Mock Data (copied from src/mocks/mockData.ts) ---

const MOCK_FIREWALL_RULES = [
  { id: 0, position: 0, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'any', destination_port: '443', description: 'Allow HTTPS outbound' },
  { id: 1, position: 1, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'any', destination_port: '80', description: 'Allow HTTP outbound' },
  { id: 2, position: 2, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'udp', source_type: 'any', destination_type: 'any', destination_port: '53', description: 'Allow DNS outbound' },
  { id: 3, position: 3, enabled: false, action: 'block', interface: 'lan', address_family: 'inet', protocol: 'any', source_type: 'single', source_address: '192.168.1.100', destination_type: 'any', description: 'Block guest device' },
  { id: 4, position: 4, enabled: true, action: 'pass', interface: 'lan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '192.168.1.10', destination_port: '22', description: 'SSH to management server' },
  { id: 5, position: 0, enabled: true, action: 'block', interface: 'wan', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'any', description: 'Default deny all' },
  { id: 6, position: 1, enabled: true, action: 'pass', interface: 'wan', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '203.0.113.42', destination_port: '443', description: 'Allow HTTPS inbound to WAN IP' },
  { id: 7, position: 2, enabled: true, action: 'pass', interface: 'wan', address_family: 'inet', protocol: 'icmp', source_type: 'any', destination_type: 'any', description: 'Allow ICMP echo reply' },
  { id: 8, position: 0, enabled: true, action: 'pass', interface: 'opt1', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '10.10.10.10', destination_port: '80', description: 'Allow HTTP to web server' },
  { id: 9, position: 1, enabled: true, action: 'pass', interface: 'opt1', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'single', destination_address: '10.10.10.10', destination_port: '443', description: 'Allow HTTPS to web server' },
  { id: 10, position: 2, enabled: true, action: 'block', interface: 'opt1', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'network', destination_address: '192.168.1.0/24', description: 'Block DMZ to LAN access' },
  { id: 11, position: 0, enabled: true, action: 'pass', interface: 'opt2', address_family: 'inet', protocol: 'udp', source_type: 'any', destination_type: 'any', destination_port: '53', description: 'Allow DNS for IoT devices' },
  { id: 12, position: 1, enabled: true, action: 'block', interface: 'opt2', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'network', destination_address: '192.168.1.0/24', description: 'Block IoT to LAN' },
  { id: 13, position: 2, enabled: false, action: 'pass', interface: 'opt2', address_family: 'inet', protocol: 'tcp', source_type: 'any', destination_type: 'any', destination_port: '8883', description: 'MQTT TLS (disabled)' },
  { id: 14, position: 0, enabled: true, action: 'pass', interface: '', address_family: 'inet', protocol: 'any', source_type: 'any', destination_type: 'any', description: 'Allow established/related' },
  { id: 15, position: 1, enabled: true, action: 'block', interface: '', address_family: 'inet', protocol: 'any', source_type: 'alias', source_address: 'BlockList', destination_type: 'any', description: 'Block known bad IPs globally' },
];

const MOCK_ALIASES = [
  { name: 'RFC1918', type: 'network', description: 'Private RFC1918 networks', content: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'] },
  { name: 'WebServers', type: 'host', description: 'Production web servers', content: ['192.168.1.10', '192.168.1.11'] },
  { name: 'AllowedPorts', type: 'port', description: 'Commonly allowed outbound ports', content: ['80', '443', '53', '22'] },
  { name: 'BlockList', type: 'url', description: 'External blocklist feed', content: ['https://example.com/blocklist.txt'] },
];

const MOCK_SCHEDULES = [
  { name: 'BusinessHours', description: 'Monday-Friday 8am-6pm', timerange: [{ month: '', day: 'Mon,Tue,Wed,Thu,Fri', hour: '8:00-18:00' }] },
  { name: 'Weekend', description: 'Saturday and Sunday all day', timerange: [{ month: '', day: 'Sat,Sun', hour: '0:00-23:59' }] },
  { name: 'MaintenanceWindow', description: 'Sunday 2am-4am maintenance', timerange: [{ month: '', day: 'Sun', hour: '2:00-4:00' }] },
];

const MOCK_FIREWALL_ADVANCED_SETTINGS = {
  disable_filter: false,
  allow_private_networks: false,
  bogon_networks: true,
  rfc_1918: true,
  max_states: 131072,
  max_src_nodes: 1000,
  max_src_conn: 1000,
  max_src_conn_rate_count: 100,
  max_src_conn_rate_seconds: 10,
};

let virtualIps: Record<string, unknown>[] = [
  { id: 0, mode: 'carp', interface: 'wan', type: 'single', subnet: '198.51.100.10', subnet_bits: 32, descr: 'WAN CARP VIP', noexpand: false },
  { id: 1, mode: 'ipalias', interface: 'lan', type: 'single', subnet: '192.168.1.100', subnet_bits: 32, descr: 'LAN IP Alias', noexpand: false },
  { id: 2, mode: 'proxyarp', interface: 'opt1', type: 'network', subnet: '10.10.10.0', subnet_bits: 24, descr: 'DMZ Proxy ARP Range', noexpand: true },
];

// Mutable copies for CRUD operations
let rules = [...MOCK_FIREWALL_RULES];
let advancedSettings = { ...MOCK_FIREWALL_ADVANCED_SETTINGS };
let nextRuleId = 16;

// --- Firewall Rules ---

router.get('/firewall/rules', (_req, res) => {
  res.json({ status: 'ok', data: rules });
});

router.get('/firewall/rule', (req, res) => {
  const id = Number(req.query.id);
  const rule = rules.find((r) => r.id === id);
  if (!rule) {
    res.status(404).json({ status: 'error', message: `Rule ${id} not found` });
    return;
  }
  res.json({ status: 'ok', data: rule });
});

router.post('/firewall/rule', (req, res) => {
  const input = req.body;
  const newRule = {
    id: nextRuleId++,
    position: rules.length,
    enabled: input.enabled ?? true,
    action: input.action,
    interface: input.interface,
    address_family: input.address_family ?? 'inet',
    protocol: input.protocol,
    source_type: input.source_type,
    source_address: input.source_address,
    source_port: input.source_port,
    destination_type: input.destination_type,
    destination_address: input.destination_address,
    destination_port: input.destination_port,
    schedule: input.schedule,
    description: input.description,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  rules.push(newRule);
  res.json({ status: 'ok', data: newRule });
});

router.patch('/firewall/rule', (req, res) => {
  const { id, ...updates } = req.body;
  const idx = rules.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ status: 'error', message: `Rule ${id} not found` });
    return;
  }
  rules[idx] = { ...rules[idx], ...updates, updated_at: new Date().toISOString() };
  res.json({ status: 'ok', data: rules[idx] });
});

router.delete('/firewall/rule', (req, res) => {
  const id = Number(req.query.id);
  rules = rules.filter((r) => r.id !== id);
  res.json({ status: 'ok', data: null });
});

router.put('/firewall/rules', (req, res) => {
  const reordered = req.body;
  if (Array.isArray(reordered)) {
    rules = reordered.map((r: any, i: number) => ({ ...r, position: i }));
  }
  res.json({ status: 'ok', data: rules });
});

router.delete('/firewall/rules', (req, res) => {
  const ids: number[] = req.body?.ids ?? [];
  rules = rules.filter((r) => !ids.includes(r.id));
  res.json({ status: 'ok', data: null });
});

// --- Aliases ---

router.get('/firewall/aliases', (_req, res) => {
  res.json({ status: 'ok', data: MOCK_ALIASES });
});

// --- Schedules ---

router.get('/firewall/schedules', (_req, res) => {
  res.json({ status: 'ok', data: MOCK_SCHEDULES });
});

// --- Apply ---

router.post('/firewall/apply', (_req, res) => {
  res.json({ status: 'ok', data: null });
});

// --- Advanced Settings ---

router.get('/firewall/advanced_settings', (_req, res) => {
  res.json({ status: 'ok', data: advancedSettings });
});

router.patch('/firewall/advanced_settings', (req, res) => {
  advancedSettings = { ...advancedSettings, ...req.body };
  res.json({ status: 'ok', data: advancedSettings });
});

// --- Virtual IPs ---

router.get('/firewall/virtual_ips', (_req, res) => {
  res.json({ status: 'ok', data: virtualIps });
});

const vipId = (req: { query: Record<string, unknown>; body?: Record<string, unknown> }) =>
  Number(req.query.id ?? req.body?.id);

router.post('/firewall/virtual_ip', (req, res) => {
  const { mode, interface: iface, subnet } = req.body ?? {};
  if (!mode || !iface || !subnet) {
    return res.status(400).json({ status: 'bad request', message: 'mode, interface and subnet are required' });
  }
  const { password: _password, ...rest } = req.body;
  virtualIps.push({ type: 'single', noexpand: false, descr: '', ...rest, id: virtualIps.length });
  res.status(201).json({ status: 'ok', data: virtualIps[virtualIps.length - 1] });
});

router.patch('/firewall/virtual_ip', (req, res) => {
  const row = virtualIps[vipId(req)];
  if (!row) return res.status(404).json({ status: 'not found', message: 'Virtual IP not found' });
  const { password: _password, ...rest } = req.body;
  Object.assign(row, rest, { id: row.id });
  res.json({ status: 'ok', data: row });
});

router.delete('/firewall/virtual_ip', (req, res) => {
  const id = vipId(req);
  if (!virtualIps[id]) return res.status(404).json({ status: 'not found', message: 'Virtual IP not found' });
  virtualIps.splice(id, 1);
  virtualIps.forEach((r, i) => { r.id = i; });
  res.json({ status: 'ok', data: null });
});

export default router;