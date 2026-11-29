import { Router } from 'express';

const router = Router();

// --- Mock Data (copied from src/mocks/mockData.ts and src/mocks/mockClient.ts) ---

const MOCK_PORT_FORWARDS = [
  { id: 0, disabled: false, noreplyto: false, natreflection: 'default', interface: 'wan', ipprotocol: 'inet', protocol: 'tcp', source: 'any', destination: 'wan_address', destport: '443', target: '192.168.1.10', local_port: '443', descr: 'HTTPS to web server', nosync: false },
  { id: 1, disabled: false, noreplyto: false, natreflection: 'default', interface: 'wan', ipprotocol: 'inet', protocol: 'tcp', source: 'any', destination: 'wan_address', destport: '2222', target: '192.168.1.10', local_port: '22', descr: 'SSH to management (alt port)', nosync: false },
];

// Mutable copies for CRUD operations
let portForwards = [...MOCK_PORT_FORWARDS];
let nextPortForwardId = 2;

let outboundNatMode: string = 'automatic';

let outboundMappings: any[] = [];
let nextOutboundMappingId = 0;

let oneToOneMappings: any[] = [];
let nextOneToOneMappingId = 0;

// --- Port Forwards ---

router.get('/firewall/nat/port_forwards', (_req, res) => {
  res.json({ status: 'ok', data: { items: portForwards } });
});

router.get('/firewall/nat/port_forward', (req, res) => {
  const id = Number(req.query.id);
  const item = portForwards.find((p) => p.id === id);
  if (!item) {
    res.status(404).json({ status: 'error', message: `Port forward ${id} not found` });
    return;
  }
  res.json({ status: 'ok', data: item });
});

router.post('/firewall/nat/port_forward', (req, res) => {
  const input = req.body;
  const newItem = {
    id: nextPortForwardId++,
    disabled: input.disabled ?? false,
    noreplyto: input.noreplyto ?? false,
    natreflection: input.natreflection ?? 'default',
    interface: input.interface ?? 'wan',
    ipprotocol: input.ipprotocol ?? 'inet',
    protocol: input.protocol ?? 'tcp',
    source: input.source ?? 'any',
    sourceport: input.sourceport,
    destination: input.destination ?? 'wan_address',
    destport: input.destport ?? '',
    target: input.target ?? '',
    local_port: input.local_port ?? '',
    descr: input.descr ?? '',
    nosync: input.nosync ?? false,
  };
  portForwards.push(newItem);
  res.json({ status: 'ok', data: newItem });
});

router.patch('/firewall/nat/port_forward', (req, res) => {
  const { id, ...updates } = req.body;
  const idx = portForwards.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ status: 'error', message: `Port forward ${id} not found` });
    return;
  }
  portForwards[idx] = { ...portForwards[idx], ...updates };
  res.json({ status: 'ok', data: portForwards[idx] });
});

router.delete('/firewall/nat/port_forward', (req, res) => {
  const id = Number(req.query.id);
  portForwards = portForwards.filter((p) => p.id !== id);
  res.json({ status: 'ok', data: null });
});

router.put('/firewall/nat/port_forwards', (req, res) => {
  const ids: number[] = req.body;
  if (Array.isArray(ids)) {
    const reordered: typeof portForwards = [];
    for (const id of ids) {
      const item = portForwards.find((p) => p.id === id);
      if (item) reordered.push(item);
    }
    // Keep any items not in the ids array at the end
    for (const item of portForwards) {
      if (!ids.includes(item.id)) reordered.push(item);
    }
    portForwards = reordered;
  }
  res.json({ status: 'ok', data: { items: portForwards } });
});

// --- Outbound NAT Mode ---

router.get('/firewall/nat/outbound/mode', (_req, res) => {
  res.json({ status: 'ok', data: { mode: outboundNatMode } });
});

router.patch('/firewall/nat/outbound/mode', (req, res) => {
  if (req.body.mode) {
    outboundNatMode = req.body.mode;
  }
  res.json({ status: 'ok', data: { mode: outboundNatMode } });
});

// --- Outbound NAT Mappings ---

router.get('/firewall/nat/outbound/mappings', (_req, res) => {
  res.json({ status: 'ok', data: { items: outboundMappings } });
});

router.get('/firewall/nat/outbound/mapping', (req, res) => {
  const id = Number(req.query.id);
  const item = outboundMappings.find((m: any) => m.id === id);
  if (!item) {
    res.status(404).json({ status: 'error', message: `Outbound mapping ${id} not found` });
    return;
  }
  res.json({ status: 'ok', data: item });
});

