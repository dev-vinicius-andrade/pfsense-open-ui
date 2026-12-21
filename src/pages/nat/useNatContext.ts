import { createContext, useContext } from 'react';
import type { PortForward, OutboundNatMapping, OneToOneNatMapping } from '@/api/modules/nat';

export interface NatContextValue {
  hasPendingChanges: boolean;
  setHasPendingChanges: (pending: boolean) => void;

  // Port Forward state
  pfEditingRule: PortForward | null;
  setPfEditingRule: (rule: PortForward | null) => void;
  pfDialogOpen: boolean;
  setPfDialogOpen: (open: boolean) => void;
  pfDeleteTarget: PortForward | null;
  setPfDeleteTarget: (rule: PortForward | null) => void;
  handlePfCreate: () => void;
  handlePfEdit: (rule: PortForward) => void;

  // Outbound NAT state
  obEditingMapping: OutboundNatMapping | null;
  setObEditingMapping: (mapping: OutboundNatMapping | null) => void;
  obDialogOpen: boolean;
  setObDialogOpen: (open: boolean) => void;
  obDeleteTarget: OutboundNatMapping | null;
  setObDeleteTarget: (mapping: OutboundNatMapping | null) => void;
  handleObCreate: () => void;
  handleObEdit: (mapping: OutboundNatMapping) => void;

  // 1:1 NAT state
  otoEditingMapping: OneToOneNatMapping | null;
  setOtoEditingMapping: (mapping: OneToOneNatMapping | null) => void;
  otoDialogOpen: boolean;
  setOtoDialogOpen: (open: boolean) => void;
  otoDeleteTarget: OneToOneNatMapping | null;
  setOtoDeleteTarget: (mapping: OneToOneNatMapping | null) => void;
  handleOtoCreate: () => void;
  handleOtoEdit: (mapping: OneToOneNatMapping) => void;
}

export const NatContext = createContext<NatContextValue | null>(null);

export function useNatContext(): NatContextValue {
  const context = useContext(NatContext);
  if (!context) {
    throw new Error('useNatContext must be used within a NatContextProvider');
  }
  return context;
}
