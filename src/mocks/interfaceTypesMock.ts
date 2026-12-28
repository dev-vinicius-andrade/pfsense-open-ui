/** Demo mode: the companion endpoints of Interfaces > PPPs, QinQs, GIFs and Wireless. Secrets are not kept. */

type Row = Record<string, unknown>;
type State = { items: Row[] } & Row;

const option = (value: string, label = value) => ({ value, label });
const parents = [option('wan', 'WAN'), option('lan', 'LAN'), option('lo0', 'Localhost')];

const SEED: Record<string, State> = {
  'interfaces/ppps': {
    items: [{
      key: '0', iface: 'pppoe0', type: 'pppoe', ports: ['igb2'], descr: 'Fiber provider', username: 'demo@provider.example',
      has_password: true, has_secret: false, has_simpin: false, reset_type: '', assigned: '',
      links: [{ port: 'igb2', localip: '', subnet: '', gateway: '', bandwidth: '', mtu: '', mru: '', mrru: '' }],
    }],
    serial_ports: [option('/dev/cuaU0')],
    net_ports: [option('igb0'), option('igb1'), option('igb2')],
    if_pppoe: false,
  },
  'interfaces/qinqs': {
    items: [{ key: 'igb1.100', if: 'igb1', tag_type: 'stag', tag: '100', members: '10 20', descr: 'Customer stack', autogroup: false, in_use: false }],
    parents: [option('igb0'), option('igb1'), option('igb2')],
  },
  'interfaces/gifs': {
    items: [{
      key: 'gif0', if: 'wan', remote_addr: '198.51.100.20', tunnel_local_addr: '10.99.0.1', tunnel_remote_addr: '10.99.0.2',
      tunnel_remote_net: '30', link1: false, link2: false, descr: 'Site tunnel', assigned: '',
    }],
    parents,
  },
  'interfaces/wireless_clones': {
    items: [{ key: 'ath0_wlan1', if: 'ath0', mode: 'hostap', descr: 'Guest network', assigned: '' }],
    parents: [option('ath0', 'ath0 (Atheros, demo)')],
  },
  'interfaces/wireless': {
    items: [{
      key: 'opt3', label: 'WIFI', iface: 'ath0_wlan0', base: 'ath0', mode: 'hostap', ssid: 'demo-network', standard: '11ng',
      channel: '6', channel_width: '0', wme: true, wpa_enable: true, wpa_mode: '2', wpa_key_mgmt: 'WPA-PSK',
      wpa_pairwise: 'CCMP', has_passphrase: true, standards: ['11g', '11ng'],
      channels: [option('1', '11b/g/n - 1'), option('6', '11b/g/n - 6'), option('11', '11b/g/n - 11')],
      widths: [option('0', 'Auto'), option('ht20', 'HT20')],
    }],
    regdomains: [option('fcc', 'FCC'), option('etsi', 'ETSI')],
    countries: [option('US', 'United States'), option('BR', 'Brazil')],
    cas: [], certs: [],
  },
};

const SECRETS = ['password', 'secret', 'simpin', 'passphrase', 'inner_password', 'auth_secret', 'auth_secret2'];

let states = structuredClone(SEED);

export const resetInterfaceTypesMock = () => {
  states = structuredClone(SEED);
};

function newKey(path: string, rows: Row[], item: Row) {
  if (path === 'interfaces/ppps') return String(rows.length);
  if (path === 'interfaces/qinqs') return `${item.if}.${item.tag}`;
  if (path === 'interfaces/gifs') return `gif${rows.length}`;
  return `${item.if}_wlan${rows.length + 1}`;
}

/** The state after the write, or null when the path is not one of these. */
export function handleInterfaceTypesMock(method: string, path: string, body: unknown): State | null {
  const state = states[path];
  if (!state) return null;
  if (method !== 'PATCH') return state;
  const { action, key, item = {} } = JSON.parse(String((body as Row).input)) as { action: string; key: string; item?: Row };
  if (action === 'delete') {
    state.items = state.items.filter((row) => row.key !== key);
    return state;
  }
  const fields: Row = {};
  for (const [name, value] of Object.entries(item)) {
    if (!SECRETS.includes(name)) fields[name] = value;
    else if (value) fields[`has_${name}`] = true;
  }
  if (path === 'interfaces/ppps') fields.ports = (item.links as Row[]).map((link) => link.port);
  const index = state.items.findIndex((row) => row.key === key);
  if (index >= 0) state.items[index] = { ...state.items[index], ...fields };
  else {
    const id = newKey(path, state.items, item);
    state.items.push({ ...fields, key: id, iface: path === 'interfaces/ppps' ? `${item.type}${id}` : id });
  }
  return state;
}
