/**
 * System settings: web GUI, console, e-mail, high availability, authentication servers and API keys through the REST
 * API, and the rest of System > Advanced through the endpoint in `companion/`.
 */
import axios from 'axios';
import { del, get, patch, post } from '../client';
import type { ApiResponse } from '../types';
import { IS_DEMO } from '@/mocks/mockClient';
import { findId } from './resolveId';

export type Values = Record<string, unknown>;

export { isMissingEndpoint } from './backup';

export const systemSettingsKeys = {
  all: ['system-settings'] as const,
  page: (page: string) => ['system-settings', page] as const,
};

const read = async (url: string): Promise<Values> => (await get<ApiResponse<Values>>(url)).data ?? {};
const write = async (url: string, changes: Values): Promise<Values> =>
  (await patch<ApiResponse<Values>>(url, changes)).data ?? {};

export const fetchWebGui = () => read('/system/webgui/settings');
export const saveWebGui = (changes: Values) => write('/system/webgui/settings', changes);
export const fetchConsole = () => read('/system/console');
export const saveConsole = (changes: Values) => write('/system/console', changes);
export const fetchHaSync = () => read('/system/hasync');
export const saveHaSync = (changes: Values) => write('/system/hasync', changes);

/** The API answers with the stored SMTP password; it is dropped here so it never reaches the page. */
function hidePassword({ password, ...rest }: Values): Values {
  return { ...rest, password_set: Boolean(password) };
}
export const fetchEmail = async () => hidePassword(await read('/system/notifications/email_settings'));
export const saveEmail = async (changes: Values) => hidePassword(await write('/system/notifications/email_settings', changes));

// --- System > Advanced (companion) ---

export type AdvancedPageName = 'admin' | 'firewall' | 'network' | 'misc' | 'notifications';
export type NotificationTest = 'smtp' | 'telegram' | 'pushover' | 'slack';

export interface AdvancedResult {
  values: Values;
  restarting?: boolean;
  reboot_required?: boolean;
  test?: { ok: boolean; message: string };
}

export async function advanced(page: AdvancedPageName, changes?: Values, test?: NotificationTest): Promise<AdvancedResult> {
  const response = await post<ApiResponse<{ result: string }>>(
    '/openui/system/advanced',
    { page, values: changes ? JSON.stringify(changes) : '', test: test ?? '' },
    { timeout: 120_000 },
  );
  return JSON.parse(response.data.result) as AdvancedResult;
}

// --- Authentication servers ---

export async function fetchAuthServers(): Promise<Values[]> {
  return (await get<ApiResponse<Values[]>>('/user/auth_servers')).data ?? [];
}

const authServerId = (refid: string) =>
  findId('/user/auth_servers', (row) => row.refid === refid);

export async function createAuthServer(input: Values): Promise<void> {
  await post('/user/auth_server', input);
}

export async function updateAuthServer(refid: string, input: Values): Promise<void> {
  await patch('/user/auth_server', { ...input, id: await authServerId(refid) });
}

export async function deleteAuthServer(refid: string): Promise<void> {
  await del('/user/auth_server', { params: { id: await authServerId(refid) } });
}

// --- REST API keys ---

export interface ApiKey {
  id: number;
  descr: string;
  username: string;
  hash_algo: string;
  length_bytes: number;
}

export async function fetchApiKeys(): Promise<ApiKey[]> {
  return (await get<ApiResponse<ApiKey[]>>('/auth/keys')).data ?? [];
}

export interface NewApiKey {
  descr: string;
  hash_algo: string;
  length_bytes: number;
  username: string;
  password: string;
}

/**
 * The API only makes a key for a user name and password, not for a session. It is sent around the shared client,
 * which would sign the session out when the password is wrong.
 */
export async function createApiKey({ username, password, ...body }: NewApiKey): Promise<string> {
  if (IS_DEMO) return (await post<ApiResponse<{ key: string }>>('/auth/key', body)).data.key;
  const base = import.meta.env.VITE_PFSENSE_API_URL || '/api/v2';
  const response = await axios.post<ApiResponse<{ key: string }>>(`${base}/auth/key`, body, {
    auth: { username, password },
    headers: { Accept: 'application/json' },
  });
  return response.data.data.key;
}

export async function deleteApiKey(id: number): Promise<void> {
  await del('/auth/keys', { params: { id } });
}
