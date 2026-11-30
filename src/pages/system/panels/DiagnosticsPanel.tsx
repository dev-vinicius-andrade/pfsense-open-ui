import { Box } from '@mui/material';
import { DiagnosticsTab } from '../DiagnosticsTab';
import { useSystemContext } from '../SystemContext';

interface DiagnosticsPanelProps {
  panelId: string;
}

export function DiagnosticsPanel({ panelId }: DiagnosticsPanelProps) {
  const { activeTab } = useSystemContext();

  if (activeTab !== 'diagnostics') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DiagnosticsTab />
    </Box>
  );
}