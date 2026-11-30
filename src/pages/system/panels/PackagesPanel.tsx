import { Box } from '@mui/material';
import { PackagesTab } from '../PackagesTab';
import { useSystemContext } from '../SystemContext';

interface PackagesPanelProps {
  panelId: string;
}

export function PackagesPanel({ panelId }: PackagesPanelProps) {
  const { activeTab } = useSystemContext();

  if (activeTab !== 'packages') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <PackagesTab />
    </Box>
  );
}