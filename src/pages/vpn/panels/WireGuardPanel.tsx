import { Box } from '@mui/material';
import { WireGuardTab } from '../WireGuardTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { VPN_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface WireGuardPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function WireGuardPanel({ panelId, layout }: WireGuardPanelProps) {
  const definition = VPN_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showTunnels: (resolved.showTunnels as boolean) ?? true,
    showPeers: (resolved.showPeers as boolean) ?? true,
    showKeys: (resolved.showKeys as boolean) ?? false,
    showEndpoint: (resolved.showEndpoint as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <WireGuardTab config={config} />
    </Box>
  );
}