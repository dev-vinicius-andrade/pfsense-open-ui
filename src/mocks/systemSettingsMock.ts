/** Demo answers for the system settings calls (`api/modules/systemSettings.ts`). Kept in memory. */

type Row = Record<string, unknown>;

const fill = <T>(names: string[], value: T): Record<string, T> => Object.fromEntries(names.map((n) => [n, value]));

const settings: Record<string, Row> = {
  '/system/webgui/settings': { protocol: 'https', port: '443', sslcertref: '' },
  '/system/console': { passwd_protect_console: false },
  '/system/notifications/email_settings': {
    disable: false, ipaddress: '', port: '25', timeout: 20, ssl: false, sslvalidate: true, fromaddress: '',
    notifyemailaddress: '', authentication_mechanism: 'PLAIN', username: '', password: '',
  },
  '/system/hasync': {
    pfsyncenabled: false, pfsyncinterface: 'lo0', pfhostid: '', pfsyncpeerip: '', synchronizetoip: '', username: '',
  },
};

/** The pages of the companion endpoint; only what a form has to show is filled in, the rest reads as off or blank. */
const advanced: Record<string, Row> = {
  admin: { serialspeed: '115200', primaryconsole: 'video', roaming: true, sshguard_whitelist: '' },
  firewall: {
    optimization: 'normal', statepolicy: '', natreflection: 'disable', checkaliasesurlcert: true, tftpinterface: [],
    bogonsinterval: '', disablefilter: false, maximumstates: '',
  },
  network: { dhcpbackend: 'kea', ipv6allow: true, disablechecksumoffloading: false },
  misc: {
    ...fill(['powerd_ac_mode', 'powerd_battery_mode', 'powerd_normal_mode'], 'hadp'), proxypass_set: false,
    gw_down_kill_states: '', use_mfs_tmpvar: false,
  },
  notifications: {
    cert_enable_notify: true, certexpiredays: '27', consolebell: true, pushoversound: 'devicedefault',
    pushoverpriority: '0', ...fill(['api_set', 'pushoverapikey_set', 'pushoveruserkey_set', 'slack_api_set'], false),
  },
};

const SECRETS = ['proxypass', 'api', 'pushoverapikey', 'pushoveruserkey', 'slack_api'];

let authServers: Row[] = [];
let apiKeys: Row[] = [{ id: 0, descr: 'Monitoring', username: 'admin', hash_algo: 'sha256', length_bytes: 24 }];
let nextRef = 0;

const numbered = (rows: Row[]) => rows.map((row, id) => ({ ...row, id }));
const hidden = ({ ldap_bindpw: _b, radius_secret: _r, ...rest }: Row) => rest;

function advancedPage(input: Row): Row {
  const page = advanced[String(input.page)];
  const changes: Row = input.values ? JSON.parse(String(input.values)) : {};
  for (const [name, value] of Object.entries(changes)) {
    if (SECRETS.includes(name)) page[`${name}_set`] = Boolean(value);
    else page[name] = value;
  }
  const result: Row = { values: { ...page } };
  if (input.test) result.test = { ok: true, message: 'Demo mode: no message was sent.' };
  if (input.page === 'network' && Object.keys(changes).some((n) => n.startsWith('disable'))) result.reboot_required = true;
  return { result: JSON.stringify(result) };
}

/** Null when the call is not one of these. */
export function systemSettingsMock(method: string, path: string, params: unknown): { data?: unknown; error?: string } | null {
  const input = (params ?? {}) as Row;
  if (path in settings) {
    if (method === 'PATCH') {
      const { password, ...rest } = input;
      Object.assign(settings[path], rest);
      if (path.includes('email') && password) settings[path].password = password;
    }
    return { data: { ...settings[path] } };
  }
  switch (`${method} ${path}`) {
    case 'POST /openui/system/advanced':
      return { data: advancedPage(input) };
    case 'GET /user/auth_servers':
      return { data: numbered(authServers).map(hidden) };
    case 'POST /user/auth_server':
      if (!input.name || !input.host) return { error: 'Field `name` and `host` are required.' };
      if (authServers.some((s) => s.name === input.name)) return { error: 'Field `name` must be unique.' };
      authServers.push({ ...input, refid: `authsrv${nextRef++}` });
      return { data: hidden(authServers[authServers.length - 1]) };
    case 'PATCH /user/auth_server':
      Object.assign(authServers[Number(input.id)], input);
      return { data: hidden(authServers[Number(input.id)]) };
    case 'DELETE /user/auth_server':
      authServers = authServers.filter((_, i) => i !== Number(input.id));
      return { data: {} };
    case 'GET /auth/keys':
      return { data: numbered(apiKeys) };
    case 'POST /auth/key':
      apiKeys.push({ descr: input.descr, username: 'admin', hash_algo: input.hash_algo, length_bytes: input.length_bytes });
      return { data: { key: 'demo0000000000000000000000000000' } };
    case 'DELETE /auth/keys':
      apiKeys = apiKeys.filter((_, i) => i !== Number(input.id));
      return { data: [] };
    default:
      return null;
  }
}
