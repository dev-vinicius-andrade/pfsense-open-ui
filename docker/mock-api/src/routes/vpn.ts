import { Router, Request, Response } from 'express';

const router = Router();

// --- In-memory stores for CRUD ---

let nextOpenVpnId = 1;
let nextWireGuardTunnelId = 1;
let nextWireGuardPeerId = 1;
let nextIpsecPhase1Id = 1;
let nextIpsecPhase2Id = 1;

const openvpnServers: Record<number, any> = {};
const openvpnClients: Record<number, any> = {};
const wireguardTunnels: Record<number, any> = {};
const wireguardPeers: Record<number, any> = {};
const ipsecPhase1s: Record<number, any> = {};
const ipsecPhase2s: Record<number, any> = {};

// ============================================================
// OpenVPN Servers
// ============================================================

router.get('/vpn/openvpn/servers', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(openvpnServers) });
});

router.get('/vpn/openvpn/server', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const server = openvpnServers[id];
  if (!server) {
    return res.status(404).json({ status: 'error', code: 404, message: 'OpenVPN server not found', data: null });
  }
  res.json({ status: 'ok', data: server });
});

router.post('/vpn/openvpn/server', (req: Request, res: Response) => {
  const body = req.body;
  const vpnid = nextOpenVpnId++;
  const now = new Date().toISOString();
  const server = {
    vpnid,
    mode: body.mode || 'server_tls',
    protocol: body.protocol || 'udp4',
    interface: body.interface || 'wan',
    local_port: body.local_port ?? 1194,
    description: body.description || '',
    enabled: body.enabled !== false,
    cipher: body.cipher || 'AES-256-GCM',
    auth_digest: body.auth_digest || 'SHA256',
    tlsauth_enable: body.tlsauth_enable !== false,
    certref: body.certref || '',
    caref: body.caref,
    crlref: body.crlref,
    maxclients: body.maxclients,
    topology: body.topology,
    server: body.server,
    remote_network: body.remote_network,
    created_at: now,
    updated_at: now,
  };
  openvpnServers[vpnid] = server;
  res.status(201).json({ status: 'ok', data: server });
});

router.patch('/vpn/openvpn/server', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const server = openvpnServers[id];
  if (!server) {
    return res.status(404).json({ status: 'error', code: 404, message: 'OpenVPN server not found', data: null });
  }
  Object.assign(server, updates, { updated_at: new Date().toISOString() });
  res.json({ status: 'ok', data: server });
});

router.delete('/vpn/openvpn/server', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete openvpnServers[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// OpenVPN Clients
// ============================================================

router.get('/vpn/openvpn/clients', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(openvpnClients) });
});

router.get('/vpn/openvpn/client', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const client = openvpnClients[id];
  if (!client) {
    return res.status(404).json({ status: 'error', code: 404, message: 'OpenVPN client not found', data: null });
  }
  res.json({ status: 'ok', data: client });
});

router.post('/vpn/openvpn/client', (req: Request, res: Response) => {
  const body = req.body;
  const vpnid = nextOpenVpnId++;
  const now = new Date().toISOString();
  const client = {
    vpnid,
    mode: body.mode || 'p2p_tls',
    protocol: body.protocol || 'udp4',
    interface: body.interface || 'wan',
    remote_addr: body.remote_addr || '',
    remote_port: body.remote_port ?? 1194,
    description: body.description || '',
    enabled: body.enabled !== false,
    cipher: body.cipher || 'AES-256-GCM',
    auth_digest: body.auth_digest || 'SHA256',
    tlsauth_enable: body.tlsauth_enable !== false,
    certref: body.certref || '',
    caref: body.caref,
    created_at: now,
    updated_at: now,
  };
  openvpnClients[vpnid] = client;
  res.status(201).json({ status: 'ok', data: client });
});

router.patch('/vpn/openvpn/client', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const client = openvpnClients[id];
  if (!client) {
    return res.status(404).json({ status: 'error', code: 404, message: 'OpenVPN client not found', data: null });
  }
  Object.assign(client, updates, { updated_at: new Date().toISOString() });
  res.json({ status: 'ok', data: client });
});

