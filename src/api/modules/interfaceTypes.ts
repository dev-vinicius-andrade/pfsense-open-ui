/**
 * Interfaces > PPPs, QinQs, GIFs and Wireless, through our own endpoints (`companion/`). Passwords and keys are never
 * sent back by the firewall: an empty value keeps what is stored.
 */
import { writeOpenUi } from './openui';

export type InterfaceTypePath =
  | 'interfaces/ppps'
  | 'interfaces/qinqs'
  | 'interfaces/gifs'
  | 'interfaces/wireless_clones'
  | 'interfaces/wireless';

export interface Option {
  value: string;
  label: string;
}

/** A stored entry. `key` is what names it on the firewall (ptpid, device or interface name). */
export type TypeRow = { key: string } & Record<string, unknown>;

export type TypeState = { items: TypeRow[] } & Record<string, unknown>;

export const saveInterfaceType = (path: InterfaceTypePath, key: string, item: Record<string, unknown>) =>
  writeOpenUi<TypeState>(path, { action: 'save', key, item });

export const deleteInterfaceType = (path: InterfaceTypePath, key: string) =>
  writeOpenUi<TypeState>(path, { action: 'delete', key });
