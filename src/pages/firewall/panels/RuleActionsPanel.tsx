import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { firewallQueryKeys, fetchFirewallRules } from '@/api/modules/firewall';
import { useFirewallRuleContext } from '../useFirewallRuleContext';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { FIREWALL_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface RuleActionsPanelProps {
 panelId: string;
 layout?: PanelLayout;
}

export function RuleActionsPanel({ panelId, layout }: RuleActionsPanelProps) {
 const queryClient = useQueryClient();
 const { hasPendingChanges, setHasPendingChanges, handleCreate, handleCreateTop } = useFirewallRuleContext();

 const definition = FIREWALL_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout
 ? resolveComponentConfig(panelId, layout, definition)
 : {};

 const config = {
 showSearch: (resolved.showSearch as boolean) ?? true,
 showRefresh: (resolved.showRefresh as boolean) ?? true,
 showApplyButton: (resolved.showApplyButton as boolean) ?? true,
 showAddTop: (resolved.showAddTop as boolean) ?? true,
 };

 const { isLoading } = useQuery({
 queryKey: firewallQueryKeys.rules,
 queryFn: fetchFirewallRules,
 });

 const applyChanges = useApplyChanges({
 endpoint: '/firewall/apply',
 invalidateKeys: [[...firewallQueryKeys.rules]],
 onSuccess: () => setHasPendingChanges(false),
 });

 const handleRefresh = () => {
 void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
 };

 return (
 <Box data-panel-id={panelId} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
 {/* Compact, one-line notice: it grows this toolbar row only while changes are unapplied. */}
 {config.showApplyButton && hasPendingChanges && (
 <Alert
 severity="warning"
 sx={{ py: 0, alignItems: 'center', '& .MuiAlert-message': { py: 0.75 } }}
 action={
 <Button
 color="inherit"
 size="small"
 variant="outlined"
 onClick={() => applyChanges.mutate()}
 disabled={applyChanges.isPending}
 >
 {applyChanges.isPending ? 'Applying...' : 'Apply changes'}
 </Button>
 }
 >
 Unapplied rule changes
 </Alert>
 )}

 <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
 {config.showRefresh && (
 <Button size="small" startIcon={<RefreshIcon />} onClick={handleRefresh} disabled={isLoading}>
 Refresh
 </Button>
 )}
 {config.showAddTop && (
   <Button size="small" onClick={handleCreateTop}>
     Add to top
   </Button>
 )}
 <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={handleCreate} color="primary">
 Add Rule
 </Button>
 </Box>
 </Box>
 );
}
