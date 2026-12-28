import { createContext, useContext } from 'react';
import type { FirewallRule } from '@/api/modules/firewall';

export interface FirewallRuleContextValue {
  editingRule: FirewallRule | null;
  setEditingRule: (rule: FirewallRule | null) => void;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  hasPendingChanges: boolean;
  setHasPendingChanges: (pending: boolean) => void;
  deleteTarget: FirewallRule | null;
  setDeleteTarget: (rule: FirewallRule | null) => void;
  handleCreate: () => void;
  handleEdit: (rule: FirewallRule) => void;
  /** The rule the new one is copied from; it goes right after it. */
  copySource: FirewallRule | null;
  /** The new rule goes to the top of the list instead of the end. */
  addAtTop: boolean;
  handleCreateTop: () => void;
  handleCopy: (rule: FirewallRule) => void;
}

export const FirewallRuleContext = createContext<FirewallRuleContextValue | null>(null);

export function useFirewallRuleContext(): FirewallRuleContextValue {
  const context = useContext(FirewallRuleContext);
  if (!context) {
    throw new Error('useFirewallRuleContext must be used within a FirewallRuleContextProvider');
  }
  return context;
}
