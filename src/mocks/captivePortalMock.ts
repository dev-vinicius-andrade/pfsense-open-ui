/** Demo mode: the captive portal companion endpoints. */
import type { PortalState, PortalStatus, PortalZone } from '@/api/modules/captivePortal';
import type { FormValues } from '@/api/modules/openui';

const settings = (overrides: FormValues = {}): FormValues => ({
  enable: false, descr: '', cinterface: [], maxprocperip: '', idletimeout: '', timeout: '', trafficquota: '', freelogins_count: '',
  freelogins_resettimeout: '', freelogins_updatetimeouts: false, logoutwin_enable: false, preauthurl: '', redirurl: '',
  blockedmacsurl: '', preservedb: false, noconcurrentlogins: 'multiple', nomacfilter: false, passthrumacadd: false, peruserbw: false,
  bwdefaultdn: '', bwdefaultup: '', customhtml: false, customlogo: false, custombg: false, termsconditions: '', auth_method: '',
  auth_server: [], auth_server2: [], radiusnasid: '', reauthenticate: false, localauth_priv: true, radmac_fallback: false,
  radiussession_timeout: false, radiustraffic_quota: false, radiusperuserbw: false, radmac_format: '', radacct_enable: false,
  radacct_server: '', reauthenticateacct: '', reverseacct: false, includeidletime: false, httpslogin: false, httpsname: '',
  certref: '', nohttpsforwards: false, ...overrides,
});

const zone = (name: string, zoneid: number, overrides: FormValues = {}): PortalZone => ({
  name, zoneid, settings: settings(overrides), has_radmac_secret: false, pages: { html: false, err: false, logout: false },
  macs: [], ips: [], hostnames: [], files: [],
  vouchers: {
    enable: false, charset: '2345678abcdefhijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ', rollbits: '16', ticketbits: '10',
    checksumbits: '5', magic: '', publickey: '', has_privatekey: false, msgnoaccess: 'Voucher invalid', msgexpired: 'Voucher expired', rolls: [],
  },
  ha: { enablebackwardsync: false, backwardsyncip: '', backwardsyncuser: '', has_password: false },
});

const guests = zone('guests', 2, { enable: true, descr: 'Guest network', cinterface: ['lan'], auth_method: 'authserver', auth_server: ['Local Auth - Local Database'], idletimeout: '30' });
guests.macs = [{ mac: '02:00:00:00:00:10', action: 'pass', username: '', bw_up: '', bw_down: '', descr: 'Printer' }];
guests.ips = [{ ip: '192.168.1.20', sn: '32', dir: 'both', bw_up: '', bw_down: '', descr: 'Kiosk' }];
guests.hostnames = [{ hostname: 'updates.example.com', dir: 'to', bw_up: '', bw_down: '', descr: 'Updates' }];
guests.vouchers = { ...guests.vouchers, enable: true, has_privatekey: true, rolls: [{ number: '1', count: '50', minutes: '60', descr: 'One hour' }] };

let state: PortalState = {
  zones: [guests],
  interfaces: [{ value: 'wan', label: 'WAN' }, { value: 'lan', label: 'LAN' }],
  auth_servers: [{ value: 'Local Auth - Local Database', label: 'Local Database', type: 'Local Auth' }],
  accounting_servers: [],
  certificates: [],
  file_limit: 1048576,
};

const now = () => Math.floor(Date.now() / 1000);
let sessions = [{
  sessionid: 'demo1', ip: '192.168.1.101', mac: '02:00:00:00:00:21', username: 'visitor', authmethod: 'Local Auth',
  start: now() - 900, last_activity: now() - 30, ends: now() + 2700, idle_timeout: 1800, bytes_sent: 204800, bytes_received: 5242880,
}];
let activeVouchers = [{ voucher: 'demoVoucher', roll: 1, activated: now() - 600, expires: now() + 3000 }];

/** Adds, replaces or removes the entry whose `key` is `previous`. */
function edit<T extends object>(rows: T[], key: keyof T, previous: unknown, next: T | null): T[] {
  const at = rows.findIndex((row) => row[key] === previous);
  const out = [...rows];
  if (at < 0) {
    if (next) out.push(next);
  } else if (next) out[at] = next;
  else out.splice(at, 1);
  return out;
}

function pick<K extends string>(input: FormValues, keys: K[]): Record<K, string> {
  return Object.fromEntries(keys.map((key) => [key, String(input[key] ?? '')])) as Record<K, string>;
}

