/**
 * In-memory stand-in for the pfSense REST API v2 write rules, shared by the browser demo
 * (`src/mocks/mockClient.ts`) and `docker/mock-api`. The two copies of this file must stay identical
 * (`src/mocks/__tests__/restStore.test.ts` checks it); what it imports (`restRecovery.ts`, `dynamicDnsStore.ts`) is copied
 * with it.
 *
 * It reproduces the rules that UI bugs hide behind when a mock accepts anything:
 * - field names are the ones of the API package models; unknown fields are ignored, not stored
 * - `id` is the 0-based position in the list, never `vpnid`, `ikeid` or `refid`
 * - types are strict: a port is a string, and a range is written with `:`
 * - required fields give a 400, including the ones that are only required in some cases
 * - secrets are stored but never returned
 * - `placement` on PATCH moves one object; PUT on a list replaces the whole list
 * - DELETE on a list deletes every match, and unknown filters are skipped
 */

import { createDynamicDns, DYNAMIC_DNS_PATH } from './dynamicDnsStore';
import { createRecovery } from './restRecovery';
import { createBindRadius } from './restBindRadius';
import { createAcmeHaproxy } from './acmeHaproxyStore';

export type Row = Record<string, unknown>;

export interface RestResult {
  status: number;
  body: { status: string; code?: number; message?: string; data?: unknown };
}

type Kind = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]' | 'object[]';

interface Field {
  kind: Kind;
  /** Value of a field that was not sent on create. Fields without one default to null. */
  init?: unknown;
  nullable?: boolean;
  /** `''` is refused unless this is set. */
  empty?: boolean;
  required?: boolean;
  choices?: readonly string[];
  /** Limits of a number. */
  min?: number;
  max?: number;
  /** The field only exists while this holds; otherwise it is reset to null and never required. */
  when?: (row: Row) => boolean;
  /** Never returned by the API. */
  secret?: boolean;
  /** Kept only once it was sent; absent otherwise. */
  loose?: boolean;
  /** Set by the API; a sent value is ignored. */
  readOnly?: boolean;
  /** Cannot change after creation. */
  fixed?: boolean;
  check?: (value: string, row: Row) => string | null;
  /**
   * Null is written to the configuration, and read back, as `''`: on every write (the package's Base64Field),
   * or on a PATCH only (its SpecialNetworkField, which a create leaves out when it is null).
   */
  nullAsBlank?: boolean | 'patch';
  /**
   * An on/off field that depends on a type the package works out after it has read the object. GET always gives
   * null, and a PATCH that does not send it turns it off.
   */
  unreadable?: boolean;
}

interface Collection {
  one: string;
  many: string;
  fields: Record<string, Field>;
  rows: Row[];
  /** `string` when the id is a name (`wan`), otherwise it is the list position. */
  key?: 'index' | 'string';
  /** Rows live inside a parent object and are numbered per parent. */
  parent?: boolean;
  sortBy?: string;
  /** Extra effect of deleting one row. */
  onDelete?: (row: Row, rows: Row[]) => Row[];
  onCreate?: (row: Row, rows: Row[]) => void;
  /** Keeps the objects of another list in step with a written or deleted row; returns that list's path. */
  linked?: (event: 'create' | 'update' | 'delete', row: Row) => string | null;
  /**
   * Rules across fields and objects. Returns the reason for a 400, or throws another failure. `current` is
   * the stored row on update (null on create); `rowsOf` gives the rows of any list. May normalise `row`.
   */
  validate?: (row: Row, current: Row | null, rowsOf: (manyPath: string) => Row[]) => string | null;
  /** Reason why a row cannot be deleted (409), or throws another failure. */
  inUse?: (row: Row, rowsOf: (manyPath: string) => Row[]) => string | null;
  /** Apply endpoint that has to be called before a change is live. */
  applyPath?: string;
  /** Methods the endpoints take, when these are not all of them. */
  methods?: { one: readonly string[]; many: readonly string[] };
  /**
   * A PATCH writes the object again from the fields of the model (`update_strategy = 'replace'`), so anything else
   * the stock GUI stored there is lost. GET does not show it either.
   */
  replaces?: boolean;
}

class ApiFailure extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

// --- Value checks ---

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const isIp = (v: string) => IPV4.test(v) || (v.includes(':') && /^[0-9a-fA-F:.]+$/.test(v));
const isCidr = (v: string) => /\/\d{1,3}$/.test(v) && isIp(v.replace(/\/\d{1,3}$/, ''));
/** Two labels at least, like pfSense's `is_fqdn`. */
const isFqdn = (v: string) => !IPV4.test(v) && /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(v);
const isInterface = (v: string) => /^(wan|lan|opt\d+|l2tp|pppoe|openvpn|enc0)$/.test(v);

type Family = 'inet' | 'inet6';
const FAMILY_NAME: Record<Family, string> = { inet: 'IPv4', inet6: 'IPv6' };

/** Stricter than `isIp`: the routing models tell the families apart and refuse impossible values. */
const familyOf = (v: string): Family | null => {
  if (IPV4.test(v)) return v.split('.').every((part) => Number(part) <= 255) ? 'inet' : null;
  return v.includes(':') && /^[0-9a-fA-F:.]+(%[\w.]+)?$/.test(v) ? 'inet6' : null;
};
const subnetFamilyOf = (v: string): Family | null => {
  const [address, bits, ...rest] = v.split('/');
  if (rest.length > 0 || bits === undefined || !/^\d{1,3}$/.test(bits)) return null;
  const family = familyOf(address);
  return family && Number(bits) <= (family === 'inet' ? 32 : 128) ? family : null;
};

/** `192.0.2.77/24` -> `192.0.2.0`. */
const ipv4Network = (address: string, bits: number): string => {
  const value = address.split('.').reduce((sum, part) => sum * 256 + Number(part), 0);
  const size = 2 ** (32 - bits);
  const network = Math.floor(value / size) * size;
  return [24, 16, 8, 0].map((shift) => Math.floor(network / 2 ** shift) % 256).join('.');
};

/** Names pf can use: gateways, gateway groups. */
const filterNameCheck = (v: string) => {
  if (v.length > 31) return 'must be 31 characters or less';
  if (!/^\w+$/.test(v)) return `cannot be \`${v}\` because it contains invalid characters. Only A-Z, a-z, 0-9, and _ are allowed`;
  if (/^\d+$/.test(v)) return `cannot be \`${v}\` because it is entirely numerical`;
  return v.startsWith('pkg_') ? `cannot be \`${v}\` because it starts with 'pkg_'` : null;
};

/** The first other row where all these fields are the same. */
const sameAs = (row: Row, current: Row | null, rows: Row[], fields: string[]) =>
  rows.find((other) => other !== current && fields.every((name) => other[name] === row[name]));

const portCheck = (opts: { range: boolean; alias?: boolean }, isAlias: (name: string) => boolean) => (v: string) => {
  const ports = v.split(':');
  const numeric = ports.every((p) => /^\d+$/.test(p) && Number(p) >= 1 && Number(p) <= 65535);
  if (numeric && (ports.length === 1 || (opts.range && ports.length === 2))) return null;
  if (opts.alias !== false && isAlias(v)) return null;
  return `must be a valid port${opts.range ? ' or port range (from:to)' : ''}, received \`${v}\``;
};

const addressCheck = (isAlias: (name: string) => boolean) => (v: string) => {
  const value = v.replace(/^!/, '');
  const ok =
    value === 'any' || value === '(self)' || isIp(value) || isCidr(value) || isInterface(value) ||
    (value.endsWith(':ip') && isInterface(value.slice(0, -3))) || isAlias(value);
  return ok ? null : `received an invalid value \`${v}\``;
};

const kindOk = (value: unknown, kind: Kind): boolean => {
  if (kind.endsWith('[]')) {
    const item = kind.slice(0, -2);
    return Array.isArray(value) && value.every((v) => (item === 'object' ? typeof v === 'object' && v !== null : typeof v === item));
  }
  return typeof value === kind;
};

// --- Field shorthands ---

const str = (init: unknown = '', extra: Partial<Field> = {}): Field => ({ kind: 'string', init, empty: true, ...extra });
const optional = (extra: Partial<Field> = {}): Field => ({ kind: 'string', init: null, nullable: true, ...extra });
const needed = (extra: Partial<Field> = {}): Field => ({ kind: 'string', required: true, ...extra });
const bool = (init = false, extra: Partial<Field> = {}): Field => ({ kind: 'boolean', init, ...extra });
const num = (init: unknown = null, extra: Partial<Field> = {}): Field => ({ kind: 'number', init, nullable: init === null, ...extra });
const list = (init: unknown[] = [], extra: Partial<Field> = {}): Field => ({ kind: 'string[]', init, ...extra });

// --- Rules of the routing models ---

type RowsOf = (manyPath: string) => Row[];

const onDhcp = (r: Row) => r.typev4 === 'dhcp';
const onAdvancedDhcp = (r: Row) => onDhcp(r) && r.adv_dhcp_config_advanced === true;

function validateGateway(row: Row, current: Row | null, rowsOf: RowsOf): string | null {
  const family = row.ipprotocol as Family;
  const taken = sameAs(row, current, rowsOf('/routing/gateways'), ['name']);
  if (taken) return `Field 'name' must be unique. Value is in use by object with ID '${String(taken.id)}'.`;
  const iface = rowsOf('/interfaces').find((i) => i.id === row.interface);
  if (!iface) return `Field \`interface\` must be one of [${rowsOf('/interfaces').map((i) => i.id).join(', ')}], received \`${String(row.interface)}\`.`;
  if (row.disabled === true) {
    const uses = (group: Row) => (group.priorities as Row[]).some((p) => p.gateway === row.name);
    const group = rowsOf('/routing/gateway/groups').find(uses);
    if (group) return `Gateway cannot be disabled because it is in use by gateway group with ID \`${String(group.id)}\``;
    const route = rowsOf('/routing/static_routes').find((r) => r.gateway === row.name && r.disabled !== true);
    if (route) return `Gateway cannot be disabled because it is in use by gateway route with ID \`${String(route.id)}\``;
  }
  if ((family === 'inet' ? iface.typev4 : iface.typev6) === 'none') {
    return `Field \`interface\` must be an interface with an existing ${FAMILY_NAME[family]} address when \`ipprotocol\` is set to \`${family}\``;
  }
  if (row.gateway !== 'dynamic' && familyOf(String(row.gateway)) !== family) {
    return `Field \`gateway\` must be an ${FAMILY_NAME[family]} address when \`ipprotocol\` is set to \`${family}\``;
  }
  const n = (name: string) => Number(row[name]);
  if (n('latencylow') > n('latencyhigh')) return 'Routing gateway `latencyhigh` must be greater than `latencylow`.';
  if (n('losslow') > n('losshigh')) return 'Routing gateway `losshigh` must be greater than `losslow`.';
  if (n('latencyhigh') > n('loss_interval')) return 'Routing gateway `loss_interval` must be greater than or equal to `latencyhigh`.';
  if (n('time_period') <= 2 * n('interval') + n('loss_interval')) {
    return 'Routing gateway `time_period` must be greater than twice the `interval` value plus the `loss_interval` value.';
  }
  if (n('alert_interval') <= n('interval')) return 'Routing gateway `alert_interval` must be greater than or equal to the `interval`.';
  const twin = sameAs(row, current, rowsOf('/routing/gateways'), ['interface', 'ipprotocol', 'gateway']);
  return twin
    ? `Fields [interface, ipprotocol, gateway] together must be unique from all other objects of its kind. Values in use by object with ID \`${String(twin.id)}\`.`
    : null;
}

function gatewayInUse(row: Row, rowsOf: RowsOf): string | null {
  const used = [...rowsOf('/routing/static_routes'), ...rowsOf('/firewall/rules')].some((other) => other.gateway === row.name);
  return used ? 'Object cannot be deleted because it is referenced by another existing object.' : null;
}

const familyOfMembers = (members: Row[], gateways: Row[]) =>
  members.map((m) => gateways.find((g) => g.name === m.gateway)?.ipprotocol).find((family) => family !== undefined) ?? 'unknown';

/** Checks the members one by one against the family the group had before, and gives them in stored form. */
function groupMembers(members: Row[], expected: unknown, rowsOf: RowsOf): Row[] {
  const refuse = (message: string) => new ApiFailure(400, `Field \`priorities\` encountered a nested validation error: ${message}`);
  return members.map(({ gateway: name, tier, virtual_ip }, id) => {
    if (name === undefined || name === null) throw refuse('Field `gateway` is required.');
    if (typeof name !== 'string') throw refuse('Field `gateway` must be of type `string`');
    const twin = members.slice(0, id).findIndex((other) => other.gateway === name);
    if (twin >= 0) throw refuse(`Field 'gateway' must be unique. Value is in use by object with ID '${twin}'.`);
    if (name === '') throw refuse('Field `gateway` cannot be empty.');
    const gateway = rowsOf('/routing/gateways').find((g) => g.name === name);
    if (!gateway) throw refuse(`Field \`gateway\` could not locate \`Routing Gateway\` object with \`name\` set to \`${name}\``);
    if (tier === undefined || tier === null) throw refuse('Field `tier` is required.');
    if (typeof tier !== 'number' || !Number.isInteger(tier)) throw refuse('Field `tier` must be of type `integer`');
    if (tier < 1) throw refuse('Field `tier` must be greater than or equal to `1`.');
    if (tier > 5) throw refuse('Field `tier` must be less than or equal to `5`.');
    const vip = virtual_ip ?? 'address';
    if (typeof vip !== 'string') throw refuse('Field `virtual_ip` must be of type `string`');
    if (vip === '') throw refuse('Field `virtual_ip` cannot be empty.');
    if (vip !== 'address' && !rowsOf('/firewall/virtual_ips').some((v) => v.uniqid === vip)) {
      throw refuse(`Field \`virtual_ip\` could not locate \`Virtual IP\` object with \`uniqid\` set to \`${vip}\``);
    }
    if (expected !== 'unknown' && gateway.ipprotocol !== expected) {
      throw refuse(
        'Field `gateway` must be a gateway of the same IP protocol as all other gateways in the parent gateway group. ' +
          `Expected ${String(expected)}, got ${String(gateway.ipprotocol)}.`,
      );
    }
    return { id, gateway: name, tier, virtual_ip: vip };
  });
}

function validateGatewayGroup(row: Row, current: Row | null, rowsOf: RowsOf): string | null {
  const taken = sameAs(row, current, rowsOf('/routing/gateway/groups'), ['name']);
  if (taken) return `Field 'name' must be unique. Value is in use by object with ID '${String(taken.id)}'.`;
  if (rowsOf('/interfaces').some((i) => i.id === row.name)) {
    return `Field 'name' cannot be '${String(row.name)}' because it is in use by an existing interface.`;
  }
  const gateways = rowsOf('/routing/gateways');
  // Members that were not sent are not checked again: one may name a gateway that was deleted since.
  if (row.priorities !== current?.priorities) {
    const members = row.priorities as Row[];
    if (members.length === 0) return 'Field `priorities` must have a minimum length of 1.';
    // A new group has no family yet, so the API takes a mix of families then, but not in an update.
    row.priorities = groupMembers(members, current ? familyOfMembers(current.priorities as Row[], gateways) : 'unknown', rowsOf);
  }
  row.ipprotocol = familyOfMembers(row.priorities as Row[], gateways);
  return null;
}

