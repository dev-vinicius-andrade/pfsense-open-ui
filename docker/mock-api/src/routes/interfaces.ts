import { Router } from 'express';

const router = Router();

// --- VLANs & bridges (array-index ids, like the real API) ---

let vlans: Record<string, unknown>[] = [];
let bridges: Record<string, unknown>[] = [];
const reindex = (list: Record<string, unknown>[]) => list.forEach((r, i) => { r.id = i; });
const rowId = (req: { query: Record<string, unknown>; body?: Record<string, unknown> }) =>
  Number(req.query.id ?? req.body?.id);

router.get('/interface/vlans', (_req, res) => {
  res.json({ status: 'ok', data: vlans });
});

router.post('/interface/vlan', (req, res) => {
  const { if: parent, tag } = req.body ?? {};
  if (!parent || !tag) return res.status(400).json({ status: 'bad request', message: 'if and tag are required' });
  vlans.push({ id: vlans.length, pcp: null, descr: '', ...req.body });
  res.status(201).json({ status: 'ok', data: vlans[vlans.length - 1] });
});

router.patch('/interface/vlan', (req, res) => {
  const row = vlans[rowId(req)];
  if (!row) return res.status(404).json({ status: 'not found', message: 'VLAN not found' });
  Object.assign(row, req.body, { id: row.id });
  res.json({ status: 'ok', data: row });
});

router.delete('/interface/vlan', (req, res) => {
  const id = rowId(req);
  if (!vlans[id]) return res.status(404).json({ status: 'not found', message: 'VLAN not found' });
  vlans.splice(id, 1);
  reindex(vlans);
  res.json({ status: 'ok', data: null });
});

router.get('/interface/bridges', (_req, res) => {
  res.json({ status: 'ok', data: bridges });
});

router.post('/interface/bridge', (req, res) => {
  if (!Array.isArray(req.body?.members) || req.body.members.length === 0) {
    return res.status(400).json({ status: 'bad request', message: 'members is required' });
  }
  bridges.push({ id: bridges.length, descr: '', stp: [], ...req.body });
  res.status(201).json({ status: 'ok', data: bridges[bridges.length - 1] });
});

router.patch('/interface/bridge', (req, res) => {
  const row = bridges[rowId(req)];
  if (!row) return res.status(404).json({ status: 'not found', message: 'Bridge not found' });
  Object.assign(row, req.body, { id: row.id });
  res.json({ status: 'ok', data: row });
});

router.delete('/interface/bridge', (req, res) => {
  const id = rowId(req);
  if (!bridges[id]) return res.status(404).json({ status: 'not found', message: 'Bridge not found' });
  bridges.splice(id, 1);
  reindex(bridges);
  res.json({ status: 'ok', data: null });
});

export default router;