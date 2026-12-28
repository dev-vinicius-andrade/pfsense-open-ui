import { Box } from '@mui/material';
import { OpenVpnTab } from '../OpenVpnTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { VPN_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface OpenVpnPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function OpenVpnPanel({ panelId, layout }: OpenVpnPanelProps) {
  const definition = VPN_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showServers: (resolved.showServers as boolean) ?? true,
    showClients: (resolved.showClients as boolean) ?? true,
    showCSC: (resolved.showCSC as boolean) ?? true,
    showExport: (resolved.showExport as boolean) ?? true,
    showWizard: (resolved.showWizard as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <OpenVpnTab config={config} />
    </Box>
  );
}