function validateStaticRoute(row: Row, rowsOf: RowsOf, isAlias: (name: string) => boolean): string | null {
  const gateway = rowsOf('/routing/gateways').find((g) => g.name === row.gateway);
  const target = gateway ?? rowsOf('/routing/gateway/groups').find((g) => g.name === row.gateway);
  if (!target) {
    throw new ApiFailure(
      404,
      `Field \`gateway\` could not locate \`Routing Gateway or Routing Gateway Group\` object with \`name\` set to \`${String(row.gateway)}\``,
    );
  }
  const network = String(row.network);
  if (!isAlias(network)) {
    const family = subnetFamilyOf(network);
    if (family === 'inet') {
      const [address, bits] = network.split('/');
      // Stored as the network address, whatever host address was sent (IPv6 too on the appliance).
      const base = ipv4Network(address, Number(bits));
      row.network = `${base}/${bits}`;
      const own = rowsOf('/interfaces').find((i) => i.typev4 === 'static' && ipv4Network(String(i.ipaddr), Number(i.subnet)) === base);
      if (own) return `Destination network \`${row.network}\` conflicts with the IP address of interface with ID \`${String(own.id)}\``;
    }
    const wanted = target.ipprotocol as Family | 'unknown';
    if (wanted !== 'unknown' && family !== wanted) {
      return `Cannot assign non-${FAMILY_NAME[wanted]} \`network\` to ${FAMILY_NAME[wanted]} \`gateway\`.`;
    }
  }
  return gateway?.disabled === true && row.disabled !== true
    ? 'Static route must also be `disabled` when the parent gateway is `disabled`.'
    : null;
}

// --- Rules of the LAGG, GRE and interface group models ---

/** Everything an interface can be assigned to. The rows are the physical ports; read-only for the API's clients. */
const DEVICES = '/interface/available_interfaces';

function devices(rowsOf: RowsOf): Row[] {
  const made = [...rowsOf('/interface/laggs').map((l) => l.laggif), ...rowsOf('/interface/gres').map((g) => g.greif)];
  return [...rowsOf(DEVICES), ...made.map((name) => ({ id: name, if: name, mac: null, dmesg: null }))].map((device) => ({
    ...device,
    in_use_by: rowsOf('/interfaces').find((i) => i.if === device.if)?.id ?? null,
  }));
}

/** VLANs are kept outside this store, so any tag on a known device counts as one. */
const deviceExists = (name: string, rowsOf: RowsOf) => {
  const known = [...devices(rowsOf), ...rowsOf('/interfaces')].map((row) => row.if);
  return known.includes(name) || (/\.\d+$/.test(name) && known.includes(name.replace(/\.\d+$/, '')));
};

/** The name FreeBSD gives the next cloned interface. */
const nextDevice = (prefix: string, taken: unknown[]) => {
  let unit = 0;
  while (taken.includes(`${prefix}${unit}`)) unit += 1;
  return `${prefix}${unit}`;
};

const notUnique = (name: string, other: Row) => `Field '${name}' must be unique. Value is in use by object with ID '${String(other.id)}'.`;

const unknownInterface = (field: string, names: string[], rowsOf: RowsOf): string | null => {
  const ids = rowsOf('/interfaces').map((i) => i.id);
  return names.every((name) => ids.includes(name)) ? null : `Field \`${field}\` must be one of [${ids.join(', ')}]`;
};

/** The API lets a port in that is already assigned, or in another LAGG; so does this. */
function validateLagg(row: Row, rowsOf: RowsOf): string | null {
  const members = row.members as string[];
  if (members.length === 0) return 'Field `members` must have at least `1` entries.';
  if (members.includes('')) return 'Field `members` cannot be empty.';
  const missing = members.find((member) => !deviceExists(member, rowsOf));
  if (missing) return `Member interface \`${missing}\` does not exist or is invalid.`;
  return row.proto === 'failover' && row.failovermaster !== 'auto' && !members.includes(String(row.failovermaster))
    ? `Failover master interface \`${String(row.failovermaster)}\` is not a member of the LAGG.`
    : null;
}

function validateGre(row: Row, current: Row | null, rowsOf: RowsOf): string | null {
  const unknown = unknownInterface('if', [String(row.if)], rowsOf);
  if (unknown) return unknown;
  for (const name of ['tunnel_remote_addr', 'tunnel_remote_addr6']) {
    const other = row[name] === null ? undefined : sameAs(row, current, rowsOf('/interface/gres'), [name]);
    if (other) return notUnique(name, other);
  }
  return row.tunnel_local_addr === null && row.tunnel_local_addr6 === null
    ? 'GRE tunnel must have a `tunnel_local_addr` and/or `tunnel_local_addr6`.'
    : null;
}

/** pfSense's reserved words that are valid names otherwise (`$pf_reserved_keywords`, `$reserved_table_names`). */
const RESERVED_NAMES = new Set(
  `all altq anchor antispoof any bandwidth binat bitmask block buckets cbq code codelq crop debug dnpipe dnqueue drop ether fairq
  fastroute file fingerprints flags floating flush for fragment from global group hfsc hogs hostid in include inet inet6 interval
  keep keepcounters l3 label limit linkshare load log loginterface match max modulate nat no on optimization os out overload pass
  port prio priority priq probability proto qlimit queue quick random rdr realtime reassemble return ridentifier route rtable rule
  scrub set skip sloppy state synproxy syncookies table tag tagged target tbrsize timeout to tos ttl upperlimit user arrow codel
  error filename fragcrop fragdrop IPsec L2TP OpenVPN pppoe pptp bogons bogonsv6 sshguard snort2c virusprot vpn_networks
  negate_networks tonatsubnets`.split(/\s+/),
);

/** Checked on every write, also when the name was not sent. */
function validateInterfaceGroup(row: Row, current: Row | null, rowsOf: RowsOf): string | null {
  const name = String(row.ifname);
  const other = sameAs(row, current, rowsOf('/interface/groups'), ['ifname']);
  if (other) return notUnique('ifname', other);
  // pfSense reserves the names of all interfaces and groups in capitals, the group's own included: a group whose
  // name is all capitals can be created, but every later change of it is refused.
  const taken = [...rowsOf('/interfaces').map((i) => i.id), ...rowsOf('/interface/groups').map((g) => g.ifname)].map((n) => String(n).toUpperCase());
  if (RESERVED_NAMES.has(name) || taken.some((n) => name === n || name === `${n}__NETWORK`)) {
    return `Field 'ifname' cannot be '${name}' because it is a name reserved by the system.`;
  }
  if (rowsOf('/interfaces').some((i) => i.id === name)) return `Field 'ifname' cannot be '${name}' because it is in use by an existing interface.`;
  return unknownInterface('members', row.members as string[], rowsOf);
}

/** A device that is assigned to an interface stays. */
const assignedDevice = (message: (id: string) => string, name: string) => (row: Row, rowsOf: RowsOf) => {
  const user = rowsOf('/interfaces').find((i) => i.if === row[name]);
  return user ? message(String(user.id)) : null;
};

/** A port carries one interface, and its description names it. */
function validateInterface(row: Row, current: Row | null, rowsOf: RowsOf): string | null {
  for (const name of ['if', 'descr']) {
    const other = sameAs(row, current, rowsOf('/interfaces'), [name]);
    if (other) return notUnique(name, other);
  }
  if (current) return null;
  return devices(rowsOf).some((d) => d.if === row.if) || deviceExists(String(row.if), rowsOf)
    ? null
    : `Field \`if\` must be one of [${devices(rowsOf).map((d) => d.if).join(', ')}]`;
}

const nextInterfaceId = (rows: Row[]) => {
  const ids = new Set(rows.map((r) => r.id));
  if (!ids.has('lan')) return 'lan';
  let n = 1;
  while (ids.has(`opt${n}`)) n += 1;
  return `opt${n}`;
};

function interfaceInUse(row: Row, rowsOf: RowsOf): null {
  if (row.id === 'wan') throw new ApiFailure(400, 'Interface `wan` cannot be deleted.');
  const refuse = (user: string) => {
    throw new ApiFailure(400, `Interface \`${String(row.id)}\` cannot be deleted because it is in use by an ${user}.`);
  };
  if (rowsOf('/interface/groups').some((g) => (g.members as unknown[]).includes(row.id))) refuse('interface group');
  if (rowsOf('/interface/gres').some((g) => g.if === row.id)) refuse('GRE tunnel');
  return null;
}

const FILTER_PROTOCOLS = ['tcp', 'udp', 'tcp/udp', 'icmp', 'esp', 'ah', 'gre', 'ipv6', 'igmp', 'pim', 'ospf', 'carp', 'pfsync'] as const;
const FORWARD_PROTOCOLS = ['any', 'tcp', 'udp', 'tcp/udp', 'icmp', 'esp', 'ah', 'gre', 'ipv6', 'igmp', 'pim', 'ospf'] as const;
const POOL_OPTIONS = ['round-robin', 'round-robin sticky-address', 'random', 'random sticky-address', 'source-hash', 'bitmask'] as const;
const hasPorts = (r: Row) => ['tcp', 'udp', 'tcp/udp'].includes(String(r.protocol));
/** Phase 2 ciphers with the key lengths the API takes; 0 is "auto", and none means the cipher has no `keylen`. */
const PHASE2_CIPHERS: Record<string, readonly number[]> = {
  aes: [128, 192, 256, 0], aes128gcm: [64, 96, 128, 0], aes192gcm: [64, 96, 128, 0], aes256gcm: [64, 96, 128, 0], chacha20poly1305: [],
};
const PHASE2_HASHES = ['hmac_sha1', 'hmac_sha256', 'hmac_sha384', 'hmac_sha512', 'aesxcbc'];
const PFS_GROUPS = ['0', '1', '2', '5', ...Array.from({ length: 19 }, (_, i) => String(14 + i))];
const isKeywordNet = (type: unknown) => type === 'address' || type === 'network';

/** The rules of the IPsecPhase2 model that involve more than one field. */
function phase2Problem(r: Row, phase1s: Row[]): string | null {
  if (!phase1s.some((p) => p.ikeid === r.ikeid)) {
    throw new ApiFailure(404, `Field \`ikeid\` could not locate \`IPsec Phase 1\` object with \`ikeid\` set to \`${String(r.ikeid)}\``);
  }
  for (const name of ['encryption_algorithm_option', 'hash_algorithm_option']) {
    if ((r[name] as unknown[] | null)?.length === 0) return `Field \`${name}\` cannot be empty.`;
  }
  for (const option of (r.encryption_algorithm_option ?? []) as Row[]) {
    const nested = 'Field `encryption_algorithm_option` encountered a nested validation error:';
    const lengths = PHASE2_CIPHERS[String(option.name)];
    if (!lengths) return `${nested} Field \`name\` must be one of [${Object.keys(PHASE2_CIPHERS).join(', ')}]`;
    if (lengths.length === 0) continue;
    if (option.keylen === undefined || option.keylen === null) return `${nested} Field \`keylen\` is required.`;
    if (!lengths.includes(option.keylen as number)) return `${nested} Field \`keylen\` must be one of [${lengths.join(', ')}]`;
  }
  if (!(r.hash_algorithm_option as string[]).every((h) => PHASE2_HASHES.includes(h))) {
    return `Field \`hash_algorithm_option\` must be one of [${PHASE2_HASHES.join(', ')}]`;
  }
  if (r.mode === 'vti' && !isKeywordNet(r.localid_type)) {
    return 'Field `localid_type` cannot be assigned an interface value while `mode` is set to `vti`.';
  }
  if (isKeywordNet(r.natlocalid_type) && isKeywordNet(r.localid_type) && r.natlocalid_type !== r.localid_type) {
    return 'Field `natlocalid_type` value must match the `localid_type` value if either value is not an interface.';
  }
  for (const side of ['localid', 'natlocalid', 'remoteid']) {
    const address = r[`${side}_address`];
    if (typeof address !== 'string') continue;
    if (r.mode === 'tunnel' && !IPV4.test(address)) return `Field \`${side}_address\` must be an IPv4 address while \`mode\` is set to \`tunnel\`.`;
    if (r.mode === 'tunnel6' && IPV4.test(address)) return `Field \`${side}_address\` must be an IPv6 address while \`mode\` is set to \`tunnel6\`.`;
    const bits = Number(r[`${side}_netbits`] ?? 0);
    if (bits < 0 || bits > 128) return `Field \`${side}_netbits\` must be between 0 and 128.`;
    if (bits > 32 && IPV4.test(address)) return `Field \`${side}_netbits\` cannot exceed \`32\` while \`${side}_address\` is an IPv4 address.`;
  }
  return Number(r.rekey_time) >= Number(r.lifetime) ? "Field `rekey_time` must be less than the `lifetime` field's current value." : null;
}

// --- Rules of the firewall rule model ---

const TCP_FLAGS = ['fin', 'syn', 'rst', 'psh', 'ack', 'urg', 'ece', 'cwr'];
const tcpFlags = (when: (r: Row) => boolean): Field => ({
  kind: 'string[]', init: null, nullable: true, when,
  check: (v) => (TCP_FLAGS.includes(v) ? null : `must be one of [${TCP_FLAGS.join(', ')}]`),
});

function validateRule(r: Row): string | null {
  const interfaces = r.interface as string[];
  if (!r.floating && interfaces.length !== 1) return 'Field `interface` must have exactly one interface unless `floating` is enabled.';
  if (r.statetype === 'synproxy state' && r.protocol !== 'tcp') {
    return 'Field `statetype` cannot be set to `synproxy state` unless `protocol` is set to `tcp`.';
  }
  if (r.statetype === 'synproxy state' && r.gateway) return 'Field `statetype` cannot be set to `synproxy state` when a `gateway` value is set.';
  const missing = ((r.tcp_flags_set ?? []) as string[]).find((flag) => !((r.tcp_flags_out_of ?? []) as string[]).includes(flag));
  if (missing) return `Field \`tcp_flags_set\` value \`${missing}\` is not present in \`tcp_flags_out_of\`.`;
  if (r.pdnpipe && !r.dnpipe) return 'Field `pdnpipe` cannot be set unless `dnpipe` is also set.';
  if (r.pdnpipe && r.pdnpipe === r.dnpipe) return 'Field `pdnpipe` cannot use the same limiter as `dnpipe`.';
  if (r.ackqueue && !r.defaultqueue) return 'Field `ackqueue` cannot be defined without `defaultqueue`.';
  if (r.ackqueue && r.ackqueue === r.defaultqueue) return 'Field `ackqueue` cannot match the value of `defaultqueue`.';
  return null;
}

// --- Rules of the certificate models ---

/** The package's pattern, which does not cover the backslash it seems to name. */
const certificateName = (v: string) =>
  /[?><&/"']/.test(v) ? 'failed regex validation. Value must not match pattern: `/[\\?\\>\\<\\&\\/\\"\\\']/`' : null;
/** pfSense's `is_domain` without wildcards; covers host names and FQDNs. */
const hostnameCheck = (v: string) =>
  /^(?:(?:[a-z_0-9]|[a-z_0-9][a-z_0-9-]*[a-z_0-9])\.)*(?:[a-z_0-9]|[a-z_0-9][a-z_0-9-]*[a-z_0-9.])$/i.test(v)
    ? null
    : `must be a valid hostname, received \`${v}\``;
const COUNTRIES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH ' +
  'CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN ' +
  'GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI ' +
  'LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM ' +
  'PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD ' +
  'TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ');

