/** Demo mode: the System and Status endpoints of `companion/`. Nothing here changes a real system. */

type Row = Record<string, unknown>;

const graphState: Row = {
  enabled: true,
  databases: ['system-processor', 'system-memory', 'wan-traffic', 'WAN_DHCP-quality'],
  default_view: { left: 'system-processor', right: '', period: '-1d', resolution: '300' },
  views: [],
  graph: null,
};

const SERIES: Record<string, string[]> = {
  processor: ['user', 'system'], memory: ['active', 'free'], traffic: ['inpass', 'outpass'], quality: ['delay', 'loss'],
};

const state: Record<string, Row> = {
  'system/update': {
    installed_version: '2.9.2-RELEASE',
    branches: [{ name: '2_9_2', description: 'Current Stable Version (2.9.2)' }, { name: 'devel', description: 'Latest development snapshots' }],
    branch: '2_9_2', disable_check: false, git: false,
    gitsync: { synconupgrade: false, repositoryurl: '', branch: '', minimal: false, diff: false, show_files: false, show_command: false, dryrun: false },
    check: null,
  },
  'system/patches': {
    installed: true, autoapply_recommended: false,
    recommended: [{ uniqid: '17122', descr: 'Fix STUN in UPnP IGD & PCP', links: [], excluded: false, can_apply: true, can_revert: false }],
    custom: [],
  },
  'system/wizard': {
    hostname: 'pfSense', domain: 'home.arpa', dns1: '1.1.1.1', dns2: '', dnsallowoverride: true,
    timeserver: '2.pfsense.pool.ntp.org', timezone: 'Etc/UTC', timezones: ['Etc/UTC', 'America/Sao_Paulo', 'Europe/London'],
    has_wan: true, wan_type: 'dhcp', spoofmac: '', mtu: '', mss: '', wan_ipaddr: '', wan_subnet: '32', wan_gateway: '',
    dhcphostname: '', ppp_username: '', has_ppp_password: false, pppoe_provider: '', ppp_ondemand: false, ppp_idletimeout: '',
    pptp_localip: '', pptp_subnet: '32', pptp_remote: '', blockpriv: true, blockbogons: true,
    has_lan: true, lan_ipaddr: '192.168.1.1', lan_subnet: '24',
  },
  'status/ipsec_tables': {
    mobile_enabled: false, pools: [],
    sad: [{ src: '203.0.113.1', dst: '198.51.100.2', proto: 'esp', spi: 'c1a2b3d4', ealgo: 'aes-gcm-16', aalgo: '', data: '10240 B' }],
    spd: [{ src: '192.168.1.0/24', dst: '10.20.0.0/24', dir: 'out', proto: 'any', srcid: '203.0.113.1', dstid: '198.51.100.2' }],
  },
  'status/wireless': { interfaces: [] },
  'status/package_logs': { packages: ['arpwatch'], log: null },
};

function graph(input: Row) {
  const end = Math.floor(Date.now() / 1000);
  return {
    series: [input.left, input.right].flatMap((database, side) => {
      if (!database) return [];
      const category = String(database).split('-')[1];
      return (SERIES[category] ?? []).map((name, i) => ({
        name, database, category, axis: side + 1,
        values: Array.from({ length: 96 }, (_, t) => [end - (95 - t) * 900, Math.round(20 + 15 * Math.sin((t + i * 7) / 9))]),
      }));
    }),
  };
}

/** The data after the request, or null when the path is not one of these. */
export function handleSystemOpenUi(method: string, name: string, input: Row): Row | null {
  if (name === 'status/graphs') {
    if (method !== 'PATCH') return graphState;
    const { action, title, ...view } = input;
    const views = graphState.views as Row[];
    if (action === 'fetch') return { ...graphState, graph: graph(input) };
    if (action === 'enable') graphState.enabled = input.enabled;
    if (action === 'save_default') graphState.default_view = view;
    if (action === 'save_view') graphState.views = [...views.filter((v) => v.title !== title), { ...view, title }];
    if (action === 'delete_view') graphState.views = views.filter((v) => v.title !== title);
    return graphState;
  }
  const current = state[name];
  if (!current) return null;
  if (method !== 'PATCH') return current;
  if (name === 'system/update') {
    if (input.action === 'check') {
      return { ...current, check: { installed_version: '2.9.2', version: '2.9.3', update_available: true, busy: false, error: '' } };
    }
    current.branch = input.branch;
    current.disable_check = input.disable_check;
  } else if (name === 'system/patches') {
    const custom = current.custom as Row[];
    if (input.action === 'autoapply') current.autoapply_recommended = input.enabled;
    if (input.action === 'save') {
      const { action: _a, patch, uniqid, ...fields } = input;
      const id = uniqid || String(Date.now());
      current.custom = [...custom.filter((p) => p.uniqid !== id), { ...fields, uniqid: id, has_patch: !!patch, can_apply: !!patch, can_revert: false }];
    }
    if (input.action === 'delete') current.custom = custom.filter((p) => p.uniqid !== input.uniqid);
    if (input.action === 'view' || input.action === 'debug') return { ...current, output: '--- a/file\n+++ b/file\n' };
  } else if (name === 'system/wizard') {
    const { admin_password: _a, ppp_password: _p, ...fields } = input;
    Object.assign(current, fields);
  } else if (name === 'status/ipsec_tables') {
    current.sad = (current.sad as Row[]).filter((s) => s.spi !== input.spi);
  } else if (name === 'status/package_logs') {
    return { ...current, log: { package: input.package, lines: ['Dec 28 09:00:00 pfSense arpwatch: new station 192.168.1.50'] } };
  }
  return current;
}
