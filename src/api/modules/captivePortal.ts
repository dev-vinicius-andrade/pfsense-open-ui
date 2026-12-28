/** Services and Status > Captive Portal, through our own endpoints (`companion/`): the REST API has none. */
import { readOpenUi, writeOpenUi, type FormValues } from './openui';

export interface PortalMac { mac: string; action: string; username: string; bw_up: string; bw_down: string; descr: string }
export interface PortalIp { ip: string; sn: string; dir: string; bw_up: string; bw_down: string; descr: string }
export interface PortalHostname { hostname: string; dir: string; bw_up: string; bw_down: string; descr: string }
export interface PortalFile { name: string; size: number; image: boolean }
export interface VoucherRoll { number: string; count: string; minutes: string; descr: string }
export type PortalPage = 'html' | 'err' | 'logout';

export interface PortalZone {
  name: string;
  zoneid: number;
  settings: FormValues;
  has_radmac_secret: boolean;
  pages: Record<PortalPage, boolean>;
  macs: PortalMac[];
  ips: PortalIp[];
  hostnames: PortalHostname[];
  files: PortalFile[];
  vouchers: {
    enable: boolean; charset: string; rollbits: string; ticketbits: string; checksumbits: string; magic: string;
    publickey: string; has_privatekey: boolean; msgnoaccess: string; msgexpired: string; rolls: VoucherRoll[];
  };
  ha: { enablebackwardsync: boolean; backwardsyncip: string; backwardsyncuser: string; has_password: boolean };
}

export interface Download { filename: string; content: string }

export interface PortalState {
  zones: PortalZone[];
  interfaces: { value: string; label: string }[];
  auth_servers: { value: string; label: string; type: string }[];
  accounting_servers: string[];
  certificates: { value: string; label: string }[];
  file_limit: number;
  result?: Download;
}

export interface PortalSession {
  sessionid: string; ip: string; mac: string; username: string; authmethod: string;
  start: number; last_activity: number; ends: number; idle_timeout: number; bytes_sent: number; bytes_received: number;
}

export interface PortalZoneStatus {
  name: string;
  descr: string;
  enabled: boolean;
  vouchers_enabled: boolean;
  sessions: PortalSession[];
  vouchers: { voucher: string; roll: number; activated: number; expires: number }[];
  rolls: { number: number; minutes: number; count: number; descr: string; used: number; active: number; ready: number }[];
}

export interface PortalStatus {
  zones: PortalZoneStatus[];
  result?: { lines: string[] };
}

export const PORTAL_PATH = 'captive_portal';
export const PORTAL_STATUS_PATH = 'status/captive_portal';

export const fetchPortal = () => readOpenUi<PortalState>(PORTAL_PATH);
export const changePortal = (input: Record<string, unknown>) => writeOpenUi<PortalState>(PORTAL_PATH, input);
export const fetchPortalStatus = () => readOpenUi<PortalStatus>(PORTAL_STATUS_PATH);
export const changePortalStatus = (input: Record<string, unknown>) => writeOpenUi<PortalStatus>(PORTAL_STATUS_PATH, input);
