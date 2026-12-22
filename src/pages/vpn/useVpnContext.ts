import { createContext, useContext } from 'react';
import type { VpnConfigState, VpnTabId } from './vpnTabs';

export interface VpnTabSummary extends VpnConfigState {
  /** Live status text for the tab label; undefined shows just the label. */
  badge?: string;
}

export interface VpnContextValue {
  /** Per-type configuration summary, from the same queries the tabs use (shared cache). */
  tabs: Record<VpnTabId, VpnTabSummary>;
}

export const VpnContext = createContext<VpnContextValue | null>(null);

export function useVpnContext(): VpnContextValue {
  const context = useContext(VpnContext);
  if (!context) {
    throw new Error('useVpnContext must be used within a VpnContextProvider');
  }
  return context;
}
