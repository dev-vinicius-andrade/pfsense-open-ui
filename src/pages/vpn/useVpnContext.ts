import { createContext, useContext } from 'react';

export interface VpnContextValue {
  // Reserved for future shared VPN state (e.g., global apply, cross-panel notifications)
}

export const VpnContext = createContext<VpnContextValue | null>(null);

export function useVpnContext(): VpnContextValue {
  const context = useContext(VpnContext);
  if (!context) {
    throw new Error('useVpnContext must be used within a VpnContextProvider');
  }
  return context;
}
