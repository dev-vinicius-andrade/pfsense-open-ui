import { Box } from '@mui/material';
import { GeneralSetupTab } from '../GeneralSetupTab';
import { useSystemContext } from '../SystemContext';

interface GeneralSetupPanelProps {
  panelId: string;
}

export function GeneralSetupPanel({ panelId }: GeneralSetupPanelProps) {
  const { activeTab } = useSystemContext();

  if (activeTab !== 'general') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <GeneralSetupTab />
    </Box>
  );
}