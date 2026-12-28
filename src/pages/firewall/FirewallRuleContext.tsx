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

  const [copySource, setCopySource] = useState<FirewallRule | null>(null);
  const [addAtTop, setAddAtTop] = useState(false);

  const openNew = useCallback((source: FirewallRule | null, top: boolean) => {
    setEditingRule(null);
    setCopySource(source);
    setAddAtTop(top);
    setDialogOpen(true);
  }, []);
  const handleCreate = useCallback(() => openNew(null, false), [openNew]);
  const handleCreateTop = useCallback(() => openNew(null, true), [openNew]);
  const handleCopy = useCallback((rule: FirewallRule) => openNew(rule, false), [openNew]);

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
        copySource,
        addAtTop,
        handleCreateTop,
        handleCopy,
      }}
    >
      {children}
    </FirewallRuleContext.Provider>
  );
}
