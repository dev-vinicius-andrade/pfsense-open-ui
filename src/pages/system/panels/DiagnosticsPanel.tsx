import { Box } from '@mui/material';
import { DiagnosticsTab } from '../DiagnosticsTab';

interface DiagnosticsPanelProps {
  panelId: string;
}

export function DiagnosticsPanel({ panelId }: DiagnosticsPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DiagnosticsTab />
    </Box>
  );
}