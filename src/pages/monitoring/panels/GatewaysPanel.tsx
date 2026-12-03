import { Box } from '@mui/material';
import { GatewaysPage } from '../GatewaysPage';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface GatewaysPanelProps {
 panelId: string;
 layout?: PanelLayout;
}

export function GatewaysPanel({ panelId, layout }: GatewaysPanelProps) {
 const definition = MONITORING_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout
 ? resolveComponentConfig(panelId, layout, definition)
 : {};

 const config = {
 showAddress: (resolved.showAddress as boolean) ?? true,
 showLatency: (resolved.showLatency as boolean) ?? true,
 showLoss: (resolved.showLoss as boolean) ?? true,
 showRTT: (resolved.showRTT as boolean) ?? true,
 compactMode: (resolved.compactMode as boolean) ?? false,
 };

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <GatewaysPage config={config} />
 </Box>
 );
}