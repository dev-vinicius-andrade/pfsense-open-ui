/** Shapes of the System and Status endpoints of our own (`companion/`), read and written with `openui.ts`. */
import { readOpenUi, writeOpenUi } from './openui';

export { isMissingEndpoint } from './openui';


export interface UpdateState {
  installed_version: string;
  branches: { name: string; description: string }[];
  branch: string;
  disable_check: boolean;
  git: boolean;
  gitsync: {
    synconupgrade: boolean; repositoryurl: string; branch: string; minimal: boolean; diff: boolean;
    show_files: boolean; show_command: boolean; dryrun: boolean;
  };
  check: null | { installed_version: string; version: string; update_available: boolean; busy: boolean; error: string };
}

export interface Patch {
  uniqid: string;
  descr: string;
  can_apply?: boolean;
  can_revert?: boolean;
}

export interface CustomPatch extends Patch {
  location: string;
  pathstrip: string;
  basedir: string;
  ignorewhitespace: boolean;
  autoapply: boolean;
  has_patch: boolean;
}

export interface RecommendedPatch extends Patch {
  links: { text: string; url: string }[];
  excluded: boolean;
}

export interface PatchState {
  installed: boolean;
  autoapply_recommended: boolean;
  custom: CustomPatch[];
  recommended: RecommendedPatch[];
  output?: string;
  message?: string;
}

export interface GraphView {
  left: string;
  right: string;
  period: string;
  resolution: string;
}

export interface GraphSeries {
  name: string;
  database: string;
  category: string;
  axis: 1 | 2;
  values: [time: number, value: number | null][];
}

export interface GraphState {
  enabled: boolean;
  databases: string[];
  default_view: GraphView;
  views: (GraphView & { title: string })[];
  graph: null | { series: GraphSeries[] };
}

export interface IpsecTables {
  mobile_enabled: boolean;
  pools: { name: string; base: string; online: string; offline: string; size: string; lease: { host: string; status: string; id: string }[] }[];
  sad: { src: string; dst: string; proto?: string; spi?: string; ealgo?: string; aalgo?: string; data?: string }[];
  spd: { srcid?: string; dstid?: string; dir?: string; proto?: string; src?: string; dst?: string; scope?: string; ifname?: string }[];
}

export interface WirelessState {
  interfaces: {
    name: string;
    description: string;
    networks: Record<string, string>[];
    peers: Record<string, string>[];
  }[];
}

export interface PackageLogState {
  packages: string[];
  log: null | { package: string; lines: string[] };
}

// Interface form, General Setup and User Manager > Settings.

export type OptionValue = string | boolean;

export interface InterfaceExtra {
  /** By the name in pfSense's configuration (`dhcp6usev4iface`). */
  options: Record<string, OptionValue>;
  /** Secrets are never read back, only whether there is one. */
  has_secret: Record<string, boolean>;
  /** "1000baseT full-duplex", empty for the default. */
  media: string;
  media_choices: string[];
  is_vlan: boolean;
}

export interface InterfaceOptionsState {
  interfaces: Record<string, InterfaceExtra>;
  /** The interface the last save wrote. */
  saved_id: string;
}

export const interfaceOptionsKey = ['interfaces', 'options'] as const;
export const fetchInterfaceOptions = async () => {
  const state = await readOpenUi<InterfaceOptionsState>('interface/options');
  if (!state?.interfaces) throw new Error('Unexpected answer from openui/interface/options.');
  return state;
};

/** Saves the settings the REST API knows (`base`) and the rest in one request. Without `id`, assigns a new interface. */
export const saveInterfaceWithOptions = (input: {
  id?: string;
  base: Record<string, unknown>;
  options: Record<string, OptionValue>;
  media?: string;
}) => writeOpenUi<InterfaceOptionsState>('interface/options', input);

export interface DnsServerRow {
  server: string;
  /** For TLS verification by the DNS Resolver. */
  host: string;
  /** Gateway name; empty for none. */
  gateway: string;
}

export interface SystemGeneral {
  dns: DnsServerRow[];
  dnsallowoverride: boolean;
  /** `''`: local DNS first, then the servers. `local`: local only. `remote`: servers only. */
  dnslocalhost: '' | 'local' | 'remote';
  timeservers: string;
  webgui: Record<string, string | boolean>;
  gateways: { value: string; family: string }[];
  languages: Record<string, string>;
  themes: Record<string, string>;
}

export type SystemGeneralInput = Partial<Pick<SystemGeneral, 'dns' | 'dnsallowoverride' | 'dnslocalhost' | 'timeservers' | 'webgui'>>;

export const systemGeneralKey = ['system', 'openui-general'] as const;
export const fetchSystemGeneral = async () => {
  const state = await readOpenUi<SystemGeneral>('system/general');
  if (!state?.webgui) throw new Error('Unexpected answer from openui/system/general.');
  return state;
};
export const saveSystemGeneral = (input: SystemGeneralInput) =>
  writeOpenUi<SystemGeneral>('system/general', input as Record<string, unknown>);

export interface UserManagerSettingsValues {
  session_timeout: string;
  authmode: string;
  pwhash: string;
  shellauth: boolean;
  auth_refresh_time: string;
}

export interface UserManagerState extends UserManagerSettingsValues {
  servers: { name: string; type: string }[];
  hash_types: string[];
  test: { connection: boolean; bind: boolean; units: string[] } | null;
}

export const userSettingsKey = ['system', 'openui-user-settings'] as const;
export const fetchUserSettings = async () => {
  const state = await readOpenUi<UserManagerState>('system/user_settings');
  if (!state?.servers) throw new Error('Unexpected answer from openui/system/user_settings.');
  return state;
};
export const saveUserSettings = (input: UserManagerSettingsValues) =>
  writeOpenUi<UserManagerState>('system/user_settings', { ...input });
export const testAuthServer = (name: string) => writeOpenUi<UserManagerState>('system/user_settings', { test: name });