router.delete('/vpn/openvpn/client', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete openvpnClients[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// OpenVPN Status
// ============================================================

router.get('/status/openvpn/servers', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// ============================================================
// WireGuard Tunnels
// ============================================================

router.get('/vpn/wireguard/tunnels', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(wireguardTunnels) });
});

router.get('/vpn/wireguard/tunnel', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const tunnel = wireguardTunnels[id];
  if (!tunnel) {
    return res.status(404).json({ status: 'error', code: 404, message: 'WireGuard tunnel not found', data: null });
  }
  res.json({ status: 'ok', data: tunnel });
});

router.post('/vpn/wireguard/tunnel', (req: Request, res: Response) => {
  const body = req.body;
  const id = nextWireGuardTunnelId++;
  const now = new Date().toISOString();
  const tunnel = {
    id,
    name: body.name || '',
    enabled: body.enabled !== false,
    listen_port: body.listen_port ?? 51820,
    private_key: body.private_key || '',
    public_key: body.private_key ? `pub_${body.private_key.slice(0, 8)}...` : '',
    addresses: body.addresses || [],
    dns_servers: body.dns_servers || [],
    mtu: body.mtu,
    description: body.description || '',
    created_at: now,
    updated_at: now,
  };
  wireguardTunnels[id] = tunnel;
  res.status(201).json({ status: 'ok', data: tunnel });
});

router.patch('/vpn/wireguard/tunnel', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const tunnel = wireguardTunnels[id];
  if (!tunnel) {
    return res.status(404).json({ status: 'error', code: 404, message: 'WireGuard tunnel not found', data: null });
  }
  Object.assign(tunnel, updates, { updated_at: new Date().toISOString() });
  res.json({ status: 'ok', data: tunnel });
});

router.delete('/vpn/wireguard/tunnel', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete wireguardTunnels[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// WireGuard Peers
// ============================================================

router.get('/vpn/wireguard/peers', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(wireguardPeers) });
});

router.get('/vpn/wireguard/peer', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const peer = wireguardPeers[id];
  if (!peer) {
    return res.status(404).json({ status: 'error', code: 404, message: 'WireGuard peer not found', data: null });
  }
  res.json({ status: 'ok', data: peer });
});

router.post('/vpn/wireguard/peer', (req: Request, res: Response) => {
  const body = req.body;
  const id = nextWireGuardPeerId++;
  const now = new Date().toISOString();
  const peer = {
    id,
    tunnel_id: body.tunnel_id,
    name: body.name || '',
    enabled: body.enabled !== false,
    public_key: body.public_key || '',
    preshared_key: body.preshared_key,
    endpoint_address: body.endpoint_address,
    endpoint_port: body.endpoint_port,
    allowed_ips: body.allowed_ips || [],
    keepalive_interval: body.keepalive_interval,
    description: body.description || '',
    created_at: now,
    updated_at: now,
  };
  wireguardPeers[id] = peer;
  res.status(201).json({ status: 'ok', data: peer });
});

router.patch('/vpn/wireguard/peer', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const peer = wireguardPeers[id];
  if (!peer) {
    return res.status(404).json({ status: 'error', code: 404, message: 'WireGuard peer not found', data: null });
  }
  Object.assign(peer, updates, { updated_at: new Date().toISOString() });
  res.json({ status: 'ok', data: peer });
});

router.delete('/vpn/wireguard/peer', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete wireguardPeers[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// WireGuard Status
// ============================================================

router.get('/status/wireguard/tunnels', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// ============================================================
// IPsec Phase 1
// ============================================================

router.get('/vpn/ipsec/phase1s', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(ipsecPhase1s) });
});

router.get('/vpn/ipsec/phase1', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const phase1 = ipsecPhase1s[id];
  if (!phase1) {
    return res.status(404).json({ status: 'error', code: 404, message: 'IPsec Phase 1 not found', data: null });
  }
  res.json({ status: 'ok', data: phase1 });
});

