import { Router, Request, Response } from 'express';

const router = Router();

// --- Copied mock data from src/mocks/mockData.ts (no cross-import) ---

const MOCK_LOGS = Array.from({ length: 50 }, (_, i) => ({
  timestamp: new Date(Date.now() - i * 60_000).toISOString(),
  severity: (i % 20 === 0 ? 'error' : i % 7 === 0 ? 'warning' : 'info') as 'error' | 'warning' | 'info',
  source: ['firewall', 'system', 'dhcpd', 'unbound'][i % 4],
  message: [
    'Blocked TCP 10.0.0.5:44321 → 203.0.113.42:22 (WAN)',
    'User admin logged in from 192.168.1.100',
    'DHCPDISCOVER from aa:bb:cc:dd:ee:04 via lan',
    'resolvconf: nameserver updated',
    'kernel: igb0: link state changed to UP',
    'unbound: query A example.com from 192.168.1.101',
  ][i % 6],
}));

// ============================================================
// Log Endpoints
// ============================================================

function filterLogs(
  logs: typeof MOCK_LOGS,
  query: Record<string, any>,
): typeof MOCK_LOGS {
  let filtered = [...logs];

  // Filter by severity
  if (query.severity) {
    filtered = filtered.filter((l) => l.severity === query.severity);
  }

  // Filter by search term (case-insensitive substring match on message)
  if (query.search) {
    const term = String(query.search).toLowerCase();
    filtered = filtered.filter((l) => l.message.toLowerCase().includes(term));
  }

  // Apply offset
  const offset = Number(query.offset) || 0;
  if (offset > 0) {
    filtered = filtered.slice(offset);
  }

  // Apply limit
  const limit = Number(query.limit);
  if (limit && limit > 0) {
    filtered = filtered.slice(0, limit);
  }

  return filtered;
}

router.get('/status/logs/firewall', (req: Request, res: Response) => {
  const firewallLogs = MOCK_LOGS.filter((l) => l.source === 'firewall');
  res.json({ status: 'ok', data: filterLogs(firewallLogs, req.query) });
});

router.get('/status/logs/system', (req: Request, res: Response) => {
  const systemLogs = MOCK_LOGS.filter((l) => l.source === 'system');
  res.json({ status: 'ok', data: filterLogs(systemLogs, req.query) });
});

router.get('/status/logs/openvpn', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

router.get('/status/logs/dhcp', (req: Request, res: Response) => {
  const dhcpLogs = MOCK_LOGS.filter((l) => l.source === 'dhcpd');
  res.json({ status: 'ok', data: filterLogs(dhcpLogs, req.query) });
});

router.get('/status/logs/auth', (req: Request, res: Response) => {
  const authLogs = MOCK_LOGS.filter((l) => l.message.includes('logged in'));
  res.json({ status: 'ok', data: filterLogs(authLogs, req.query) });
});

// ============================================================
// Firewall State Table
// ============================================================

router.get('/firewall/states', (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const perPage = Math.min(200, Math.max(1, Number(req.query.perPage) || 50));
  const search = req.query.search ? String(req.query.search).toLowerCase() : '';
  const protocol = req.query.protocol ? String(req.query.protocol).toLowerCase() : '';

  // Return empty paginated response — no pre-seeded states
  let states: any[] = [];

  if (search) {
    states = states.filter(
      (s) =>
        s.source?.toLowerCase().includes(search) ||
        s.destination?.toLowerCase().includes(search),
    );
  }

  if (protocol) {
    states = states.filter((s) => s.protocol?.toLowerCase() === protocol);
  }

  const total = states.length;
  const start = (page - 1) * perPage;
  const paged = states.slice(start, start + perPage);

  res.json({
    status: 'ok',
    data: paged,
    total,
    page,
    perPage,
  });
});

router.delete('/firewall/states', (_req: Request, res: Response) => {
  // Kill state by id in body — mock just acknowledges
  res.json({ status: 'ok', data: null });
});

// ============================================================
// State Table Size
// ============================================================

router.get('/firewall/states/size', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    data: { count: 247, limit: 131072, usage_percent: 0.19 },
  });
});

export default router;