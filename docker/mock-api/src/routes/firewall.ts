import { Router } from 'express';
import { SEED_ALIASES } from '../restSeed';

const router = Router();

// Rules, NAT, virtual IPs and apply live in `rest.ts`.

const MOCK_ALIASES: any[] = structuredClone(SEED_ALIASES);

/** Names a rule may use as an address or port. */
export const aliasNames = () => MOCK_ALIASES.map((a) => String(a.name));

const MOCK_SCHEDULES: any[] = [
  { id: 0, name: 'BusinessHours', descr: 'Monday-Friday 8am-6pm', active: false, timerange: [{ id: 0, position: [1, 2, 3, 4, 5], month: null, day: null, hour: '08:00-18:00', rangedescr: '' }] },
  { id: 1, name: 'Weekend', descr: 'Saturday and Sunday all day', active: false, timerange: [{ id: 0, position: [6, 7], month: null, day: null, hour: '00:00-23:59', rangedescr: '' }] },
  { id: 2, name: 'Holidays', descr: 'Christmas and New Year', active: false, timerange: [{ id: 0, position: null, month: [12, 1], day: [25, 1], hour: '00:00-23:59', rangedescr: 'Fixed dates' }] },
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

let advancedSettings = { ...MOCK_FIREWALL_ADVANCED_SETTINGS };

// --- Aliases (real API shape; array-index ids, DELETE takes the id in the body) ---

const reindex = (list: any[]) => list.forEach((item, i) => { item.id = i; });
const bodyId = (req: any) => Number(req.body?.id ?? req.query.id);

router.get('/firewall/aliases', (_req, res) => {
  res.json({ status: 'ok', data: MOCK_ALIASES });
});

router.post('/firewall/alias', (req, res) => {
  if (MOCK_ALIASES.some((a) => a.name === req.body?.name)) {
    res.status(409).json({ status: 'error', message: 'Alias name already exists' });
    return;
  }
  const alias = { id: MOCK_ALIASES.length, descr: '', address: [], detail: [], ...req.body };
  MOCK_ALIASES.push(alias);
  res.json({ status: 'ok', data: alias });
});

router.patch('/firewall/alias', (req, res) => {
  const { id, ...updates } = req.body;
  const alias = MOCK_ALIASES[Number(id)];
  if (!alias) {
    res.status(404).json({ status: 'error', message: `Alias ${id} not found` });
    return;
  }
  Object.assign(alias, updates);
  res.json({ status: 'ok', data: alias });
});

router.delete('/firewall/alias', (req, res) => {
  const id = bodyId(req);
  const [removed] = MOCK_ALIASES.splice(id, 1);
  reindex(MOCK_ALIASES);
  res.json({ status: 'ok', data: removed ?? null });
});

// --- Schedules ---

router.get('/firewall/schedules', (_req, res) => {
  res.json({ status: 'ok', data: MOCK_SCHEDULES });
});

const withRangeIds = (sched: any) => {
  (sched.timerange ?? []).forEach((r: any, i: number) => { r.id = i; r.parent_id = sched.id; });
  return sched;
};

router.post('/firewall/schedule', (req, res) => {
  if (MOCK_SCHEDULES.some((s) => s.name === req.body?.name)) {
    res.status(409).json({ status: 'error', message: 'Schedule name already exists' });
    return;
  }
  const sched = withRangeIds({ id: MOCK_SCHEDULES.length, descr: '', active: false, timerange: [], ...req.body });
  MOCK_SCHEDULES.push(sched);
  res.json({ status: 'ok', data: sched });
});

router.patch('/firewall/schedule', (req, res) => {
  const { id, ...updates } = req.body;
  const sched = MOCK_SCHEDULES[Number(id)];
  if (!sched) {
    res.status(404).json({ status: 'error', message: `Schedule ${id} not found` });
    return;
  }
  Object.assign(sched, updates);
  res.json({ status: 'ok', data: withRangeIds(sched) });
});

router.delete('/firewall/schedule', (req, res) => {
  const [removed] = MOCK_SCHEDULES.splice(bodyId(req), 1);
  reindex(MOCK_SCHEDULES);
  MOCK_SCHEDULES.forEach(withRangeIds);
  res.json({ status: 'ok', data: removed ?? null });
});

router.post('/firewall/schedule/time_range', (req, res) => {
  const { parent_id, ...range } = req.body;
  const sched = MOCK_SCHEDULES[Number(parent_id)];
  if (!sched) {
    res.status(404).json({ status: 'error', message: `Schedule ${parent_id} not found` });
    return;
  }
  sched.timerange.push(range);
  withRangeIds(sched);
  res.json({ status: 'ok', data: sched.timerange[sched.timerange.length - 1] });
});

router.patch('/firewall/schedule/time_range', (req, res) => {
  const { parent_id, id, ...updates } = req.body;
  const range = MOCK_SCHEDULES[Number(parent_id)]?.timerange[Number(id)];
  if (!range) {
    res.status(404).json({ status: 'error', message: 'Time range not found' });
    return;
  }
  Object.assign(range, updates);
  res.json({ status: 'ok', data: range });
});

router.delete('/firewall/schedule/time_range', (req, res) => {
  const sched = MOCK_SCHEDULES[Number(req.body?.parent_id)];
  const [removed] = sched ? sched.timerange.splice(Number(req.body?.id), 1) : [];
  if (sched) withRangeIds(sched);
  res.json({ status: 'ok', data: removed ?? null });
});

// --- Advanced Settings ---

router.get('/firewall/advanced_settings', (_req, res) => {
  res.json({ status: 'ok', data: advancedSettings });
});

router.patch('/firewall/advanced_settings', (req, res) => {
  advancedSettings = { ...advancedSettings, ...req.body };
  res.json({ status: 'ok', data: advancedSettings });
});

export default router;