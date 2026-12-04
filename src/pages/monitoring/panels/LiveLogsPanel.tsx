import { Box } from '@mui/material';
import { LiveLogsPage } from '../LiveLogsPage';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface LiveLogsPanelProps {
 panelId: string;
 layout?: PanelLayout;
}

export function LiveLogsPanel({ panelId, layout }: LiveLogsPanelProps) {
 const definition = MONITORING_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout
 ? resolveComponentConfig(panelId, layout, definition)
 : {};

 const config = {
 showTimestamp: (resolved.showTimestamp as boolean) ?? true,
 showSource: (resolved.showSource as boolean) ?? true,
 showDestination: (resolved.showDestination as boolean) ?? true,
 showProtocol: (resolved.showProtocol as boolean) ?? true,
 autoScroll: (resolved.autoScroll as boolean) ?? true,
 maxEntries: (resolved.maxEntries as number) ?? 100,
 };

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <LiveLogsPage config={config} />
 </Box>
 );
}