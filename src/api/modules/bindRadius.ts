/** BIND and FreeRADIUS package objects (REST API v2, `/services/bind/*` and `/services/freeradius/*`). */
import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';
import { describeMutationError } from '@/components/shared/mutationError';

export type PackageRow = Record<string, unknown>;

/**
 * Secrets are write-only here. The API hides them, unless "expose sensitive fields" is on; then they are dropped
 * before anything can keep or show them.
 */
const SECRETS = ['password', 'secret', 'naspassword', 'motp_secret', 'motp_pin', 'server1_password', 'server2_password'];

function scrub(row: PackageRow | null | undefined): PackageRow {
  return Object.fromEntries(Object.entries(row ?? {}).filter(([key]) => !SECRETS.includes(key)));
}

export const packageQueryKey = ['services', 'bindRadius'] as const;

export async function fetchRows(path: string): Promise<PackageRow[]> {
  const response = await get<ApiResponse<PackageRow[]>>(path);
  return (response.data ?? []).map(scrub);
}

export async function fetchSettings(path: string): Promise<PackageRow> {
  const response = await get<ApiResponse<PackageRow>>(path);
  return scrub(response.data);
}

export async function createObject(path: string, body: PackageRow): Promise<void> {
  await post(path, body);
}

export async function updateObject(path: string, body: PackageRow): Promise<void> {
  await patch(path, body);
}

export async function deleteObject(path: string, params: { id: unknown; parent_id?: unknown }): Promise<void> {
  await del(path, { params });
}

/** The name of the pfSense package the API says is missing, if that is why it refused. */
export const missingPackage = (error: unknown) => describeMutationError(error)?.missingPackage;
