import { get } from '../client';
import type { ApiResponse } from '../types';

/**
 * pfSense REST API v2 addresses most objects by their numeric `id` (list position), but the
 * UI keys some of them by a name (username, group name, tunable, ...). Look the id up in the
 * list endpoint. Returns `undefined` when there is no `id` (mock API), so callers can fall
 * back to the legacy name-keyed request.
 */
export async function findId(
  listPath: string,
  match: (item: Record<string, unknown>) => boolean,
): Promise<number | string | undefined> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>(listPath);
  const item = (response.data ?? []).find(match);
  const id = item?.id;
  return typeof id === 'number' || typeof id === 'string' ? id : undefined;
}