/** POST only; what it makes is an entry of `/system/certificates`, with a request and no certificate yet. */
const SIGNING_REQUEST = '/system/certificate/signing_request';
const signingRequestFields: Record<string, Field> = {
  descr: needed({ check: certificateName }),
  keytype: needed({ choices: ['RSA', 'ECDSA'] }),
  keylen: {
    kind: 'number', required: true, when: (r) => r.keytype === 'RSA',
    choices: ['1024', '2048', '3072', '4096', '6144', '7680', '8192', '15360', '16384'],
  },
  // The appliance takes every curve of its OpenSSL; these are the ones pfSense marks as usable.
  ecname: needed({ when: (r) => r.keytype === 'ECDSA', choices: ['prime256v1', 'secp384r1', 'secp521r1'] }),
  digest_alg: needed({ choices: ['sha1', 'sha224', 'sha256', 'sha384', 'sha512'] }),
  lifetime: num(3650, { min: 1, max: 12000 }),
  dn_commonname: needed(),
  dn_country: optional({ choices: COUNTRIES }),
  dn_state: optional(),
  dn_city: optional(),
  dn_organization: optional(),
  dn_organizationalunit: optional(),
  type: { kind: 'string', init: 'user', choices: ['server', 'user'] },
  dn_dns_sans: list([], { check: hostnameCheck }),
  dn_ip_sans: list([], { check: (v) => (familyOf(v) ? null : `must be a valid IPv4 address, received \`${v}\``) }),
};
/** A real request for `demo.example.com`: nothing here can make one for the names that were sent. */
/** Not a usable certificate: the demo cannot make one. */
const SAMPLE_CERTIFICATE = '-----BEGIN CERTIFICATE-----\nZGVtbyBjZXJ0aWZpY2F0ZQ==\n-----END CERTIFICATE-----\n';
const SAMPLE_REQUEST = `-----BEGIN CERTIFICATE REQUEST-----
MIHUMH0CAQAwGzEZMBcGA1UEAwwQZGVtby5leGFtcGxlLmNvbTBZMBMGByqGSM49
AgEGCCqGSM49AwEHA0IABM9CWO+wciwXzl4wrkSCNOocUmiDPdKp+VOppyJbGyN3
gV8pQ+EP2TigyqNvonOHKkvkZF8D6iVYLpv3dphf4SOgADAKBggqhkjOPQQDAgNH
ADBEAiAw5yNu/P3BZ+ftNDaqDnW7YUIyTyimupeJ0J+dQxPHlgIgFkWaiJyNg9c9
G4eIkekCY3DArhpv2TcsdQ86N6IHrrY=
-----END CERTIFICATE REQUEST-----
`;

const OPENVPN_PROTOCOLS = ['UDP4', 'UDP6', 'UDP', 'TCP4', 'TCP6', 'TCP'] as const;
const OPENVPN_MODES = ['p2p_tls', 'server_tls', 'server_user', 'server_tls_user'] as const;

// --- Traffic shaper, limiters and NPt ---

const params = (prefix: string, names: string[]) =>
  Object.fromEntries(names.map((name): [string, Field] => [`param_${prefix}_${name}`, num(null)]));
const limiterQueueFields: Record<string, Field> = {
  name: needed({ check: (v) => (/^[\w-]+$/.test(v) ? null : 'may only contain letters, numbers, _ and -') }),
  enabled: bool(), description: str(), mask: str('none', { choices: ['none', 'srcaddress', 'dstaddress'] }),
  maskbits: num(32, { min: 1, max: 32 }), maskbitsv6: num(128, { min: 1, max: 128 }), qlimit: num(null, { min: 1 }),
  ecn: bool(), aqm: needed({ choices: ['droptail', 'codel', 'pie', 'red', 'gred'] }),
  plr: num(null, { min: 0, max: 1 }), buckets: num(null, { min: 16, max: 65535 }), weight: num(null, { min: 1, max: 100 }),
  pie_onoff: bool(), pie_capdrop: bool(), pie_qdelay: bool(), pie_pderand: bool(),
  ...params('codel', ['target', 'interval']), ...params('pie', ['target', 'tupdate', 'alpha', 'beta', 'max_burst', 'max_ecnth']),
  ...params('red', ['w_q', 'min_th', 'max_th', 'max_p']), ...params('gred', ['w_q', 'min_th', 'max_th', 'max_p']),
};
const limiterFields: Record<string, Field> = {
  ...limiterQueueFields,
  sched: needed({ choices: ['wf2q+', 'fifo', 'qfq', 'rr', 'prio', 'fq_codel', 'fq_pie'] }),
  delay: num(null, { min: 0, max: 10000 }),
  bandwidth: { kind: 'object[]', required: true },
  queue: { kind: 'object[]', init: [], readOnly: true },
  ...params('fq_codel', ['target', 'interval', 'quantum', 'limit', 'flows']),
  ...params('fq_pie', ['target', 'tupdate', 'alpha', 'beta', 'max_burst', 'max_ecnth', 'quantum', 'limit', 'flows']),
};
const curveFields = (name: string): Record<string, Field> => ({
  [name]: bool(), [`${name}_m1`]: optional(), [`${name}_d`]: num(null, { min: 1 }), [`${name}_m2`]: optional(),
});
const shaperQueueFields: Record<string, Field> = {
  name: needed({ check: (v) => (/^\w{1,15}$/.test(v) ? null : 'must be at most 15 letters, numbers or _') }),
  enabled: bool(), priority: num(null, { min: 0, max: 15 }), qlimit: { kind: 'number', required: true, min: 1 },
  description: str(), default: bool(), red: bool(), rio: bool(), ecn: bool(), codel: bool(), bandwidth: num(null, { min: 1 }),
  bandwidthtype: optional({ choices: ['%', 'b', 'Kb', 'Mb', 'Gb'] }), buckets: num(null), hogs: num(null), borrow: bool(),
  ...curveFields('upperlimit'), ...curveFields('realtime'), ...curveFields('linkshare'),
};
const QUEUE_PATHS: Record<string, { parents: string; fields: Record<string, Field> }> = {
  '/firewall/traffic_shaper/queue': { parents: '/firewall/traffic_shapers', fields: shaperQueueFields },
  '/firewall/traffic_shaper/limiter/queue': { parents: '/firewall/traffic_shaper/limiters', fields: limiterQueueFields },
};

const shaperCollections = (): Collection[] => [
  {
    one: '/firewall/traffic_shaper', many: '/firewall/traffic_shapers', rows: [], applyPath: '/firewall/apply',
    fields: {
      interface: needed({ fixed: true }), enabled: bool(true), scheduler: needed({ choices: ['HFSC', 'CBQ', 'FAIRQ', 'CODELQ', 'PRIQ'] }),
      bandwidth: { kind: 'number', required: true, min: 1 }, bandwidthtype: needed({ choices: ['%', 'b', 'Kb', 'Mb', 'Gb'] }),
      qlimit: num(null, { min: 1 }), tbrconfig: num(null, { min: 1 }), queue: { kind: 'object[]', init: [], readOnly: true },
    },
    validate: (row, current, rowsOf) =>
      sameAs(row, current, rowsOf('/firewall/traffic_shapers'), ['interface']) ? "Field 'interface' must be unique." : null,
  },
  {
    one: '/firewall/traffic_shaper/limiter', many: '/firewall/traffic_shaper/limiters', rows: [], applyPath: '/firewall/apply',
    fields: limiterFields,
    validate: (row, current, rowsOf) =>
      sameAs(row, current, rowsOf('/firewall/traffic_shaper/limiters'), ['name']) ? "Field 'name' must be unique." : null,
  },
  {
    one: '/openui/firewall/nat/npt/rule', many: '/openui/firewall/nat/npt/rules', rows: [], applyPath: '/firewall/apply',
    fields: {
      interface: needed(), disabled: bool(), descr: str(), src: needed(), srcmask: num(64, { min: 1, max: 128 }), srcnot: bool(),
      dsttype: str('network'), dst: str(), dstmask: num(64, { min: 1, max: 128 }), dstnot: bool(),
    },
    validate: (row) => {
      if (familyOf(String(row.src)) !== 'inet6') return 'Field `src` must be an IPv6 prefix.';
      if (row.dsttype !== 'network') return null;
      if (familyOf(String(row.dst)) !== 'inet6') return 'Field `dst` must be an IPv6 prefix.';
      return row.srcmask === row.dstmask ? null : 'The specified source prefix size must be equal to the destination prefix size.';
    },
  },
];

