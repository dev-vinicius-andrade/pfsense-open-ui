import { Box } from '@mui/material';
import { DiagnosticsTab } from '../DiagnosticsTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SYSTEM_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface DiagnosticsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function DiagnosticsPanel({ panelId, layout }: DiagnosticsPanelProps) {
  const definition = SYSTEM_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showPing: (resolved.showPing as boolean) ?? true,
    showTraceroute: (resolved.showTraceroute as boolean) ?? true,
    showDNSLookup: (resolved.showDNSLookup as boolean) ?? true,
    showPortProbe: (resolved.showPortProbe as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DiagnosticsTab config={config} />
    </Box>
  );
}