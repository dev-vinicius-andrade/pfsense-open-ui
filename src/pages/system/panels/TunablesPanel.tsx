import { Box } from '@mui/material';
import { TunablesTab } from '../TunablesTab';
import { useSystemContext } from '../SystemContext';

interface TunablesPanelProps {
  panelId: string;
}

export function TunablesPanel({ panelId }: TunablesPanelProps) {
  const { activeTab } = useSystemContext();

  if (activeTab !== 'tunables') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <TunablesTab />
    </Box>
  );
}