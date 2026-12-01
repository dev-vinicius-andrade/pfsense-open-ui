import { createContext, useContext, type ReactNode } from 'react';

interface VpnContextValue {
  // Reserved for future shared VPN state (e.g., global apply, cross-panel notifications)
}

const VpnContext = createContext<VpnContextValue | null>(null);

interface VpnContextProviderProps {
  children: ReactNode;
}

export function VpnContextProvider({ children }: VpnContextProviderProps) {
  const value: VpnContextValue = {};

  return <VpnContext.Provider value={value}>{children}</VpnContext.Provider>;
}

export function useVpnContext(): VpnContextValue {
  const context = useContext(VpnContext);
  if (!context) {
    throw new Error('useVpnContext must be used within a VpnContextProvider');
  }
  return context;
}