import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { useSnackbar } from 'notistack';
import { Box, Dialog, DialogTitle } from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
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

const FLOATING_TAB_KEY = '__floating__';
const IFACE_PARAM = 'iface';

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
 dialogOpen,
 setDialogOpen,
 setHasPendingChanges,
 deleteTarget,
 setDeleteTarget,
 } = useFirewallRuleContext();

 // Determine active tab from URL for form pre-fill
 const activeTabKey = useMemo(() => {
 return searchParams.get(IFACE_PARAM) ?? '';
 }, [searchParams]);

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
 createMutation.mutate(formData);
 }
 };

 const isSubmitting = createMutation.isPending || updateMutation.isPending;
 // Same fallback as the rules table: without ?iface= the first interface tab is the active one.
 const { data: interfacesData } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
 const isFloatingTab = activeTabKey === FLOATING_TAB_KEY;
 // An address or bookmark can name an interface this box does not have; pfSense refuses a rule on it.
  const tabExists = !interfacesData || interfacesData.some((i) => i.id === activeTabKey);
  const defaultInterfaceForForm = isFloatingTab
    ? ''
    : (tabExists && activeTabKey) || (interfacesData?.[0]?.id ?? '');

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
 <DialogTitle>{editingRule ? 'Edit Firewall Rule' : 'Create Firewall Rule'}</DialogTitle>
 <Box sx={{ px: 3, pb: 3 }}>
 <FirewallRuleForm
 initialData={editingRule ?? newRuleDefaults}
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
