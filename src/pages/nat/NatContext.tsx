import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { PortForward, OutboundNatMapping, OneToOneNatMapping } from '@/api/modules/nat';

export type NatTab = 'port-forward' | 'outbound' | 'one-to-one';

interface NatContextValue {
  activeTab: NatTab;
  setActiveTab: (tab: NatTab) => void;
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

const NatContext = createContext<NatContextValue | null>(null);

interface NatContextProviderProps {
  children: ReactNode;
  initialTab?: NatTab;
}

export function NatContextProvider({ children, initialTab = 'port-forward' }: NatContextProviderProps) {
  const [activeTab, setActiveTab] = useState<NatTab>(initialTab);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);

  // Port Forward state
  const [pfEditingRule, setPfEditingRule] = useState<PortForward | null>(null);
  const [pfDialogOpen, setPfDialogOpen] = useState(false);
  const [pfDeleteTarget, setPfDeleteTarget] = useState<PortForward | null>(null);

  const handlePfCreate = useCallback(() => {
    setPfEditingRule(null);
    setPfDialogOpen(true);
  }, []);

  const handlePfEdit = useCallback((rule: PortForward) => {
    setPfEditingRule(rule);
    setPfDialogOpen(true);
  }, []);

  // Outbound NAT state
  const [obEditingMapping, setObEditingMapping] = useState<OutboundNatMapping | null>(null);
  const [obDialogOpen, setObDialogOpen] = useState(false);
  const [obDeleteTarget, setObDeleteTarget] = useState<OutboundNatMapping | null>(null);

  const handleObCreate = useCallback(() => {
    setObEditingMapping(null);
    setObDialogOpen(true);
  }, []);

  const handleObEdit = useCallback((mapping: OutboundNatMapping) => {
    setObEditingMapping(mapping);
    setObDialogOpen(true);
  }, []);

  // 1:1 NAT state
  const [otoEditingMapping, setOtoEditingMapping] = useState<OneToOneNatMapping | null>(null);
  const [otoDialogOpen, setOtoDialogOpen] = useState(false);
  const [otoDeleteTarget, setOtoDeleteTarget] = useState<OneToOneNatMapping | null>(null);

  const handleOtoCreate = useCallback(() => {
    setOtoEditingMapping(null);
    setOtoDialogOpen(true);
  }, []);

  const handleOtoEdit = useCallback((mapping: OneToOneNatMapping) => {
    setOtoEditingMapping(mapping);
    setOtoDialogOpen(true);
  }, []);

  return (
    <NatContext.Provider
      value={{
        activeTab,
        setActiveTab,
        hasPendingChanges,
        setHasPendingChanges,
        pfEditingRule,
        setPfEditingRule,
        pfDialogOpen,
        setPfDialogOpen,
        pfDeleteTarget,
        setPfDeleteTarget,
        handlePfCreate,
        handlePfEdit,
        obEditingMapping,
        setObEditingMapping,
        obDialogOpen,
        setObDialogOpen,
        obDeleteTarget,
        setObDeleteTarget,
        handleObCreate,
        handleObEdit,
        otoEditingMapping,
        setOtoEditingMapping,
        otoDialogOpen,
        setOtoDialogOpen,
        otoDeleteTarget,
        setOtoDeleteTarget,
        handleOtoCreate,
        handleOtoEdit,
      }}
    >
      {children}
    </NatContext.Provider>
  );
}

export function useNatContext(): NatContextValue {
  const context = useContext(NatContext);
  if (!context) {
    throw new Error('useNatContext must be used within a NatContextProvider');
  }
  return context;
}