router.post('/firewall/nat/outbound/mapping', (req, res) => {
  const input = req.body;
  const newItem = {
    id: nextOutboundMappingId++,
    disabled: input.disabled ?? false,
    nonat: input.nonat ?? false,
    interface: input.interface ?? 'wan',
    ipprotocol: input.ipprotocol ?? 'inet',
    protocol: input.protocol ?? 'any',
    source: input.source ?? '',
    sourceport: input.sourceport,
    destination: input.destination ?? '',
    destport: input.destport,
    target: input.target ?? '',
    targetport: input.targetport,
    staticnatport: input.staticnatport ?? false,
    nosync: input.nosync ?? false,
    descr: input.descr ?? '',
  };
  outboundMappings.push(newItem);
  res.json({ status: 'ok', data: newItem });
});

router.patch('/firewall/nat/outbound/mapping', (req, res) => {
  const { id, ...updates } = req.body;
  const idx = outboundMappings.findIndex((m: any) => m.id === id);
  if (idx === -1) {
    res.status(404).json({ status: 'error', message: `Outbound mapping ${id} not found` });
    return;
  }
  outboundMappings[idx] = { ...outboundMappings[idx], ...updates };
  res.json({ status: 'ok', data: outboundMappings[idx] });
});

router.delete('/firewall/nat/outbound/mapping', (req, res) => {
  const id = Number(req.query.id);
  outboundMappings = outboundMappings.filter((m: any) => m.id !== id);
  res.json({ status: 'ok', data: null });
});

router.put('/firewall/nat/outbound/mappings', (req, res) => {
  const ids: number[] = req.body;
  if (Array.isArray(ids)) {
    const reordered: typeof outboundMappings = [];
    for (const id of ids) {
      const item = outboundMappings.find((m: any) => m.id === id);
      if (item) reordered.push(item);
    }
    for (const item of outboundMappings) {
      if (!ids.includes(item.id)) reordered.push(item);
    }
    outboundMappings = reordered;
  }
  res.json({ status: 'ok', data: { items: outboundMappings } });
});

// --- 1:1 NAT Mappings ---

router.get('/firewall/nat/one_to_one/mappings', (_req, res) => {
  res.json({ status: 'ok', data: { items: oneToOneMappings } });
});

router.get('/firewall/nat/one_to_one/mapping', (req, res) => {
  const id = Number(req.query.id);
  const item = oneToOneMappings.find((m: any) => m.id === id);
  if (!item) {
    res.status(404).json({ status: 'error', message: `1:1 mapping ${id} not found` });
    return;
  }
  res.json({ status: 'ok', data: item });
});

router.post('/firewall/nat/one_to_one/mapping', (req, res) => {
  const input = req.body;
  const newItem = {
    id: nextOneToOneMappingId++,
    disabled: input.disabled ?? false,
    interface: input.interface ?? 'wan',
    ipprotocol: input.ipprotocol ?? 'inet',
    external: input.external ?? '',
    source: input.source ?? '',
    destination: input.destination ?? '',
    descr: input.descr ?? '',
    natreflection: input.natreflection ?? 'default',
    nosync: input.nosync ?? false,
  };
  oneToOneMappings.push(newItem);
  res.json({ status: 'ok', data: newItem });
});

router.patch('/firewall/nat/one_to_one/mapping', (req, res) => {
  const { id, ...updates } = req.body;
  const idx = oneToOneMappings.findIndex((m: any) => m.id === id);
  if (idx === -1) {
    res.status(404).json({ status: 'error', message: `1:1 mapping ${id} not found` });
    return;
  }
  oneToOneMappings[idx] = { ...oneToOneMappings[idx], ...updates };
  res.json({ status: 'ok', data: oneToOneMappings[idx] });
});

router.delete('/firewall/nat/one_to_one/mapping', (req, res) => {
  const id = Number(req.query.id);
  oneToOneMappings = oneToOneMappings.filter((m: any) => m.id !== id);
  res.json({ status: 'ok', data: null });
});

router.put('/firewall/nat/one_to_one/mappings', (req, res) => {
  const ids: number[] = req.body;
  if (Array.isArray(ids)) {
    const reordered: typeof oneToOneMappings = [];
    for (const id of ids) {
      const item = oneToOneMappings.find((m: any) => m.id === id);
      if (item) reordered.push(item);
    }
    for (const item of oneToOneMappings) {
      if (!ids.includes(item.id)) reordered.push(item);
    }
    oneToOneMappings = reordered;
  }
  res.json({ status: 'ok', data: { items: oneToOneMappings } });
});

export default router;