function collections(isAlias: (name: string) => boolean): Collection[] {
  const address = addressCheck(isAlias);
  const portRange = portCheck({ range: true }, isAlias);
  const singlePort = portCheck({ range: false }, isAlias);
  const plainPort = portCheck({ range: false, alias: false }, isAlias);
  const plainIp = (v: string) => (isIp(v) ? null : `must be a valid IP address, received \`${v}\``);
  const phase2Net = (interfaces: boolean) => (v: string) =>
    isKeywordNet(v) || (interfaces && isInterface(v)) ? null : `value \`${v}\` is invalid`;
  const phase2Bits = (when: (r: Row) => boolean): Field => ({ kind: 'number', required: true, when });

  const ipOf = (...families: Family[]) => (v: string) => {
    const family = familyOf(v);
    return family && families.includes(family) ? null : `must be a valid ${FAMILY_NAME[families[0]]} address, received \`${v}\``;
  };

  /** A field that names an object of another list, which has to exist. */
  const reference = (many: string, field: string, model: string) => (v: string) => {
    if (result.find((c) => c.many === many)!.rows.some((r) => r.refid === v)) return null;
    throw new ApiFailure(404, `Field \`${field}\` could not locate \`${model}\` object with \`refid\` set to \`${v}\``);
  };
  const host = (v: string) => (isIp(v) || isFqdn(v) ? null : `must be a valid IPv4 address, IPv6 address, FQDN, received \`${v}\``);
  const subnet4 = (v: string) => (isCidr(v) && !v.includes(':') ? null : `must be a valid subnet CIDR, received \`${v}\``);
  const originInterface = (v: string) =>
    v === 'lo0' || v.startsWith('_vip') || result.find((c) => c.many === '/interfaces')!.rows.some((r) => r.id === v)
      ? null
      : `must be one of the interfaces, received \`${v}\``;

  const openVpnCommon: Record<string, Field> = {
    vpnid: num(null, { readOnly: true }),
    description: str(),
    disable: bool(),
    dev_mode: needed({ choices: ['tun', 'tap'] }),
    protocol: needed({ choices: OPENVPN_PROTOCOLS }),
    interface: needed({ when: (r) => r.protocol !== 'UDP' && r.protocol !== 'TCP' }),
    caref: needed(),
    data_ciphers: { kind: 'string[]', required: true },
    data_ciphers_fallback: needed(),
    digest: needed(),
    remote_network: list(),
  };
  // Settings the store only has to keep.
  const loose = (fields: Record<string, Field>): Record<string, Field> =>
    Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, { ...field, loose: true }]));
  const openVpnTuning: Record<string, Field> = {
      tunnel_networkv6: str(), passtos: bool(), remote_cert_tls: bool(true), remote_networkv6: list(),
      custom_options: list(), tlsauth_keydir: str('default'), topology: str('subnet'), allow_compression: str('no'),
      ping_method: str('keepalive'), ping_action: str('ping_restart'), create_gw: str('both'),
      inactive_seconds: num(300), keepalive_interval: num(10), ping_seconds: num(10), keepalive_timeout: num(60),
      ping_action_seconds: num(60), verbosity_level: num(1), sndrcvbuf: num(null),
  };
  const openVpnServerTuning: Record<string, Field> = {
      gwredir: bool(), gwredir6: bool(), serverbridge_dhcp: bool(), serverbridge_routegateway: bool(),
      client2client: bool(), duplicate_cn: bool(), dynamic_ip: bool(), ping_push: bool(), ping_action_push: bool(),
      strictusercn: bool(), username_as_common_name: bool(), push_blockoutsidedns: bool(),
      push_register_dns: bool(), netbios_enable: bool(), local_network: list(), local_networkv6: list(),
      authmode: list(), serverbridge_interface: str(), serverbridge_dhcp_start: str(), serverbridge_dhcp_end: str(),
      dns_domain: str(), dns_server1: str(), dns_server2: str(), dns_server3: str(), dns_server4: str(),
      ntp_server1: str(), ntp_server2: str(), netbios_scope: str(), wins_server1: str(), wins_server2: str(),
      connlimit: num(null), netbios_ntype: num(0), cert_depth: num(1, { nullable: true }),
  };
  const openVpnClientTuning: Record<string, Field> = {
      auth_retry_none: bool(), route_no_pull: bool(), route_no_exec: bool(), dns_add: bool(), udp_fast_io: bool(),
      exit_notify: str('none'), use_shaper: num(null),
  };
  const phase1Tuning: Record<string, Field> = {
      startaction: str(), closeaction: str(), myid_data: optional(), peerid_data: optional(),
      ikeport: optional({ check: plainPort }), mobike: bool(), gw_duplicates: bool(), splitconn: bool(),
      prfselect_enable: bool(), rekey_time: num(25920), reauth_time: num(0), rand_time: num(2880),
      dpd_delay: num(10, { nullable: true }), dpd_maxfail: num(5, { nullable: true }),
  };
  const nextVpnId = (row: Row, rows: Row[]) => {
    row.vpnid = Math.max(0, ...rows.map((r) => Number(r.vpnid ?? 0))) + 1;
  };

  /** The filter rule of a port forward, like the model's pre_apply_create, _update and _delete. */
  const linkedRule = (event: 'create' | 'update' | 'delete', nat: Row): string | null => {
    const id = String(nat.associated_rule_id ?? '');
    if (id === '' || id === 'pass') return null;
    const rules = result.find((c) => c.many === '/firewall/rules')!;
    const existing = rules.rows.find((r) => r.associated_rule_id === id);
    if (event === 'delete') {
      rules.rows = rules.rows.filter((r) => r !== existing);
    } else {
      if (event === 'update' && !existing) return null;
      // A rule has no protocol `any`: the appliance saves the port forward, then fails here.
      if (nat.protocol === 'any') {
        throw new ApiFailure(500, `Failed to ${event} associated firewall rule for port forward rule: Field \`protocol\` is invalid.`);
      }
      const values: Row = {
        type: 'pass', disabled: nat.disabled, interface: [nat.interface], ipprotocol: nat.ipprotocol, protocol: nat.protocol,
        source: nat.source, source_port: nat.source_port, destination: nat.target, destination_port: nat.local_port,
      };
      if (existing) Object.assign(existing, values);
      else {
        const rule = buildRow(rules.fields, { ...values, descr: `Associated rule for port forward rule ${id}` }, null);
        rule.associated_rule_id = id;
        rules.onCreate?.(rule, rules.rows);
        rules.rows.push(rule);
      }
    }
    return rules.many;
  };

  const result: Collection[] = [
    {
      one: '/firewall/rule', many: '/firewall/rules', rows: [], applyPath: '/firewall/apply',
      fields: {
        type: needed({ choices: ['pass', 'block', 'reject'] }),
        interface: { kind: 'string[]', required: true },
        ipprotocol: needed({ choices: ['inet', 'inet6', 'inet46'] }),
        protocol: optional({ choices: FILTER_PROTOCOLS }),
        icmptype: list(['any'], { when: (r) => r.protocol === 'icmp' }),
        source: needed({ check: address }),
        source_port: optional({ when: hasPorts, check: portRange }),
        destination: needed({ check: address }),
        destination_port: optional({ when: hasPorts, check: portRange }),
        descr: str(),
        disabled: bool(),
        log: bool(),
        sched: optional(),
        gateway: optional(),
        floating: bool(false, { fixed: true }),
        quick: bool(false, { when: (r) => r.floating === true }),
        direction: str('any', { choices: ['any', 'in', 'out'], when: (r) => r.floating === true }),
        tracker: num(null, { readOnly: true }),
        associated_rule_id: optional({ readOnly: true }),
        statetype: str('keep state', { choices: ['keep state', 'sloppy state', 'synproxy state', 'none'] }),
        tcp_flags_any: bool(),
        tcp_flags_out_of: tcpFlags((r) => r.tcp_flags_any !== true),
        tcp_flags_set: tcpFlags((r) => r.tcp_flags_any !== true),
        tag: str(),
        dscp: optional({ empty: true }),
        dnpipe: optional(),
        pdnpipe: optional(),
        defaultqueue: optional(),
        ackqueue: optional(),
      },
      onCreate: (row, rows) => { row.tracker = 1_700_000_000 + rows.length; },
      validate: validateRule,
    },
    {
      one: '/firewall/nat/port_forward', many: '/firewall/nat/port_forwards', rows: [], applyPath: '/firewall/apply',
      fields: {
        interface: needed(),
        ipprotocol: str('inet', { choices: ['inet', 'inet6', 'inet46'] }),
        protocol: needed({ choices: FORWARD_PROTOCOLS }),
        source: needed({ check: address }),
        source_port: optional({ when: hasPorts, check: portRange }),
        destination: needed({ check: address }),
        destination_port: optional({ when: hasPorts, check: portRange }),
        target: needed({ check: address }),
        local_port: needed({ when: hasPorts, check: singlePort }),
        disabled: bool(),
        nordr: bool(),
        nosync: bool(),
        descr: str(),
        natreflection: optional({ choices: ['enable', 'disable', 'purenat'] }),
        associated_rule_id: str(),
      },
      validate: (r, _current, rowsOf) => {
        const id = String(r.associated_rule_id);
        if (['', 'new', 'pass'].includes(id) || rowsOf('/firewall/rules').some((rule) => rule.associated_rule_id === id)) return null;
        throw new ApiFailure(404, `Field \`associated_rule_id\` could not locate \`Firewall Rule\` object with \`associated_rule_id\` set to \`${id}\``);
      },
      // Only a create turns `new` into an id; a PATCH stores the word itself.
      onCreate: (row, rows) => {
        if (row.associated_rule_id === 'new') row.associated_rule_id = `nat_${Date.now().toString(16)}${rows.length}`;
      },
      linked: linkedRule,
    },
    {
      one: '/firewall/nat/outbound/mapping', many: '/firewall/nat/outbound/mappings', rows: [], applyPath: '/firewall/apply',
      fields: {
        interface: needed(),
        protocol: optional({ choices: FORWARD_PROTOCOLS.slice(1) }),
        disabled: bool(),
        nonat: bool(),
        nosync: bool(),
        source: needed({ check: address }),
        source_port: optional({ check: portRange }),
        destination: needed({ check: address }),
        destination_port: optional({ check: portRange }),
        target: str('', { when: (r) => r.nonat !== true, check: address }),
        target_subnet: num(128, { when: (r) => r.nonat !== true && typeof r.target === 'string' && (isIp(r.target) || isAlias(r.target)) }),
        static_nat_port: bool(false, { when: (r) => r.nonat !== true }),
        nat_port: str('', { when: (r) => r.nonat !== true && r.static_nat_port !== true, check: portCheck({ range: true, alias: false }, isAlias) }),
        poolopts: optional({ choices: POOL_OPTIONS, when: (r) => r.nonat !== true }),
        source_hash_key: str(`0x${'0'.repeat(32)}`, { empty: false, when: (r) => r.nonat !== true && r.poolopts === 'source-hash' }),
        descr: str(),
      },
      validate: (r) => {
        const target = String(r.target ?? '');
        if (IPV4.test(target) && Number(r.target_subnet) > 32) {
          return 'Field `target_subnet` must be 32 or less when `target` is an IPv4 address.';
        }
        return r.poolopts !== null && !isIp(target) && !isAlias(target)
          ? 'Field `poolopts` cannot be set if `target` is not an IP address or alias.'
          : null;
      },
    },
    {
      one: '/firewall/nat/one_to_one/mapping', many: '/firewall/nat/one_to_one/mappings', rows: [], applyPath: '/firewall/apply',
      fields: {
        interface: needed(),
        ipprotocol: str('inet', { choices: ['inet', 'inet6'] }),
        external: needed({ check: address }),
        source: needed({ check: address }),
        destination: needed({ check: address }),
        disabled: bool(),
        nobinat: bool(),
        natreflection: optional({ choices: ['enable', 'disable'] }),
        descr: str(),
      },
    },
    {
      one: '/firewall/virtual_ip', many: '/firewall/virtual_ips', rows: [], applyPath: '/firewall/virtual_ip/apply',
      fields: {
        mode: needed({ choices: ['ipalias', 'proxyarp', 'carp', 'other'] }),
        interface: needed(),
        type: str('single', { choices: ['single', 'network'] }),
        subnet: needed({ check: (v) => (isIp(v) ? null : `must be an IP address, received \`${v}\``) }),
        subnet_bits: num(undefined, { required: true, nullable: false }),
        descr: str(),
        noexpand: bool(),
        vhid: num(1, { when: (r) => r.mode === 'carp' }),
        advbase: num(1, { when: (r) => r.mode === 'carp' }),
        advskew: num(0, { when: (r) => r.mode === 'carp' }),
        password: needed({ when: (r) => r.mode === 'carp', secret: true }),
      },
    },
    {
      // Killing a state kills every state between its two addresses, whatever the ports.
      one: '/firewall/state', many: '/firewall/states', rows: [],
      fields: {
        interface: str(), protocol: str(), direction: str(), source: str(), destination: str(), state: str(),
        age: str(), expires_in: str(), packets_total: num(0), bytes_total: num(0),
      },
      onDelete: (row, rows) => {
        const host = (v: unknown) => String(v).split(':')[0];
        return rows.filter((r) => host(r.source) !== host(row.source) || host(r.destination) !== host(row.destination));
      },
    },
    {
      one: '/vpn/openvpn/server', many: '/vpn/openvpn/servers', rows: [], onCreate: nextVpnId,
      fields: {
        ...loose(openVpnTuning),
        ...loose(openVpnServerTuning),
        ...openVpnCommon,
        use_tls: bool(),
        tls: { kind: 'string', init: 'generated-key', when: (r) => r.use_tls === true, secret: true },
        tls_type: needed({ choices: ['auth', 'crypt'], when: (r) => r.use_tls === true }),
        mode: needed({ choices: OPENVPN_MODES }),
        certref: needed(),
        local_port: str('1194', { check: plainPort }),
        dh_length: needed(),
        ecdh_curve: needed(),
        tunnel_network: str('', { check: (v) => (isCidr(v) ? null : `must be a subnet, received \`${v}\``) }),
        maxclients: num(null),
        topology: str('subnet', { choices: ['subnet', 'net30'] }),
      },
    },
    {
      one: '/vpn/openvpn/client', many: '/vpn/openvpn/clients', rows: [], onCreate: nextVpnId,
      fields: {
        ...loose(openVpnTuning),
        ...loose(openVpnClientTuning),
        ...openVpnCommon,
        interface: needed({ when: (r) => r.protocol !== 'UDP' && r.protocol !== 'TCP', check: originInterface }),
        caref: needed({ check: reference('/system/certificate_authorities', 'caref', 'Certificate Authority') }),
        certref: optional({ check: reference('/system/certificates', 'certref', 'Certificate') }),
        mode: needed({ choices: ['p2p_tls'] }),
        server_addr: needed({ check: host }),
        server_port: needed({ check: plainPort }),
        local_port: optional({ check: plainPort }),
        proxy_addr: optional({ check: host }),
        proxy_port: optional({ check: plainPort }),
        proxy_authtype: { kind: 'string', init: 'none', choices: ['none', 'basic', 'ntlm'] },
        proxy_user: needed({ when: (r) => r.proxy_authtype !== 'none' }),
        proxy_passwd: needed({ when: (r) => r.proxy_authtype !== 'none', secret: true }),
        auth_user: optional(),
        auth_pass: optional({ when: (r) => r.auth_user !== null, secret: true }),
        // Not a secret to the package: unlike the server's, this key is in every answer. There is no `use_tls`.
        tls: optional({ check: (v) => (v.includes('OpenVPN Static key V1-----') ? null : 'must be a valid OpenVPN TLS key'), nullAsBlank: true }),
        tls_type: needed({ choices: ['auth', 'crypt'], when: (r) => r.tls !== null }),
        tlsauth_keydir: { kind: 'string', init: 'default', choices: ['default', '0', '1', '2'], when: (r) => r.tls !== null },
        tunnel_network: str('', { check: subnet4 }),
      },
    },
    {
      one: '/vpn/ipsec/phase1', many: '/vpn/ipsec/phase1s', rows: [], applyPath: '/vpn/ipsec/apply',
      fields: {
        ...loose(phase1Tuning),
        ikeid: num(null, { readOnly: true }),
        descr: str(),
        disabled: bool(),
        iketype: needed({ choices: ['ikev1', 'ikev2', 'auto'] }),
        mode: needed({ choices: ['main', 'aggressive'], when: (r) => r.iketype === 'ikev1' || r.iketype === 'auto' }),
        protocol: needed({ choices: ['inet', 'inet6', 'both'] }),
        interface: needed(),
        remote_gateway: needed(),
        authentication_method: needed({ choices: ['pre_shared_key', 'cert'] }),
        pre_shared_key: needed({ when: (r) => r.authentication_method === 'pre_shared_key', secret: true }),
        certref: needed({ when: (r) => r.authentication_method === 'cert' }),
        caref: needed({ when: (r) => r.authentication_method === 'cert' }),
        myid_type: needed(),
        peerid_type: needed(),
        lifetime: num(28800),
        nat_traversal: str('on', { choices: ['on', 'force'] }),
        nattport: optional({ check: plainPort }),
        encryption: { kind: 'object[]', required: true },
      },
      onCreate: (row, rows) => { row.ikeid = Math.max(0, ...rows.map((r) => Number(r.ikeid ?? 0))) + 1; },
    },
    {
      one: '/vpn/ipsec/phase2', many: '/vpn/ipsec/phase2s', rows: [], applyPath: '/vpn/ipsec/apply',
      fields: {
        ikeid: num(undefined, { required: true, nullable: false }),
        uniqid: optional({ readOnly: true }),
        descr: str(),
        disabled: bool(),
        mode: needed({ choices: ['tunnel', 'tunnel6', 'transport', 'vti'] }),
        protocol: str('esp', { choices: ['esp', 'ah'] }),
        encryption_algorithm_option: { kind: 'object[]', required: true, when: (r) => r.protocol !== 'ah' },
        hash_algorithm_option: { kind: 'string[]', required: true },
        localid_type: needed({ when: (r) => r.mode !== 'transport', check: phase2Net(true), nullAsBlank: 'patch' }),
        localid_address: needed({ when: (r) => isKeywordNet(r.localid_type), check: plainIp }),
        localid_netbits: phase2Bits((r) => r.localid_type === 'network'),
        natlocalid_type: optional({ when: (r) => r.mode !== 'transport' && r.mode !== 'vti', check: phase2Net(true), nullAsBlank: 'patch' }),
        natlocalid_address: needed({ when: (r) => isKeywordNet(r.natlocalid_type), check: plainIp }),
        natlocalid_netbits: phase2Bits((r) => r.natlocalid_type === 'network'),
        remoteid_type: needed({ when: (r) => r.mode !== 'transport', check: phase2Net(false), nullAsBlank: 'patch' }),
        remoteid_address: needed({ when: (r) => isKeywordNet(r.remoteid_type), check: plainIp }),
        remoteid_netbits: phase2Bits((r) => r.remoteid_type === 'network'),
        pfsgroup: num(14, { choices: PFS_GROUPS }),
        lifetime: num(3600),
        rekey_time: num(3240),
        rand_time: num(360),
        pinghost: str(),
        keepalive: bool(),
      },
      validate: (r, _current, rowsOf) => phase2Problem(r, rowsOf('/vpn/ipsec/phase1s')),
      onCreate: (row) => { row.uniqid = `p2-${String(row.ikeid)}-${Math.random().toString(16).slice(2, 8)}`; },
    },
    {
      one: '/interface', many: '/interfaces', rows: [], key: 'string', applyPath: '/interface/apply', replaces: true,
      fields: {
        if: needed(),
        enable: bool(),
        descr: str(),
        spoofmac: str(),
        mtu: num(null),
        mss: num(null),
        media: str(),
        mediaopt: str(),
        blockpriv: bool(),
        blockbogons: bool(),
        typev4: needed({ choices: ['static', 'dhcp', 'none'] }),
        ipaddr: needed({ when: (r) => r.typev4 !== 'none' }),
        subnet: num(null, { when: (r) => r.typev4 === 'static' }),
        gateway: optional({ when: (r) => r.typev4 === 'static' }),
        dhcphostname: str('', { when: onDhcp }),
        alias_address: str('', { when: onDhcp }),
        alias_subnet: num(32, { when: onDhcp, nullable: true, min: 0, max: 32 }),
        dhcprejectfrom: list([], { when: onDhcp }),
        adv_dhcp_config_advanced: bool(false, { when: onDhcp, unreadable: true }),
        adv_dhcp_pt_values: str('SavedCfg', { when: onAdvancedDhcp, empty: false, choices: ['SavedCfg'] }),
        adv_dhcp_pt_timeout: num(null, { when: onAdvancedDhcp, min: 1 }),
        adv_dhcp_pt_retry: num(null, { when: onAdvancedDhcp, min: 1 }),
        adv_dhcp_pt_select_timeout: num(null, { when: onAdvancedDhcp, min: 0 }),
        adv_dhcp_pt_reboot: num(null, { when: onAdvancedDhcp, min: 1 }),
        adv_dhcp_pt_backoff_cutoff: num(null, { when: onAdvancedDhcp, min: 1 }),
        adv_dhcp_pt_initial_interval: num(null, { when: onAdvancedDhcp, min: 1 }),
        adv_dhcp_send_options: optional({ when: onAdvancedDhcp }),
        adv_dhcp_request_options: optional({ when: onAdvancedDhcp }),
        adv_dhcp_required_options: optional({ when: onAdvancedDhcp }),
        adv_dhcp_option_modifiers: optional({ when: onAdvancedDhcp }),
        adv_dhcp_config_file_override: bool(false, { when: onDhcp, unreadable: true }),
        adv_dhcp_config_file_override_path: optional({ when: (r) => onDhcp(r) && r.adv_dhcp_config_file_override === true }),
        typev6: str('none', { choices: ['staticv6', 'dhcp6', 'slaac', '6rd', 'track6', '6to4', 'none'] }),
        ipaddrv6: needed({ when: (r) => r.typev6 !== 'none' }),
        subnetv6: num(null, { when: (r) => r.typev6 === 'staticv6' }),
        gatewayv6: optional({ when: (r) => r.typev6 === 'staticv6' }),
        ipv6usev4iface: bool(false, { when: (r) => r.typev6 === 'staticv6', unreadable: true }),
        slaacusev4iface: bool(false, { when: (r) => r.typev6 === 'slaac', unreadable: true }),
        dhcp6prefixonly: bool(false, { when: (r) => r.typev6 === 'dhcp6', unreadable: true }),
        dhcp6_ia_pd_len: str('none', { when: (r) => r.typev6 === 'dhcp6', empty: false, choices: ['none', ...Array.from({ length: 17 }, (_, i) => String(i))] }),
        track6_interface: needed({ when: (r) => r.typev6 === 'track6' }),
        track6_prefix_id_hex: str('0', { when: (r) => r.typev6 === 'track6' }),
        prefix_6rd: needed({ when: (r) => r.typev6 === '6rd' }),
        gateway_6rd: needed({ when: (r) => r.typev6 === '6rd' }),
        prefix_6rd_v4plen: num(0, { when: (r) => r.typev6 === '6rd' }),
      },
      validate: validateInterface,
      onCreate: (row, rows) => { row.id = nextInterfaceId(rows); },
      inUse: interfaceInUse,
    },
    {
      // Never written: `run` answers for it before it looks for a collection.
      one: '', many: DEVICES, rows: [], key: 'string',
      fields: { if: str(), mac: optional(), dmesg: optional(), in_use_by: optional() },
    },
    {
      // LAGGs, GRE tunnels and groups are live as soon as they are saved, so there is no apply endpoint.
      one: '/interface/lagg', many: '/interface/laggs', rows: [],
      fields: {
        laggif: optional({ readOnly: true }),
        descr: str(),
        members: { kind: 'string[]', required: true },
        proto: needed({ choices: ['lacp', 'failover', 'loadbalance', 'roundrobin', 'none'] }),
        lacptimeout: { kind: 'string', init: 'slow', choices: ['slow', 'fast'], when: (r) => r.proto === 'lacp' },
        lagghash: {
          kind: 'string', init: 'l2,l3,l4', choices: ['l2', 'l3', 'l4', 'l2,l3', 'l2,l4', 'l3,l4', 'l2,l3,l4'],
          when: (r) => r.proto === 'lacp' || r.proto === 'loadbalance',
        },
        failovermaster: { kind: 'string', init: 'auto', when: (r) => r.proto === 'failover' },
      },
      onCreate: (row, rows) => { row.laggif = nextDevice('lagg', rows.map((r) => r.laggif)); },
      validate: (row, _current, rowsOf) => validateLagg(row, rowsOf),
      inUse: assignedDevice((id) => `Cannot delete LAGG interface because it is in use by interface with ID \`${id}\`.`, 'laggif'),
    },
    {
      one: '/interface/gre', many: '/interface/gres', rows: [],
      fields: {
        if: needed(),
        greif: optional({ readOnly: true }),
        descr: str(),
        add_static_route: bool(),
        remote_addr: needed({ check: ipOf('inet', 'inet6') }),
        tunnel_local_addr: optional({ check: ipOf('inet') }),
        tunnel_remote_addr: needed({ when: (r) => r.tunnel_local_addr !== null, check: ipOf('inet') }),
        tunnel_remote_net: num(32, { min: 1, max: 32, when: (r) => r.tunnel_local_addr !== null }),
        tunnel_local_addr6: optional({ check: ipOf('inet6') }),
        tunnel_remote_addr6: needed({ when: (r) => r.tunnel_local_addr6 !== null, check: ipOf('inet6') }),
        tunnel_remote_net6: num(128, { min: 1, max: 128, when: (r) => r.tunnel_local_addr6 !== null }),
      },
      onCreate: (row, rows) => { row.greif = nextDevice('gre', rows.map((r) => r.greif)); },
      validate: validateGre,
      inUse: assignedDevice(() => 'Cannot delete GRE interface while it is in use.', 'greif'),
    },
    {
      one: '/interface/group', many: '/interface/groups', rows: [],
      fields: {
        ifname: needed({ fixed: true, check: (v) => (v.length > 15 ? 'must be 15 characters or less' : filterNameCheck(v)) }),
        members: list(),
        descr: str(),
      },
      validate: validateInterfaceGroup,
    },
    {
      one: '/routing/gateway', many: '/routing/gateways', rows: [], applyPath: '/routing/apply',
      fields: {
        name: needed({ fixed: true, check: filterNameCheck }),
        descr: str(),
        disabled: bool(),
        ipprotocol: needed({ choices: ['inet', 'inet6'] }),
        interface: needed(),
        gateway: needed({ check: (v) => (v === 'dynamic' || familyOf(v) ? null : `must be a valid IPv4 address, received \`${v}\``) }),
        monitor_disable: bool(),
        monitor: optional({
          when: (r) => r.monitor_disable !== true,
          check: (v) => (familyOf(v) ? null : `must be a valid IPv4 address, received \`${v}\``),
        }),
        action_disable: bool(),
        force_down: bool(),
        dpinger_dont_add_static_route: bool(),
        gw_down_kill_states: str('', { choices: ['none', 'down'] }),
        nonlocalgateway: bool(true),
        weight: num(1, { min: 1, max: 30 }),
        data_payload: num(1, { min: 1 }),
        latencylow: num(200, { min: 1 }),
        latencyhigh: num(500, { min: 2 }),
        losslow: num(10, { min: 1, max: 99 }),
        losshigh: num(20, { min: 2, max: 100 }),
        interval: num(500, { min: 1, max: 3600000 }),
        loss_interval: num(2000, { min: 1 }),
        time_period: num(60000, { min: 1 }),
        alert_interval: num(1000, { min: 1 }),
      },
      validate: validateGateway,
      inUse: gatewayInUse,
    },
    {
      // A gateway can be deleted while it is in a group; the API only looks at routes and rules.
      one: '/routing/gateway/group', many: '/routing/gateway/groups', rows: [], applyPath: '/routing/apply',
      fields: {
        name: needed({ fixed: true, check: filterNameCheck }),
        trigger: str('down', { empty: false, choices: ['down', 'downloss', 'downlatency', 'downlosslatency'] }),
        descr: str('', { check: (v) => (v.length > 255 ? 'must be 255 characters or less' : null) }),
        ipprotocol: str('unknown', { readOnly: true }),
        priorities: { kind: 'object[]', required: true },
      },
      validate: validateGatewayGroup,
      inUse: gatewayInUse,
    },
    {
      // The API does not refuse a second route to the same network.
      one: '/routing/static_route', many: '/routing/static_routes', rows: [], applyPath: '/routing/apply',
      fields: {
        network: needed({ check: (v) => (isAlias(v) || subnetFamilyOf(v) ? null : `must be a valid subnet CIDR, received \`${v}\``) }),
        gateway: needed(),
        descr: str(),
        disabled: bool(),
      },
      validate: (row, _current, rowsOf) => validateStaticRoute(row, rowsOf, isAlias),
    },
    {
      one: '/services/dhcp_server', many: '/services/dhcp_servers', rows: [], key: 'string', applyPath: '/services/dhcp_server/apply',
      // Made for an interface, which is also its id.
      onCreate: (row, rows) => {
        if (rows.some((r) => r.id === row.interface)) throw new ApiFailure(400, 'This interface already has a DHCP server.');
        row.id = row.interface;
      },
      fields: {
        interface: optional(),
        enable: bool(),
        range_from: str(),
        range_to: str(),
        domain: str(),
        dnsserver: list(),
        gateway: str(),
        defaultleasetime: num(7200),
        maxleasetime: num(86400),
        denyunknown: optional({ choices: ['enabled', 'class'] }),
        domainsearchlist: list(),
        mac_allow: list(),
        mac_deny: list(),
        winsserver: list(),
        ntpserver: list(),
        failover_peerip: str(),
        ignorebootp: bool(),
        staticarp: bool(),
        ignoreclientuids: bool(),
        nonak: bool(),
        disablepingcheck: bool(),
        dhcpleaseinlocaltime: bool(),
        statsgraph: bool(),
        netboot: bool(),
        nextserver: str(),
        filename: str(),
        filename32: str(),
        filename64: str(),
        filename32arm: str(),
        filename64arm: str(),
        uefihttpboot: str(),
        rootpath: str(),
      },
    },
    {
      one: '/services/dhcp_server/static_mapping', many: '/services/dhcp_server/static_mappings', rows: [], parent: true,
      sortBy: 'ipaddr', applyPath: '/services/dhcp_server/apply',
      fields: {
        mac: needed({ check: (v) => (/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(v) ? null : `must be a MAC address, received \`${v}\``) }),
        ipaddr: optional({ check: (v) => (isIp(v) ? null : `must be an IP address, received \`${v}\``) }),
        cid: optional(),
        hostname: optional(),
        descr: str(),
        domain: str(),
        domainsearchlist: list(),
        defaultleasetime: num(7200, { nullable: true }),
        maxleasetime: num(86400, { nullable: true }),
        gateway: str(),
        dnsserver: list(),
        winsserver: list(),
        ntpserver: list(),
        arp_table_static_entry: bool(),
      },
    },
    {
      one: '/services/dhcp_server/address_pool', many: '/services/dhcp_server/address_pools', rows: [], parent: true,
      applyPath: '/services/dhcp_server/apply',
      fields: {
        range_from: needed(), range_to: needed(), domain: str(), domainsearchlist: list(), mac_allow: list(),
        mac_deny: list(), defaultleasetime: num(7200), maxleasetime: num(86400), gateway: str(), dnsserver: list(),
        winsserver: list(), ntpserver: list(), ignorebootp: bool(), ignoreclientuids: bool(),
        denyunknown: optional({ choices: ['enabled', 'class'] }),
      },
    },
    {
      one: '/services/dhcp_server/custom_option', many: '/services/dhcp_server/custom_options', rows: [], parent: true,
      applyPath: '/services/dhcp_server/apply',
      fields: { number: num(null), type: needed(), value: needed() },
    },
    {
      one: '/services/dns_resolver/host_override', many: '/services/dns_resolver/host_overrides', rows: [],
      applyPath: '/services/dns_resolver/apply',
      fields: { host: str(), domain: needed(), ip: { kind: 'string[]', required: true }, descr: str(), aliases: { kind: 'object[]', init: null, nullable: true } },
    },
    {
      one: '/services/dns_resolver/domain_override', many: '/services/dns_resolver/domain_overrides', rows: [],
      applyPath: '/services/dns_resolver/apply',
      fields: { domain: needed(), ip: needed(), descr: str(), forward_tls_upstream: bool(), tls_hostname: str() },
    },
    {
      one: '/services/dns_forwarder/host_override', many: '/services/dns_forwarder/host_overrides', rows: [],
      applyPath: '/services/dns_forwarder/apply',
      fields: { host: str(), domain: needed(), ip: needed(), descr: str(), aliases: { kind: 'object[]', init: null, nullable: true } },
    },
    {
      one: '/user', many: '/users', rows: [],
      fields: {
        name: needed({ fixed: true }), password: needed({ secret: true }), descr: str(), priv: list(), disabled: bool(),
        scope: str('user', { readOnly: true }), expires: str(),
      },
      // Like the API: a group member cannot be deleted while a group still lists it.
      inUse: (row, rowsOf) =>
        rowsOf('/user/groups').some((g) => g.name !== 'all' && (g.member as string[]).includes(String(row.name)))
          ? 'Object cannot be deleted because it is referenced by another existing object.'
          : null,
    },
    {
      one: '/user/group', many: '/user/groups', rows: [], sortBy: 'name',
      fields: { name: needed({ fixed: true }), description: str(), member: list(), priv: list(), scope: str('local') },
      validate: (row, _current, rowsOf) => {
        const unknown = (row.member as string[]).find((m) => !rowsOf('/users').some((u) => u.name === m));
        return unknown ? `Field \`member\` could not locate a user named \`${unknown}\`.` : null;
      },
    },
    {
      one: '/system/certificate', many: '/system/certificates', rows: [],
      fields: {
        refid: optional({ readOnly: true }), descr: needed({ check: certificateName }), type: str('server'), caref: optional(),
        csr: optional({ readOnly: true }), crt: needed(), prv: needed({ secret: true }),
      },
      onCreate: (row, rows) => { row.refid = `cert${rows.length}`; },
    },
    {
      one: '/system/certificate_authority', many: '/system/certificate_authorities', rows: [],
      fields: {
        refid: optional({ readOnly: true }), descr: needed({ check: certificateName }), crt: needed(), prv: str('', { secret: true }),
        caref: optional(), trust: bool(), randomserial: bool(), serial: num(1, { min: 1 }),
      },
      onCreate: (row, rows) => { row.refid = `ca${rows.length}`; },
    },
    {
      one: '/system/crl', many: '/system/crls', rows: [], methods: { one: ['GET', 'POST', 'PATCH', 'DELETE'], many: ['GET', 'DELETE'] },
      fields: {
        refid: optional({ readOnly: true }), descr: needed({ check: certificateName }),
        caref: needed({ fixed: true, check: reference('/system/certificate_authorities', 'caref', 'Certificate Authority') }),
        method: needed({ fixed: true, choices: ['existing', 'internal'] }),
        lifetime: { kind: 'number', init: 730, min: 1, max: 8381, when: (r) => r.method === 'internal' },
        serial: { kind: 'number', init: 0, when: (r) => r.method === 'internal' },
        text: needed({ when: (r) => r.method === 'existing' }),
        cert: { kind: 'object[]', init: [], readOnly: true },
      },
      onCreate: (row, rows) => { row.refid = `crl${rows.length}`; },
    },
    {
      one: '/system/package', many: '/system/packages', rows: [], methods: { one: ['GET', 'POST', 'DELETE'], many: ['GET', 'DELETE'] },
      fields: {
        name: needed(), shortname: str('', { readOnly: true }), descr: str('', { readOnly: true }), installed_version: str('', { readOnly: true }),
        latest_version: optional({ readOnly: true }), update_available: bool(false, { readOnly: true }),
      },
      sortBy: 'name',
      // Installing what is installed already is accepted and does nothing.
      validate: (row, _current, rowsOf) => {
        const source = rowsOf('/system/package/available').find((p) => p.name === row.name);
        if (!source) throw new ApiFailure(404, `Field \`name\` could not locate \`Available Package\` object with \`name\` set to \`${String(row.name)}\``);
        Object.assign(row, { shortname: source.shortname, descr: source.descr, installed_version: source.version, latest_version: source.version });
        return null;
      },
      onCreate: (row, rows) => {
        const twin = rows.findIndex((r) => r.name === row.name);
        if (twin >= 0) rows.splice(twin, 1);
      },
    },
    {
      one: '/services/dns_resolver/access_list', many: '/services/dns_resolver/access_lists', rows: [],
      applyPath: '/services/dns_resolver/apply',
      fields: {
        name: needed(),
        action: needed({ choices: ['allow', 'deny', 'refuse', 'allow snoop', 'deny nonlocal', 'refuse nonlocal'] }),
        description: str(),
        networks: { kind: 'object[]', required: true },
      },
    },
    {
      one: '/services/service_watchdog', many: '/services/service_watchdogs', rows: [],
      fields: { name: needed(), description: str('', { readOnly: true }), notify: bool(), enabled: bool(true, { readOnly: true }) },
      validate: (row, current, rowsOf) =>
        rowsOf('/services/service_watchdogs').some((r) => r !== current && r.name === row.name)
          ? 'Field `name` must be unique.'
          : null,
    },
    {
      one: '/diagnostics/arp_table/entry', many: '/diagnostics/arp_table', rows: [], methods: { one: ['GET', 'DELETE'], many: ['GET', 'DELETE'] },
      fields: { ip_address: str(), mac_address: str(), hostname: str(), interface: str(), type: str(), expires: optional() },
    },
    {
      one: '', many: '/diagnostics/tables', rows: [], key: 'string', methods: { one: [], many: ['GET'] },
      fields: { name: needed(), entries: list() },
    },
    {
      one: '', many: '/system/package/available', rows: [], methods: { one: [], many: ['GET'] },
      fields: { name: needed(), shortname: str(), descr: str(), version: str(), installed: bool(), deps: list() },
    },
  ];
  return result;
}

