import { Box } from '@mui/material';
import { StateTablePage } from '../StateTablePage';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { MONITORING_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface StateTablePanelProps {
 panelId: string;
 layout?: PanelLayout;
}

export function StateTablePanel({ panelId, layout }: StateTablePanelProps) {
 const definition = MONITORING_PANELS.find((p) => p.id === panelId);
 const resolved = definition && layout
 ? resolveComponentConfig(panelId, layout, definition)
 : {};

 const config = {
 showProtocol: (resolved.showProtocol as boolean) ?? true,
 showSource: (resolved.showSource as boolean) ?? true,
 showDestination: (resolved.showDestination as boolean) ?? true,
 showAge: (resolved.showAge as boolean) ?? false,
 showExpire: (resolved.showExpire as boolean) ?? false,
 compactMode: (resolved.compactMode as boolean) ?? false,
 };

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <StateTablePage config={config} />
 </Box>
 );
}