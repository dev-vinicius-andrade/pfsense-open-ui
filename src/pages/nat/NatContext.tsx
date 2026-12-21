import { useState, useCallback, type ReactNode } from 'react';
import type { PortForward, OutboundNatMapping, OneToOneNatMapping } from '@/api/modules/nat';
import { NatContext } from './useNatContext';

interface NatContextProviderProps {
  children: ReactNode;
}

export function NatContextProvider({ children }: NatContextProviderProps) {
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
