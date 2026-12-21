import { type ReactNode } from 'react';
import { VpnContext, type VpnContextValue } from './useVpnContext';

interface VpnContextProviderProps {
  children: ReactNode;
}

export function VpnContextProvider({ children }: VpnContextProviderProps) {
  const value: VpnContextValue = {};

  return <VpnContext.Provider value={value}>{children}</VpnContext.Provider>;
}