interface Singleton {
  fields: Record<string, Field>;
  row: Row;
  /** What a GET answers, when that is not the stored row (write-only values). */
  read?: (row: Row) => Row;
  /** The row a PATCH stores, when it keeps something that was not sent. */
  write?: (next: Row, current: Row) => Row;
}

/** A settings object whose fields take any value of the type of their start value. */
const settingsOf = (row: Row, more: Pick<Singleton, 'read' | 'write'> = {}, objects: string[] = []): Singleton => ({
  fields: Object.fromEntries(Object.entries(row).map(([name, value]): [string, Field] => [name, {
    kind: objects.includes(name) ? 'object[]' : Array.isArray(value) ? 'string[]' : (typeof value as Kind),
    empty: true,
  }])),
  row,
  ...more,
});

const without = (row: Row, names: string[]): Row => Object.fromEntries(Object.entries(row).filter(([name]) => !names.includes(name)));

/** An empty write-only value keeps the stored one, and `has_<name>` says whether there is one. */
const keepSecrets = (names: string[]): Pick<Singleton, 'read' | 'write'> => ({
  read: (row) => without(row, names),
  write: (next, current) => {
    for (const name of names) {
      if (next[name] === '') next[name] = current[name];
      next[`has_${name}`] = next[name] !== '';
    }
    return next;
  },
});

