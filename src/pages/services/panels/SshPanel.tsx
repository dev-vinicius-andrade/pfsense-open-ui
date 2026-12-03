import { Box } from '@mui/material';
import { SshTab } from '../SshTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface SshPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function SshPanel({ panelId, layout }: SshPanelProps) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showAuthorizedKeys: (resolved.showAuthorizedKeys as boolean) ?? true,
    showAdvanced: (resolved.showAdvanced as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <SshTab config={config} />
    </Box>
  );
}