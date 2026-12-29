/** Demo mode: the companion endpoints (`/openui/*`) and the VPN and status endpoints that keep no list in restStore. */

import { handleInterfaceTypesMock } from './interfaceTypesMock';
import { handleCaptivePortalMock } from './captivePortalMock';
import { handleSystemOpenUi } from './openuiSystemMock';

type Row = Record<string, unknown>;
type MockStore = { handle: (method: string, path: string, body?: Row) => { status: number; body: unknown } | null };

const ok = (data: unknown) => ({ status: 'ok', data });

const state: Record<string, Row> = {
  'ipsec/mobile': {
    settings: { enable: false, user_source: 'Local Database', group_source: false, auth_groups: '', pool_address: '', pool_netbits: '24' },
    groups: ['admins'], auth_servers: ['Local Database'], has_phase1: false,
  },
  'ipsec/mobile-tunnel': {
    phase1: null, has_psk: false, phase2s: [],
    interfaces: [{ value: 'wan', label: 'WAN' }, { value: 'lan', label: 'LAN' }],
    certificates: [{ value: 'demo-cert', label: 'webConfigurator default' }],
    authorities: [{ value: 'demo-ca', label: 'Demo CA' }],
  },
  'ipsec/settings': {
    logging_ike: '2', logging_chd: '2', logging_cfg: '2', uniqueids: '', filtermode: 'enc', autoexcludelanaddress: true,
    makebeforebreak: false, maxexchange: '', port: '', port_nat_t: '', bypass_rules: '',
  },
  'ipsec/keys': { keys: [{ id: 0, ident: 'road@example.com', type: 'PSK', ident_type: 'none', pool_address: '', pool_netbits: '', dns_address: '' }] },
  l2tp: {
    settings: { mode: 'off', interface: 'wan', localip: '', remoteip: '', l2tp_subnet: '24', n_l2tp_units: '16', paporchap: 'chap' },
    has_secret: false, has_radiussecret: false, users: [], interfaces: [{ value: 'wan', label: 'WAN' }, { value: 'lan', label: 'LAN' }],
  },
  'status/carp': {
    vips: [{ interface: 'LAN', vhid: '1', addresses: ['192.168.1.254/24'], description: 'LAN gateway', status: 'MASTER' }],
    demotion: 0, host_ids: ['8d3e1c2a'], this_host_id: '8d3e1c2a',
  },
  'status/ntp': {
    enabled: true, queries_allowed: true,
    peers: [{ status: 'Active Peer', server: '200.160.0.8', refid: '.ONBR.', stratum: '1', type: 'u', when: '12', poll: '64', reach: '377', delay: '8.1', offset: '0.4', jitter: '0.2' }],
  },
  'status/dns_resolver': {
    running: true,
    hosts: [{ server: '1.1.1.1', zone: '.', ttl: '812', ping: '9', var: '3', rtt: '21', rto: '50', timeout_a: '0', timeout_aaaa: '0', timeout_other: '0' }],
  },
  'status/filter_reload': { status: 'Done' },
};

const rest: Record<string, Row> = {
  '/vpn/wireguard/settings': { enable: true, keep_conf: true, resolve_interval_track: false, resolve_interval: 300, interface_group: 'all', hide_secrets: false, hide_peers: false },
  '/status/carp': { enable: true, maintenance_mode: false },
  '/status/logs/settings': { format: 'rfc3164', reverseorder: false, nentries: 500, logfilesize: 512000, rotatecount: 5, logcompressiontype: 'bzip2', filterdescriptions: 1, enableremotelogging: false },
};

let csos: Row[] = [{ id: 0, common_name: 'alice', description: 'Fixed address', server_list: ['ovpns1'], tunnel_network: '10.8.0.50/24', disable: false, block: false }];