const PPPOE_SECRETS = ['radius_secret', 'radius2_secret'];

/** Services > PPPoE Server: new entries get an id, stored secrets stay, and none of them is ever answered. */
const pppoeServers: Pick<Singleton, 'read' | 'write'> = {
  read: (row) => ({
    servers: (row.servers as Row[]).map((server) => ({
      ...without(server, PPPOE_SECRETS),
      users: (server.users as Row[]).map((user) => without(user, ['password'])),
    })),
  }),
  write: (next, current) => {
    const stored = current.servers as Row[];
    let last = Math.max(0, ...stored.map((s) => Number(s.pppoeid)));
    const servers = (next.servers as Row[]).map((server) => {
      const before = stored.find((s) => s.pppoeid === server.pppoeid);
      const result: Row = { ...server, pppoeid: server.pppoeid || ++last };
      for (const name of PPPOE_SECRETS) {
        result[name] = server[name] || before?.[name] || '';
        result[`has_${name}`] = result[name] !== '';
      }
      result.users = (server.users as Row[]).map((user) => {
        const password = user.password || (before?.users as Row[] | undefined)?.find((u) => u.username === user.username)?.password;
        if (!password) throw new ApiFailure(400, 'Every new user needs a password.');
        return { ...user, password };
      });
      return result;
    });
    return { servers };
  },
};

/** The companion endpoints of the services the REST API lacks (`companion/`), with a new firewall's values. */
const companionServices = (): Record<string, Singleton> => ({
  '/openui/services/snmp': settingsOf({
    enable: false, pollport: '161', syslocation: '', syscontact: '', rocommunity: 'public', has_rocommunity: true,
    trapenable: false, trapserver: '', trapserverport: '162', trapstring: '', has_trapstring: false,
    mibii: true, netgraph: true, pf: true, hostres: true, bridge: true, ucd: true, regex: true,
    ipprotocol: 'inet', bindip: [], bind_choices: [{ value: 'lan', label: 'LAN' }, { value: 'wan', label: 'WAN' }, { value: 'lo0', label: 'Localhost' }],
  }, keepSecrets(['rocommunity', 'trapstring']), ['bind_choices']),
  '/openui/services/upnp': settingsOf({
    enable: false, enable_upnp: false, enable_natpmp: false, enable_stun: false, logpackets: false, sysuptime: false,
    permdefault: false, ext_iface: 'wan', stun_host: '', stun_port: '', overridewanip: '', download: '', upload: '',
    upnpqueue: '', presentationurl: '', modelnumber: '', iface_array: ['lan'], rules: [],
  }),
  '/openui/services/igmpproxy': settingsOf({ enable: false, verbose: false, entries: [] }, {}, ['entries']),
  '/openui/services/ntp/time_servers': settingsOf(
    { servers: [{ server: '2.pfsense.pool.ntp.org', type: 'pool', prefer: false, noselect: false }] }, {}, ['servers'],
  ),
  '/openui/services/ntp/acls': settingsOf(
    { kod: true, nomodify: true, noquery: false, noserve: false, nopeer: true, notrap: true, networks: [] }, {}, ['networks'],
  ),
  '/openui/services/ntp/gps': settingsOf({
    type: 'Default', prefer: true, port: '', speed: '', nmea: '0', fudge1: '', fudge2: '', stratum: '', refid: '',
    gpsminpoll: '', gpsmaxpoll: '', initcmd: '', noselect: false, flag1: false, flag2: false, flag3: false, flag4: false,
    subsec: false, extstatus: false, processpgrmf: false, autobaudinit: false, autocorrect_initcmd: false, ports: ['cuau0'],
  }),
  '/openui/services/ntp/pps': settingsOf({
    port: '', fudge1: '', stratum: '', refid: '', ppsminpoll: '', ppsmaxpoll: '', noselect: false, flag2: false,
    flag3: false, flag4: false, ports: ['cuau0'],
  }),
  '/openui/services/pppoe': settingsOf({ servers: [] }, pppoeServers, ['servers']),
});

const singletons = (): Record<string, Singleton> => ({
  ...companionServices(),
  '/firewall/nat/outbound/mode': {
    fields: { mode: needed({ choices: ['automatic', 'hybrid', 'advanced', 'disabled'] }) },
    row: { mode: 'automatic' },
  },
  '/services/dhcp_relay': {
    fields: {
      enable: bool(),
      interface: { kind: 'string[]', init: [] },
      agentoption: bool(),
      carpstatusvip: str('none'),
      server: { kind: 'string[]', init: [] },
    },
    row: { enable: false, interface: [], agentoption: false, carpstatusvip: 'none', server: [] },
  },
  '/services/ssh': {
    fields: {
      enable: bool(),
      port: str('22', { check: portCheck({ range: false, alias: false }, () => false) }),
      sshdkeyonly: optional({ choices: ['enabled', 'both'] }),
      sshdagentforwarding: bool(),
    },
    row: { enable: true, port: '22', sshdkeyonly: null, sshdagentforwarding: false },
  },
  '/services/dns_resolver/settings': {
    fields: {
      enable: bool(true),
      port: str('53', { check: portCheck({ range: false, alias: false }, () => false) }),
      active_interface: list(['all']),
      outgoing_interface: list(['all']),
      strictout: bool(),
      dnssec: bool(true),
      forwarding: bool(),
      regdhcp: bool(),
      regdhcpstatic: bool(),
      regovpnclients: bool(),
      enablessl: bool(),
      sslcertref: str('', { empty: true }),
      tlsport: str('853', { empty: true }),
      system_domain_local_zone_type: str('transparent'),
    },
    row: {
      enable: true, port: '53', active_interface: ['all'], outgoing_interface: ['all'], strictout: false, dnssec: true,
      forwarding: false, regdhcp: false, regdhcpstatic: false, regovpnclients: false, enablessl: false, sslcertref: '',
      tlsport: '853', system_domain_local_zone_type: 'transparent',
    },
  },
  // Ours (companion/): Services > DNS Forwarder.
  '/openui/dns_forwarder': {
    fields: {
      enable: bool(), regdhcp: bool(), regdhcpstatic: bool(), dhcpfirst: bool(), no_system_dns: bool(),
      strict_order: bool(), domain_needed: bool(), no_private_reverse: bool(), strictbind: bool(),
      port: str('', { empty: true }), interface: list(), custom_options: str('', { empty: true }),
      dhcp_registration: { kind: 'boolean', init: true, readOnly: true },
      available_interfaces: { kind: 'string[]', init: [], readOnly: true },
    },
    row: {
      enable: false, regdhcp: false, regdhcpstatic: false, dhcpfirst: false, no_system_dns: false, strict_order: false,
      domain_needed: false, no_private_reverse: false, strictbind: false, port: '', interface: [], custom_options: '',
      dhcp_registration: true, available_interfaces: ['wan|WAN', 'lan|LAN', 'lo0|Localhost'],
    },
  },
  '/system/dns': {
    fields: {
      dnsserver: list(),
      dnsallowoverride: bool(true),
      dnslocalhost: optional({ choices: ['local', 'remote'] }),
    },
    row: { dnsserver: ['1.1.1.1', '8.8.8.8'], dnsallowoverride: true, dnslocalhost: null },
  },
});

/** Checks the sent fields and returns the new row, or throws a 400. `current` is null on create. */
function buildRow(fields: Record<string, Field>, input: Row, current: Row | null): Row {
  const row: Row = {};
  for (const [name, field] of Object.entries(fields)) {
    const sent = !field.readOnly && input[name] !== undefined;
    if (field.loose && !sent && current?.[name] === undefined) continue;
    const value = sent ? input[name] : current && !field.unreadable ? current[name] : field.init;
    if (sent) {
      if (current && field.fixed && JSON.stringify(value) !== JSON.stringify(current[name])) {
        throw new ApiFailure(400, `Field \`${name}\` cannot be changed after creation.`);
      }
      if (value === null) {
        if (!field.nullable) throw new ApiFailure(400, `Field \`${name}\` cannot be null.`);
      } else if (!kindOk(value, field.kind)) {
        throw new ApiFailure(400, `Field \`${name}\` must be of type \`${field.kind}\`, received \`${Array.isArray(value) ? 'array' : typeof value}\`.`);
      } else if (value === '' && !field.empty) {
        throw new ApiFailure(400, `Field \`${name}\` cannot be empty.`);
      } else if (field.choices && value !== '' && !field.choices.includes(String(value))) {
        throw new ApiFailure(400, `Field \`${name}\` must be one of [${field.choices.join(', ')}], received \`${String(value)}\`.`);
      } else if (field.min !== undefined && Number(value) < field.min) {
        throw new ApiFailure(400, `Field \`${name}\` must be greater than or equal to \`${field.min}\`.`);
      } else if (field.max !== undefined && Number(value) > field.max) {
        throw new ApiFailure(400, `Field \`${name}\` must be less than or equal to \`${field.max}\`.`);
      }
    }
    row[name] = value ?? null;
  }
  for (const [name, field] of Object.entries(fields)) {
    if (field.when && !field.when(row)) {
      row[name] = null;
      continue;
    }
    // The whole object is checked again on a PATCH, also the values that were not sent.
    if (row[name] === '' && !field.empty) throw new ApiFailure(400, `Field \`${name}\` cannot be empty.`);
    if (row[name] === null) {
      if (field.required) throw new ApiFailure(400, `Field \`${name}\` is required.`);
      if (!field.nullable) row[name] = field.init ?? null;
      continue;
    }
    const value = row[name];
    if (!field.check || input[name] === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      const problem = typeof item === 'string' && item !== '' ? field.check(item, row) : null;
      if (problem) throw new ApiFailure(400, `Field \`${name}\` ${problem}.`);
    }
  }
  for (const [name, field] of Object.entries(fields)) {
    if (row[name] === null && (field.nullAsBlank === true || (field.nullAsBlank === 'patch' && current))) row[name] = '';
  }
  return row;
}

export interface RestStoreOptions {
  /** Names a rule may use as an address or a port. */
  aliasNames?: () => string[];
}

/** The diagnostics endpoints of `companion/`, with made-up results. */
function demoDiagnostics() {
  const capture = { running: false, has: false };
  const need = (ok: boolean, message: string) => {
    if (!ok) throw new ApiFailure(400, message);
  };
  const host = (input: Row) => {
    const value = String(input.host ?? '').trim();
    need(/^[A-Za-z0-9_][A-Za-z0-9_.:%-]*$|^::/.test(value), 'Host must be a valid hostname or IP address.');
    return value;
  };

  return {
    demoCapture(input: Row): Row {
      const action = String(input.action);
      if (action === 'start') {
        need(['em0', 'em1'].includes(String(input.interface)), 'No valid interface selected.');
        need(!capture.running, 'A capture is already running.');
        capture.running = capture.has = true;
      } else if (action === 'stop') {
        capture.running = false;
      } else if (action === 'clear') {
        need(!capture.running, 'Stop the capture first.');
        capture.has = false;
      } else if (action === 'view') {
        need(capture.has, 'There is no capture to show.');
      } else if (action === 'download') {
        need(capture.has && !capture.running, 'There is no finished capture to download.');
      }
      return {
        running: capture.running,
        command: capture.running ? '/usr/sbin/tcpdump -ni em0 -U -w -' : '',
        interfaces: JSON.stringify([{ value: 'em0', label: 'WAN (em0)' }, { value: 'em1', label: 'LAN (em1)' }]),
        has_capture: capture.has,
        started: capture.has ? 1_798_000_000 : 0,
        stopped: capture.has ? 1_798_000_030 : 0,
        size: capture.has ? 4096 : 0,
        output: action === 'view' ? '14:05:01.000000 IP 192.168.1.20.52114 > 1.1.1.1.53: UDP, length 40' : '',
        truncated: false,
        filename: action === 'download' ? 'packetcapture-em0-demo.pcap' : null,
        content: action === 'download' ? btoa('demo capture') : null,
      };
    },
    demoNetworkTool(input: Row): Row {
      if (input.tool === 'sources') {
        return { success: true, output: JSON.stringify([{ value: 'wan', label: 'WAN' }, { value: 'lan', label: 'LAN' }]) };
      }
      const target = host(input);
      if (input.tool === 'traceroute') {
        return { success: true, output: `traceroute to ${target}, ${String(input.ttl)} hops max\n 1  192.0.2.1  0.512 ms` };
      }
      if (input.tool === 'dns') {
        return {
          success: true,
          output: JSON.stringify({ records: [{ type: 'A', data: '192.0.2.10' }], servers: [{ server: '127.0.0.1', time: '3 msec' }] }),
        };
      }
      need(Number(input.port) >= 1 && Number(input.port) <= 65535, 'Please enter a valid port number.');
      const open = Number(input.port) !== 23;
      return { success: open, output: open ? '' : 'nc: connect failed: Connection refused' };
    },
    demoReport(input: Row): Row {
      if (input.report === 'sockets') {
        const table = 'USER COMMAND PID FD PROTO LOCAL ADDRESS FOREIGN ADDRESS\nroot nginx 812 6 tcp4 *:443 *:*';
        return { output: JSON.stringify({ ipv4: table, ipv6: table.replace('tcp4', 'tcp6') }) };
      }
      if (input.report === 'states') {
        const row = {
          ip: '192.168.1.20', states: 3,
          protocols: [{ protocol: 'tcp', states: 3, source_ports: 3, destination_ports: 1, top_source_ports: '52114: 1', top_destination_ports: '443: 3' }],
        };
        return { output: JSON.stringify({ source: [row], destination: [], total: [row], pair: [] }) };
      }
      if (input.report === 'activity') return { output: 'last pid: 812;  load averages:  0.10, 0.12, 0.09' };
      if (input.smart_action === 'drives') return { output: JSON.stringify(['ada0']) };
      need(input.device === 'ada0', 'Unknown drive.');
      return { output: 'SMART overall-health self-assessment test result: PASSED' };
    },
  };
}

