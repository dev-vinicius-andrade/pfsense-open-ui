/**
 * Configuration history, Auto Config Backup and factory defaults. Listing and deleting revisions are REST API
 * endpoints; everything else is added by install.sh (`companion/`) and answers 404 without them.
 */
import { del, get, patch, post } from '../client';
import type { ApiResponse } from '../types';

const HISTORY = '/openui/config_history';
const REVISIONS = '/diagnostics/config_history/revisions';
const ACB = '/openui/auto_config_backup';
const ACB_SETTINGS = '/openui/auto_config_backup/settings';

export const FACTORY_RESET_CONFIRMATION = 'RESET TO FACTORY DEFAULTS';

/** The action endpoints answer with JSON text in `result`. */
async function action<T>(url: string, body: Record<string, string>): Promise<T> {
  const response = await post<ApiResponse<{ result: string }>>(url, body, { timeout: 300_000 });
  return JSON.parse(response.data.result) as T;
}

export interface ConfigFile {
  filename: string;
  data: Uint8Array<ArrayBuffer>;
}

async function file(url: string, body: Record<string, string>): Promise<ConfigFile> {
  const { filename, content } = await action<{ filename: string; content: string }>(url, body);
  return { filename, data: Uint8Array.from(atob(content), (c) => c.charCodeAt(0)) };
}

// Configuration history

export interface Revision {
  /** Unix time; it names the revision. */
  time: number;
  description: string;
  version: string;
  filesize: number;
}

export interface HistoryInfo {
  /** Revisions to keep; empty for the default. */
  count: string;
  default_count: number;
  /** Time of the running configuration. */
  current: number;
  used: string;
}

export async function listRevisions(): Promise<Revision[]> {
  const response = await get<ApiResponse<Revision[]>>(REVISIONS);
  return [...response.data].sort((a, b) => b.time - a.time);
}

/** Filtered by time, not by `id`: ids are positions and move with every configuration change. */
export const deleteRevision = (time: number) => del<ApiResponse<Revision[]>>(REVISIONS, { params: { time } });

/** Also drops deleted revisions from the list, as opening the stock page does. */
export const getHistoryInfo = () => action<HistoryInfo>(HISTORY, { action: 'info' });
export const viewRevision = (time: number) => action<{ content: string }>(HISTORY, { action: 'view', time: String(time) });
export const diffRevisions = (time: number, newtime: string) =>
  action<{ diff: string }>(HISTORY, { action: 'diff', time: String(time), newtime });
export const downloadRevision = (time: number) => file(HISTORY, { action: 'download', time: String(time) });
export const revertRevision = (time: number) => action<{ reverted: boolean }>(HISTORY, { action: 'revert', time: String(time) });
export const setRevisionCount = (count: string) => action<{ count: string }>(HISTORY, { action: 'set_count', count });

// Auto Config Backup

export interface AcbSettings {
  enable: boolean;
  frequency: 'every' | 'cron';
  minute: string;
  hour: string;
  day: string;
  month: string;
  dow: string;
  hint: string;
  numman: string;
  newest_first: boolean;
  has_password: boolean;
}

/** `encryption_password` empty keeps the stored one. */
export type AcbSettingsInput = Omit<AcbSettings, 'has_password'> & { encryption_password: string };

export interface AcbEntry {
  revision: string;
  time: string;
  reason: string;
}

export async function getAcbSettings(): Promise<AcbSettings> {
  return (await get<ApiResponse<AcbSettings>>(ACB_SETTINGS)).data;
}

export const saveAcbSettings = (input: AcbSettingsInput) => patch<ApiResponse<AcbSettings>>(ACB_SETTINGS, input);

/** `deviceKey` empty means this firewall's own key. */
export const listAcbBackups = (deviceKey: string) =>
  action<{ entries: AcbEntry[]; staged: number }>(ACB, { action: 'list', device_key: deviceKey });
export const viewAcbBackup = (revision: string, deviceKey: string) =>
  action<{ content: string }>(ACB, { action: 'view', revision, device_key: deviceKey });
export const downloadAcbBackup = (revision: string, deviceKey: string) =>
  file(ACB, { action: 'download', revision, device_key: deviceKey });
export const restoreAcbBackup = (revision: string, deviceKey: string) =>
  action<{ restored: boolean }>(ACB, { action: 'restore', revision, device_key: deviceKey });
export const deleteAcbBackup = (revision: string, deviceKey: string) =>
  action<{ message: string }>(ACB, { action: 'delete', revision, device_key: deviceKey });
export const backupNow = (reason: string) => action<{ queued: boolean }>(ACB, { action: 'backup_now', reason });
export const getDeviceKey = () => action<{ device_key: string }>(ACB, { action: 'device_key' });
/** An empty key makes the firewall generate one. */
export const changeDeviceKey = (deviceKey: string) =>
  action<{ device_key: string }>(ACB, { action: 'change_key', device_key: deviceKey });

// Factory defaults

export const factoryReset = (confirm: string) =>
  post<ApiResponse<{ rebooting: boolean }>>('/openui/factory_reset', { confirm, confirmed: true });
