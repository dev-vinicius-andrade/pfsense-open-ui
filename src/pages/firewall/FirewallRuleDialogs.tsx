import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { useSnackbar } from 'notistack';
import { Box, Dialog, DialogTitle } from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { useResetMutationsOnOpen } from '@/components/shared/mutationError';
import { getErrorMessage } from '@/utils/errorMessage';
import {
 createFirewallRule,
 updateFirewallRule,
 deleteFirewallRule,
 firewallQueryKeys,
 type FirewallRule,
} from '@/api/modules/firewall';
import { FirewallRuleForm, type FirewallRuleFormData } from './FirewallRuleForm';
import { useFirewallRuleContext } from './useFirewallRuleContext';
import { FLOATING_TAB_KEY, IFACE_PARAM, resolveActiveInterfaceTab } from './activeInterfaceTab';

/**
 * The create/edit rule dialog and the delete confirmation, driven by the nearest
 * FirewallRuleContext (the rule panels open them through handleCreate / handleEdit / setDeleteTarget).
 * Rendered by the Firewall Rules page and by FirewallRuleScope (rule panels placed elsewhere).
 */
export function FirewallRuleDialogs() {
 const queryClient = useQueryClient();
 const { enqueueSnackbar } = useSnackbar();
 const [searchParams] = useSearchParams();

 const {
 editingRule,
 setEditingRule,
 copySource,
 addAtTop,
 dialogOpen,
 setDialogOpen,
 setHasPendingChanges,
 deleteTarget,
 setDeleteTarget,
 } = useFirewallRuleContext();


 // --- Mutations ---

 const createMutation = useMutation({
 mutationFn: createFirewallRule,
 onSuccess: () => {
 void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
 setHasPendingChanges(true);
 setDialogOpen(false);
 setEditingRule(null);
 },
 });

 const updateMutation = useMutation({
 mutationFn: ({ rule, input }: { rule: FirewallRule; input: Partial<FirewallRuleFormData> }) =>
 updateFirewallRule(rule, input),
 onSuccess: () => {
 void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
 setHasPendingChanges(true);
 setDialogOpen(false);
 setEditingRule(null);
 },
 });

 const deleteMutation = useMutation({
 mutationFn: deleteFirewallRule,
 onSuccess: async () => {
 setHasPendingChanges(true);
 // Ids are positions: the rules after this one just moved up, so keep the list out of reach until it is reloaded.
 await queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
 setDeleteTarget(null);
 },
 onError: (err: unknown) => {
 enqueueSnackbar(getErrorMessage(err, 'Failed to delete firewall rule'), { variant: 'error' });
 },
 });

 // --- Handlers ---

 const handleFormSubmit = (formData: FirewallRuleFormData) => {
 if (editingRule) {
 updateMutation.mutate({ rule: editingRule, input: formData });
 } else {
 // Ids are positions, so a copy goes after its source and "top" is 0.
 const placement = copySource ? copySource.id + 1 : addAtTop ? 0 : undefined;
 createMutation.mutate(placement === undefined ? formData : { ...formData, placement });
 }
 };

 const isSubmitting = createMutation.isPending || updateMutation.isPending;
 useResetMutationsOnOpen(dialogOpen, createMutation, updateMutation);
 // Same tab as the rules table: ?iface= when this box has that interface, else the first one, so a
 // new rule never defaults to an interface (say lan on a WAN-only box) the REST API would refuse.
 const { data: interfacesData } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
 const activeTabKey = useMemo(
 () => resolveActiveInterfaceTab(searchParams.get(IFACE_PARAM), interfacesData),
 [searchParams, interfacesData],
 );
 const isFloatingTab = activeTabKey === FLOATING_TAB_KEY;
 const defaultInterfaceForForm = isFloatingTab ? '' : activeTabKey;

 // Memoized: the form resets whenever initialData changes identity, which would wipe what is typed.
 const newRuleDefaults = useMemo(
 () =>
 ({
 floating: isFloatingTab,
 interfaces: defaultInterfaceForForm ? [defaultInterfaceForForm] : [],
 }) as Partial<FirewallRule> as FirewallRule,
 [isFloatingTab, defaultInterfaceForForm],
 );

 return (
 <>
 {/* Create / Edit Dialog */}
 <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
 <DialogTitle>{editingRule ? 'Edit Firewall Rule' : copySource ? 'Copy Firewall Rule' : 'Create Firewall Rule'}</DialogTitle>
 <Box sx={{ px: 3, pb: 3 }}>
 <MutationErrorAlert error={createMutation.error ?? updateMutation.error} sx={{ mb: 2 }} />
 <FirewallRuleForm
 initialData={editingRule ?? copySource ?? newRuleDefaults}
 onSubmit={handleFormSubmit}
 onCancel={() => setDialogOpen(false)}
 isSubmitting={isSubmitting}
 />
 </Box>
 </Dialog>

 {/* Delete Confirmation */}
 <ConfirmDialog
 open={deleteTarget !== null}
 title="Delete Firewall Rule"
 message={`Are you sure you want to delete rule "${deleteTarget?.description || deleteTarget?.id}"? This change will be pending until applied.`}
 confirmLabel="Delete"
 destructive
 onConfirm={() => {
 // A second click would delete the rule that took this one's id.
 if (deleteTarget && !deleteMutation.isPending) deleteMutation.mutate(deleteTarget.id);
 }}
 onCancel={() => setDeleteTarget(null)}
 />
 </>
 );
}