function change(input: FormValues): PortalState['result'] {
  const { action, zone: name, previous, ...fields } = input;
  if (action === 'zone_add') {
    state.zones.push(zone(String(name).toLowerCase(), state.zones.length * 2 + 4, { descr: String(input.descr ?? '') }));
    return undefined;
  }
  const current = state.zones.find((z) => z.name === name);
  if (!current) return undefined;
  const removing = String(action).endsWith('_delete');
  const speeds = () => pick(input, ['bw_up', 'bw_down', 'descr']);
  if (action === 'zone_delete') state.zones = state.zones.filter((z) => z !== current);
  else if (action === 'settings') {
    const { radmac_secret, clear_radmac_secret, ...rest } = fields;
    current.settings = rest;
    current.has_radmac_secret = !clear_radmac_secret && (current.has_radmac_secret || !!radmac_secret);
  } else if (action === 'mac_save' || action === 'mac_delete') {
    current.macs = edit(current.macs, 'mac', previous, removing ? null : { ...speeds(), ...pick(input, ['mac', 'username']), action: String(input.mac_action) });
  } else if (action === 'ip_save' || action === 'ip_delete') {
    current.ips = edit(current.ips, 'ip', previous, removing ? null : { ...speeds(), ...pick(input, ['ip', 'sn', 'dir']) });
  } else if (action === 'host_save' || action === 'host_delete') {
    current.hostnames = edit(current.hostnames, 'hostname', previous, removing ? null : { ...speeds(), ...pick(input, ['hostname', 'dir']) });
  } else if (action === 'roll_save' || action === 'roll_delete') {
    current.vouchers.rolls = edit(current.vouchers.rolls, 'number', previous, removing ? null : pick(input, ['number', 'count', 'minutes', 'descr']));
  } else if (action === 'roll_csv') {
    return { filename: `vouchers_${current.name}_roll${input.number}.csv`, content: btoa('# Demo mode: sample vouchers, not valid on any firewall.\n"demoVoucher"\n') };
  } else if (action === 'voucher_settings') {
    const { privatekey, generate_keys, clear_privatekey, ...rest } = fields;
    current.vouchers = {
      ...current.vouchers, ...(rest as Partial<PortalZone['vouchers']>),
      has_privatekey: !clear_privatekey && (current.vouchers.has_privatekey || !!privatekey || !!generate_keys),
    };
  } else if (action === 'ha') {
    const { backwardsyncpassword, ...rest } = fields;
    current.ha = { ...current.ha, ...(rest as Partial<PortalZone['ha']>), has_password: current.ha.has_password || !!backwardsyncpassword };
  } else if (action === 'page_upload' || action === 'page_reset') {
    const page = String(input.page) as keyof PortalZone['pages'];
    if (page in current.pages) current.pages[page] = action === 'page_upload';
    else current.files = edit(current.files, 'name', `captiveportal-${page}.png`, { name: `captiveportal-${page}.png`, size: 2048, image: true });
  } else if (action === 'page_get') {
    return { filename: `${input.page}.html`, content: btoa('<!-- Demo mode -->\n') };
  } else if (action === 'file_upload') {
    const file = `captiveportal-${String(input.name).replace(/^captiveportal-/, '')}`;
    current.files = edit(current.files, 'name', file, { name: file, size: Math.floor(String(input.content).length * 0.75), image: false });
  } else if (action === 'file_delete') current.files = edit(current.files, 'name', input.name, null);
  return undefined;
}

function status(): PortalStatus {
  return {
    zones: state.zones.map((z) => {
      const mine = z.name === 'guests';
      return {
        name: z.name, descr: String(z.settings.descr), enabled: z.settings.enable === true, vouchers_enabled: z.vouchers.enable,
        sessions: mine ? sessions : [],
        vouchers: mine ? activeVouchers : [],
        rolls: z.vouchers.rolls.map((r) => {
          const active = mine ? activeVouchers.filter((v) => v.roll === Number(r.number)).length : 0;
          return { number: Number(r.number), minutes: Number(r.minutes), count: Number(r.count), descr: r.descr, used: 0, active, ready: Number(r.count) - active };
        }),
      };
    }),
  };
}

export function handleCaptivePortalMock(method: string, name: string, body: unknown): { status: 'ok'; data: unknown } | null {
  if (name !== 'captive_portal' && name !== 'status/captive_portal') return null;
  const raw = (body as { input?: string } | undefined)?.input;
  const input = (method === 'PATCH' && raw ? JSON.parse(raw) : null) as FormValues | null;
  let answer: PortalState | PortalStatus;
  if (name === 'captive_portal') {
    const result = input ? change(input) : undefined;
    state = structuredClone(state);
    answer = { ...state, result };
  } else {
    let lines: string[] | undefined;
    if (input?.action === 'disconnect') sessions = sessions.filter((s) => s.sessionid !== input.sessionid);
    if (input?.action === 'disconnect_all') sessions = [];
    if (input?.action === 'voucher_test') lines = ['Demo mode: vouchers are not checked.'];
    if (input?.action === 'voucher_expire') {
      const expired = String(input.vouchers).split(/\s+/);
      activeVouchers = activeVouchers.filter((v) => !expired.includes(v.voucher));
      lines = ['Voucher(s) marked as expired.'];
    }
    answer = { ...status(), result: lines && { lines } };
  }
  return { status: 'ok', data: { data: JSON.stringify(answer) } };
}