export function createRestStore({ aliasNames = () => [] }: RestStoreOptions = {}) {
  const all = [...collections((name) => aliasNames().includes(name)), ...shaperCollections()];
  const { demoCapture, demoNetworkTool, demoReport } = demoDiagnostics();
  const single = singletons();
  const pending = new Set<string>();
  const applyPaths = new Set(all.map((c) => c.applyPath).filter((p): p is string => p !== undefined));

  const rowsOf = (manyPath: string): Row[] => all.find((c) => c.many === manyPath)?.rows ?? [];

  const reindex = (c: Collection) => {
    if (c.sortBy) c.rows.sort((a, b) => String(a[c.sortBy!] ?? '').localeCompare(String(b[c.sortBy!] ?? ''), undefined, { numeric: true }));
    if (c.key === 'string') return;
    if (c.parent) {
      const next: Record<string, number> = {};
      for (const row of c.rows) {
        const parent = String(row.parent_id);
        row.id = next[parent] ?? 0;
        next[parent] = Number(row.id) + 1;
      }
    } else {
      c.rows.forEach((row, i) => { row.id = i; });
    }
  };

  const unknownTo = (c: Collection, name: string) => c.replaces === true && name !== 'id' && !(name in c.fields);

  const visible = (c: Collection, row: Row): Row =>
    Object.fromEntries(Object.entries(row).filter(([name]) => !c.fields[name]?.secret && !unknownTo(c, name)));

  /** The answer to a GET; the answer to a write holds the values just written. */
  const readable = (c: Collection, row: Row): Row =>
    Object.fromEntries(Object.entries(visible(c, row)).map(([name, value]) => [name, c.fields[name]?.unreadable ? null : value]));

  const find = (c: Collection, params: Row): Row => {
    if (params.id === undefined || params.id === null || params.id === '') throw new ApiFailure(400, 'Field `id` is required.');
    if (c.parent && params.parent_id === undefined) throw new ApiFailure(400, 'Field `parent_id` is required.');
    const row = c.rows.find(
      (r) => String(r.id) === String(params.id) && (!c.parent || String(r.parent_id) === String(params.parent_id)),
    );
    if (!row) throw new ApiFailure(404, `Object with ID \`${String(params.id)}\` does not exist.`);
    return row;
  };

  const changed = (c: Collection) => {
    reindex(c);
    if (c.applyPath) pending.add(c.applyPath);
  };

  const link = (c: Collection, event: 'create' | 'update' | 'delete', row: Row) => {
    if (!c.linked) return;
    // The object is saved even when the linked one then fails.
    reindex(c);
    const many = c.linked(event, row);
    if (many) reindex(all.find((x) => x.many === many)!);
  };

  const create = (c: Collection, input: Row): Row => {
    if (c.parent && input.parent_id === undefined) throw new ApiFailure(400, 'Field `parent_id` is required.');
    const row = buildRow(c.fields, input, null);
    const problem = c.validate?.(row, null, rowsOf);
    if (problem) throw new ApiFailure(400, problem);
    if (c.parent) row.parent_id = input.parent_id;
    if (c.key === 'string') row.id = input.id ?? `opt${c.rows.length}`;
    c.onCreate?.(row, c.rows);
    if (typeof input.placement === 'number') c.rows.splice(input.placement, 0, row);
    else c.rows.push(row);
    link(c, 'create', row);
    return row;
  };

  const update = (c: Collection, input: Row): Row => {
    const row = find(c, input);
    const next = buildRow(c.fields, input, row);
    const problem = c.validate?.(next, row, rowsOf);
    if (problem) throw new ApiFailure(400, problem);
    // Keep what the model does not know about (`id`, `parent_id`, live values such as `status`), unless it replaces.
    for (const name of Object.keys(row)) if (unknownTo(c, name)) delete row[name];
    Object.assign(row, next);
    if (typeof input.placement === 'number') {
      c.rows.splice(c.rows.indexOf(row), 1);
      c.rows.splice(input.placement, 0, row);
    }
    link(c, 'update', row);
    return row;
  };

  const remove = (c: Collection, row: Row) => {
    const problem = c.inUse?.(row, rowsOf);
    if (problem) throw new ApiFailure(409, problem);
    c.rows = c.onDelete ? c.onDelete(row, c.rows) : c.rows.filter((r) => r !== row);
    link(c, 'delete', row);
  };

  const allow = (path: string, method: string, methods?: readonly string[]) => {
    if (methods && !methods.includes(method)) {
      throw new ApiFailure(405, `Resource at /api/v2${path} does not support the requested HTTP method '${method}'`);
    }
  };

  const createSigningRequest = (input: Row): Row => {
    const row = buildRow(signingRequestFields, input, null);
    const certificates = all.find((c) => c.many === '/system/certificates')!;
    const stored: Row = {
      refid: `csr${certificates.rows.length}`, descr: row.descr, type: row.type, caref: null, csr: SAMPLE_REQUEST, crt: '', prv: 'kept on the firewall',
    };
    certificates.rows.push(stored);
    reindex(certificates);
    return { ...row, id: stored.id, refid: stored.refid, csr: stored.csr };
  };

  const byRef = (many: string, refid: unknown, label: string): Row => {
    const row = rowsOf(many).find((r) => r.refid === refid);
    if (!row) throw new ApiFailure(400, `Field \`${label}\` could not locate an object with \`refid\` set to \`${String(refid)}\``);
    return row;
  };
  const need = (input: Row, names: string[]) => {
    const missing = names.find((name) => input[name] === undefined || input[name] === null || input[name] === '');
    if (missing) throw new ApiFailure(400, `Field \`${missing}\` is required.`);
  };
  const append = (many: string, prefix: string, values: Row): Row => {
    const c = all.find((x) => x.many === many)!;
    const stored: Row = { ...values, refid: `${prefix}${Date.now().toString(16)}${c.rows.length}` };
    c.rows.push(stored);
    reindex(c);
    return stored;
  };
  const generated = () => ({ crt: SAMPLE_CERTIFICATE, prv: 'kept on the firewall' });
  const keyFields = ['descr', 'keytype', 'digest_alg', 'dn_commonname'];

  /** Endpoints that do something once. The certificate ones can do no real cryptography here. */
  const actions: Record<string, (input: Row) => Row> = {
    '/openui/certificate/complete': (input) => {
      need(input, ['certref', 'crt']);
      const certificate = byRef('/system/certificates', input.certref, 'certref');
      if (!certificate.csr || certificate.crt) throw new ApiFailure(409, 'This certificate is not waiting for a signature.');
      if (!String(input.crt).trim().startsWith('-----BEGIN CERTIFICATE-----')) throw new ApiFailure(400, 'Field `crt` is not a PEM certificate.');
      Object.assign(certificate, { crt: input.crt, csr: null });
      return { certref: input.certref };
    },
    '/openui/certificate/revocation_list': (input) => {
      need(input, ['crlref', 'text']);
      const list = byRef('/system/crls', input.crlref, 'crlref');
      if (list.method === 'internal') throw new ApiFailure(409, 'The firewall writes this list itself.');
      if (!String(input.text).trim().startsWith('-----BEGIN X509 CRL-----')) throw new ApiFailure(400, 'Field `text` is not a PEM revocation list.');
      list.text = input.text;
      return { crlref: input.crlref };
    },
    '/openui/diagnostics/packet_capture': (input) => demoCapture(input),
    '/openui/diagnostics/network': (input) => demoNetworkTool(input),
    '/openui/diagnostics/report': (input) => demoReport(input),
    '/openui/routing/gateway_group': (input) => {
      need(input, ['name', 'trigger', 'members']);
      const groups = all.find((c) => c.many === '/routing/gateway/groups')!;
      const priorities = (input.members as string[]).map((member) => {
        const [gateway, tier, virtual_ip] = member.split('|');
        return { gateway, tier: Number(tier), virtual_ip };
      });
      const current = groups.rows.find((g) => g.name === input.name);
      const values = { name: input.name, trigger: input.trigger, descr: input.descr ?? '', priorities };
      if (current) Object.assign(current, values);
      else groups.rows.push({ ...values, ipprotocol: 'inet' });
      reindex(groups);
      pending.add('/routing/apply');
      return { ...input };
    },
    '/openui/config/backup': (input) => ({
      filename: `${input.area ? `${input.area}-` : ''}config-demo.xml`,
      content: btoa(input.area ? `<${input.area}></${input.area}>` : '<pfsense></pfsense>'),
    }),
    '/openui/config/restore': (input) => {
      need(input, ['content']);
      const tag = String(input.area || 'pfsense');
      if (!String(input.content).includes(`<${tag}>`)) throw new ApiFailure(400, `A <${tag}> tag could not be located.`);
      return { rebooting: !input.area };
    },
    '/services/wake_on_lan/send': (input) => {
      need(input, ['interface', 'mac_addr']);
      if (!/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(String(input.mac_addr))) {
        throw new ApiFailure(400, 'Field `mac_addr` must be a valid MAC address.');
      }
      return { ...input };
    },
    '/system/certificate_authority/generate': (input) => {
      need(input, input.is_intermediate ? [...keyFields, 'caref'] : keyFields);
      if (input.is_intermediate) byRef('/system/certificate_authorities', input.caref, 'caref');
      // Like the API, which passes empty name fields to OpenSSL.
      if (['dn_country', 'dn_state', 'dn_city', 'dn_organization', 'dn_organizationalunit'].some((name) => !input[name])) {
        throw new ApiFailure(500, 'Failed to generate the certificate authority for unknown reason.');
      }
      return append('/system/certificate_authorities', 'ca', {
        descr: input.descr, caref: input.is_intermediate ? input.caref : null, trust: input.trust === true,
        randomserial: input.randomserial === true, serial: 1, ...generated(),
      });
    },
    '/system/certificate/generate': (input) => {
      need(input, [...keyFields, 'caref']);
      byRef('/system/certificate_authorities', input.caref, 'caref');
      return append('/system/certificates', 'cert', { descr: input.descr, caref: input.caref, type: input.type ?? 'user', csr: null, ...generated() });
    },
    '/system/certificate/signing_request/sign': (input) => {
      need(input, ['descr', 'caref', 'csr', 'digest_alg']);
      byRef('/system/certificate_authorities', input.caref, 'caref');
      return append('/system/certificates', 'cert', {
        descr: input.descr, caref: input.caref, type: input.type ?? 'user', csr: null, crt: SAMPLE_CERTIFICATE, prv: '',
      });
    },
    '/system/certificate_authority/renew': (input) => {
      need(input, ['caref']);
      byRef('/system/certificate_authorities', input.caref, 'caref');
      return { ...input };
    },
    '/system/certificate/renew': (input) => {
      need(input, ['certref']);
      byRef('/system/certificates', input.certref, 'certref');
      return { ...input };
    },
    '/system/certificate/pkcs12/export': (input) => {
      need(input, ['certref']);
      byRef('/system/certificates', input.certref, 'certref');
      return { filename: `${String(input.certref)}.p12`, binary_data: 'demo' };
    },
  };

  /** Entries live inside their revocation list and are numbered per list. */
  const revoked = (method: string, input: Row): Row => {
    const lists = all.find((c) => c.many === '/system/crls')!;
    const list = find(lists, { id: input.parent_id });
    if (list.method !== 'internal') throw new ApiFailure(406, "This CRL can't revoke certificates because it's an external CRL.");
    const entries = (list.cert ?? []) as Row[];
    let entry: Row;
    if (method === 'POST') {
      need(input, ['certref']);
      const certificate = byRef('/system/certificates', input.certref, 'certref');
      entry = { certref: certificate.refid, serial: null, reason: input.reason ?? 0, revoke_time: Math.floor(Date.now() / 1000) };
      list.cert = [...entries, entry];
    } else {
      const found = entries.find((e) => String(e.id) === String(input.id));
      if (!found) throw new ApiFailure(404, `Object with ID \`${String(input.id)}\` does not exist.`);
      entry = found;
      list.cert = entries.filter((e) => e !== found);
    }
    (list.cert as Row[]).forEach((e, i) => { e.id = i; e.parent_id = list.id; });
    return entry;
  };

  /** Queues live inside their shaper or limiter and are numbered per parent. */
  const childQueue = (method: string, path: string, input: Row): Row => {
    const { parents, fields } = QUEUE_PATHS[path];
    const owner = all.find((c) => c.many === parents)!;
    const parent = find(owner, { id: input.parent_id });
    const queues = (parent.queue ?? []) as Row[];
    const current = method === 'POST' ? null : queues.find((q) => String(q.id) === String(input.id));
    if (current === undefined) throw new ApiFailure(404, `Object with ID \`${String(input.id)}\` does not exist.`);
    let row = current;
    if (method === 'DELETE') parent.queue = queues.filter((q) => q !== current);
    else {
      row = buildRow(fields, input, current);
      if (sameAs(row, current, queues, ['name'])) throw new ApiFailure(400, "Field 'name' must be unique.");
      parent.queue = current ? queues.map((q) => (q === current ? row! : q)) : [...queues, row];
    }
    (parent.queue as Row[]).forEach((q, i) => { q.id = i; });
    changed(owner);
    return row!;
  };

  /** Made up counters that grow with time, so rates show. */
  const queueStatus = (): Row[] => {
    const tick = Math.floor(Date.now() / 100);
    return rowsOf('/firewall/traffic_shapers').flatMap((shaper) => {
      const queues = (shaper.queue ?? []) as Row[];
      return [{ name: shaper.interface, parent: null }, ...queues.map((q) => ({ name: q.name, parent: shaper.interface }))].map(
        (q, i) => ({
          interface: shaper.interface, ...q, packets: tick * (i + 1), bytes: tick * 900 * (i + 1), dropped: 0,
          queue_length: 0, queue_limit: 50, borrows: 0, suspends: 0,
        }),
      );
    }).map((row, id) => ({ id, ...row }));
  };

  let dhcpBackend = 'isc';
  const defaultGateway: Row = { defaultgw4: '', defaultgw6: '' };

  /** Endpoints that are not plain lists: default gateway, DHCP backend, host override aliases and pf tables. */
  const gapEndpoint = (method: string, path: string, params: Row): { status: number; data: unknown } | null => {
    const ok = (data: unknown) => ({ status: 200, data });

    if (path === '/routing/gateway/default' || path === '/openui/routing/default_gateway') {
      const own = path.startsWith('/openui');
      allow(path, method, own ? ['GET', 'POST'] : ['GET', 'PATCH']);
      // The demo's IPv6 gateway comes from DHCPv6, so it is not in the configuration.
      const dynamic = ['WAN_GWv6|inet6'];
      if (method !== 'GET') {
        const names = [...rowsOf('/routing/gateways'), ...rowsOf('/routing/gateway/groups')].map((r) => r.name);
        if (own) names.push('WAN_GWv6');
        for (const field of ['defaultgw4', 'defaultgw6']) {
          const value = params[field];
          if (value === undefined) continue;
          if (value !== '' && value !== '-' && !names.includes(value)) {
            throw new ApiFailure(400, `Field \`${field}\` could not locate a gateway named \`${String(value)}\`.`);
          }
          defaultGateway[field] = value;
        }
        pending.add('/routing/apply');
      }
      return ok(own ? { ...defaultGateway, dynamic } : { ...defaultGateway });
    }

    if (path === '/services/dhcp_server/backend' || path === '/openui/dhcp/backend') {
      allow(path, method, path.startsWith('/openui') ? ['GET'] : ['PATCH']);
      if (method === 'PATCH') {
        if (params.dhcpbackend !== 'isc' && params.dhcpbackend !== 'kea') {
          throw new ApiFailure(400, 'Field `dhcpbackend` must be one of [isc, kea].');
        }
        dhcpBackend = params.dhcpbackend;
      }
      return ok({ dhcpbackend: dhcpBackend });
    }

    const owner = /^\/services\/(dns_resolver|dns_forwarder)\/host_override\/alias$/.exec(path)?.[1];
    if (owner) {
      allow(path, method, ['POST', 'PATCH', 'DELETE']);
      const overrides = all.find((c) => c.many === `/services/${owner}/host_overrides`)!;
      const override = find(overrides, { id: params.parent_id });
      const aliases = [...((override.aliases ?? []) as Row[])];
      const { parent_id: _parent, id, ...values } = params;
      const index = Number(id);
      if (method !== 'POST' && !aliases[index]) throw new ApiFailure(404, `Object with ID \`${String(id)}\` does not exist.`);
      if (method !== 'DELETE') {
        const next = { ...(method === 'PATCH' ? aliases[index] : {}), ...values };
        if (!next.domain) throw new ApiFailure(400, 'Field `domain` is required.');
        if (method === 'POST') aliases.push(next);
        else aliases[index] = next;
      }
      const [removed] = method === 'DELETE' ? aliases.splice(index, 1) : [];
      override.aliases = aliases.map((a, i) => ({ ...a, id: i, parent_id: override.id }));
      pending.add(`/services/${owner}/apply`);
      return ok(removed ?? values);
    }

    const tables = () => all.find((c) => c.many === '/diagnostics/tables')!;
    if (path === '/diagnostics/table') {
      allow(path, method, ['GET', 'DELETE']);
      const table = find(tables(), params);
      if (method === 'DELETE') table.entries = [];
      return ok({ ...table });
    }
    if (path === '/openui/diagnostics/table_entry') {
      allow(path, method, ['POST']);
      const table = find(tables(), { id: params.table });
      table.entries = (table.entries as string[]).filter((e) => e !== params.address);
      return ok({ ...params });
    }
    return null;
  };

  const matches = (row: Row, filters: Row) =>
    Object.entries(filters).every(([key, value]) => {
      const [name, op] = key.split('__');
      if (!(name in row)) return true;
      const actual = String(row[name]);
      return op === 'contains' ? actual.includes(String(value)) : actual === String(value);
    });

  const dynamicDns = createDynamicDns((message) => new ApiFailure(400, message));
  const recovery = createRecovery((status, message) => new ApiFailure(status, message));
  const dhcp6 = createDhcp6Demo();
  const bindRadius = createBindRadius((status, message) => new ApiFailure(status, message));
  const acmeHaproxy = createAcmeHaproxy(
    (status, message) => new ApiFailure(status, message),
    () => rowsOf('/system/packages').map((r) => String(r.name)),
  );

  const run = (method: string, path: string, input: unknown): { status: number; data: unknown } | null => {
    const params = (input ?? {}) as Row;

    if (path === DYNAMIC_DNS_PATH) return { status: 200, data: dynamicDns(method, params) };
    const recovered = recovery(method, path, params);
    if (recovered !== undefined) return { status: 200, data: recovered };
    const packaged = bindRadius(method, path, params) ?? acmeHaproxy(method, path, params);
    if (packaged !== undefined) return { status: 200, data: packaged };

    if (applyPaths.has(path)) {
      if (method === 'POST') pending.delete(path);
      return { status: 200, data: { applied: !pending.has(path) } };
    }

    if (path === DEVICES) {
      // Like the API, a port inside a LAGG is not listed.
      const bundled = new Set(rowsOf('/interface/laggs').flatMap((l) => l.members as string[]));
      return method === 'GET' ? { status: 200, data: devices(rowsOf).filter((d) => !bundled.has(String(d.if))) } : null;
    }

    // Like the API: the relay and the DHCP server exclude each other.
    if (path === '/services/dhcp_relay' && method === 'PATCH' && params.enable === true && rowsOf('/services/dhcp_servers').some((s) => s.enable)) {
      throw new ApiFailure(409, 'DHCP Relay cannot be enabled while DHCP Server is enabled on any interface.');
    }

    if (path.startsWith('/openui/dhcp6')) {
      const answer = dhcp6(method, path, params);
      if (typeof answer === 'string') throw new ApiFailure(400, answer);
      return { status: 200, data: answer };
    }
    const demo = gapEndpoint(method, path, params);
    if (demo) return demo;

    const settings = single[path];
    if (settings) {
      if (method === 'PATCH') {
        const next = buildRow(settings.fields, params, settings.row);
        settings.row = settings.write ? settings.write(next, settings.row) : next;
      } else if (method !== 'GET') return null;
      return { status: 200, data: settings.read ? settings.read(settings.row) : { ...settings.row } };
    }

    if (path === '/system/crl/revoked_certificate') {
      allow(path, method, ['POST', 'DELETE']);
      return { status: 200, data: revoked(method, params) };
    }

    if (QUEUE_PATHS[path]) {
      allow(path, method, ['POST', 'PATCH', 'DELETE']);
      return { status: 200, data: childQueue(method, path, params) };
    }

    if (path === '/openui/status/queues') {
      allow(path, method, ['GET']);
      return { status: 200, data: queueStatus() };
    }

    if (actions[path]) {
      allow(path, method, ['POST']);
      const made = actions[path](params);
      return { status: 200, data: Object.fromEntries(Object.entries(made).filter(([name]) => name !== 'prv')) };
    }

    if (path === SIGNING_REQUEST) {
      allow(path, method, ['POST']);
      return { status: 200, data: createSigningRequest(params) };
    }

    const one = all.find((c) => c.one === path);
    if (one) {
      allow(path, method, one.methods?.one);
      if (method === 'GET') return { status: 200, data: readable(one, find(one, params)) };
      let row: Row;
      if (method === 'POST') row = create(one, params);
      else if (method === 'PATCH') row = update(one, params);
      else if (method === 'DELETE') {
        row = find(one, params);
        remove(one, row);
      } else return null;
      changed(one);
      return { status: 200, data: visible(one, row) };
    }

    const many = all.find((c) => c.many === path);
    if (!many) return null;
    allow(path, method, many.methods?.many);
    if (path === '/system/package/available') {
      const installed = new Set(rowsOf('/system/packages').map((r) => r.name));
      return { status: 200, data: many.rows.map((r) => ({ ...r, installed: installed.has(r.name) })) };
    }
    // The real API can filter by the hidden key; only a signed request has none here.
    const keyedOnly = path === '/system/certificates' && params.prv__contains !== undefined;
    if (method === 'GET') return { status: 200, data: many.rows.filter((r) => !keyedOnly || r.prv !== '').map((r) => readable(many, r)) };
    if (method === 'DELETE') {
      if (Object.keys(params).length === 0) throw new ApiFailure(400, 'At least one query parameter is required.');
      const { limit: _limit, offset: _offset, ...filters } = params;
      const matched = many.rows.filter((r) => matches(r, filters));
      matched.forEach((r) => remove(many, r));
      changed(many);
      return { status: 200, data: matched.map((r) => visible(many, r)) };
    }
    if (method === 'PUT') {
      if (!Array.isArray(input)) throw new ApiFailure(400, 'A list of objects is required.');
      const before = many.rows;
      many.rows = [];
      try {
        input.forEach((item) => create(many, (typeof item === 'object' && item !== null ? item : {}) as Row));
      } catch (error) {
        many.rows = before;
        throw error;
      }
      changed(many);
      return { status: 200, data: many.rows.map((r) => visible(many, r)) };
    }
    return null;
  };

  return {
    /** Answers a request, or returns null when the path is not one of the endpoints kept here. */
    handle(method: string, path: string, params?: unknown): RestResult | null {
      try {
        const result = run(method.toUpperCase(), path, params);
        return result && { status: result.status, body: { status: 'ok', code: result.status, data: structuredClone(result.data) } };
      } catch (error) {
        if (!(error instanceof ApiFailure)) throw error;
        return { status: error.code, body: { status: error.code === 404 ? 'not found' : 'bad request', code: error.code, message: error.message } };
      }
    },
    /** Replaces the rows of a list, unvalidated; `id` is assigned unless it is a name. */
    seed(manyPath: string, rows: Row[]) {
      const target = all.find((c) => c.many === manyPath);
      if (!target) throw new Error(`No collection for ${manyPath}`);
      target.rows = structuredClone(rows);
      reindex(target);
    },
    /** The rows as the configuration has them, with what the API does not show. */
    stored: (manyPath: string): Row[] => structuredClone(rowsOf(manyPath)),
  };
}

