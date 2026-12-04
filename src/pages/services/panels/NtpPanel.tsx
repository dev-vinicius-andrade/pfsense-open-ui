import { Box } from '@mui/material';
import { NtpTab } from '../NtpTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface NtpPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function NtpPanel({ panelId, layout }: NtpPanelProps) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showTimeServers: (resolved.showTimeServers as boolean) ?? true,
    showStatus: (resolved.showStatus as boolean) ?? true,
    showAdvanced: (resolved.showAdvanced as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <NtpTab config={config} />
    </Box>
  );
}