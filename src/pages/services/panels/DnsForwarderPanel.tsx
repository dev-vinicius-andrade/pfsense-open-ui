import { Box } from '@mui/material';
import { DnsForwarderTab } from '../DnsForwarderTab';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import { SERVICES_PANELS } from '../panels';
import type { PanelLayout } from '@/layout/types';

interface DnsForwarderPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function DnsForwarderPanel({ panelId, layout }: DnsForwarderPanelProps) {
  const definition = SERVICES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};

  const config = {
    showHostOverrides: (resolved.showHostOverrides as boolean) ?? true,
    showDomainOverrides: (resolved.showDomainOverrides as boolean) ?? false,
    compactMode: (resolved.compactMode as boolean) ?? false,
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DnsForwarderTab config={config} />
    </Box>
  );
}