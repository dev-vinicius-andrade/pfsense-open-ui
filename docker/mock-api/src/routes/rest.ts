import { Router } from 'express';
import { createRestStore } from '../restStore';
import { REST_SEED } from '../restSeed';
import { aliasNames } from './firewall';

/**
 * Every endpoint kept by the store: field names, required fields, value rules and positional ids of the real
 * REST API, shared with the demo mode of the UI. `restStore.ts` and `restSeed.ts` are copies of the files in
 * `src/mocks/` (a test there compares them).
 */
const store = createRestStore({ aliasNames });
for (const [path, rows] of Object.entries(REST_SEED)) store.seed(path, rows);

// Two of each with ids that differ from vpnid/ikeid, so using one for the other hits the wrong row.
store.seed('/vpn/openvpn/servers', [1, 2].map((vpnid) => ({
  vpnid, description: `Server ${vpnid}`, disable: false, dev_mode: 'tun', mode: 'server_tls', protocol: 'UDP4', interface: 'wan',
  local_port: String(1193 + vpnid), caref: '66f1a2b3c4d5e', certref: '66f1a2b3c4d60', dh_length: '2048', ecdh_curve: 'none',
  data_ciphers: ['AES-256-GCM', 'AES-128-GCM', 'CHACHA20-POLY1305'], data_ciphers_fallback: 'AES-256-CBC', digest: 'SHA256',
  tunnel_network: `10.${7 + vpnid}.0.0/24`, remote_network: [], maxclients: 10, topology: 'subnet', use_tls: false,
})));
store.seed('/vpn/ipsec/phase1s', [1, 2].map((ikeid) => ({
  ikeid, descr: `Tunnel ${ikeid}`, disabled: false, iketype: 'ikev2', mode: null, protocol: 'inet', interface: 'wan',
  remote_gateway: `203.0.113.${100 + ikeid}`, authentication_method: 'pre_shared_key', pre_shared_key: 'mock-only', certref: null, caref: null,
  myid_type: 'myaddress', peerid_type: 'peeraddress', lifetime: 28800, nat_traversal: 'on', nattport: null,
  encryption: [{ encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 256, hash_algorithm: 'sha256', dhgroup: 14, prf_algorithm: 'sha256' }],
})));

const router = Router();

router.use((req, res, next) => {
  const params = Array.isArray(req.body) ? req.body : { ...req.query, ...req.body };
  const result = store.handle(req.method, req.path, params);
  if (!result) return next();
  res.status(result.status).json(result.body);
});

export default router;
