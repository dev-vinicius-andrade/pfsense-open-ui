/**
 * Services the REST API lacks, through the endpoints install.sh adds to it (`companion/`): SNMP, UPnP IGD & PCP,
 * IGMP proxy, NTP time servers, ACLs, GPS and PPS, and the PPPoE server.
 */
import { get, patch } from '../client';
import type { ApiResponse } from '../types';

export interface SnmpSettings {
  enable: boolean;
  pollport: string;
  syslocation: string;
  syscontact: string;
  /** Write only: never read back, and empty keeps the stored one. */
  rocommunity?: string;
  has_rocommunity: boolean;
  trapenable: boolean;
  trapserver: string;
  trapserverport: string;
  /** Write only, like `rocommunity`. */
  trapstring?: string;
  has_trapstring: boolean;
  mibii: boolean;
  netgraph: boolean;
  pf: boolean;
  hostres: boolean;
  bridge: boolean;
  ucd: boolean;
  regex: boolean;
  ipprotocol: string;
  /** Empty means all. */
  bindip: string[];
  bind_choices: { value: string; label: string }[];
}

export interface UpnpSettings {
  enable: boolean;
  enable_upnp: boolean;
  enable_natpmp: boolean;
  enable_stun: boolean;
  logpackets: boolean;
  sysuptime: boolean;
  permdefault: boolean;
  ext_iface: string;
  stun_host: string;
  stun_port: string;
  overridewanip: string;
  download: string;
  upload: string;
  upnpqueue: string;
  presentationurl: string;
  modelnumber: string;
  iface_array: string[];
  rules: string[];
}

export interface IgmpEntry {
  ifname: string;
  type: 'upstream' | 'downstream';
  threshold: string;
  address: string[];
  descr: string;
}

export interface IgmpSettings {
  enable: boolean;
  verbose: boolean;
  entries: IgmpEntry[];
}

export interface TimeServer {
  server: string;
  type: 'server' | 'pool' | 'peer';
  prefer: boolean;
  noselect: boolean;
}

export const NTP_FLAGS: [name: NtpFlag, label: string][] = [
  ['kod', "Kiss-o'-death"], ['nomodify', 'No modify'], ['noquery', 'No query'],
  ['noserve', 'No serve'], ['nopeer', 'No peer'], ['notrap', 'No trap'],
];

export type NtpFlag = 'kod' | 'nomodify' | 'noquery' | 'noserve' | 'nopeer' | 'notrap';

export type NtpAclNetwork = Record<NtpFlag, boolean> & { network: string; mask: string };

export type NtpAcls = Record<NtpFlag, boolean> & { networks: NtpAclNetwork[] };

export interface GpsSettings {
  type: string;
  prefer: boolean;
  port: string;
  speed: string;
  /** Bit mask of the NMEA sentences to listen for, `0` for all. */
  nmea: string;
  fudge1: string;
  fudge2: string;
  stratum: string;
  refid: string;
  gpsminpoll: string;
  gpsmaxpoll: string;
  initcmd: string;
  noselect: boolean;
  flag1: boolean;
  flag2: boolean;
  flag3: boolean;
  flag4: boolean;
  subsec: boolean;
  extstatus: boolean;
  processpgrmf: boolean;
  autobaudinit: boolean;
  autocorrect_initcmd: boolean;
  /** Serial ports of the firewall; read only. */
  ports: string[];
}

export interface PpsSettings {
  port: string;
  fudge1: string;
  stratum: string;
  refid: string;
  ppsminpoll: string;
  ppsmaxpoll: string;
  noselect: boolean;
  flag2: boolean;
  flag3: boolean;
  flag4: boolean;
  ports: string[];
}

export interface PppoeUser {
  username: string;
  ip: string;
  /** Only sent: empty keeps the stored password. */
  password?: string;
}

export interface PppoeServer {
  /** 0 for a new server. */
  pppoeid: number;
  enable: boolean;
  interface: string;
  descr: string;
  localip: string;
  remoteip: string;
  pppoe_subnet: string;
  n_pppoe_units: string;
  n_pppoe_maxlogin: string;
  paporchap: 'chap' | 'pap';
  dns1: string;
  dns2: string;
  radius_enable: boolean;
  radius_server: string;
  radius_port: string;
  radius_acctport: string;
  radius_secret?: string;
  has_radius_secret: boolean;
  radius2_enable: boolean;
  radius2_server: string;
  radius2_port: string;
  radius2_acctport: string;
  radius2_secret?: string;
  has_radius2_secret: boolean;
  radius_accounting: boolean;
  radius_issue_ips: boolean;
  radius_nasip: string;
  radius_acct_update: string;
  users: PppoeUser[];
}

export const MISC_PATHS = {
  snmp: '/openui/services/snmp',
  upnp: '/openui/services/upnp',
  igmp: '/openui/services/igmpproxy',
  timeServers: '/openui/services/ntp/time_servers',
  ntpAcls: '/openui/services/ntp/acls',
  gps: '/openui/services/ntp/gps',
  pps: '/openui/services/ntp/pps',
  pppoe: '/openui/services/pppoe',
} as const;

export async function fetchCompanion<T>(path: string): Promise<T> {
  return (await get<ApiResponse<T>>(path)).data;
}

/** Saves and applies; restarting a service can take a while. */
export async function saveCompanion(path: string, settings: object): Promise<void> {
  await patch(path, settings, { timeout: 120_000 });
}
