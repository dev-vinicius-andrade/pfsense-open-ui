import { useMemo, useCallback, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SystemContext, isValidTabId, type SystemContextValue, type SystemTabId } from './useSystemContext';

const TAB_PARAM = 'tab';

interface SystemContextProviderProps {
  children: ReactNode;
}

export function SystemContextProvider({ children }: SystemContextProviderProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab: SystemTabId = useMemo(() => {
    const paramValue = searchParams.get(TAB_PARAM);
    if (isValidTabId(paramValue)) return paramValue;
    return 'general';
  }, [searchParams]);

  const setActiveTab = useCallback(
    (tabId: SystemTabId) => {
      setSearchParams({ [TAB_PARAM]: tabId }, { replace: true });
    },
    [setSearchParams],
  );

  const value = useMemo<SystemContextValue>(
    () => ({ activeTab, setActiveTab }),
    [activeTab, setActiveTab],
  );

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>;
}
