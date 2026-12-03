import { Box } from '@mui/material';
import { DhcpServerTab } from '../DhcpServerTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface DhcpServerPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function DhcpServerPanel({ panelId, layout }: DhcpServerPanelProps) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showLeases: (resolved.showLeases as boolean) ?? true,
    showStaticMappings: (resolved.showStaticMappings as boolean) ?? true,
    showPoolRange: (resolved.showPoolRange as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DhcpServerTab config={config} />
    </Box>
  );
}