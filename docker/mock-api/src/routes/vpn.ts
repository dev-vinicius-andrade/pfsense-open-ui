import { Router } from 'express';

// OpenVPN and IPsec live in `rest.ts`.
const router = Router();

/** A list with the field names the UI sends (those of the real API); ids are positions. */
function list(one: string, many: string) {
  const rows: Record<string, unknown>[] = [];
  const reindex = () => rows.forEach((row, i) => { row.id = i; });

  router.get(many, (_req, res) => {
    res.json({ status: 'ok', data: rows });
  });
  router.get(one, (req, res) => {
    const row = rows[Number(req.query.id)];
    if (!row) return res.status(404).json({ status: 'not found', message: 'Object not found' });
    res.json({ status: 'ok', data: row });
  });
  router.post(one, (req, res) => {
    const row = { ...req.body, id: rows.length };
    rows.push(row);
    res.json({ status: 'ok', data: row });
  });
  router.patch(one, (req, res) => {
    const row = rows[Number(req.body?.id)];
    if (!row) return res.status(404).json({ status: 'not found', message: 'Object not found' });
    res.json({ status: 'ok', data: Object.assign(row, req.body) });
  });
  router.delete(one, (req, res) => {
    const id = Number(req.query.id ?? req.body?.id);
    if (!rows[id]) return res.status(404).json({ status: 'not found', message: 'Object not found' });
    const [removed] = rows.splice(id, 1);
    reindex();
    res.json({ status: 'ok', data: removed });
  });
}

list('/vpn/wireguard/tunnel', '/vpn/wireguard/tunnels');
list('/vpn/wireguard/peer', '/vpn/wireguard/peers');

for (const path of ['/status/openvpn/servers', '/status/wireguard/tunnels', '/status/ipsec/sas']) {
  router.get(path, (_req, res) => {
    res.json({ status: 'ok', data: [] });
  });
}

export default router;
