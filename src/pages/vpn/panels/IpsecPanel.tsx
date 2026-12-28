import { Box } from '@mui/material';
import { IpsecTab } from '../IpsecTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { VPN_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface IpsecPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function IpsecPanel({ panelId, layout }: IpsecPanelProps) {
  const definition = VPN_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showPhase1: (resolved.showPhase1 as boolean) ?? true,
    showPhase2: (resolved.showPhase2 as boolean) ?? true,
    showMobileUsers: (resolved.showMobileUsers as boolean) ?? true,
    showPreSharedKeys: (resolved.showPreSharedKeys as boolean) ?? true,
    showAdvanced: (resolved.showAdvanced as boolean) ?? true,
    showStatus: (resolved.showStatus as boolean) ?? true,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <IpsecTab config={config} />
    </Box>
  );
}