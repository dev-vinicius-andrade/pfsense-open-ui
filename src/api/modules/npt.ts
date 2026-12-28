/** NPt (IPv6 prefix translation) rules, through the endpoints install.sh adds to the REST API (`companion/`). */
import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';

export interface NptRule {
  id: number;
  interface: string;
  disabled: boolean;
  descr: string;
  /** Internal prefix. */
  src: string;
  srcmask: number;
  srcnot: boolean;
  /** `network` for the prefix in `dst`, or an interface that tracks a delegated prefix. */
  dsttype: string;
  /** External prefix. */
  dst: string;
  dstmask: number;
  dstnot: boolean;
}

export type NptRuleInput = Omit<NptRule, 'id'>;

export const nptQueryKey = ['nat', 'npt'] as const;

export const fetchNptRules = async (): Promise<NptRule[]> =>
  (await get<ApiResponse<NptRule[]>>('/openui/firewall/nat/npt/rules')).data ?? [];

export const saveNptRule = (input: Partial<NptRuleInput>, id?: number) =>
  id === undefined ? post('/openui/firewall/nat/npt/rule', input) : patch('/openui/firewall/nat/npt/rule', { ...input, id });

export const deleteNptRule = (id: number) => del('/openui/firewall/nat/npt/rule', { data: { id } });