const lists: Record<string, Row[]> = {
  '/status/openvpn/servers': [{
    id: 0, vpnid: 1, name: 'Road warrior UDP4:1194', mode: 'server_tls_user',
    conns: [{ common_name: 'alice', user_name: 'alice', remote_host: '203.0.113.7:51000', virtual_addr: '10.8.0.50', virtual_addr6: '', bytes_recv: 52000, bytes_sent: 910000, connect_time: '2026-12-28 09:00:00', cipher: 'AES-256-GCM' }],
    routes: [{ common_name: 'alice', remote_host: '203.0.113.7:51000', virtual_addr: '10.8.0.50', last_time: '2026-12-28 09:10:00' }],
  }],
  '/status/openvpn/clients': [],
  '/status/wireguard/peers': [{ tunnel_device: 'tun_wg0', descr: 'Laptop', public_key: 'bW9jay1wdWJsaWMta2V5LW5vdC1yZWFsLWF0LWFsbD0=', endpoint: '203.0.113.9:51820', allowed_ips: ['10.9.0.2/32'], latest_handshake: 1798459200, transfer_rx: 10240, transfer_tx: 20480 }],
};

function writeMobileTunnel(current: Row, input: Row) {
  const { action, uniqid, pre_shared_key, ...fields } = input;
  const phase2s = current.phase2s as Row[];
  if (action === 'save_phase1') {
    current.phase1 = { ...fields, ikeid: '1' };
    current.has_psk = current.has_psk || !!pre_shared_key;
  } else if (action === 'delete_phase1') {
    Object.assign(current, { phase1: null, has_psk: false, phase2s: [] });
  } else if (action === 'delete_phase2') {
    current.phase2s = phase2s.filter((p) => p.uniqid !== uniqid);
  } else {
    const id = uniqid || `m${Date.now()}`;
    const row = { ...fields, uniqid: id };
    current.phase2s = uniqid ? phase2s.map((p) => (p.uniqid === id ? row : p)) : [...phase2s, row];
  }
}

function writeOpenUi(path: string, input: Row) {
  const current = state[path];
  const { action, id, previous_ident: _a, previous_name: _b, psk: _c, password: _d, secret, radiussecret, clear_secret, ...fields } = input;
  if (path === 'ipsec/mobile') current.settings = fields;
  else if (path === 'ipsec/mobile-tunnel') writeMobileTunnel(current, input);
  else if (path === 'ipsec/settings') state[path] = fields;
  else if (path === 'system/general') {
    const { webgui, ...rest } = input;
    state[path] = { ...current, ...rest, webgui: { ...(current.webgui as Row), ...(webgui as Row) } };
  } else if (path === 'system/user_settings') {
    if (input.test) current.test = { connection: true, bind: true, units: [] };
    else Object.assign(current, input, { test: null });
  }
  else if (path === 'status/filter_reload') current.status = 'Done';
  else if (path === 'status/carp') current.demotion = 0;
  else if (path === 'ipsec/keys' || action === 'user_save' || action === 'user_delete') {
    const key = path === 'l2tp' ? 'users' : 'keys';
    const rows = [...(current[key] as Row[])];
    const at = typeof id === 'number' ? id : rows.length;
    if (action === 'delete' || action === 'user_delete') rows.splice(at, 1);
    else rows[at] = fields;
    current[key] = rows.map((row, index) => ({ ...row, id: index }));
  } else if (path === 'l2tp') {
    current.settings = fields;
    current.has_secret = !clear_secret && (current.has_secret || !!secret);
    current.has_radiussecret = current.has_radiussecret || !!radiussecret;
  }
}

Object.assign(state, {
  'system/general': {
    dns: [{ server: '1.1.1.1', host: 'cloudflare-dns.com', gateway: '' }, { server: '8.8.8.8', host: '', gateway: '' }],
    dnsallowoverride: true, dnslocalhost: '', timeservers: '2.pfsense.pool.ntp.org',
    webgui: {
      language: 'en_US', webguicss: 'pfSense.css', webguifixedmenu: '', webguihostnamemenu: '', dashboardcolumns: '2',
      logincss: '1e3f75;', login_message: '', interfacessort: false, dashboardavailablewidgetspanel: false,
      systemlogsfilterpanel: false, systemlogsmanagelogpanel: false, statusmonitoringsettingspanel: false,
      requirestatefilter: false, requirefirewallinterface: false, webguileftcolumnhyper: false,
      disablealiaspopupdetail: false, roworderdragging: false, loginshowhost: false,
    },
    gateways: [{ value: 'WAN_DHCP', family: 'inet' }],
    languages: { en_US: 'English', pt_BR: 'Portuguese (Brazil)' },
    themes: { 'pfSense.css': 'pfSense', 'pfSense-dark.css': 'pfSense dark' },
  },
  'system/user_settings': {
    session_timeout: '', authmode: 'Local Database', pwhash: 'bcrypt', shellauth: false, auth_refresh_time: '',
    servers: [{ name: 'Local Database', type: 'Local Auth' }], hash_types: ['bcrypt', 'sha512'], test: null,
  },
  'interface/options': { interfaces: {}, saved_id: '' },
});