router.post('/vpn/ipsec/phase1', (req: Request, res: Response) => {
  const body = req.body;
  const ikeid = nextIpsecPhase1Id++;
  const now = new Date().toISOString();
  const phase1 = {
    ikeid,
    iketype: body.iketype || 'auto',
    protocol: body.protocol || 'inet',
    interface: body.interface || 'wan',
    remotegw: body.remotegw || '',
    authentication_method: body.authentication_method || 'pre_shared_key',
    encryption_algorithm: body.encryption_algorithm || 'aes',
    hash_algorithm: body.hash_algorithm || 'sha256',
    dhgroup: body.dhgroup || '14',
    lifetime: body.lifetime ?? 28800,
    pre_shared_key: body.pre_shared_key,
    certref: body.certref,
    caref: body.caref,
    description: body.description || '',
    enabled: body.enabled !== false,
    disabled: false,
    nattport: body.nattport,
    nat_traversal: body.nat_traversal,
    created_at: now,
    updated_at: now,
  };
  ipsecPhase1s[ikeid] = phase1;
  res.status(201).json({ status: 'ok', data: phase1 });
});

router.patch('/vpn/ipsec/phase1', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const phase1 = ipsecPhase1s[id];
  if (!phase1) {
    return res.status(404).json({ status: 'error', code: 404, message: 'IPsec Phase 1 not found', data: null });
  }
  Object.assign(phase1, updates, { updated_at: new Date().toISOString() });
  res.json({ status: 'ok', data: phase1 });
});

router.delete('/vpn/ipsec/phase1', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete ipsecPhase1s[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// IPsec Phase 2
// ============================================================

router.get('/vpn/ipsec/phase2s', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: Object.values(ipsecPhase2s) });
});

router.get('/vpn/ipsec/phase2', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  const phase2 = ipsecPhase2s[id];
  if (!phase2) {
    return res.status(404).json({ status: 'error', code: 404, message: 'IPsec Phase 2 not found', data: null });
  }
  res.json({ status: 'ok', data: phase2 });
});

router.post('/vpn/ipsec/phase2', (req: Request, res: Response) => {
  const body = req.body;
  const uniqid = nextIpsecPhase2Id++;
  const now = new Date().toISOString();
  const phase2 = {
    uniqid,
    ikeid: body.ikeid,
    mode: body.mode || 'tunnel',
    protocol: body.protocol || 'esp',
    encryption_algorithm: body.encryption_algorithm || 'aes',
    hash_algorithm: body.hash_algorithm || 'sha256',
    dhgroup: body.dhgroup,
    lifetime: body.lifetime ?? 3600,
    localid_type: body.localid_type || 'address',
    localid_address: body.localid_address,
    remoteid_type: body.remoteid_type || 'address',
    remoteid_address: body.remoteid_address,
    description: body.description || '',
    enabled: body.enabled !== false,
    disabled: false,
    pfssource: body.pfssource,
    pfsdest: body.pfsdest,
    created_at: now,
    updated_at: now,
  };
  ipsecPhase2s[uniqid] = phase2;
  res.status(201).json({ status: 'ok', data: phase2 });
});

router.patch('/vpn/ipsec/phase2', (req: Request, res: Response) => {
  const { id, ...updates } = req.body;
  const phase2 = ipsecPhase2s[id];
  if (!phase2) {
    return res.status(404).json({ status: 'error', code: 404, message: 'IPsec Phase 2 not found', data: null });
  }
  Object.assign(phase2, updates, { updated_at: new Date().toISOString() });
  res.json({ status: 'ok', data: phase2 });
});

router.delete('/vpn/ipsec/phase2', (req: Request, res: Response) => {
  const id = Number(req.query.id);
  delete ipsecPhase2s[id];
  res.json({ status: 'ok', data: null });
});

// ============================================================
// IPsec Apply
// ============================================================

router.post('/vpn/ipsec/apply', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: null });
});

// ============================================================
// IPsec SA Status
// ============================================================

router.get('/status/ipsec/sas', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

// ============================================================
// Certificates
// ============================================================

router.get('/system/certificates', (_req: Request, res: Response) => {
  res.json({ status: 'ok', data: [] });
});

export default router;