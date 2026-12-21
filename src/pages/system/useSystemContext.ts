import { createContext, useContext } from 'react';

export const SYSTEM_TAB_IDS = [
  'general',
  'users',
  'certificates',
  'firmware',
  'packages',
  'tunables',
  'diagnostics',
] as const;

export type SystemTabId = (typeof SYSTEM_TAB_IDS)[number];

export interface SystemContextValue {
  activeTab: SystemTabId;
  setActiveTab: (tabId: SystemTabId) => void;
}

export const SystemContext = createContext<SystemContextValue | null>(null);

export function isValidTabId(value: string | null): value is SystemTabId {
  if (!value) return false;
  return (SYSTEM_TAB_IDS as readonly string[]).includes(value);
}

export function useSystemContext(): SystemContextValue {
  const context = useContext(SystemContext);
  if (!context) {
    throw new Error('useSystemContext must be used within a SystemContextProvider');
  }
  return context;
}