/** The demo has no interface options until one is saved; every interface is offered the same choices. */
function interfaceOptions(store?: MockStore) {
  const stored = state['interface/options'].interfaces as Record<string, Row>;
  const listed = (store?.handle('GET', '/interfaces')?.body as { data?: Row[] } | undefined)?.data ?? [];
  const interfaces = Object.fromEntries(listed.map((i) => [String(i.id), {
    options: {}, has_secret: {}, media: '', media_choices: ['autoselect', '1000baseT full-duplex', '100baseTX full-duplex'],
    is_vlan: String(i.if).includes('.'), ...stored[String(i.id)],
  }]));
  return { interfaces, saved_id: state['interface/options'].saved_id };
}

function saveInterface(input: Row, store?: MockStore) {
  const id = String(input.id ?? '');
  const base = (input.base ?? {}) as Row;
  const result = store?.handle(id ? 'PATCH' : 'POST', '/interface', id ? { id, ...base } : base);
  const body = result?.body as { data?: Row; message?: string } | undefined;
  if (result && result.status >= 400) {
    throw Object.assign(new Error(body?.message), { response: { status: result.status, data: body } });
  }
  const saved = id || String(body?.data?.id ?? '');
  const stored = state['interface/options'].interfaces as Record<string, { options?: Row; media?: string }>;
  const entry = (stored[saved] ??= {});
  entry.options = { ...entry.options, ...(input.options as Row) };
  if (input.media !== undefined) entry.media = String(input.media);
  state['interface/options'].saved_id = saved;
}

/** Returns null when the request is not one of these. */
export function handleOpenUiMock(method: string, path: string, body: unknown, store?: MockStore): { status: 'ok'; data: unknown } | null {
  const input = (body ?? {}) as Row;
  if (path === '/openui/interface/options') {
    if (method === 'PATCH') saveInterface(JSON.parse(String(input.input)) as Row, store);
    return ok({ data: JSON.stringify(interfaceOptions(store)) }) as { status: 'ok'; data: unknown };
  }
  if (path.startsWith('/openui/')) {
    const name = path.slice('/openui/'.length);
    const types = handleInterfaceTypesMock(method, name, body);
    if (types) return ok({ data: JSON.stringify(types) }) as { status: 'ok'; data: unknown };
    const portal = handleCaptivePortalMock(method, name, body);
    if (portal) return portal;
    const system = handleSystemOpenUi(method, name, method === 'PATCH' ? JSON.parse(String(input.input)) as Row : {});
    if (system) return ok({ data: JSON.stringify(system) }) as { status: 'ok'; data: unknown };
    if (!state[name]) return null;
    if (method === 'PATCH') writeOpenUi(name, JSON.parse(String(input.input)) as Row);
    return ok({ data: JSON.stringify(state[name]) }) as { status: 'ok'; data: unknown };
  }
  const result = (data: unknown) => ({ status: 'ok' as const, data: structuredClone(data) });
  if (rest[path]) {
    if (method === 'PATCH') Object.assign(rest[path], input);
    return result(rest[path]);
  }
  if (lists[path] && method === 'GET') return result(lists[path]);
  if (path === '/vpn/openvpn/csos') return result(csos);
  if (path === '/vpn/openvpn/cso') {
    if (method === 'POST') csos.push({ ...input, id: csos.length });
    if (method === 'PATCH') Object.assign(csos[Number(input.id)] ?? {}, input);
    if (method === 'DELETE') csos = csos.filter((c) => c.id !== Number(input.id)).map((c, id) => ({ ...c, id }));
    return result(null);
  }
  if (path === '/vpn/openvpn/client_export' && method === 'POST') {
    return result({ binary_data: '# Demo mode: a sample file, not a working configuration.\nclient\ndev tun\n' });
  }
  return null;
}
