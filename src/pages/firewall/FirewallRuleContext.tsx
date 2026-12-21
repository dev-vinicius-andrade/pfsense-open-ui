import { useState, useCallback, type ReactNode } from 'react';
import type { FirewallRule } from '@/api/modules/firewall';
import { FirewallRuleContext } from './useFirewallRuleContext';

interface FirewallRuleContextProviderProps {
  children: ReactNode;
}

export function FirewallRuleContextProvider({
  children,
}: FirewallRuleContextProviderProps) {
  const [editingRule, setEditingRule] = useState<FirewallRule | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FirewallRule | null>(null);

  const handleCreate = useCallback(() => {
    setEditingRule(null);
    setDialogOpen(true);
  }, []);

  const handleEdit = useCallback((rule: FirewallRule) => {
    setEditingRule(rule);
    setDialogOpen(true);
  }, []);

  return (
    <FirewallRuleContext.Provider
      value={{
        editingRule,
        setEditingRule,
        dialogOpen,
        setDialogOpen,
        hasPendingChanges,
        setHasPendingChanges,
        deleteTarget,
        setDeleteTarget,
        handleCreate,
        handleEdit,
      }}
    >
      {children}
    </FirewallRuleContext.Provider>
  );
}
