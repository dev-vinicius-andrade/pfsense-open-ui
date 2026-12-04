import { Box } from '@mui/material';
import { FirmwareTab } from '../FirmwareTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface FirmwarePanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function FirmwarePanel({ panelId, layout }: FirmwarePanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showChangelog: (resolved.showChangelog as boolean) ?? true,
    showBranchSelector: (resolved.showBranchSelector as boolean) ?? true,
    showAutoUpdate: (resolved.showAutoUpdate as boolean) ?? true,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <FirmwareTab config={config} />
    </Box>
  );
}