export type RestStore = ReturnType<typeof createRestStore>;

/** DHCPv6 server, relay, router advertisements and leases, as the companion endpoints answer. Errors are strings. */
function createDhcp6Demo() {
  const scope = {
    range_from: '', range_to: '', denyunknown: '', domain: '', domainsearchlist: '', defaultleasetime: '', maxleasetime: '',
    ddnsupdate: false, ddnsforcehostname: false, ddnsreverse: false, ddnsdomain: '', ddnsdomainprimary: '',
    ddnsdomainsecondary: '', ddnsdomainkeyname: '', ddnsdomainkeyalgorithm: '', ddnsdomainkey_set: false,
    ddnsclientupdates: '', tftp: '', ldap: '', netboot: false, bootfile_url: '', dnsserver: [], ntpserver: [],
    numberoptions: [], custom_kea_config: '', pdprefix: '', pdprefixlen: '', pddellen: '',
  };
  const ra = {
    ramode: 'disabled', rapriority: 'medium', rainterface: '', ravalidlifetime: '', rapreferredlifetime: '',
    raminrtradvinterval: '', ramaxrtradvinterval: '', raadvdefaultlifetime: '', radomainsearchlist: '',
    pref64_enable: false, pref64_prefix: '', pref64_lifetime: '', radnsserver: [], radvd_dns: true,
    rasamednsasdhcp6: false, subnets: [],
  };
  const lan: Row = {
    id: 'lan', descr: 'LAN', server_available: true, ra_available: true, address_mode: 'static',
    subnet: { prefix: 'fd00:1::', length: 64, from: 'fd00:1::', to: 'fd00:1::ffff:ffff:ffff:ffff', delegated_from: '' },
    settings: {
      ...scope, enable: true, dhcp6c_dns: true, dnsregpolicy: 'default', earlydnsregpolicy: 'default',
      range_from: 'fd00:1::1000', range_to: 'fd00:1::2000', prefixrange_from: '', prefixrange_to: '',
      prefixrange_length: '48', dhcpv6leaseinlocaltime: false,
    },
    static_mappings: [{
      index: 0, duid: '00:01:00:01:2a:2b:2c:2d:aa:bb:cc:dd:ee:ff', ipaddrv6: 'fd00:1::10', hostname: 'nas', descr: 'Storage',
      earlydnsregpolicy: 'default', filename: '', rootpath: '', pdprefix: '', custom_kea_config: '',
    }],
    pools: [], ra: { ...ra, ramode: 'assist' }, ra_interfaces: [],
  };
  const state: Row = {
    backend: 'kea', domain: 'home.arpa', nat64_override: false, interfaces: [lan],
    relay: { enable: false, interface: [], agentoption: false, carpstatusvip: 'none', server: [] },
    relay_interfaces: [{ id: 'lan', label: 'LAN' }], carp_vips: [], relay_blocks_server: false, server_blocks_relay: true,
    kea: {
      loglevel: 'default', loglevel_leases: 'default', dnsreg: false, earlydnsreg: false, ha_enable: false, ha_role: 'primary',
      ha_tls: false, ha_mutualtls: false, custom_kea_config: '',
    },
    server_certs: [], client_certs: [],
  };
  const lease = {
    interface: 'lan', type: 'dynamic', status: 'active', online: false, iaid: '1', mac: '', vendor: '', descr: '',
    starts: '2026/12/28 08:00:00', ends: '2026/12/28 10:00:00', routed_to: '',
  };
  const leases: Row = {
    backend: 'kea', available: true, failover: [], prefixes: [],
    leases: [{ ...lease, ip: 'fd00:1::1001', duid: '00:01:00:01:11:22:33:44:55:66:77:88:99:00', hostname: 'laptop' }],
  };

  const change = (input: Row): Row | string => {
    const action = String(input.action);
    const values = (input.values ?? {}) as Row;
    const relay = state.relay as Row;
    if (action === 'save_relay') {
      const next = { ...relay, ...values };
      if (next.enable && state.server_blocks_relay) return 'DHCPv6 Relay cannot be enabled while the DHCPv6 Server is enabled on any interface.';
      state.relay = next;
    } else if (action === 'save_kea') {
      state.kea = { ...(state.kea as Row), ...values };
    } else if (action === 'clear_leases') {
      leases.leases = [];
    } else if (action === 'delete_lease' || action === 'delete_prefix') {
      const key = action === 'delete_lease' ? 'leases' : 'prefixes';
      leases[key] = (leases[key] as Row[]).filter((l) => l.ip !== input.target);
    } else {
      const iface = (state.interfaces as Row[]).find((i) => i.id === input.interface);
      if (!iface) return 'Unknown interface.';
      const index = Number(input.index);
      if (action === 'save_server') iface.settings = { ...(iface.settings as Row), ...values };
      else if (action === 'save_ra') iface.ra = { ...(iface.ra as Row), ...values };
      else {
        const key = action.endsWith('pool') ? 'pools' : 'static_mappings';
        const rows = [...(iface[key] as Row[])];
        if (action.startsWith('delete')) rows.splice(index, 1);
        else {
          if (key === 'static_mappings' && !/^([0-9a-f]{1,2}[:-])+[0-9a-f]{1,2}$/i.test(String(values.duid ?? rows[index]?.duid))) {
            return 'A valid DUID must be specified.';
          }
          const blank = key === 'pools' ? { ...scope, descr: '' } : { duid: '', ipaddrv6: '', hostname: '', descr: '' };
          rows[index < 0 ? rows.length : index] = { ...(rows[index] ?? blank), ...values };
        }
        iface[key] = rows.map((r, i) => ({ ...r, index: i }));
      }
    }
    return {};
  };

  return (method: string, path: string, input: Row): Row | string => {
    if (path === '/openui/dhcp6' && method === 'GET') return { state };
    if (path === '/openui/dhcp6/leases' && method === 'GET') return { state: leases };
    if (path === '/openui/dhcp6/change' && method === 'POST') return change(input);
    return 'Unknown request.';
  };
}

