import { Router } from 'express';

const router = Router();

// --- Mock Data (copied from src/mocks/mockClient.ts) ---

let interfaces = [
  { id: 'wan', if: 'em0', descr: 'WAN', enable: true, ipv4_type: 'dhcp', ipv6_type: 'none', blockpriv: false, blockbogons: true, status: 'up' },
  { id: 'lan', if: 'em1', descr: 'LAN', enable: true, ipv4_type: 'static', ipv4_address: '192.168.1.1', ipv4_subnet: 24, ipv6_type: 'none', blockpriv: true, blockbogons: false, status: 'up' },
  { id: 'opt1', if: 'em2', descr: 'DMZ', enable: true, ipv4_type: 'static', ipv4_address: '10.10.10.1', ipv4_subnet: 24, ipv6_type: 'none', blockpriv: false, blockbogons: false, status: 'up' },
  { id: 'opt2', if: 'em3', descr: 'IOT', enable: true, ipv4_type: 'static', ipv4_address: '172.16.0.1', ipv4_subnet: 24, ipv6_type: 'none', blockpriv: true, blockbogons: false, status: 'down' },
];

const MOCK_LAGGS = [
  { id: 'lagg0', members: ['em0', 'em1'], proto: 'lacp', descr: 'WAN LAGG', lacptimeout: 'fast' },
  { id: 'lagg1', members: ['em2', 'em3'], proto: 'failover', descr: 'LAN Failover' },
];

const MOCK_GRES = [
  { id: 'gre0', localaddr: '192.168.1.1', remoteaddr: '10.0.0.1', address: '172.16.0.1', subnet: 30, descr: 'Site-to-Site GRE' },
  { id: 'gre1', localaddr: '192.168.1.1', remoteaddr: '10.0.0.2', address: '172.16.0.5', subnet: 30, descr: 'Branch Office Tunnel' },
];

const MOCK_GROUPS = [
  { id: 'grp0', name: 'WANGROUP', members: ['wan', 'opt1'], descr: 'WAN Interfaces Group' },
  { id: 'grp1', name: 'LANGROUP', members: ['lan', 'opt2'], descr: 'LAN Interfaces Group' },
];

// Mutable copies for delete operations
let laggs = [...MOCK_LAGGS];
let gres = [...MOCK_GRES];
let groups = [...MOCK_GROUPS];

// --- Interfaces ---

router.get('/interfaces', (_req, res) => {
  res.json({ status: 'ok', data: { items: interfaces } });
});

router.patch('/interface', (req, res) => {
  const id = req.query.id as string;
  const idx = interfaces.findIndex((i) => i.id === id);
  if (idx === -1) {
    res.status(404).json({ status: 'error', message: `Interface ${id} not found` });
    return;
  }
  interfaces[idx] = { ...interfaces[idx], ...req.body };
  res.json({ status: 'ok', data: interfaces[idx] });
});

router.delete('/interfaces', (req, res) => {
  const id = req.query.id as string;
  interfaces = interfaces.filter((i) => i.id !== id);
  res.json({ status: 'ok', data: null });
});

// --- Available Interfaces ---

router.get('/interface/available_interfaces', (_req, res) => {
  res.json({ status: 'ok', data: { items: [] } });
});

// --- Apply ---

router.post('/interface/apply', (_req, res) => {
  res.json({ status: 'ok', data: null });
});

// --- VLANs ---

router.get('/interface/vlans', (_req, res) => {
  res.json({ status: 'ok', data: { items: [] } });
});

router.delete('/interface/vlans', (req, res) => {
  // No-op for mock — vlans list is empty
  res.json({ status: 'ok', data: null });
});

// --- Bridges ---

router.get('/interface/bridges', (_req, res) => {
  res.json({ status: 'ok', data: { items: [] } });
});

router.delete('/interface/bridges', (req, res) => {
  res.json({ status: 'ok', data: null });
});

// --- LAGGs ---

router.get('/interface/laggs', (_req, res) => {
  res.json({ status: 'ok', data: { items: laggs } });
});

router.delete('/interface/laggs', (req, res) => {
  const id = req.query.id as string;
  laggs = laggs.filter((l) => l.id !== id);
  res.json({ status: 'ok', data: null });
});

// --- GRE Tunnels ---

router.get('/interface/gres', (_req, res) => {
  res.json({ status: 'ok', data: { items: gres } });
});

router.delete('/interface/gres', (req, res) => {
  const id = req.query.id as string;
  gres = gres.filter((g) => g.id !== id);
  res.json({ status: 'ok', data: null });
});

// --- Interface Groups ---

router.get('/interface/groups', (_req, res) => {
  res.json({ status: 'ok', data: { items: groups } });
});

router.delete('/interface/groups', (req, res) => {
  const id = req.query.id as string;
  groups = groups.filter((g) => g.id !== id);
  res.json({ status: 'ok', data: null });
});

export default router;