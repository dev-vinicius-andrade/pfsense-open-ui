import { Box } from '@mui/material';
import { PackagesTab } from '../PackagesTab';

interface PackagesPanelProps {
  panelId: string;
}

export function PackagesPanel({ panelId }: PackagesPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <PackagesTab />
    </Box>
  );
}