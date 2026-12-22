import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { FirewallRuleContextProvider } from './FirewallRuleContext';
import { FirewallRuleDialogs } from './FirewallRuleDialogs';

// Side-effect import: registers firewall panels on module load
import './panels';

// --- Main Page Component ---

export function FirewallRulesPage() {
 return (
 <FirewallRuleContextProvider>
 <Box>
 <PageHeader title="Firewall Rules" />

 <LayoutBuilder pageId="firewall" />

 {/* Create / edit and delete dialogs the rule panels open through the context */}
 <FirewallRuleDialogs />
 </Box>
 </FirewallRuleContextProvider>
 );
}
