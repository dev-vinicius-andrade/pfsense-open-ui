/**
 * Demo answers for the BIND and FreeRADIUS packages. Used by `restStore.ts`; like it, the copy in `docker/mock-api`
 * must stay identical and it has no imports.
 */

type Input = Record<string, unknown>;
type Fail = (status: number, message: string) => Error;

interface List {
  rows: Input[];
  required: string[];
  unique?: string;
}

const SECRETS = ['password', 'secret', 'naspassword', 'motp_secret', 'motp_pin', 'server1_password', 'server2_password'];
const visible = (row: Input): Input => Object.fromEntries(Object.entries(row).filter(([key]) => !SECRETS.includes(key)));
const numbered = (rows: Input[], extra: Input = {}) => rows.map((row, id) => ({ ...row, ...extra, id }));

export function createBindRadius(fail: Fail) {
  const list = (required: string[], unique: string | undefined, rows: Input[]): List => ({ required, unique, rows });
  const lists: Record<string, List> = {
    '/services/bind/access_list': list(['name', 'entries'], 'name', [
      { name: 'lan_clients', description: 'LAN', entries: [{ value: '192.168.1.0/24', description: 'LAN' }] },
    ]),
    '/services/bind/view': list(['name'], 'name', [
      { name: 'internal', descr: 'LAN clients', recursion: true, match_clients: ['lan_clients'], allow_recursion: ['lan_clients'], bind_custom_options: '' },
    ]),
    '/services/bind/zone': list(['name'], 'name', [
      {
        name: 'home.arpa', description: 'Home', type: 'master', disabled: false, view: ['internal'], reversev4: false,
        nameserver: 'ns1.home.arpa', mail: 'admin.home.arpa', serial: 2026122801, baseip: '192.168.1.1', ttl: 3600,
        allowquery: ['lan_clients'], allowtransfer: [], allowupdate: [],
        records: [{ name: 'nas', type: 'A', rdata: '192.168.1.10' }],
      },
    ]),
    '/services/bind/sync/remote_host': list(['syncprotocol', 'ipaddress', 'syncport', 'username', 'password'], undefined, []),
    '/services/freeradius/user': list(['username'], 'username', [
      { username: 'alice', password: 'demo-only', password_encryption: 'Cleartext-Password', motp_enable: false, description: 'Laptop', vlan_id: '20' },
    ]),
    '/services/freeradius/mac': list(['mac'], 'mac', [{ mac: '00:11:22:33:44:55', description: 'Printer', vlan_id: '30' }]),
    '/services/freeradius/client': list(['addr', 'shortname', 'secret'], 'addr', [
      { addr: '192.168.1.2', ip_version: 'ipaddr', shortname: 'switch', secret: 'demo-only', proto: 'udp', nastype: 'other', maxconn: 16, description: 'Core switch' },
    ]),
    '/services/freeradius/interface': list(['addr', 'ip_version'], undefined, [
      { addr: '*', port: '1812', ip_version: 'ipaddr', type: 'auth', description: 'Authentication' },
    ]),
  };
  const plural: Record<string, string> = {
    '/services/bind/access_lists': '/services/bind/access_list',
    '/services/bind/views': '/services/bind/view',
    '/services/bind/zones': '/services/bind/zone',
    '/services/bind/sync/remote_hosts': '/services/bind/sync/remote_host',
    '/services/freeradius/users': '/services/freeradius/user',
    '/services/freeradius/macs': '/services/freeradius/mac',
    '/services/freeradius/clients': '/services/freeradius/client',
    '/services/freeradius/interfaces': '/services/freeradius/interface',
  };
  const settings: Record<string, Input> = {
    '/services/bind/settings': {
      enable_bind: false, bind_ip_version: '', listenon: ['All'], bind_notify: false, bind_hide_version: true, bind_ram_limit: '256M',
      bind_logging: false, log_severity: 'critical', log_options: ['default'], rate_enabled: false, rate_limit: 15, log_only: false,
      bind_forwarder: false, bind_forwarder_ips: [], bind_dnssec_validation: 'auto', listenport: '53', controlport: '953',
      bind_custom_options: '', bind_global_settings: '',
    },
    '/services/bind/sync/settings': { synconchanges: 'disabled', synctimeout: 30, masterip: '' },
    '/services/freeradius/eap': {
      default_eap_type: 'md5', timer_expire: 60, max_sessions: 4096, tls_min_version: '1.2', tls_include_length: true,
      tls_fragment_size: 1024, ttls_default_eap_type: 'md5', ttls_include_length: true, peap_default_eap_type: 'mschapv2',
      peap_soh_enable: 'Disable', cache_lifetime: 24, cache_max_entries: 255, ocsp_url: 'http://127.0.0.1/ocsp/',
    },
    '/services/freeradius/ldap': { failover_mode: 'redundant', server1_server: 'ldap.example.com', server1_server_port: '389', server2_server_port: '389' },
  };

  const missing = (row: Input, names: string[]) => names.find((name) => row[name] === undefined || row[name] === null || row[name] === '');

  const find = (rows: Input[], id: unknown): number => {
    const index = Number(id);
    if (id === undefined || id === '' || !rows[index]) throw fail(404, `Object with ID \`${String(id)}\` does not exist.`);
    return index;
  };

  const write = (rows: Input[], method: string, input: Input, required: string[], unique?: string): Input => {
    const { id, parent_id: _parent, ...values } = input;
    if (method === 'DELETE') return rows.splice(find(rows, id), 1)[0];
    const index = method === 'PATCH' ? find(rows, id) : rows.length;
    const row = { ...(method === 'PATCH' ? rows[index] : {}), ...values };
    const lacking = missing(row, required);
    if (lacking) throw fail(400, `Field \`${lacking}\` is required.`);
    if (unique && rows.some((other, i) => i !== index && other[unique] === row[unique])) {
      throw fail(400, `Field \`${unique}\` must be unique.`);
    }
    rows[index] = row;
    return row;
  };

  const read = (path: string): Input[] => {
    const rows = numbered(lists[path].rows).map(visible);
    if (path !== '/services/bind/zone') return rows;
    return rows.map((zone) => ({ ...zone, records: numbered((zone.records ?? []) as Input[], { parent_id: zone.id }) }));
  };

  /** The answer, or undefined when the path is not one of these packages'. */
  return (method: string, path: string, input: Input): unknown => {
    if (settings[path]) {
      if (method === 'PATCH') Object.assign(settings[path], input);
      else if (method !== 'GET') return undefined;
      return visible(settings[path]);
    }
    if (plural[path]) return method === 'GET' ? read(plural[path]) : undefined;
    if (path === '/services/bind/zone/record' && method !== 'GET') {
      const zones = lists['/services/bind/zone'].rows;
      const zone = zones[find(zones, input.parent_id)];
      const records = [...((zone.records ?? []) as Input[])];
      const row = write(records, method, input, ['name', 'type']);
      zone.records = records;
      return row;
    }
    const target = lists[path];
    if (!target) return undefined;
    if (method === 'GET') return read(path)[find(target.rows, input.id)];
    return visible(write(target.rows, method, input, target.required, target.unique));
  };
}
