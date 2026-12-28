/**
 * The ACME and HAProxy packages, through the REST API (`/services/acme/*`, `/services/haproxy/*`). Their nested objects
 * (backend servers, certificate domains...) come with their parent and are written one by one with `parent_id`.
 */
import { del, get, patch, post } from '../client';
import type { ApiResponse } from '../types';

export type Item = Record<string, unknown> & { id: number };

export const packageQueryKeys = {
  acme: ['services', 'acme'] as const,
  haproxy: ['services', 'haproxy'] as const,
};

export async function fetchList(path: string): Promise<{ data: Item[] }> {
  return get<ApiResponse<Item[]>>(path, { params: { limit: 0 } });
}

export async function fetchObject(path: string): Promise<Record<string, unknown>> {
  return (await get<ApiResponse<Record<string, unknown>>>(path)).data;
}

export const saveSettings = (path: string, body: Record<string, unknown>) => patch(path, body);

/** Creates, or updates `current`. Ids are positions, and a child is numbered within its parent. */
export function saveItem(path: string, body: Record<string, unknown>, current?: Item, parentId?: number) {
  const owner = parentId === undefined ? {} : { parent_id: parentId };
  return current ? patch(path, { ...body, ...owner, id: current.id }) : post(path, { ...body, ...owner });
}

export const deleteItem = (path: string, item: Item, parentId?: number) =>
  del(path, { params: parentId === undefined ? { id: item.id } : { id: item.id, parent_id: parentId } });

/** Registers an account key, or issues or renews a certificate. These run in the background on the firewall. */
export const runAction = (path: string, body: Record<string, unknown>) => post(path, body, { timeout: 120_000 });
