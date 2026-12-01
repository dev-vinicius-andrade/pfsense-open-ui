import { Box } from '@mui/material';
import { VersionAndStatesSection } from '../VersionAndStatesSection';
import type { PanelLayout } from '@/layout/types';

interface VersionAndStatesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

const DEFAULT_CONFIG = {
  showVersion: true,
  showPlatform: true,
  showBuildDate: true,
  showStateTable: true,
  stateTableStyle: 'bar' as const,
};

export function VersionAndStatesPanel({ panelId, layout }: VersionAndStatesPanelProps) {
  const config = { ...DEFAULT_CONFIG, ...(layout?.componentConfig ?? {}) };

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <VersionAndStatesSection config={config} />
    </Box>
  );
}