import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { NatContextProvider } from './NatContext';

// Side-effect import: registers NAT panels on module load
import './panels';

export function NatPage() {
 return (
 <NatContextProvider>
 <Box>
 <PageHeader title="NAT" />
 <LayoutBuilder pageId="nat" />
 </Box>
 </NatContextProvider>
 );
}